// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Component } from '@angular/core';
import { TestBed, getTestBed, type ComponentFixture } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { CollabSpaceSwitcherPopoverComponent, type CollabSpaceSwitcherItem } from '../space-switcher-popover.component.ts';
import { CollabQuickJumpDialogComponent, type CollabQuickJumpResult } from '../quick-jump-dialog.component.ts';
import {
  CollabNewSpaceDialogComponent,
  type NewSpaceParentOption,
  type NewSpaceSubmitPayload,
  type NewSpaceTypeOption,
} from '../new-space-dialog.component.ts';

/** jsdom has neither the native dialog's modal methods nor the popover API: stand in for both, as a browser behaves. */
function installBrowserStandIns(): void {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.setAttribute('data-popover-open', '');
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value(this: HTMLElement) {
      if (!this.hasAttribute('data-popover-open')) return;
      this.removeAttribute('data-popover-open');
      this.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    },
  });
}

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  installBrowserStandIns();
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const click = (fixture: ComponentFixture<unknown>, el: Element | null): void => {
  if (!el) throw new Error('element to click is missing');
  (el as HTMLElement).click();
  fixture.detectChanges();
};
const type = (fixture: ComponentFixture<unknown>, input: HTMLInputElement | null, value: string): void => {
  if (!input) throw new Error('input is missing');
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
};

// ---------------------------------------------------------------------------------------------------------------------
// Space switcher
// ---------------------------------------------------------------------------------------------------------------------

const ROOT_ID = 'AAAA1111-1111-1111-1111-111111111111';
const CHILD_ID = 'BBBB2222-2222-2222-2222-222222222222';
const CLOSED_ID = 'CCCC3333-3333-3333-3333-333333333333';
const NEEDS_ID = 'DDDD4444-4444-4444-4444-444444444444';

const SWITCHER_SPACES: CollabSpaceSwitcherItem[] = [
  { id: ROOT_ID, name: 'Northwind', spaceType: 'Relationship', isStarred: true, hasActivity: true, status: 'Active' },
  // Lower-case parent id: the tree matches UUIDs case-insensitively
  { id: CHILD_ID, name: 'Tax workstream', spaceType: 'Workstream', parentId: ROOT_ID.toLowerCase(), isSealed: true, status: 'Paused' },
  { id: CLOSED_ID, name: '2024 Archive', spaceType: 'Engagement', status: 'Closed' },
  { id: NEEDS_ID, name: 'Board committee', spaceType: 'Committee', needsCount: 2, unreadCount: 4, status: 'Active' },
];

function makeSwitcher(inputs: Partial<Record<string, unknown>> = {}): ComponentFixture<CollabSpaceSwitcherPopoverComponent> {
  const fixture = TestBed.createComponent(CollabSpaceSwitcherPopoverComponent);
  fixture.componentRef.setInput('Spaces', SWITCHER_SPACES);
  fixture.componentRef.setInput('CurrentSpaceId', ROOT_ID.toLowerCase());
  fixture.componentRef.setInput('CanCreateSpace', true);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture;
}

/** Mounts the switcher inside a `.mjc-ui` surface; jsdom gives every element zero width, so the surface reads as a phone. */
@Component({
  standalone: true,
  imports: [CollabSpaceSwitcherPopoverComponent],
  template: `<div class="mjc-ui"><mjc-space-switcher-popover [Spaces]="spaces" [CurrentSpaceId]="current" [CanCreateSpace]="true" /></div>`,
})
class PhoneSurfaceHost {
  public spaces = SWITCHER_SPACES;
  public current = ROOT_ID;
}

describe('CollabSpaceSwitcherPopoverComponent', () => {
  it('renders the design trigger: the current space tile, its name and the down chevron', () => {
    const fixture = makeSwitcher();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector('button.space-switcher-btn');
    expect(trigger?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger?.getAttribute('title')).toBe('Switch space');
    expect(trigger?.querySelector('span.tile.rel.md svg')).not.toBeNull();
    expect(text(trigger?.querySelector('span.ellipsis'))).toBe('Northwind');
    expect(trigger?.querySelector('span.chev svg')).not.toBeNull();
  });

  it('uses the CurrentSpaceTypeName and CurrentSpaceImageUrl inputs for the trigger tile', () => {
    const fixture = makeSwitcher({ CurrentSpaceTypeName: 'Cohort', CurrentSpaceImageUrl: 'https://example.test/logo.webp' });
    const tile = (fixture.nativeElement as HTMLElement).querySelector('button.space-switcher-btn span.tile');
    expect(tile?.classList.contains('coh')).toBe(true);
    expect(tile?.querySelector('img')?.getAttribute('src')).toBe('https://example.test/logo.webp');
    expect(tile?.querySelector('svg')).toBeNull();
  });

  it('opens the popover from the trigger with the find box, Starred, and All spaces as an indented tree', () => {
    const fixture = makeSwitcher();
    const host = fixture.nativeElement as HTMLElement;
    const opened: boolean[] = [];
    fixture.componentInstance.OpenChanged.subscribe((v) => opened.push(v));
    expect(host.querySelector('#pop #sp-pop-q')).toBeNull();

    click(fixture, host.querySelector('button.space-switcher-btn'));
    const pop = host.querySelector('#pop');
    expect(pop?.getAttribute('popover')).toBe('auto');
    expect(pop?.hasAttribute('data-popover-open')).toBe(true);
    expect(opened).toEqual([true]);
    expect(pop?.querySelector<HTMLInputElement>('input.input#sp-pop-q')?.placeholder).toBe('Find a space (4)…');

    const heads = Array.from(pop?.querySelectorAll('.rail-head') ?? []).map((h) => text(h));
    expect(heads).toEqual(['Starred', 'All spaces (4)']);

    const allRows = Array.from(pop?.querySelectorAll('[data-testid^="switcher-space-"]') ?? []) as HTMLElement[];
    expect(allRows.map((r) => text(r.querySelector('.rail-lbl')))).toEqual(['Northwind', 'Tax workstream', '2024 Archive', 'Board committee']);
    expect(allRows[0].style.paddingLeft).toBe('8px');
    expect(allRows[1].style.paddingLeft).toBe('24px');
    expect(allRows[1].style.paddingTop).toBe('5px');
    expect(allRows[0].getAttribute('aria-current')).toBe('page');
    expect(allRows[1].getAttribute('aria-current')).toBeNull();
    expect(allRows[1].querySelector('span.tile.wks.sm')).not.toBeNull();
  });

  it('shows the status mark for a paused or closed space, else the need badge, else the unread dot', () => {
    const fixture = makeSwitcher();
    const host = fixture.nativeElement as HTMLElement;
    click(fixture, host.querySelector('button.space-switcher-btn'));
    const row = (id: string): Element | null => host.querySelector(`[data-testid="switcher-space-${id}"]`);

    expect(text(row(CHILD_ID)?.querySelector('.st-mark.paused'))).toBe('Paused');
    expect(text(row(CLOSED_ID)?.querySelector('.st-mark.closed'))).toBe('Closed');
    expect(row(CLOSED_ID)?.querySelector('.unread-dot')).toBeNull();
    expect(row(NEEDS_ID)?.querySelector('.unread-dot')?.getAttribute('title')).toBe('2 need you');
    expect(text(row(NEEDS_ID)?.querySelector('.sr'))).toBe('2 need you');
    expect(row(ROOT_ID)?.querySelector('.unread-dot')?.getAttribute('title')).toBe('Unread');
  });

  it('shows the sealed eye-off mark to staff only', () => {
    const client = makeSwitcher();
    click(client, (client.nativeElement as HTMLElement).querySelector('button.space-switcher-btn'));
    expect((client.nativeElement as HTMLElement).querySelector(`[data-testid="switcher-sealed-${CHILD_ID}"]`)).toBeNull();
    TestBed.resetTestingModule();

    const staff = makeSwitcher({ IsStaff: true });
    click(staff, (staff.nativeElement as HTMLElement).querySelector('button.space-switcher-btn'));
    const mark = (staff.nativeElement as HTMLElement).querySelector(`[data-testid="switcher-sealed-${CHILD_ID}"]`);
    expect(mark?.classList.contains('muted')).toBe(true);
    expect(mark?.querySelector('svg')).not.toBeNull();
  });

  it('filters by name or type: Starred hides, the list goes flat, and no match says so', () => {
    const fixture = makeSwitcher();
    const host = fixture.nativeElement as HTMLElement;
    click(fixture, host.querySelector('button.space-switcher-btn'));
    type(fixture, host.querySelector<HTMLInputElement>('#sp-pop-q'), 'workstream');

    expect(Array.from(host.querySelectorAll('#pop .rail-head')).map((h) => text(h))).toEqual(['All spaces (1)']);
    const rows = Array.from(host.querySelectorAll('[data-testid^="switcher-space-"]')) as HTMLElement[];
    expect(rows.length).toBe(1);
    expect(rows[0].style.paddingLeft).toBe('8px');

    type(fixture, host.querySelector<HTMLInputElement>('#sp-pop-q'), 'nothing like this');
    expect(text(host.querySelector('[data-testid="switcher-empty"]'))).toBe('No matching spaces.');
  });

  it('emits SpaceSelected, HomeRequested and NewSpaceRequested, closing the popover each time', () => {
    const fixture = makeSwitcher();
    const host = fixture.nativeElement as HTMLElement;
    const selected: string[] = [];
    let home = 0;
    let created = 0;
    fixture.componentInstance.SpaceSelected.subscribe((id) => selected.push(id));
    fixture.componentInstance.HomeRequested.subscribe(() => home++);
    fixture.componentInstance.NewSpaceRequested.subscribe(() => created++);

    click(fixture, host.querySelector('button.space-switcher-btn'));
    click(fixture, host.querySelector(`[data-testid="switcher-space-${CHILD_ID}"]`));
    expect(selected).toEqual([CHILD_ID]);
    expect(host.querySelector('#pop')?.hasAttribute('data-popover-open')).toBe(false);
    expect(host.querySelector('#sp-pop-q')).toBeNull();

    click(fixture, host.querySelector('button.space-switcher-btn'));
    const homeBtn = host.querySelector('[data-testid="switcher-home-btn"]');
    expect(homeBtn?.className).toBe('btn ghost sm');
    click(fixture, homeBtn);
    expect(home).toBe(1);

    click(fixture, host.querySelector('button.space-switcher-btn'));
    const newBtn = host.querySelector('[data-testid="switcher-new-space-btn"]');
    expect(text(newBtn)).toBe('New space');
    click(fixture, newBtn);
    expect(created).toBe(1);
    expect(fixture.componentInstance.IsOpen).toBe(false);
  });

  it('keeps the footer to the design when there is no Home and the viewer cannot start a space', () => {
    const fixture = makeSwitcher({ HasHome: false, CanCreateSpace: false });
    const host = fixture.nativeElement as HTMLElement;
    click(fixture, host.querySelector('button.space-switcher-btn'));
    expect(host.querySelector('[data-testid="switcher-home-btn"]')).toBeNull();
    expect(host.querySelector('[data-testid="switcher-new-space-btn"]')).toBeNull();
  });

  it('follows a light dismiss of the popover and does not reopen on the same trigger press', () => {
    const fixture = makeSwitcher();
    const host = fixture.nativeElement as HTMLElement;
    const trigger = host.querySelector<HTMLButtonElement>('button.space-switcher-btn');
    click(fixture, trigger);
    expect(fixture.componentInstance.IsOpen).toBe(true);

    // Pressing the trigger while open: the browser light-dismisses on the press, then the click must not reopen
    trigger?.dispatchEvent(new Event('pointerdown'));
    host.querySelector('#pop')?.hidePopover();
    click(fixture, trigger);
    expect(fixture.componentInstance.IsOpen).toBe(false);
    expect(host.querySelector('#sp-pop-q')).toBeNull();
  });

  it('opens as the "Spaces" modal on a phone-width surface, with New space and Close in the footer', () => {
    const fixture = TestBed.createComponent(PhoneSurfaceHost);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    click(fixture, host.querySelector('button.space-switcher-btn'));

    expect(host.querySelector('#pop')?.hasAttribute('data-popover-open')).toBe(false);
    const dialog = host.querySelector('dialog');
    expect(dialog?.classList.contains('sheet')).toBe(true);
    expect(text(dialog?.querySelector('.dlg-head h2'))).toBe('Spaces');
    const sheetInput = dialog?.querySelector<HTMLInputElement>('.sp-sheet > input.input#sp-pop-q');
    expect(sheetInput?.getAttribute('aria-label')).toBe('Find a space');
    expect(dialog?.querySelector('.sp-sheet #sp-pop-list [data-testid="switcher-space-' + CHILD_ID + '"]')).not.toBeNull();
    const foot = Array.from(dialog?.querySelectorAll('.dlg-foot button') ?? []).map((b) => text(b));
    expect(foot).toEqual(['New space', 'Close']);

    click(fixture, dialog?.querySelector('[data-testid="switcher-close-btn"]') ?? null);
    expect(host.querySelector('dialog')).toBeNull();
  });

  it('Open() shows the phone modal without the trigger, and a row closes it', () => {
    const fixture = makeSwitcher();
    const host = fixture.nativeElement as HTMLElement;
    const selected: string[] = [];
    fixture.componentInstance.SpaceSelected.subscribe((id) => selected.push(id));
    fixture.componentInstance.Open();
    fixture.detectChanges();

    expect(text(host.querySelector('dialog .dlg-head h2'))).toBe('Spaces');
    click(fixture, host.querySelector(`dialog [data-testid="switcher-space-${NEEDS_ID}"]`));
    expect(selected).toEqual([NEEDS_ID]);
    expect(host.querySelector('dialog')).toBeNull();
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Quick jump & search
// ---------------------------------------------------------------------------------------------------------------------

const QUICK_JUMP_ITEMS: CollabQuickJumpResult[] = [
  { id: 'space:1', category: 'space', title: 'Audit committee', spaceId: 's1', typeName: 'Committee' },
  { id: 'space:2', category: 'space', title: 'Discovery', spaceId: 's2', subtitle: 'Engagement', parentName: 'Northwind' },
  { id: 'file:1', category: 'file', title: 'Audit report.pdf', spaceId: 's1', spaceName: 'Audit committee', subtitle: 'Deliverables' },
  { id: 'file:2', category: 'file', title: 'Cost baseline.xlsx', spaceId: 's2', spaceName: 'Discovery', subtitle: 'Data' },
  { id: 'conv:1', category: 'conversation', title: 'Team room', spaceId: 's2', spaceName: 'Discovery', band: 'Team' },
  { id: 'conv:2', category: 'conversation', title: 'General', spaceId: 's2', spaceName: 'Discovery', band: 'Shared' },
];

function makeQuickJump(items: readonly CollabQuickJumpResult[] = QUICK_JUMP_ITEMS, visible = true): ComponentFixture<CollabQuickJumpDialogComponent> {
  const fixture = TestBed.createComponent(CollabQuickJumpDialogComponent);
  fixture.componentRef.setInput('Items', items);
  fixture.componentRef.setInput('Visible', visible);
  fixture.detectChanges();
  return fixture;
}

describe('CollabQuickJumpDialogComponent', () => {
  it('renders nothing while closed', () => {
    const fixture = makeQuickJump(QUICK_JUMP_ITEMS, false);
    expect((fixture.nativeElement as HTMLElement).querySelector('dialog')).toBeNull();
  });

  it('opens the design modal: search box, then Spaces, Files and Conversations groups', () => {
    const host = makeQuickJump().nativeElement as HTMLElement;
    const dialog = host.querySelector('dialog');
    expect(dialog?.classList.contains('modal')).toBe(true);
    expect(text(dialog?.querySelector('.dlg-head h2'))).toBe('Quick jump & search');
    const input = dialog?.querySelector<HTMLInputElement>('.dlg-body > input.input#gs-input');
    expect(input?.placeholder).toBe('Search spaces, files, and conversations…');
    expect(input?.hasAttribute('autofocus')).toBe(true);
    expect(Array.from(dialog?.querySelectorAll('#gs-res > .rail-head') ?? []).map((h) => text(h))).toEqual([
      'Spaces (2)',
      'Files across your spaces',
      'Conversations across your spaces',
    ]);
    expect(dialog?.querySelector('.dlg-foot button')).toBeNull();
  });

  it('renders each result row with the design marks and right-hand text', () => {
    const host = makeQuickJump().nativeElement as HTMLElement;
    const row = (id: string): Element | null => host.querySelector(`[data-testid="quick-jump-result-${id}"]`);

    expect(row('space:1')?.querySelector('.rail-l > span.tile.com.sm svg')).not.toBeNull();
    expect(text(row('space:1')?.querySelector('.t-xs.muted'))).toBe('Committee');
    expect(row('space:2')?.querySelector('span.tile.eng.sm')).not.toBeNull();
    expect(text(row('space:2')?.querySelector('.t-xs.muted'))).toBe('Northwind');

    const badge = row('file:1')?.querySelector('.rail-l > span.ftype');
    expect([...(badge?.classList ?? [])].sort()).toEqual(['ft-pdf', 'ftype', 'sm']);
    expect(text(badge)).toBe('PDF');
    expect(row('file:2')?.querySelector('span.ftype.ft-xls')).not.toBeNull();
    expect(text(row('file:1')?.querySelector('.t-xs.muted'))).toBe('Audit committee');

    // The lock icon draws a rect; the hash icon only lines
    expect(row('conv:1')?.querySelector('.rail-l svg rect')).not.toBeNull();
    expect(row('conv:2')?.querySelector('.rail-l svg rect')).toBeNull();
    expect(text(row('conv:2')?.querySelector('.rail-lbl'))).toBe('General');
  });

  it('filters each group and shows each group\'s own empty line', () => {
    const fixture = makeQuickJump();
    const host = fixture.nativeElement as HTMLElement;
    type(fixture, host.querySelector<HTMLInputElement>('#gs-input'), 'audit');
    expect(host.querySelectorAll('[data-testid^="quick-jump-result-space"]').length).toBe(1);
    expect(host.querySelectorAll('[data-testid^="quick-jump-result-file"]').length).toBe(1);
    expect(text(host.querySelector('[data-testid="quick-jump-empty-conversations"]'))).toBe('No matching conversations');
    expect(text(host.querySelector('#gs-res > .rail-head'))).toBe('Spaces (2)');

    // A file also matches by its folder, a space by its type
    type(fixture, host.querySelector<HTMLInputElement>('#gs-input'), 'deliverables');
    expect(Array.from(host.querySelectorAll('[data-testid^="quick-jump-result-"]')).map((r) => r.getAttribute('data-testid'))).toEqual(['quick-jump-result-file:1']);
    type(fixture, host.querySelector<HTMLInputElement>('#gs-input'), 'committee');
    expect(host.querySelector('[data-testid="quick-jump-result-space:1"]')).not.toBeNull();

    type(fixture, host.querySelector<HTMLInputElement>('#gs-input'), 'zzz');
    expect(text(host.querySelector('[data-testid="quick-jump-empty-spaces"]'))).toBe('No matching spaces');
    expect(text(host.querySelector('[data-testid="quick-jump-empty-files"]'))).toBe('No matching files');
  });

  it('caps the groups at the design limits while the heading counts every space', () => {
    const many: CollabQuickJumpResult[] = Array.from({ length: 8 }, (_, i) => ({ id: `space:${i}`, category: 'space', title: `Space ${i}`, spaceId: `s${i}` }));
    const files: CollabQuickJumpResult[] = Array.from({ length: 7 }, (_, i) => ({ id: `file:${i}`, category: 'file', title: `File ${i}.docx`, spaceId: 's0' }));
    const host = makeQuickJump([...many, ...files]).nativeElement as HTMLElement;
    expect(host.querySelectorAll('[data-testid^="quick-jump-result-space"]').length).toBe(6);
    expect(host.querySelectorAll('[data-testid^="quick-jump-result-file"]').length).toBe(5);
    expect(text(host.querySelector('#gs-res > .rail-head'))).toBe('Spaces (8)');
  });

  it('opens the first result on Enter and a clicked result, emitting ResultSelected then CloseRequested', () => {
    const fixture = makeQuickJump();
    const host = fixture.nativeElement as HTMLElement;
    const chosen: string[] = [];
    let closed = 0;
    fixture.componentInstance.ResultSelected.subscribe((r) => chosen.push(r.id));
    fixture.componentInstance.CloseRequested.subscribe(() => closed++);

    const input = host.querySelector<HTMLInputElement>('#gs-input');
    type(fixture, input, 'general');
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(chosen).toEqual(['conv:2']);
    expect(closed).toBe(1);

    click(fixture, host.querySelector('[data-testid="quick-jump-result-conv:2"]'));
    expect(chosen).toEqual(['conv:2', 'conv:2']);
    expect(closed).toBe(2);
  });

  it('asks to close when the dialog is dismissed', () => {
    const fixture = makeQuickJump();
    let closed = 0;
    fixture.componentInstance.CloseRequested.subscribe(() => closed++);
    click(fixture, (fixture.nativeElement as HTMLElement).querySelector('.dlg-head button[aria-label="Close"]'));
    expect(closed).toBe(1);
  });

  it('opens on Cmd/Ctrl+K, starts the search over when already open, and ignores it when the shortcut is off', () => {
    const fixture = makeQuickJump(QUICK_JUMP_ITEMS, false);
    let opened = 0;
    fixture.componentInstance.OpenRequested.subscribe(() => opened++);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    expect(opened).toBe(1);

    fixture.componentRef.setInput('Visible', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    type(fixture, host.querySelector<HTMLInputElement>('#gs-input'), 'audit');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', metaKey: true, bubbles: true }));
    fixture.detectChanges();
    expect(opened).toBe(1);
    expect(host.querySelector<HTMLInputElement>('#gs-input')?.value).toBe('');

    fixture.componentRef.setInput('Visible', false);
    fixture.componentRef.setInput('EnableGlobalShortcut', false);
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
    expect(opened).toBe(1);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// New space
// ---------------------------------------------------------------------------------------------------------------------

const ENGAGEMENT_ID = 'EEEE5555-5555-5555-5555-555555555555';
const COMMITTEE_ID = 'FFFF6666-6666-6666-6666-666666666666';
const TYPES: NewSpaceTypeOption[] = [
  { id: ENGAGEMENT_ID, name: 'Engagement', description: 'Time-boxed client work', iconClass: 'fa-solid fa-briefcase', color: '' },
  { id: COMMITTEE_ID, name: 'Committee', description: 'Adds Agenda tab & quorum', iconClass: 'fa-solid fa-gavel', color: '' },
];
const PARENTS: NewSpaceParentOption[] = [
  { id: ROOT_ID, name: 'Northwind' },
  { id: CHILD_ID, name: 'Northwind / Discovery' },
];

function makeNewSpace(inputs: Partial<Record<string, unknown>> = {}): ComponentFixture<CollabNewSpaceDialogComponent> {
  const fixture = TestBed.createComponent(CollabNewSpaceDialogComponent);
  fixture.componentRef.setInput('Types', TYPES);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture;
}

@Component({
  standalone: true,
  imports: [CollabNewSpaceDialogComponent],
  template: `
    <mjc-new-space-dialog [Types]="types" [SelectedTypeId]="typeId" [HasDetails]="true" DetailsTitle="Engagement details" [DetailsIncomplete]="true">
      <div mjcDetails class="projected-details">Client and dates</div>
    </mjc-new-space-dialog>
  `,
})
class DetailsHost {
  public types = TYPES;
  public typeId = ENGAGEMENT_ID;
}

describe('CollabNewSpaceDialogComponent', () => {
  it('renders the design form in order: Name, kinds, Inside, who starts with a seat; then Create space and Cancel', () => {
    const fixture = makeNewSpace({ SelectedTypeId: COMMITTEE_ID.toLowerCase() });
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog');
    expect(dialog?.classList.contains('modal')).toBe(true);
    expect(text(dialog?.querySelector('.dlg-head h2'))).toBe('New space');

    const body = dialog?.querySelector('.dlg-body');
    const blocks = Array.from(body?.children ?? []).map((el) => el.className);
    expect(blocks).toEqual(['form-field', 'cols even', 'form-field', 'col']);

    const name = body?.querySelector<HTMLInputElement>('.form-field input.input#ns-n');
    expect(text(body?.querySelector('label[for="ns-n"]'))).toBe('Name');
    expect(name?.required).toBe(true);
    expect(name?.hasAttribute('autofocus')).toBe(true);
    expect(name?.value).toBe('');

    const cards = Array.from(body?.querySelectorAll('.cols.even > label.opt') ?? []);
    expect(cards.map((c) => text(c.querySelector('.fw6.t-sm')))).toEqual(['Engagement', 'Committee']);
    expect(text(cards[0].querySelector('.t-xs.muted'))).toBe('Time-boxed client work');
    expect(cards[0].querySelector('span.tile.eng.sm svg')).not.toBeNull();
    expect(cards[1].querySelector('span.tile.com.sm')).not.toBeNull();
    expect(cards[1].querySelector<HTMLInputElement>('input[type="radio"][name="ns-t"]')?.checked).toBe(true);

    expect(text(body?.querySelector('label[for="ns-p"]'))).toBe('Inside');
    expect(Array.from(body?.querySelectorAll('select.select#ns-p option') ?? []).map((o) => text(o))).toEqual(['Top-level space']);

    const seats = Array.from(body?.querySelectorAll('.col label.row.t-sm') ?? []);
    expect(text(body?.querySelector('.col > .fw6.t-sm'))).toBe('Who starts with a seat?');
    expect(seats.map((l) => text(l))).toEqual(['Only people I add (Sealed)', 'Inherit everyone from parent space']);
    expect(seats[0].querySelector<HTMLInputElement>('input')?.checked).toBe(true);

    const foot = Array.from(dialog?.querySelectorAll('.dlg-foot button') ?? []) as HTMLButtonElement[];
    expect(foot.map((b) => [b.type, b.className, text(b)])).toEqual([
      ['submit', 'btn primary sm', 'Create space'],
      ['button', 'btn sm', 'Cancel'],
    ]);
  });

  it('chooses the first kind when it opens with none chosen, and reports a different pick', () => {
    const picked: string[] = [];
    const fixture = TestBed.createComponent(CollabNewSpaceDialogComponent);
    fixture.componentInstance.TypeSelected.subscribe((id) => picked.push(id));
    fixture.componentRef.setInput('Types', TYPES);
    fixture.detectChanges();
    expect(picked).toEqual([ENGAGEMENT_ID]);

    fixture.componentRef.setInput('SelectedTypeId', ENGAGEMENT_ID);
    fixture.detectChanges();
    const radios = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[name="ns-t"]');
    radios[0].dispatchEvent(new Event('change'));
    radios[1].dispatchEvent(new Event('change'));
    expect(picked).toEqual([ENGAGEMENT_ID, COMMITTEE_ID]);
  });

  it('submits a top-level space: trimmed name, chosen kind, no membership or parent fields', () => {
    const fixture = makeNewSpace({ SelectedTypeId: ENGAGEMENT_ID });
    const host = fixture.nativeElement as HTMLElement;
    const sent: NewSpaceSubmitPayload[] = [];
    fixture.componentInstance.SubmitRequested.subscribe((p) => sent.push(p));

    click(fixture, host.querySelector('[data-testid="new-space-create"]'));
    expect(sent).toEqual([]);

    type(fixture, host.querySelector<HTMLInputElement>('#ns-n'), '  Q4 carrier negotiations  ');
    click(fixture, host.querySelector('[data-testid="new-space-create"]'));
    expect(sent).toEqual([{ typeId: ENGAGEMENT_ID, name: 'Q4 carrier negotiations', description: '' }]);
  });

  it('under a parent the host chose, shows that parent and sends the seat choice', () => {
    const fixture = makeNewSpace({ SelectedTypeId: ENGAGEMENT_ID, ParentName: 'Northwind' });
    const host = fixture.nativeElement as HTMLElement;
    const sent: NewSpaceSubmitPayload[] = [];
    fixture.componentInstance.SubmitRequested.subscribe((p) => sent.push(p));
    expect(Array.from(host.querySelectorAll('#ns-p option')).map((o) => text(o))).toEqual(['Northwind']);

    type(fixture, host.querySelector<HTMLInputElement>('#ns-n'), 'Discovery');
    const inherit = host.querySelector<HTMLInputElement>('[data-testid="new-space-seat-inherit"]');
    if (inherit) inherit.checked = true;
    inherit?.dispatchEvent(new Event('change'));
    click(fixture, host.querySelector('[data-testid="new-space-create"]'));
    expect(sent).toEqual([{ typeId: ENGAGEMENT_ID, name: 'Discovery', description: '', inheritsMembership: true }]);
  });

  it('offers ParentOptions plus Top-level, reports a change, and sends the chosen parent', () => {
    const fixture = makeNewSpace({ SelectedTypeId: ENGAGEMENT_ID, ParentOptions: PARENTS, ParentId: ROOT_ID.toLowerCase() });
    const host = fixture.nativeElement as HTMLElement;
    const parents: (string | null)[] = [];
    const sent: NewSpaceSubmitPayload[] = [];
    fixture.componentInstance.ParentSelected.subscribe((p) => parents.push(p));
    fixture.componentInstance.SubmitRequested.subscribe((p) => sent.push(p));

    const select = host.querySelector<HTMLSelectElement>('#ns-p');
    expect(Array.from(select?.options ?? []).map((o) => o.text.trim())).toEqual(['Northwind', 'Northwind / Discovery', 'Top-level space']);
    expect(select?.selectedIndex).toBe(0);

    if (select) select.value = CHILD_ID;
    select?.dispatchEvent(new Event('change'));
    if (select) select.value = '';
    select?.dispatchEvent(new Event('change'));
    expect(parents).toEqual([CHILD_ID, null]);

    type(fixture, host.querySelector<HTMLInputElement>('#ns-n'), 'Board');
    click(fixture, host.querySelector('[data-testid="new-space-create"]'));
    expect(sent).toEqual([{ typeId: ENGAGEMENT_ID, name: 'Board', description: '', parentId: null }]);
  });

  it('places the projected details after the design fields and holds Create while they are incomplete', () => {
    const fixture = TestBed.createComponent(DetailsHost);
    fixture.detectChanges();
    const body = (fixture.nativeElement as HTMLElement).querySelector('.dlg-body');
    const last = body?.lastElementChild;
    expect(last?.getAttribute('data-testid')).toBe('new-space-details');
    expect(body?.children[3]?.className).toBe('col');
    expect(text(last?.querySelector('.fw6.t-sm'))).toBe('Engagement details');
    expect(text(last?.querySelector('.projected-details'))).toBe('Client and dates');
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="new-space-create"]')?.disabled).toBe(true);
  });

  it('shows the error, emits CancelRequested from Cancel and from dismissing the dialog', () => {
    const fixture = makeNewSpace({ SelectedTypeId: ENGAGEMENT_ID, ErrorMessage: 'A space with that name exists.' });
    const host = fixture.nativeElement as HTMLElement;
    let cancelled = 0;
    fixture.componentInstance.CancelRequested.subscribe(() => cancelled++);
    const error = host.querySelector('[data-testid="new-space-error"]');
    expect(error?.getAttribute('role')).toBe('alert');
    expect(text(error)).toBe('A space with that name exists.');

    click(fixture, host.querySelector('[data-testid="new-space-cancel"]'));
    expect(cancelled).toBe(1);
    click(fixture, host.querySelector('.dlg-head button[aria-label="Close"]'));
    expect(cancelled).toBe(2);
  });

  it('says so when there is no kind to start, and disables the form while submitting', () => {
    const empty = makeNewSpace({ Types: [] });
    expect(text((empty.nativeElement as HTMLElement).querySelector('[data-testid="new-space-no-types"]'))).toBe('There is no kind of space you can start.');
    TestBed.resetTestingModule();

    const busy = makeNewSpace({ SelectedTypeId: ENGAGEMENT_ID, IsSubmitting: true });
    const host = busy.nativeElement as HTMLElement;
    expect(host.querySelector<HTMLInputElement>('#ns-n')?.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('[data-testid="new-space-create"]')?.disabled).toBe(true);
  });
});
