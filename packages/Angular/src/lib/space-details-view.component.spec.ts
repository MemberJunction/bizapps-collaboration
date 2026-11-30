// @vitest-environment jsdom
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Component, EventEmitter, type Type } from '@angular/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { EntityInfo, type BaseEntity } from '@memberjunction/core';
import { BaseFormsModule, type EntityFormConfig } from '@memberjunction/ng-base-forms';
import { mjBizAppsCollaborationSpaceEntity } from '@mj-biz-apps/collaboration-entities';
import { SpaceDetailsViewComponent } from './space-details-view.component.ts';
import type { DetailsViewModel } from './logic/details-view.js';

const here = dirname(fileURLToPath(import.meta.url));
const RAW_COLOR_PATTERN = new RegExp('#[0-9a-fA-F]{3,8}\\b|\\b(?:rg' + 'ba?|hs' + 'la?)\\(', 'g');

beforeAll(() => {
  try {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  } catch {
    // Test environment already initialized by another spec in the same worker
  }
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

function declareComponent<T>(target: Type<T>, metadata: Component): void {
  Component({ standalone: true, ...metadata })(target);
}

class FormHostStub {
  public Record: BaseEntity | null = null;
  public Config: EntityFormConfig | null = null;
  public EditMode = false;
}
declareComponent(FormHostStub, {
  selector: 'mj-entity-form-host',
  template: '<span class="form-host-stub"></span>',
  inputs: ['Record', 'Config', 'EditMode'],
});

class FormFieldStub {
  public Record: BaseEntity | null = null;
  public FieldName = '';
  public EditMode = false;
  public ValueChange = new EventEmitter<{ FieldName: string }>();
}
declareComponent(FormFieldStub, {
  selector: 'mj-form-field',
  template: '<span class="field-stub">{{ FieldName }}</span>',
  inputs: ['Record', 'FieldName', 'EditMode'],
  outputs: ['ValueChange'],
});

class DriverDetailsStub {
  public Record: BaseEntity | null = null;
  public EditMode = false;
}
declareComponent(DriverDetailsStub, {
  selector: 'mjc-driver-details-stub',
  template: '<b class="driver-details-stub">{{ EditMode ? "edit" : "read" }}</b>',
  inputs: ['Record', 'EditMode'],
});

function makeSubtypeRecord(displayName = 'Example Boards'): BaseEntity {
  const info = new EntityInfo({
    ID: 'entity-example-boards',
    Name: 'Example Boards',
    DisplayName: displayName,
    SchemaName: '__mj_BizAppsCollabExamples',
    BaseView: 'vwExampleBoards',
    BaseTable: 'ExampleBoard',
  });
  return new mjBizAppsCollaborationSpaceEntity(info);
}

async function renderDetailsView(inputs: {
  Record?: BaseEntity;
  Presentation?: DetailsViewModel['presentation'];
  Fields?: readonly { name: string; label: string; required: boolean }[];
  Component?: DetailsViewModel['component'];
  EditMode?: boolean;
  FormSections?: readonly string[];
}) {
  TestBed.resetTestingModule();
  TestBed.overrideComponent(SpaceDetailsViewComponent, {
    remove: { imports: [BaseFormsModule] },
    add: { imports: [FormHostStub, FormFieldStub] },
  });
  const fixture = TestBed.createComponent(SpaceDetailsViewComponent);
  fixture.componentRef.setInput('Record', inputs.Record ?? makeSubtypeRecord());
  if (inputs.Presentation !== undefined) fixture.componentRef.setInput('Presentation', inputs.Presentation);
  if (inputs.Fields !== undefined) fixture.componentRef.setInput('Fields', inputs.Fields);
  if (inputs.Component !== undefined) fixture.componentRef.setInput('Component', inputs.Component);
  if (inputs.EditMode !== undefined) fixture.componentRef.setInput('EditMode', inputs.EditMode);
  if (inputs.FormSections !== undefined) fixture.componentRef.setInput('FormSections', inputs.FormSections);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('SpaceDetailsViewComponent (UI primitives adoption)', () => {
  it('composes frameless <mj-surface>, <mj-card> header/body slots, FA6 icon, <mj-icon>, and tone <mj-badge> for Read-only vs Editable modes', async () => {
    const readOnlyFixture = await renderDetailsView({
      Presentation: 'fields',
      Fields: [
        { name: 'TermName', label: 'Term', required: true },
        { name: 'Cadence', label: 'Cadence', required: false },
      ],
      EditMode: false,
    });

    const readEl = readOnlyFixture.nativeElement as HTMLElement;
    const surface = readEl.querySelector('mj-surface.details-view');
    const card = readEl.querySelector('mj-card.details-card');
    expect(surface).not.toBeNull();
    expect(surface?.classList.contains('mj-surface-frameless')).toBe(true);
    expect(card).not.toBeNull();
    expect(card?.querySelector('[mjCardHeader]')).not.toBeNull();
    expect(card?.querySelector('[mjCardBody]')).not.toBeNull();

    expect(readEl.querySelector('.details-card-title')?.textContent).toContain('Example Boards');
    expect(readEl.querySelectorAll('.details-card-title i, .details-card-title mj-icon')).toHaveLength(1);
    expect(readEl.querySelector('.details-card-title i.fa-solid.fa-circle-info')).not.toBeNull();
    expect(readEl.querySelector('.details-card-badges mj-icon[data-icon-name="info"]')).not.toBeNull();

    const readBadges = Array.from(readEl.querySelectorAll('.details-card-badges mj-badge'));
    expect(readBadges.map((b) => b.textContent?.trim())).toEqual(['2 fields', 'Read-only']);
    expect(readBadges[1]?.getAttribute('style') ?? '').not.toContain('--mj-' + 'tone-');

    const editFixture = await renderDetailsView({
      Presentation: 'fields',
      Fields: [{ name: 'TermName', label: 'Term', required: true }],
      EditMode: true,
    });
    const editEl = editFixture.nativeElement as HTMLElement;
    expect(editEl.querySelectorAll('.details-card-title i, .details-card-title mj-icon')).toHaveLength(1);
    expect(editEl.querySelector('.details-card-title i.fa-solid.fa-sliders')).not.toBeNull();
    expect(editEl.querySelector('.details-card-badges mj-icon[data-icon-name="activity"]')).not.toBeNull();

    const editBadges = Array.from(editEl.querySelectorAll('.details-card-badges mj-badge'));
    expect(editBadges.map((b) => b.textContent?.trim())).toEqual(['1 field', 'Editable']);
    expect(editBadges[1]?.getAttribute('style')).toContain('--mj-' + 'tone-info-text');
  });

  it('renders <mj-row> empty state with [mjRowLeading] and [mjRowContent] when Fields is empty', async () => {
    const fixture = await renderDetailsView({
      Presentation: 'fields',
      Fields: [],
      EditMode: false,
    });

    const host = fixture.nativeElement as HTMLElement;
    const row = host.querySelector('mj-row.details-empty-row');
    expect(row).not.toBeNull();
    expect(row?.querySelector('[mjRowLeading] mj-icon[data-icon-name="info"]')).not.toBeNull();
    expect(row?.querySelector('[mjRowContent]')?.textContent?.trim()).toBe('No detail fields configured.');
    expect(host.querySelector('.details-card-badges mj-badge')?.textContent?.trim()).toBe('0 fields');
  });

  it('mounts form and custom component presentations inside [mjCardBody] without field-count badge and forwards Changed events', async () => {
    const formFixture = await renderDetailsView({
      Presentation: 'form',
      FormSections: ['boardDetails'],
      EditMode: true,
    });
    const formHost = formFixture.nativeElement as HTMLElement;
    expect(formHost.querySelector('[mjCardBody] mj-entity-form-host')).not.toBeNull();
    expect(formHost.querySelectorAll('.details-card-badges mj-badge')).toHaveLength(1);

    const compFixture = await renderDetailsView({
      Presentation: 'component',
      Component: DriverDetailsStub as DetailsViewModel['component'],
      EditMode: true,
    });
    const compHost = compFixture.nativeElement as HTMLElement;
    expect(compHost.querySelector('[mjCardBody] .driver-details-stub')?.textContent).toBe('edit');

    const fieldsFixture = await renderDetailsView({
      Presentation: 'fields',
      Fields: [{ name: 'TermName', label: 'Term', required: true }],
      EditMode: true,
    });
    const changed = vi.fn();
    fieldsFixture.componentInstance.Changed.subscribe(changed);
    (fieldsFixture.nativeElement as HTMLElement)
      .querySelector('.details-view')!
      .dispatchEvent(new Event('input', { bubbles: true }));
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('uses semantic --mj-* tokens exclusively without raw hex/rgb/hsl color literals', () => {
    const source = readFileSync(resolve(here, 'space-details-view.component.ts'), 'utf8');
    expect(source.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
    expect(source).toContain("from '@memberjunction/ui-primitives-core/angular'");
    expect(source).toContain('ChangeDetectionStrategy.OnPush');
  });
});
