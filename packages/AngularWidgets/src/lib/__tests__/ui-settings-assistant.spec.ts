// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Component } from '@angular/core';
import { TestBed, getTestBed, type ComponentFixture } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { CollabToastService } from '../toast.ts';
import { CollabSpaceSettingsComponent, type CollabSpaceIconTintEvent } from '../space-settings.component.ts';
import {
  CollabSpaceAssistantPanelComponent,
  type CollabAssistantMessage,
  type CollabAssistantScopeMode,
  type CollabAssistantSendEvent,
  type CollabAssistantSpaceOption,
} from '../space-assistant-panel.component.ts';
import type { SpaceSettingsModel } from '../types.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const SETTINGS: SpaceSettingsModel = {
  id: 'AA111111-1111-1111-1111-111111111111',
  name: 'Discovery',
  description: 'Supply-chain diagnostic.',
  spaceType: 'Engagement',
  spaceTypeId: 'BB222222-2222-2222-2222-222222222222',
  iconClass: 'fa-solid fa-briefcase',
  color: '',
  backgroundImageUrl: '',
  inheritsMembership: true,
  agentRetrieval: 'Included',
  status: 'Active',
};

const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

function settings(inputs: Partial<Record<keyof CollabSpaceSettingsComponent, unknown>> = {}): ComponentFixture<CollabSpaceSettingsComponent> {
  const fixture = TestBed.createComponent(CollabSpaceSettingsComponent);
  fixture.componentRef.setInput('Settings', SETTINGS);
  fixture.componentRef.setInput('ParentSpaceName', 'Northwind');
  fixture.componentRef.setInput('CanAdminister', true);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture;
}

function submitSettings(host: HTMLElement): void {
  host.querySelector<HTMLFormElement>('form[data-form="settings"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function pick(host: HTMLElement, selector: string): void {
  const input = host.querySelector<HTMLInputElement>(selector)!;
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('CollabSpaceSettingsComponent (design renderSettings)', () => {
  it("renders the design's two columns: Space details and the save / close card, then Who gets in and What the Assistant can use", () => {
    const host = settings().nativeElement as HTMLElement;
    const form = host.querySelector('main.main-pane > .container > form.cols.even[data-form="settings"]')!;
    expect(form).toBeTruthy();
    const [left, right] = Array.from(form.children);
    expect(Array.from(left.querySelectorAll(':scope > section h2.sec-title')).map(text)).toEqual(['Space details']);
    expect(left.querySelector('label[for="st-n"] + input.input#st-n')).toBeTruthy();
    expect((left.querySelector('#st-n') as HTMLInputElement).value).toBe('Discovery');
    expect(left.querySelector('textarea.textarea#st-d')).toBeTruthy();
    // The stored briefcase class shows the design's brief icon (its one polygon) on the type's tint
    expect(left.querySelector('.tile.eng.lg svg polygon')).toBeTruthy();
    expect(text(left.querySelector('[data-act="icon-picker"]'))).toBe('Change…');
    expect(Array.from(left.querySelectorAll('input[name="st-status"]')).map((i) => (i as HTMLInputElement).value)).toEqual(['Active', 'Paused']);
    const actions = left.querySelector('section.set-actions')!;
    expect(text(actions.querySelector('button[type="submit"].btn.primary'))).toBe('Save settings');
    expect(text(actions.querySelector('.set-danger .fw6'))).toBe('Close this space');
    expect(text(actions.querySelector('.set-danger button.btn.danger-outline'))).toBe('Close space…');
    expect(Array.from(right.querySelectorAll('h2.sec-title')).map(text)).toEqual(['Who gets in', 'What the Assistant can use', 'Email delivery']);
    expect(Array.from(right.querySelectorAll('label.opt .fw6')).map(text)).toEqual([
      'Everyone in Northwind',
      'Only people you add (Sealed)',
      'Answers here and in Northwind',
      'Answers here only',
      'Assistant is off for this space',
    ]);
    expect(host.querySelector('mj-alert, mjc-space-avatar-studio, details.advanced-appearance')).toBeNull();
  });

  it('offers no Who gets in and no "Answers here only" for a root space', () => {
    const host = settings({ IsRootSpace: true }).nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="settings-access-card"]')).toBeNull();
    expect(Array.from(host.querySelectorAll('[data-testid="settings-assistant-card"] label.opt .fw6')).map(text)).toEqual([
      'Answers in this space',
      'Assistant is off for this space',
    ]);
  });

  it('names how many client people inherit the seats only when the host says so', () => {
    const plain = settings().nativeElement as HTMLElement;
    expect(text(plain.querySelector('[data-testid="settings-access-card"] label.opt .t-sm'))).toBe('Inherits seats from Northwind.');
    TestBed.resetTestingModule();
    const named = settings({ ClientPeopleCount: 4, ClientLabel: 'Northwind Co.' }).nativeElement as HTMLElement;
    expect(text(named.querySelector('[data-testid="settings-access-card"] label.opt .t-sm'))).toBe('Inherits seats from Northwind, including 4 Northwind Co. people.');
  });

  it('saves the edited fields on Save settings', () => {
    const fixture = settings();
    const host = fixture.nativeElement as HTMLElement;
    const saved: SpaceSettingsModel[] = [];
    fixture.componentInstance.SaveSettingsRequested.subscribe((s) => saved.push(s));
    const name = host.querySelector<HTMLInputElement>('#st-n')!;
    name.value = 'Discovery phase 2';
    name.dispatchEvent(new Event('input'));
    pick(host, 'input[name="st-sg"][value="off"]');
    submitSettings(host);
    expect(saved.map((s) => [s.name, s.agentRetrieval])).toEqual([['Discovery phase 2', 'ExcludedEntirely']]);
  });

  it('confirms sealing before saving, and saves on Seal space', () => {
    const fixture = settings({ ClientPeopleCount: 3, ClientLabel: 'Northwind Co.' });
    const host = fixture.nativeElement as HTMLElement;
    const saved: SpaceSettingsModel[] = [];
    fixture.componentInstance.SaveSettingsRequested.subscribe((s) => saved.push(s));
    pick(host, 'input[name="st-acc"][value="sealed"]');
    submitSettings(host);
    fixture.detectChanges();
    expect(saved).toEqual([]);
    const dialog = host.querySelector('dialog')!;
    expect(text(dialog.querySelector('.dlg-head h2'))).toBe('Seal Discovery?');
    expect(text(dialog.querySelector('[data-testid="settings-access-dialog"] li strong'))).toBe('3 Northwind Co. people lose access');
    const seal = dialog.querySelector<HTMLButtonElement>('.dlg-foot button[type="submit"]')!;
    expect([text(seal), seal.classList.contains('primary')]).toEqual(['Seal space', true]);
    seal.click();
    fixture.detectChanges();
    expect(saved.map((s) => s.inheritsMembership)).toEqual([false]);
    expect(host.querySelector('dialog')).toBeNull();
  });

  it('asks the person to verify Shared items when opening a sealed space lets client people in', () => {
    const fixture = settings({
      Settings: { ...SETTINGS, inheritsMembership: false },
      ClientPeopleCount: 6,
      ClientLabel: 'Northwind Co.',
      ClientPeopleNames: ['Casey Morgan', 'Lena Ortiz', 'Sam Park', 'Ira Bell', 'Jo Kim', 'Ty Ruiz'],
    });
    const host = fixture.nativeElement as HTMLElement;
    pick(host, 'input[name="st-acc"][value="inherit"]');
    submitSettings(host);
    fixture.detectChanges();
    const dialog = host.querySelector('dialog')!;
    expect(text(dialog.querySelector('.dlg-head h2'))).toBe('Open Discovery to Northwind?');
    expect(text(dialog.querySelector('[data-testid="settings-access-dialog"] li'))).toBe(
      '6 Northwind Co. people gain access: Casey Morgan, Lena Ortiz, Sam Park, Ira Bell and 2 more.',
    );
    expect(dialog.querySelector<HTMLInputElement>('[data-testid="settings-access-confirm"]')?.required).toBe(true);
    expect(dialog.querySelector('.dlg-foot button[type="submit"]')?.classList.contains('shared-cta')).toBe(true);
  });

  it('opens the close confirmation and asks to close only once the person confirms', () => {
    const fixture = settings({ CloseConsequence: 'Closed: it becomes read-only for everyone.' });
    const host = fixture.nativeElement as HTMLElement;
    let closed = 0;
    fixture.componentInstance.CloseSpaceRequested.subscribe(() => closed++);
    host.querySelector<HTMLButtonElement>('[data-act="close-space"]')!.click();
    fixture.detectChanges();
    const dialog = host.querySelector('dialog')!;
    expect(text(dialog.querySelector('.dlg-head h2'))).toBe('Close Discovery?');
    expect(Array.from(dialog.querySelectorAll('[data-testid="settings-close-dialog"] li')).map(text)).toEqual([
      'Closed: it becomes read-only for everyone.',
      'Nobody can post, upload files, or change tasks.',
    ]);
    const submit = dialog.querySelector<HTMLButtonElement>('.dlg-foot button[type="submit"].btn.danger')!;
    submit.click();
    expect(closed).toBe(0);
    dialog.querySelector<HTMLInputElement>('[data-testid="settings-close-confirm"]')!.checked = true;
    submit.click();
    fixture.detectChanges();
    expect(closed).toBe(1);
  });

  it('pauses on Save settings when only the Status changed, without a settings save', () => {
    const fixture = settings();
    const host = fixture.nativeElement as HTMLElement;
    const events: string[] = [];
    fixture.componentInstance.SaveSettingsRequested.subscribe(() => events.push('save'));
    fixture.componentInstance.PauseSpaceRequested.subscribe(() => events.push('pause'));
    pick(host, 'input[name="st-status"][value="Paused"]');
    expect(events).toEqual([]);
    submitSettings(host);
    expect(events).toEqual(['pause']);
  });

  it('applies the icon picker: saves the icon class at once and emits the tint', () => {
    const fixture = settings();
    const host = fixture.nativeElement as HTMLElement;
    const saved: SpaceSettingsModel[] = [];
    const applied: CollabSpaceIconTintEvent[] = [];
    fixture.componentInstance.SaveSettingsRequested.subscribe((s) => saved.push(s));
    fixture.componentInstance.IconTintApplied.subscribe((e) => applied.push(e));
    host.querySelector<HTMLButtonElement>('[data-act="icon-picker"]')!.click();
    fixture.detectChanges();
    const dialog = host.querySelector('dialog')!;
    expect(text(dialog.querySelector('.dlg-head h2'))).toBe('Space icon & tint');
    expect(dialog.querySelectorAll('.pick-grid input[name="pic-ic"]').length).toBe(9);
    expect(dialog.querySelectorAll('.pick-grid input[name="pic-tl"]').length).toBe(5);
    expect(dialog.querySelector<HTMLInputElement>('input[name="pic-ic"][value="brief"]')?.checked).toBe(true);
    pick(dialog as HTMLElement, 'input[name="pic-ic"][value="gavel"]');
    pick(dialog as HTMLElement, 'input[name="pic-tl"][value="com"]');
    dialog.querySelector<HTMLButtonElement>('.dlg-foot button[type="submit"]')!.click();
    fixture.detectChanges();
    expect(applied).toEqual([{ Icon: 'gavel', IconClass: 'fa-solid fa-gavel', Tint: 'com' }]);
    expect(saved.map((s) => [s.name, s.iconClass])).toEqual([['Discovery', 'fa-solid fa-gavel']]);
    expect(host.querySelector('[data-testid="settings-tile"]')?.className).toContain('com');
  });

  it("shows the design's read-only states: closed, and allowed to close but not to configure", () => {
    const closed = settings({ CanEdit: false, CanChangeLifecycle: false, Settings: { ...SETTINGS, status: 'Closed', isTerminal: true } }).nativeElement as HTMLElement;
    expect(closed.querySelector('form')).toBeNull();
    expect(Array.from(closed.querySelectorAll('[data-testid="settings-readonly-card"] p')).map(text)).toEqual([
      'This space is closed.',
      'Everyone keeps read access. Closed spaces cannot be changed.',
    ]);
    expect(closed.querySelector('[data-act="close-space"]')).toBeNull();
    TestBed.resetTestingModule();
    const closeOnly = settings({ CanEdit: false, CanChangeLifecycle: true }).nativeElement as HTMLElement;
    expect(Array.from(closeOnly.querySelectorAll('[data-testid="settings-readonly-card"] p')).map(text)).toEqual([
      'You can close this space, but cannot edit its other settings.',
      'A space administrator manages configuration for Engagement spaces.',
    ]);
    expect(text(closeOnly.querySelector('section.card.pad.row [data-act="close-space"]'))).toBe('Close space…');
  });

  it('offers Reopen… on a paused space the person may reopen, and asks to reopen on confirm', () => {
    const fixture = settings({ CanEdit: false, CanChangeLifecycle: true, Settings: { ...SETTINGS, status: 'Paused', isReadOnly: true } });
    const host = fixture.nativeElement as HTMLElement;
    let reopened = 0;
    fixture.componentInstance.ReopenSpaceRequested.subscribe(() => reopened++);
    const button = host.querySelector<HTMLButtonElement>('[data-testid="settings-lifecycle-btn"]')!;
    expect(text(button)).toBe('Reopen…');
    button.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('dialog .dlg-foot button[type="submit"]')!.click();
    expect(reopened).toBe(1);
  });

  it('keeps agent retrieval read-only without Administer Spaces', () => {
    const host = settings({ CanAdminister: false }).nativeElement as HTMLElement;
    const radios = Array.from(host.querySelectorAll<HTMLInputElement>('input[name="st-sg"]'));
    expect(radios.every((r) => r.disabled)).toBe(true);
    expect(host.querySelector('#settings-retrieval-note')).toBeTruthy();
  });

  it('edits and validates per-space Email delivery provider and From address', () => {
    const fixture = settings({
      EmailProviderOptions: ['SendGrid', 'Microsoft Graph', 'Gmail'],
    });
    const host = fixture.nativeElement as HTMLElement;
    const saved: SpaceSettingsModel[] = [];
    fixture.componentInstance.SaveSettingsRequested.subscribe((s) => saved.push(s));

    const providerSelect = host.querySelector<HTMLSelectElement>('[data-testid="settings-email-provider"]')!;
    expect(Array.from(providerSelect.options).map((o) => o.textContent?.trim())).toEqual([
      'None (copyable invite link only)',
      'Gmail',
      'Microsoft Graph',
      'SendGrid',
    ]);
    expect(host.querySelector('[data-testid="settings-email-from"]')).toBeNull();

    providerSelect.value = 'SendGrid';
    providerSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="settings-email-from-hint"]')).toBeTruthy();

    // Invalid From address shows inline error and blocks save
    const fromInput = host.querySelector<HTMLInputElement>('[data-testid="settings-email-from"]')!;
    fromInput.value = 'not-an-email';
    fromInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="settings-email-error"]')).toBeTruthy();
    submitSettings(host);
    expect(saved).toEqual([]);

    // Valid From address clears error and emits on save
    fromInput.value = 'invites@northwind.example';
    fromInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="settings-email-error"]')).toBeNull();
    submitSettings(host);
    expect(saved.map((s) => [s.emailProviderName, s.emailFromAddress])).toEqual([['SendGrid', 'invites@northwind.example']]);

    // Switching back to None clears From address and hides the field
    providerSelect.value = '';
    providerSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="settings-email-from"]')).toBeNull();
    submitSettings(host);
    expect(saved[saved.length - 1]).toMatchObject({ emailProviderName: '', emailFromAddress: '' });
  });

  it('preserves a saved emailProviderName before and after EmailProviderOptions arrive asynchronously', () => {
    const fixture = settings({
      Settings: { ...SETTINGS, emailProviderName: 'SendGrid', emailFromAddress: 'invites@northwind.example' },
      EmailProviderOptions: [],
    });
    const host = fixture.nativeElement as HTMLElement;
    const providerSelect = host.querySelector<HTMLSelectElement>('[data-testid="settings-email-provider"]')!;
    expect(providerSelect.value).toBe('SendGrid');

    fixture.componentRef.setInput('EmailProviderOptions', ['Gmail', 'Microsoft Graph', 'SendGrid', 'Twilio']);
    fixture.detectChanges();
    expect(providerSelect.value).toBe('SendGrid');
    expect((host.querySelector<HTMLInputElement>('[data-testid="settings-email-from"]')!).value).toBe('invites@northwind.example');
  });
});

@Component({
  standalone: true,
  imports: [CollabSpaceSettingsComponent],
  template: `
    <mjc-space-settings [Settings]="settings" [HasDetails]="true" DetailsTitle="Board details" [DetailsEditable]="true" [DetailsDirty]="true">
      <div mjcSettingsDetails id="projected-details">Term</div>
      <section mjcSettingsAfterActions id="projected-given" class="card">Given</section>
    </mjc-space-settings>
  `,
})
class SlotHost {
  public settings = SETTINGS;
}

describe('CollabSpaceSettingsComponent slots', () => {
  it("places the subtype details after Space details and the host's card at the end of the left column", () => {
    const fixture = TestBed.createComponent(SlotHost);
    fixture.detectChanges();
    const left = (fixture.nativeElement as HTMLElement).querySelector('form.cols.even > div')!;
    const order = Array.from(left.children).map((c) => c.getAttribute('data-testid') ?? c.id);
    expect(order).toEqual(['settings-details-card', 'settings-subtype-details', 'settings-action-bar', 'projected-given']);
    expect(left.querySelector('[data-testid="settings-subtype-details"] #projected-details')).toBeTruthy();
    expect(text(left.querySelector('[data-testid="settings-subtype-details"] h2'))).toBe('Board details');
  });
});

// ---------------------------------------------------------------------------------------------------------------------------

const OPTIONS: readonly CollabAssistantSpaceOption[] = Array.from({ length: 9 }, (_, i) => ({
  Id: `CC00000${i}-0000-0000-0000-000000000000`,
  Name: `Space ${i}`,
  Subtitle: i % 2 ? 'Northwind' : 'Engagement',
  TypeName: 'Engagement',
}));

const MESSAGES: readonly CollabAssistantMessage[] = [
  { Id: 'm1', Role: 'user', Text: 'What still blocks Thursday?', Timestamp: '9:15 AM' },
  {
    Id: 'm2',
    Role: 'assistant',
    Text: 'Two items block it.',
    Timestamp: '9:15 AM',
    Sources: [
      { Id: 'r1', Title: 'Readout draft v4.pdf', Band: 'Shared' },
      { Id: 'r2', Title: 'Staffing plan.xlsx', Band: 'Team' },
    ],
  },
  { Id: 'm3', Role: 'assistant', Text: 'Here is my plan before reading the files:', PlanSteps: [{ Id: 's1', Title: 'Search Shared files' }, { Id: 's2', Title: 'Summarize' }] },
];

function panel(inputs: Partial<Record<keyof CollabSpaceAssistantPanelComponent, unknown>> = {}): ComponentFixture<CollabSpaceAssistantPanelComponent> {
  const fixture = TestBed.createComponent(CollabSpaceAssistantPanelComponent);
  fixture.componentRef.setInput('SpaceName', 'Discovery');
  fixture.componentRef.setInput('ClientLabel', 'Northwind');
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture;
}

describe('CollabSpaceAssistantPanelComponent (design renderAssistantInner)', () => {
  it('renders the side panel with the head: assistant mark, Only you, and a close button', () => {
    const fixture = panel();
    const host = fixture.nativeElement as HTMLElement;
    const aside = host.querySelector('aside.assistant-panel')!;
    expect(aside.getAttribute('aria-label')).toBe('Space Assistant, private to you');
    const head = aside.firstElementChild!;
    expect(head.classList.contains('assistant-head')).toBe(true);
    expect(head.querySelector('.ai-av.sm mjc-icon')).toBeTruthy();
    expect(text(head.querySelector('.fw7.grow'))).toBe('Space Assistant');
    expect(text(head.querySelector('.only-you'))).toBe('Only you');
    expect(head.querySelector('.chip.shared')).toBeNull();
    let closed = 0;
    fixture.componentInstance.CloseRequested.subscribe(() => closed++);
    head.querySelector<HTMLButtonElement>('button.icon-btn[aria-label="Close Space Assistant"]')!.click();
    expect(closed).toBe(1);
  });

  it('renders nothing while closed', () => {
    const host = panel({ Open: false }).nativeElement as HTMLElement;
    expect(host.querySelector('aside, main')).toBeNull();
  });

  it('is a full view with no close button on a phone-sized surface', () => {
    @Component({ standalone: true, imports: [CollabSpaceAssistantPanelComponent], template: `<div class="mjc-ui"><mjc-space-assistant-panel SpaceName="Discovery" /></div>` })
    class PhoneHost {}
    const fixture = TestBed.createComponent(PhoneHost);
    const surface = (fixture.nativeElement as HTMLElement).querySelector('.mjc-ui')!;
    Object.defineProperty(surface, 'clientWidth', { value: 390 });
    fixture.detectChanges();
    expect(surface.querySelector('aside')).toBeNull();
    const main = surface.querySelector('main.main-pane.flush')!;
    expect(main.querySelector('.assistant-head')).toBeTruthy();
    expect(main.querySelector('button.icon-btn')).toBeNull();
  });

  it('asks which space to look in when opened from Home, offering at most seven, and emits the choice', () => {
    const fixture = panel({ OpenedFromHome: true, SpaceOptions: OPTIONS });
    const host = fixture.nativeElement as HTMLElement;
    const picker = host.querySelector('.assistant-body')!;
    expect(text(picker.querySelector('.fw7'))).toBe('Which space should the Assistant look in?');
    const picks = Array.from(picker.querySelectorAll<HTMLButtonElement>('button.rail-item[data-act="ai-pick-space"]'));
    expect(picks.length).toBe(7);
    expect(picks[1].querySelector('.rail-l .tile.eng.sm')).toBeTruthy();
    expect(text(picks[1].querySelector('.t-xs.muted'))).toBe('Northwind');
    expect(host.querySelector('form.composer-card')).toBeNull();
    const chosen: CollabAssistantSpaceOption[] = [];
    fixture.componentInstance.SpaceSelected.subscribe((o) => chosen.push(o));
    picks[2].click();
    fixture.detectChanges();
    expect(chosen.map((o) => o.Name)).toEqual(['Space 2']);
    expect(host.querySelector('form.composer-card')).toBeTruthy();
    expect(text(host.querySelector('.ai-sum-v'))).toContain('Space 2');
  });

  it('summarizes what it uses and opens the controls with Change / Done', () => {
    const fixture = panel({ SubSpaceCount: 3, PlanFirst: true });
    const host = fixture.nativeElement as HTMLElement;
    const sum = host.querySelector<HTMLButtonElement>('button.ai-sum[data-act="ai-settings"]')!;
    expect(Array.from(sum.children).map(text)).toEqual(['Using', 'Discovery · Team + Shared · Plan first', 'Change']);
    expect(host.querySelector('#ai-ctrl')?.hasAttribute('hidden')).toBe(true);
    sum.click();
    fixture.detectChanges();
    expect(sum.getAttribute('aria-expanded')).toBe('true');
    expect(text(sum.querySelector('.ai-sum-go'))).toBe('Done');
    expect(host.querySelector('#ai-ctrl')?.hasAttribute('hidden')).toBe(false);
    expect(Array.from(host.querySelectorAll('#ai-scope option')).map(text)).toEqual(['Discovery only', 'Discovery & 3 sub-spaces']);
    expect(Array.from(host.querySelectorAll('.seg .seg-btn')).map(text)).toEqual(['Team + Shared', 'Northwind only']);
    expect(text(host.querySelector('#ai-plan')?.closest('label'))).toBe('Plan first (confirm steps before answering)');
  });

  it('emits scope, sources and Plan first changes, shows the excluded sub-spaces note, and marks Client-safe', () => {
    const fixture = panel({ SubSpaceCount: 2, ExcludedSubSpaceNames: ['Executive Comp'] });
    const host = fixture.nativeElement as HTMLElement;
    const scopes: CollabAssistantScopeMode[] = [];
    const safe: boolean[] = [];
    const plan: boolean[] = [];
    fixture.componentInstance.ScopeModeChanged.subscribe((m) => scopes.push(m));
    fixture.componentInstance.ClientSafeModeChanged.subscribe((v) => safe.push(v));
    fixture.componentInstance.PlanFirstChanged.subscribe((v) => plan.push(v));
    expect(host.querySelector('[data-testid="ap-excluded-subspaces-notice"]')).toBeNull();
    const select = host.querySelector<HTMLSelectElement>('#ai-scope')!;
    select.value = 'sub-spaces';
    select.dispatchEvent(new Event('change'));
    host.querySelector<HTMLButtonElement>('.seg-btn[data-id="shared"]')!.click();
    pick(host, '#ai-plan');
    fixture.detectChanges();
    expect([scopes, safe, plan]).toEqual([['sub-spaces'], [true], [true]]);
    expect(text(host.querySelector('[data-testid="ap-excluded-subspaces-notice"]'))).toBe('Executive Comp is excluded by its space settings.');
    expect(text(host.querySelector('.assistant-head .chip.shared'))).toBe('Client-safe');
    expect(text(host.querySelector('.ai-sum-v'))).toBe('Discovery & 2 sub-spaces · Northwind only · Plan first');
  });

  it('gives a client viewer no staff controls, a plain summary and no Team receipts', () => {
    const host = panel({ IsStaff: false, SubSpaceCount: 0, Messages: MESSAGES }).nativeElement as HTMLElement;
    expect(host.querySelector('button.ai-sum')).toBeNull();
    expect(text(host.querySelector('div.ai-sum .ai-sum-v'))).toBe('Discovery · Files shared with you');
    expect(host.querySelector('.seg, #ai-plan')).toBeNull();
    expect(text(host.querySelector('[data-testid="ap-receipts-summary-m2"] > span'))).toBe('Used 1 source');
    expect(host.querySelectorAll('[data-testid="ap-receipts-m2"] .receipt-item').length).toBe(1);
    expect(host.querySelector('[data-testid="ap-plan-m3"]')).toBeNull();
  });

  it("renders the log with the design's message rows, receipts and plan buttons", () => {
    const fixture = panel({ Messages: MESSAGES, StaffOrgName: 'Meridian' });
    const host = fixture.nativeElement as HTMLElement;
    const rows = Array.from(host.querySelectorAll('#ai-log > .ai-msg'));
    expect(rows.map((r) => r.className.replace('ai-msg', '').trim())).toEqual(['me', 'bot', 'bot']);
    expect(Array.from(rows[0].querySelectorAll('.ai-msg-who > span')).map(text)).toEqual(['You', '9:15 AM']);
    expect(rows[0].querySelector('.ai-msg-who .sr-only')).toBeTruthy();
    expect(Array.from(rows[1].querySelectorAll('.ai-msg-who > span')).map(text)).toEqual(['', 'Space Assistant', '9:15 AM']);
    expect(text(rows[1].querySelector('.receipt-box summary > span'))).toBe('Used 1 Shared, 1 Team sources');
    const items = Array.from(rows[1].querySelectorAll('.receipt-item'));
    expect(items.map((i) => text(i.querySelector('.ftype')))).toEqual(['PDF', 'XLS']);
    expect(items[1].querySelector('[title="Meridian team only"]')).toBeTruthy();
    expect(items[0].querySelector('[title]')).toBeNull();
    expect(Array.from(rows[2].querySelectorAll('ol li')).map(text)).toEqual(['Search Shared files', 'Summarize']);

    const approved: string[] = [];
    const adjusted: string[] = [];
    const opened: string[] = [];
    fixture.componentInstance.PlanApproved.subscribe((id) => approved.push(id));
    fixture.componentInstance.PlanAdjusted.subscribe((id) => adjusted.push(id));
    fixture.componentInstance.SourceClicked.subscribe((s) => opened.push(s.Id));
    rows[2].querySelector<HTMLButtonElement>('[data-act="ai-plan-go"]')!.click();
    rows[2].querySelector<HTMLButtonElement>('[data-act="ai-plan-edit"]')!.click();
    (items[0] as HTMLButtonElement).click();
    expect([approved, adjusted, opened]).toEqual([['m3'], ['m3'], ['r1']]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Tell the assistant how to adjust the plan');

    fixture.componentRef.setInput('Messages', [MESSAGES[0], MESSAGES[1], { ...MESSAGES[2], PlanStatus: 'approved' }]);
    fixture.detectChanges();
    const plan = host.querySelectorAll('#ai-log > .ai-msg')[2];
    expect(plan.querySelector('[data-act="ai-plan-go"]')).toBeNull();
    expect(text(plan.querySelector('p.t-xs.muted'))).toBe('Approved');
  });

  it('says what to ask when there are no messages, and sends what is typed', () => {
    const fixture = panel({ SelectedSpaceId: 'AA111111-1111-1111-1111-111111111111' });
    const host = fixture.nativeElement as HTMLElement;
    expect(text(host.querySelector('#ai-log'))).toBe('Ask privately about anything in Discovery. Answers show every file they cite.');
    const input = host.querySelector<HTMLInputElement>('form.composer-card #ai-input.composer-ta')!;
    expect(input.placeholder).toBe('Ask privately about Discovery…');
    const sent: CollabAssistantSendEvent[] = [];
    fixture.componentInstance.MessageSent.subscribe((e) => sent.push(e));
    const send = host.querySelector<HTMLButtonElement>('form.composer-card button[type="submit"].btn.primary.sm')!;
    send.click();
    expect(sent).toEqual([]);
    input.value = '  What is late?  ';
    input.dispatchEvent(new Event('input'));
    send.click();
    fixture.detectChanges();
    expect(sent).toEqual([{ Text: 'What is late?', SpaceId: 'AA111111-1111-1111-1111-111111111111', ScopeMode: 'this-space', ClientSafeMode: false, PlanFirst: false }]);
    expect(input.value).toBe('');
  });

  it('shows why the assistant is off and does not send', () => {
    const fixture = panel({ DisabledReason: 'The assistant is off for this space.' });
    const host = fixture.nativeElement as HTMLElement;
    expect(text(host.querySelector('[data-testid="ap-disabled-banner"]'))).toBe('The assistant is off for this space.');
    expect(host.querySelector<HTMLInputElement>('#ai-input')!.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('form.composer-card button[type="submit"]')!.disabled).toBe(true);
  });
});
