// @vitest-environment jsdom
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { lockoutMessage } from '@mj-biz-apps/collaboration-core';
import { CollaborationNoAccessComponent } from './no-access.component.ts';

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

describe('CollaborationNoAccessComponent (UI primitives adoption)', () => {
  it('renders <mj-surface>, <mj-card>, <mj-icon>, <mj-badge>, and FA6 Free Solid lock icon with default empty seats', async () => {
    const fixture = TestBed.createComponent(CollaborationNoAccessComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const surface = host.querySelector('mj-surface.no-access-surface');
    const card = host.querySelector('mj-card.no-access-card');
    expect(surface).not.toBeNull();
    expect(surface?.classList.contains('mj-surface-sunken')).toBe(true);
    expect(card).not.toBeNull();
    expect(card?.classList.contains('mj-card-elevated')).toBe(true);
    expect(card?.querySelector('[mjCardHeader]')).not.toBeNull();
    expect(card?.querySelector('[mjCardBody]')).not.toBeNull();
    expect(card?.querySelector('[mjCardFooter]')).toBeNull();

    const headerLeading = card?.querySelector('.no-access-header-leading');
    expect(headerLeading?.querySelectorAll('mj-icon, i')).toHaveLength(1);
    expect(headerLeading?.textContent).toContain('Space Membership');

    const faLock = host.querySelector('mj-empty-state i.fa-solid.fa-lock');
    expect(faLock).not.toBeNull();

    const icon = host.querySelector('mj-icon[data-icon-name="alert-triangle"]');
    expect(icon).not.toBeNull();
    expect(icon?.getAttribute('role')).toBe('img');
    expect(icon?.getAttribute('aria-label')).toBe('Restricted access notice');

    const badge = host.querySelector('mj-badge');
    expect(badge).not.toBeNull();
    expect(badge?.classList.contains('mj-badge-pill')).toBe(true);
    expect(badge?.getAttribute('aria-label')).toBe('Access Restricted');
    expect(badge?.textContent?.trim()).toContain('Restricted');

    expect(host.textContent).toContain('Access Restricted');
    expect(host.textContent).toContain(lockoutMessage([]));
  });

  it('renders seat verification footer, <mj-badge>, and pending-invite guidance when Seats are provided', async () => {
    const seats = [
      { spaceName: 'Audit Committee', status: 'Pending' },
      { spaceName: 'Deal Room', status: 'Removed' },
    ];
    const fixture = TestBed.createComponent(CollaborationNoAccessComponent);
    fixture.componentRef.setInput('Seats', seats);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const footer = host.querySelector('[mjCardFooter]');
    expect(footer).not.toBeNull();
    expect(footer?.querySelector('i.fa-solid.fa-users')).not.toBeNull();
    expect(footer?.textContent).toContain('2 seat records checked');
    expect(footer?.querySelector('mj-badge')?.textContent?.trim()).toBe('Seat verification');
    expect(host.textContent).toContain(lockoutMessage(seats));
  });

  it('uses singular seat record grammar for a single seat and respects CustomMessage', async () => {
    const fixture = TestBed.createComponent(CollaborationNoAccessComponent);
    fixture.componentRef.setInput('Seats', [{ spaceName: 'Board', status: 'Pending' }]);
    fixture.componentRef.setInput('CustomMessage', 'Contact your space administrator for membership.');
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[mjCardFooter]')?.textContent).toContain('1 seat record checked');
    expect(host.textContent).toContain('Contact your space administrator for membership.');
  });

  it('uses semantic --mj-* tokens exclusively without raw hex/rgb/hsl color literals', () => {
    const source = readFileSync(resolve(here, 'no-access.component.ts'), 'utf8');
    expect(source.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
    expect(source).toContain("from '@memberjunction/ui-primitives-core/angular'");
    expect(source).toContain('ChangeDetectionStrategy.OnPush');
  });
});
