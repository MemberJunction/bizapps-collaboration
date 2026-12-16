// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabDec11BriefComponent,
  type CollabDec11AgreedOutcome,
  type CollabDec11KeyContact,
  type CollabDec11KeyRole,
  type CollabDec11KeyRoleAssignment,
  type CollabDec11OutcomeCheckinEvent,
  type CollabDec11OutcomeSaveEvent,
  type CollabDec11PinnedFile,
} from '../dec11-brief.component.ts';
import { CollabToastService } from '../toast.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // jsdom has no modal dialog API; the shared dialog shell needs showModal / close.
  const proto = HTMLDialogElement.prototype;
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute('open', '');
    };
  }
  if (typeof proto.close !== 'function') {
    proto.close = function (this: HTMLDialogElement): void {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const ADA: CollabDec11KeyContact = { id: 'P-ADA', name: 'Ada Lovell', initials: 'AL', role: 'Owner', org: 'Staff', isExternal: false, email: 'ada@staff.example', phone: '555-0101', contactHidden: false };
const SAM: CollabDec11KeyContact = { id: 'P-SAM', name: 'Sam Okafor', initials: 'SO', role: 'Member', org: 'Staff', isExternal: false, email: 'sam@staff.example', phone: null, contactHidden: false };
const CASEY: CollabDec11KeyContact = { id: 'P-CASEY', name: 'Casey Morgan', initials: 'CM', role: 'Client', org: 'Client Co', isExternal: true, email: 'casey.secret@client.example', phone: '555-0199', contactHidden: true };

const OUTCOMES: CollabDec11AgreedOutcome[] = [
  { id: 'o1', title: 'Cut holding cost', status: 'On track', kind: 'metric', ownerId: 'P-ADA', ownerName: 'Ada Lovell', metric: 'Modeled cut', unit: '%', base: 0, target: 10, current: 10,
    checkins: [{ id: 'c1', whenLabel: 'Today', by: 'Priya Shah', value: 10, status: 'On track', note: 'Model confirmed.' }],
    evidence: [{ id: 'f1', title: 'Model.xlsx', kind: 'xls', folder: 'Data', meta: 'Priya · today' }] },
  { id: 'o2', title: 'Carrier scorecard', status: 'At risk', kind: 'metric', metric: 'Carriers signed', unit: '', base: 0, target: 6, current: 4 },
  { id: 'o3', title: 'Roadmap sign-off', status: 'Not started', kind: 'milestone', due: 'Oct 9', done: false },
  { id: 'o4', title: 'Process map', status: 'Achieved', kind: 'milestone', due: 'Sep 18', done: true },
  { id: 'o5', title: 'Data extracts', status: 'On track', kind: 'tasks',
    tasks: [
      { id: 't1', title: 'Q1 extract', done: true, band: 'Shared' },
      { id: 't2', title: 'Q2 extract', done: false, band: 'Shared' },
      { id: 't3', title: 'Internal prep', done: true, band: 'Team' },
    ] },
];

const KEY_ROLES: CollabDec11KeyRole[] = [
  { id: 'ad', label: 'Account Director', isClientRole: false, person: ADA },
  { id: 'ta', label: 'Technical Architect', isClientRole: false, person: null },
  { id: 'poc', label: 'Client Key POC', isClientRole: true, person: CASEY },
];

type BriefInputs = Partial<CollabDec11BriefComponent>;

function render(inputs: BriefInputs): { fixture: ComponentFixture<CollabDec11BriefComponent>; el: HTMLElement } {
  TestBed.configureTestingModule({ imports: [CollabDec11BriefComponent] });
  const fixture = TestBed.createComponent(CollabDec11BriefComponent);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const staffInputs: BriefInputs = {
  Summary: 'Discovery for the client.',
  ProgressLabel: '3 of 8 tasks completed',
  ProgressPct: 38,
  ProgressNext: 'Upload Q2 extract',
  ShowStaffControls: true,
  StaffCount: 2,
  ExternalCount: 1,
  ExternalOrgLabel: 'Client Co',
  StaffOrgName: 'Meridian',
  SpaceName: 'Discovery',
  ViewerName: 'Ada Lovell',
  People: [ADA, SAM, CASEY],
  HasOutcomes: true,
  AgreedOutcomes: OUTCOMES,
  KeyRoles: KEY_ROLES,
};

function q(el: HTMLElement, testId: string): HTMLElement | null {
  return el.querySelector(`[data-testid="${testId}"]`);
}

function click(fixture: ComponentFixture<CollabDec11BriefComponent>, target: Element | null): void {
  expect(target).not.toBeNull();
  (target as HTMLElement).click();
  fixture.detectChanges();
}

function setValue(fixture: ComponentFixture<CollabDec11BriefComponent>, selector: string, value: string): void {
  const field = document.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
  expect(field).not.toBeNull();
  if (field) {
    field.value = value;
    field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input'));
  }
  fixture.detectChanges();
}

describe('CollabDec11BriefComponent (design layout)', () => {
  it('renders the summary card, progress, outcomes, columns and People with the design classes', () => {
    const { el } = render({
      ...staffInputs,
      SinceItems: [
        { id: 's1', kind: 'doc', label: 'Findings memo' },
        { id: 's2', kind: 'chat', label: 'New in General' },
        { id: 's3', kind: 'seat', label: 'Jordan awaiting seat' },
        { id: 's4', kind: 'doc', label: 'Fourth item' },
      ],
      SinceTimestampLabel: 'Yesterday · 5:00 PM',
      MainChat: { id: 'c1', title: 'General', lastAuthor: 'Casey', lastText: 'Hello', unread: true },
      TotalChatCount: 3,
      PinnedFiles: [{ id: 'f1', title: 'Plan.pdf', kind: 'pdf', folder: 'Deliverables', meta: 'Ada · today', flagCount: 2 }],
      RecentActivity: [{ id: 'a1', kind: 'doc', who: 'Sam', text: 'uploaded Plan.pdf', timeLabel: 'Today' }],
    });

    expect(el.querySelector('main.main-pane > div.container')).not.toBeNull();
    expect(q(el, 'brief-summary-card')?.classList.contains('card')).toBe(true);
    expect(q(el, 'brief-summary-text')?.textContent).toContain('Discovery for the client.');
    expect(q(el, 'brief-progress-row')?.textContent).toContain('3 of 8 tasks completed');
    expect(q(el, 'brief-progress-row')?.textContent).toContain('Upload Q2 extract');

    const outcomes = q(el, 'brief-outcomes-section');
    expect(outcomes?.querySelector('.sec-title')?.textContent).toContain('Agreed outcomes (5)');
    expect(q(el, 'brief-outcomes-tally')?.textContent?.trim()).toBe('1 at risk · 2 on track · 1 not started · 1 achieved');

    // Sorted At risk first; four shown, then the "more" row.
    const rows = Array.from(outcomes?.querySelectorAll('ul.card.list > li > button.row-main[title="Open outcome"]') ?? []);
    expect(rows.map((r) => r.getAttribute('data-testid'))).toEqual(['brief-outcome-o2', 'brief-outcome-o1', 'brief-outcome-o5', 'brief-outcome-o3']);
    expect(q(el, 'brief-outcomes-more')?.textContent?.trim()).toBe('1 more outcome, all achieved');
    expect(q(el, 'brief-outcomes-all-btn')?.textContent?.trim()).toBe('View all 5');
    const atRisk = q(el, 'brief-outcome-o2');
    expect(atRisk?.querySelector('.chip.warn')?.textContent?.trim()).toBe('At risk');
    expect(atRisk?.querySelector('.o-bar.warn.hide-narrow')).not.toBeNull();
    expect(atRisk?.textContent).toContain('4 · target 6');
    expect(q(el, 'brief-outcome-pct-o1')?.textContent?.trim()).toBe('100%');
    // Tasks outcome counts only Shared tasks in a mixed space: 1 of 2.
    expect(q(el, 'brief-outcome-o5')?.textContent).toContain('1 of 2 tasks done');

    // Since bar holds three pills.
    expect(el.querySelectorAll('.since-bar .since-pill').length).toBe(3);
    expect(q(el, 'brief-since-ts')?.textContent).toContain('Yesterday · 5:00 PM');

    expect(el.querySelector('.cols > .brief-main')).not.toBeNull();
    expect(el.querySelector('.cols > .brief-side')).not.toBeNull();
    expect(q(el, 'brief-all-chat-btn')?.textContent?.trim()).toBe('All 3');
    expect(q(el, 'brief-chat-unread')?.classList.contains('brand')).toBe(true);
    expect(q(el, 'brief-pinned-section')?.querySelector('.sec-title')?.textContent).toContain('Pinned by you (1)');
    expect(q(el, 'brief-pinned-f1')?.querySelector('.ftype.ft-pdf')?.textContent).toBe('PDF');
    expect(q(el, 'brief-pinned-flags-f1')?.textContent?.trim()).toBe('2 flags');

    const people = q(el, 'brief-people-section');
    expect(people?.querySelector('.sec-title')?.textContent).toContain('People (3)');
    const avatars = Array.from(q(el, 'brief-people-avatars')?.querySelectorAll('.av.md') ?? []);
    expect(avatars.map((a) => a.textContent?.trim())).toEqual(['AL', 'SO', 'CM']);
    expect(avatars[2].classList.contains('ext')).toBe(true);
    expect(q(el, 'brief-people-footer')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 Your team (Meridian) · 1 Outside (Client Co)');
    // No leftover Font Awesome or MJ button markup.
    expect(el.querySelector('i.fa-solid, i.fa-regular, [mjButton]')).toBeNull();
  });

  it('moves Needs you above the outcomes and drops the emptied left column, unless the host projects cards', () => {
    const needs = [{ id: 'n1', kind: 'seat' as const, label: 'Jordan is waiting for a seat', sub: 'Analyst', actionLabel: 'Review seat' }];
    const { el } = render({ ...staffInputs, NeedsYouItems: needs });
    const container = el.querySelector('.container') as HTMLElement;
    const topLevel = Array.from(container.children).map((c) => c.getAttribute('data-testid'));
    expect(topLevel.indexOf('brief-needs-section')).toBeLessThan(topLevel.indexOf('brief-outcomes-section'));
    expect(q(el, 'brief-needs-section')?.classList.contains('needs-top')).toBe(true);
    expect(q(el, 'brief-needs-count')?.textContent).toContain('Needs you (1)');
    expect(q(el, 'brief-needs-action-n1')?.classList.contains('primary')).toBe(true);
    expect(q(el, 'brief-main')).toBeNull();
    expect(q(el, 'brief-cols')?.style.gridTemplateColumns).toBe('minmax(0, 1fr)');

    TestBed.resetTestingModule();
    const withCards = render({ ...staffInputs, NeedsYouItems: needs, HasCustomCards: true });
    expect(q(withCards.el, 'brief-main')).not.toBeNull();
    expect(q(withCards.el, 'brief-cols')?.style.gridTemplateColumns).toBe('');
  });

  it('keeps Needs you in the left column when there are no outcomes', () => {
    const { el } = render({
      ...staffInputs,
      HasOutcomes: false,
      AgreedOutcomes: [],
      NeedsYouItems: [{ id: 'n1', kind: 'task', label: 'Upload Q2', sub: 'Your task · due today', actionLabel: 'Open' }],
    });
    expect(q(el, 'brief-outcomes-section')).toBeNull();
    expect(el.querySelector('.brief-main [data-testid="brief-needs-section"]')).not.toBeNull();
    expect(q(el, 'brief-needs-section')?.classList.contains('needs-top')).toBe(false);
  });

  it('shows the outcomes empty state with Add outcome to an editor, and nothing to a client', () => {
    const editor = render({ ...staffInputs, AgreedOutcomes: [] });
    expect(q(editor.el, 'brief-outcomes-empty')?.textContent).toContain('No outcomes agreed yet.');
    expect(q(editor.el, 'brief-outcomes-add-btn')).not.toBeNull();

    TestBed.resetTestingModule();
    const readOnly = render({ ...staffInputs, IsReadOnly: true });
    expect(q(readOnly.el, 'brief-outcomes-add-btn')).toBeNull();
    expect(q(readOnly.el, 'brief-key-roles-edit')).toBeNull();

    TestBed.resetTestingModule();
    const client = render({ ...staffInputs, ShowStaffControls: false, AgreedOutcomes: [] });
    expect(q(client.el, 'brief-outcomes-section')).toBeNull();
  });

  it('still renders the earlier Outcomes input as outcome rows when AgreedOutcomes is not given', () => {
    const { el } = render({
      ShowStaffControls: false,
      Outcomes: [
        { id: 'p1', title: 'Shared priority', pct: 40, tone: 'warn', detail: '2/5 tasks complete', target: 'Oct 9', band: 'Shared' },
        { id: 'p2', title: 'Team priority', pct: 90, tone: 'ok', detail: '9/10 tasks complete', band: 'Team' },
      ],
    });
    expect(q(el, 'brief-outcome-p1')?.textContent).toContain('2/5 tasks complete · Due Oct 9');
    expect(q(el, 'brief-outcome-p1')?.querySelector('.chip')).toBeNull();
    expect(q(el, 'brief-outcome-p2')).toBeNull();
  });

  it('strips Team-band items and staff-only controls for a client viewer', () => {
    const { el } = render({
      ...staffInputs,
      ShowStaffControls: false,
      MainChat: { id: 'c1', title: 'Team room', band: 'Team' },
      PinnedFiles: [
        { id: 'f1', title: 'Team notes.docx', kind: 'doc', folder: 'Notes', meta: 'Ada', band: 'Team' },
        { id: 'f2', title: 'Shared plan.pdf', kind: 'pdf', folder: 'Deliverables', meta: 'Ada', band: 'Shared', flagCount: 2 },
      ],
    });
    expect(q(el, 'brief-chat-section')).toBeNull();
    expect(q(el, 'brief-pinned-f1')).toBeNull();
    expect(q(el, 'brief-pinned-f2')).not.toBeNull();
    expect(q(el, 'brief-pinned-flags-f2')).toBeNull();
    expect(q(el, 'brief-outcomes-add-btn')).toBeNull();
    expect(q(el, 'brief-key-roles-edit')).toBeNull();
    expect(q(el, 'brief-key-contact-ta')).toBeNull();
    expect(el.querySelector('.av.ext')).toBeNull();
    expect(q(el, 'brief-people-footer')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('1 Your team (Client Co) · 2 Meridian');
  });

  it('locks Team items for staff in a mixed space only', () => {
    const mixed = render({ ...staffInputs, MainChat: { id: 'c1', title: 'Team room', band: 'Team' } });
    expect(q(mixed.el, 'brief-main-chat-btn')?.querySelector('[title="Meridian team only"]')).not.toBeNull();

    TestBed.resetTestingModule();
    const internal = render({ ...staffInputs, ExternalCount: 0, MainChat: { id: 'c1', title: 'Team room', band: 'Team' } });
    expect(q(internal.el, 'brief-main-chat-btn')?.querySelector('[title="Meridian team only"]')).toBeNull();
    expect(q(internal.el, 'brief-people-footer')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 Meridian staff · Sealed');
  });

  it('never renders a hidden email or phone in Key contacts', () => {
    const { el } = render(staffInputs);
    expect(q(el, 'brief-key-contacts-section')?.querySelector('.sec-title')?.textContent).toContain('Key contacts');
    expect(q(el, 'brief-key-contact-email-ad')?.getAttribute('href')).toBe('mailto:ada@staff.example');
    expect(q(el, 'brief-key-contact-phone-ad')?.getAttribute('href')).toBe('tel:555-0101');
    expect(q(el, 'brief-key-contact-email-poc')).toBeNull();
    expect(q(el, 'brief-key-contact-phone-poc')).toBeNull();
    expect(el.innerHTML).not.toContain('casey.secret@client.example');
    expect(el.innerHTML).not.toContain('555-0199');
    expect(q(el, 'brief-key-contact-ta')?.textContent).toContain('Not assigned');
    expect(q(el, 'brief-key-contact-poc')?.querySelector('.av.ext')).not.toBeNull();
  });

  it('shows the welcome card on a first visit and hides history until it is dismissed', () => {
    const { fixture, el } = render({
      ...staffInputs,
      ShowStaffControls: false,
      IsFresh: true,
      SinceItems: [{ id: 's1', kind: 'doc', label: 'Memo' }],
      RecentActivity: [{ id: 'a1', kind: 'doc', who: 'Sam', text: 'uploaded', timeLabel: 'Today' }],
    });
    expect(q(el, 'brief-welcome')?.querySelector('.sec-title')?.textContent).toBe('Welcome, Ada. Three things you can do here');
    expect(q(el, 'brief-welcome-files')?.textContent).toBe('Read what Meridian has shared');
    expect(q(el, 'brief-since-bar')).toBeNull();
    expect(q(el, 'brief-activity-section')).toBeNull();
    expect(q(el, 'brief-outcomes-section')).toBeNull();
    expect(q(el, 'brief-key-contacts-section')).toBeNull();

    let assistant = 0;
    let dismissed = 0;
    fixture.componentInstance.OpenAssistant.subscribe(() => assistant++);
    fixture.componentInstance.FirstRunDismissed.subscribe(() => dismissed++);
    click(fixture, q(el, 'brief-welcome-assistant'));
    click(fixture, q(el, 'brief-first-run-done'));
    expect(assistant).toBe(1);
    expect(dismissed).toBe(1);
    expect(q(el, 'brief-welcome')).toBeNull();
  });

  it('projects host cards into the left column', () => {
    @Component({
      standalone: true,
      imports: [CollabDec11BriefComponent],
      template: `<mjc-dec11-brief [HasCustomCards]="true"><section class="card pad" data-testid="host-card">About</section></mjc-dec11-brief>`,
    })
    class HostComponent {}
    TestBed.configureTestingModule({ imports: [HostComponent] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brief-main > [data-testid="host-card"]')).not.toBeNull();
  });
});

describe('CollabDec11BriefComponent (outcome and key-contact dialogs)', () => {
  it('row click and View all emit ViewOutcomes', () => {
    const { fixture, el } = render(staffInputs);
    const seen: Array<string | null> = [];
    fixture.componentInstance.ViewOutcomes.subscribe((id) => seen.push(id));
    click(fixture, q(el, 'brief-outcome-o2'));
    click(fixture, q(el, 'brief-outcomes-all-btn'));
    expect(seen).toEqual(['o2', null]);
  });

  it('adds an outcome: the dialog emits OutcomeSaved with the metric fields and toasts', () => {
    const { fixture, el } = render(staffInputs);
    const saved: CollabDec11OutcomeSaveEvent[] = [];
    fixture.componentInstance.OutcomeSaved.subscribe((e) => saved.push(e));
    click(fixture, q(el, 'brief-outcomes-add-btn'));
    expect(document.querySelector('dialog.modal')?.textContent).toContain('Add outcome');
    expect((document.querySelector('#oc-o') as HTMLSelectElement).value).toBe('P-ADA');
    expect(document.querySelector('#oc-mile')?.hasAttribute('hidden')).toBe(true);

    setValue(fixture, '#oc-t', '  Reduce churn  ');
    setValue(fixture, '#oc-o', 'P-SAM');
    setValue(fixture, '#oc-m', 'Monthly churn');
    setValue(fixture, '#oc-u', '%');
    setValue(fixture, '#oc-b', '8');
    setValue(fixture, '#oc-g', '5');
    click(fixture, q(document.body, 'brief-outcome-save'));

    expect(saved).toEqual([{ id: null, title: 'Reduce churn', ownerId: 'P-SAM', ownerName: 'Sam Okafor', kind: 'metric', taskIds: [], metric: 'Monthly churn', unit: '%', base: 8, target: 5 }]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Outcome added');
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('does not save a metric outcome without its measure', () => {
    const { fixture, el } = render(staffInputs);
    let saves = 0;
    fixture.componentInstance.OutcomeSaved.subscribe(() => saves++);
    click(fixture, q(el, 'brief-outcomes-add-btn'));
    setValue(fixture, '#oc-t', 'Reduce churn');
    fixture.componentInstance.SubmitOutcomeForm();
    expect(saves).toBe(0);
  });

  it('switches the form by kind and saves a tasks outcome with the ticked tasks', () => {
    const { fixture, el } = render({ ...staffInputs, SpaceTasks: [{ id: 't1', title: 'Q1 extract', done: true, band: 'Shared' }, { id: 't9', title: 'Prep', done: false, band: 'Team' }] });
    const saved: CollabDec11OutcomeSaveEvent[] = [];
    fixture.componentInstance.OutcomeSaved.subscribe((e) => saved.push(e));
    click(fixture, q(el, 'brief-outcomes-add-btn'));
    setValue(fixture, '#oc-k', 'tasks');
    expect(document.querySelector('#oc-metric')?.hasAttribute('hidden')).toBe(true);
    expect(document.querySelector('#oc-tk-l')?.textContent).toBe('Tasks that count');
    expect(document.querySelector('#oc-tk-h')?.textContent).toContain('Team-only tasks can sit under the outcome');
    setValue(fixture, '#oc-t', 'Extracts');
    const box = document.querySelector('input[name="oc-tk"][value="t1"]') as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    click(fixture, q(document.body, 'brief-outcome-save'));
    expect(saved[0]).toMatchObject({ kind: 'tasks', taskIds: ['t1'] });
    expect(saved[0].metric).toBeUndefined();
  });

  it('opens an outcome drawer with check-ins, evidence and Target met; tasks and files emit', () => {
    const { fixture } = render(staffInputs);
    fixture.componentInstance.OpenOutcome('o1');
    fixture.detectChanges();
    const drawer = document.querySelector('dialog.drawer') as HTMLElement;
    expect(drawer.textContent).toContain('Cut holding cost');
    expect(drawer.querySelector('.facts .chip.brand')?.textContent).toBe('On track');
    expect(drawer.textContent).toContain('set today by Priya Shah');
    expect(drawer.querySelector('.chip.ok')?.textContent).toBe('Target met');
    expect(drawer.textContent).toContain('Started at 0%');
    expect(drawer.textContent).toContain('Check-ins (1)');
    expect(drawer.textContent).toContain('Today · 10%');
    expect(drawer.textContent).toContain('Evidence (1)');

    const files: CollabDec11PinnedFile[] = [];
    fixture.componentInstance.OpenFile.subscribe((f) => files.push(f));
    click(fixture, q(document.body, 'brief-outcome-file-f1'));
    expect(files.map((f) => f.id)).toEqual(['f1']);
    expect(document.querySelector('dialog')).toBeNull();

    fixture.componentInstance.OpenOutcome('o5');
    fixture.detectChanges();
    expect(document.querySelector('dialog.drawer')?.textContent).toContain('· not counted');
    const tasks: string[] = [];
    fixture.componentInstance.OpenTask.subscribe((id) => tasks.push(id));
    click(fixture, q(document.body, 'brief-outcome-task-t2'));
    expect(tasks).toEqual(['t2']);
  });

  it('hides the drawer edit buttons from a client', () => {
    const { fixture } = render({ ...staffInputs, ShowStaffControls: false });
    fixture.componentInstance.OpenOutcome('o1');
    fixture.detectChanges();
    expect(q(document.body, 'brief-outcome-checkin-btn')).toBeNull();
    expect(q(document.body, 'brief-outcome-edit-btn')).toBeNull();
  });

  it('adds a check-in from the drawer and returns to it', () => {
    const { fixture } = render(staffInputs);
    const checkins: CollabDec11OutcomeCheckinEvent[] = [];
    fixture.componentInstance.OutcomeCheckinAdded.subscribe((e) => checkins.push(e));
    fixture.componentInstance.OpenOutcome('o2');
    fixture.detectChanges();
    click(fixture, q(document.body, 'brief-outcome-checkin-btn'));
    expect((document.querySelector('#ci-v') as HTMLInputElement).value).toBe('4');
    setValue(fixture, '#ci-v', '5');
    setValue(fixture, '#ci-s', 'On track');
    setValue(fixture, '#ci-n', 'Five carriers signed.');
    click(fixture, q(document.body, 'brief-checkin-save'));
    expect(checkins).toEqual([{ outcomeId: 'o2', status: 'On track', note: 'Five carriers signed.', value: 5, done: null }]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Check-in added');
    expect(document.querySelector('dialog.drawer')?.textContent).toContain('Carrier scorecard');
  });

  it('removes an outcome with Undo', () => {
    const { fixture } = render(staffInputs);
    const removed: string[] = [];
    const undone: string[] = [];
    fixture.componentInstance.OutcomeRemoved.subscribe((id) => removed.push(id));
    fixture.componentInstance.OutcomeRemoveUndone.subscribe((id) => undone.push(id));
    fixture.componentInstance.OpenOutcome('o3');
    fixture.detectChanges();
    click(fixture, q(document.body, 'brief-outcome-edit-btn'));
    expect(document.querySelector('dialog.modal')?.textContent).toContain('Edit outcome');
    expect((document.querySelector('#oc-t') as HTMLInputElement).value).toBe('Roadmap sign-off');
    click(fixture, q(document.body, 'brief-outcome-remove'));
    expect(removed).toEqual(['o3']);
    const toast = TestBed.inject(CollabToastService).Current();
    expect(toast?.Message).toBe('Outcome removed');
    toast?.Undo?.();
    expect(undone).toEqual(['o3']);
  });

  it('edits key contacts with configurable roles, choosing any member, adding and removing rows', () => {
    const { fixture, el } = render(staffInputs);
    const saved: Array<ReadonlyArray<CollabDec11KeyRoleAssignment>> = [];
    fixture.componentInstance.KeyRolesSaved.subscribe((a) => saved.push(a));
    click(fixture, q(el, 'brief-key-roles-edit'));
    expect(document.querySelector('dialog.modal')?.textContent).toContain('Key contacts for Discovery');
    // Contact dropdown offers all space members (staff + outside), not locked to one side
    expect(Array.from(document.querySelectorAll('#kr-poc option')).map((o) => o.textContent)).toEqual(['Not assigned', 'Ada Lovell', 'Sam Okafor', 'Casey Morgan']);
    // Customize an existing role label + assign a person
    setValue(fixture, '#kr-lbl-ta', 'Lead Engineer');
    setValue(fixture, '#kr-ta', 'P-SAM');
    // Remove an existing row
    click(fixture, q(document.body, 'brief-key-role-remove-ad'));
    // Add a custom key contact row
    click(fixture, q(document.body, 'brief-key-roles-add'));
    const addedRow = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="brief-key-role-row-"]')).at(-1)!;
    const addedId = addedRow.getAttribute('data-testid')!.replace('brief-key-role-row-', '');
    setValue(fixture, `#kr-lbl-${addedId}`, 'Security Reviewer');
    setValue(fixture, `#kr-${addedId}`, 'P-ADA');
    click(fixture, q(document.body, 'brief-key-roles-save'));
    expect(saved).toEqual([[
      { roleId: 'ta', personId: 'P-SAM', label: 'Lead Engineer', isClientRole: false },
      { roleId: 'poc', personId: 'P-CASEY', label: 'Client Key POC', isClientRole: true },
      { roleId: addedId, personId: 'P-ADA', label: 'Security Reviewer', isClientRole: false },
    ]]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Key contacts updated');
  });
});
