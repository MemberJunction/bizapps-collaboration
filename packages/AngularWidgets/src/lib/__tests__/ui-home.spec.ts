// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ElementRef } from '@angular/core';
import { ComponentFixture, TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabDec11HomeComponent,
  type CollabDec11HomeFileItem,
  type CollabDec11HomeMeetingItem,
  type CollabDec11HomeNeedsItem,
  type CollabDec11HomeSpace,
  type CollabDec11HomeTaskItem,
  type CollabDec11HomeWaitingItem,
} from '../dec11-home.component.ts';
import { CollabToastService } from '../toast.ts';
import { CollabDialogComponent } from '../dialog.component.ts';
import { TileTintOf } from '../ui-helpers.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // The dialog shell takes ElementRef through its constructor; Vitest's transform emits no parameter metadata for JIT.
  Object.defineProperty(CollabDialogComponent, 'ctorParameters', { value: () => [{ type: ElementRef }] });
  // jsdom may lack the modal dialog API the shared dialog shell opens itself with.
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void; close?: () => void };
  if (typeof proto.showModal !== 'function') proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  if (typeof proto.close !== 'function') proto.close = function (this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const ROOT = 'AA111111-1111-1111-1111-111111111111';
const CHILD = 'bb222222-2222-2222-2222-222222222222';
const GRANDCHILD = 'CC333333-3333-3333-3333-333333333333';
const OTHER = 'DD444444-4444-4444-4444-444444444444';
const PAUSED = 'EE555555-5555-5555-5555-555555555555';

function space(id: string, name: string, over: Partial<CollabDec11HomeSpace> = {}): CollabDec11HomeSpace {
  return { id, parentId: null, name, summary: `${name} summary`, typeLabel: 'Engagement', status: 'Active', isStarred: false, isSealed: false, unreadCount: 0, needsCount: 0, ...over };
}

const SPACES: CollabDec11HomeSpace[] = [
  space(ROOT, 'Root Co', { typeLabel: 'Relationship', orgLabel: 'Root Client' }),
  space(CHILD, 'Child Eng', { parentId: ROOT.toLowerCase(), isStarred: true, unreadCount: 2, freshnessDays: 3 }),
  space(GRANDCHILD, 'Grand Work', { parentId: CHILD, typeLabel: 'Workstream', needsCount: 2, freshnessDays: 0 }),
  space(OTHER, 'Practice studio', { typeLabel: 'Internal', isSealed: true, isStarred: true }),
  space(PAUSED, 'Paused one', { status: 'Paused', isStarred: true }),
];

function need(id: string, kind: CollabDec11HomeNeedsItem['kind'], spaceId: string, over: Partial<CollabDec11HomeNeedsItem> = {}): CollabDec11HomeNeedsItem {
  return { id, spaceId, spaceName: 'Space', kind, label: `${kind} ${id}`, sub: 'sub', actionLabel: 'Open', ...over };
}

function task(id: string, over: Partial<CollabDec11HomeTaskItem> = {}): CollabDec11HomeTaskItem {
  return { id, spaceId: CHILD, spaceName: 'Child Eng', title: `Task ${id}`, dueLabel: 'Oct 9', dueBucket: 'Today', isDone: false, isBlocked: false, canToggle: true, ...over };
}

function file(id: string, over: Partial<CollabDec11HomeFileItem> = {}): CollabDec11HomeFileItem {
  return { id, spaceId: CHILD, spaceName: 'Child Eng', title: `File ${id}`, kind: 'pdf', folder: 'Deliverables', meta: 'Ada · today', isPinned: false, isMine: false, ...over };
}

function meeting(id: string, over: Partial<CollabDec11HomeMeetingItem> = {}): CollabDec11HomeMeetingItem {
  return { id, spaceId: CHILD, spaceName: 'Child Eng', title: `Meeting ${id}`, whenLabel: 'Tue 10:00', whereLabel: 'Video', ...over };
}

function waiting(id: string): CollabDec11HomeWaitingItem {
  return { id, spaceId: CHILD, spaceName: 'Child Eng', title: `Wait ${id}`, waitingFor: 'Bea', dueLabel: 'Oct 3' };
}

function mount(set: Partial<CollabDec11HomeComponent> = {}): { fixture: ComponentFixture<CollabDec11HomeComponent>; el: HTMLElement; cmp: CollabDec11HomeComponent } {
  TestBed.configureTestingModule({ imports: [CollabDec11HomeComponent] });
  const fixture = TestBed.createComponent(CollabDec11HomeComponent);
  fixture.componentRef.setInput('Spaces', SPACES);
  for (const [k, v] of Object.entries(set)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, cmp: fixture.componentInstance };
}

const q = (el: ParentNode, sel: string): HTMLElement | null => el.querySelector<HTMLElement>(sel);
const qa = (el: ParentNode, sel: string): HTMLElement[] => Array.from(el.querySelectorAll<HTMLElement>(sel));
const text = (node: Element | null): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('CollabDec11HomeComponent (design markup)', () => {
  it('renders the rail and main pane as siblings with no style of its own beyond display: contents', () => {
    const { el } = mount();
    const kids = Array.from(el.children).map((c) => c.tagName.toLowerCase() + '.' + c.className.split(' ')[0]);
    expect(kids.slice(0, 3)).toEqual(['aside.ctx-rail', 'main.main-pane', 'nav.phone-nav']);
    expect(text(q(el, '.ctx-rail > button.btn.sm'))).toBe('Jump to a space…');
  });

  it('opens the active space chain in the Spaces tree, nests children in a ul, and toggles', () => {
    const closed = mount();
    expect(q(closed.el, `[data-testid="home-rail-space-${CHILD}"]`)).toBeNull();
    TestBed.resetTestingModule();

    const { el, fixture } = mount({ ActiveSpaceId: GRANDCHILD.toLowerCase() });
    const child = q(el, `[data-testid="home-rail-space-${CHILD}"]`);
    const grand = q(el, `[data-testid="home-rail-space-${GRANDCHILD}"]`);
    expect(child).not.toBeNull();
    expect(grand).not.toBeNull();
    // Nested, as the design does: li > ul > li.
    expect(grand?.closest('ul')?.parentElement?.tagName).toBe('LI');
    expect((grand?.closest('.tree-row') as HTMLElement).style.paddingLeft).toBe('28px');
    const toggle = q(el, `[data-testid="home-tree-toggle-${ROOT}"]`)!;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    toggle.click();
    fixture.detectChanges();
    expect(q(el, `[data-testid="home-rail-space-${CHILD}"]`)).toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('tints tiles with TileTintOf, marks status, needs and sealed in the tree', () => {
    const { el } = mount({ ShowStaffControls: true });
    const studioTile = q(el, `[data-testid="home-rail-space-${OTHER}"] .tile`)!;
    expect(Array.from(studioTile.classList).sort()).toEqual(['sm', 'tile', TileTintOf('Internal')].sort());
    // A type outside the four the old code knew still gets a design tint, not plain gray.
    expect(Array.from(q(el, `[data-testid="home-rail-space-${ROOT}"] .tile`)!.classList)).toContain(TileTintOf('Relationship'));
    expect(q(el, `[data-testid="home-rail-space-${PAUSED}"] .st-mark.paused`)).not.toBeNull();
    expect(q(el, `[data-testid="home-rail-space-${OTHER}"] .muted mjc-icon`)).not.toBeNull();
    expect(qa(el, '.ctx-rail .rail-head')[0].textContent).toContain('Starred');
    expect(qa(el, '[data-testid^="home-rail-starred-"]')).toHaveLength(3);
  });

  it('hides the sealed mark and the New space buttons from a client', () => {
    const { el } = mount({ ShowStaffControls: false, CanCreateSpace: false });
    expect(q(el, `[data-testid="home-rail-space-${OTHER}"] .muted`)).toBeNull();
    expect(q(el, '[data-testid="home-rail-new-space"]')).toBeNull();
    expect(q(el, '[data-testid="home-new-space-btn"]')).toBeNull();
  });

  it('has the design tabs only (no User Profile tab), with counts, and the width toggle', () => {
    const { el, fixture } = mount({ NeedsItems: [need('n1', 'task', CHILD)], MyTasks: [task('t1'), task('t2', { isDone: true })] });
    const tabs = qa(el, '.home-tabs .tab').map(text);
    expect(tabs).toEqual(['Brief1', 'My tasks1', 'Recent files']);
    expect(el.textContent).not.toContain('User Profile');
    let emitted = 0;
    fixture.componentInstance.PageWidthToggled.subscribe(() => emitted++);
    const lay = q(el, '.home-tabs .tab-opt.lay-btn')!;
    expect(text(lay)).toBe('Full width');
    lay.click();
    expect(emitted).toBe(1);
    fixture.componentRef.setInput('PageWidth', 'full');
    fixture.detectChanges();
    expect(text(lay)).toBe('Centered');
  });

  it('ranks Needs you by urgency then starred space, filters by kind and opens the full list drawer', () => {
    const items = [
      need('draft', 'draft', ROOT),
      need('taskPlain', 'task', ROOT),
      need('taskStar', 'task', CHILD),
      need('seat', 'seat', ROOT),
      need('late', 'task', ROOT, { rank: 1 }),
      ...Array.from({ length: 6 }, (_, i) => need(`r${i}`, 'reply', ROOT)),
    ];
    const { el, fixture, cmp } = mount({ NeedsItems: items });
    const order = qa(el, '[data-testid="home-needs-list"] [data-testid^="home-needs-action-"]').map((b) => b.dataset['testid']!.replace('home-needs-action-', ''));
    expect(order.slice(0, 2)).toEqual(['seat', 'late']);
    expect(order).toHaveLength(8);
    expect(q(el, '[data-testid="home-needs-list"]')!.className).toBe('card action-card list home-slot');
    expect(text(q(el, '[data-testid="home-needs-count"]'))).toBe('Needs you (11)');
    // Seat buttons are primary.
    expect(q(el, '[data-testid="home-needs-action-seat"]')!.classList.contains('primary')).toBe(true);

    q(el, '[data-testid="home-needs-kind-reply"]')!.click();
    fixture.detectChanges();
    expect(qa(el, '[data-testid="home-needs-list"] li')).toHaveLength(6);

    q(el, '[data-testid="home-needs-kind-all"]')!.click();
    fixture.detectChanges();
    q(el, '[data-testid="home-needs-show-all"]')!.click();
    fixture.detectChanges();
    const drawer = q(el, '[data-testid="home-drawer-needs"]')!;
    expect(drawer).not.toBeNull();
    expect(text(q(drawer, '.dlg-head h1'))).toBe('Needs you (11)');
    expect(text(q(drawer, '.dlg-body > p'))).toBe('Everything waiting on you across your spaces, most urgent first.');
    const drawerOrder = qa(drawer, '[data-testid^="home-drawer-needs-action-"]').map((b) => b.dataset['testid']!.replace('home-drawer-needs-action-', ''));
    // Same rank: the starred space's task comes first; the draft is last.
    expect(drawerOrder.slice(8)).toEqual(['taskStar', 'taskPlain', 'draft']);
    const clicked: string[] = [];
    cmp.NeedsActionClicked.subscribe((n) => clicked.push(n.id));
    q(drawer, '[data-testid="home-drawer-needs-action-draft"]')!.click();
    fixture.detectChanges();
    expect(clicked).toEqual(['draft']);
    expect(q(el, '[data-testid="home-drawer-needs"]')).toBeNull();
  });

  it('switches between Needs you and Waiting on others, with the caught-up row when nothing needs you', () => {
    const waits = Array.from({ length: 9 }, (_, i) => waiting(`w${i}`));
    const { el, fixture, cmp } = mount({ WaitingItems: waits });
    expect(text(q(el, '[data-testid="home-needs-caught-up"]'))).toBe('You are all caught up. Nothing needs your action across your spaces.');
    const pillWait = q(el, '[data-testid="home-needs-pill-wait"]')!;
    expect(text(pillWait)).toBe('Waiting on others (9)');
    pillWait.click();
    fixture.detectChanges();
    expect(q(el, '[data-testid="home-needs-list"]')!.hidden).toBe(true);
    expect(qa(el, '[data-testid="home-waiting-list"] [data-testid^="home-waiting-item-"]')).toHaveLength(8);
    expect(q(el, '.home-main .sec-head')!.textContent).toContain('Nothing for you to do yet');
    const opened: string[] = [];
    cmp.TaskOpened.subscribe((t) => opened.push(t.id));
    q(el, '[data-testid="home-waiting-item-w0"]')!.click();
    expect(opened).toEqual(['w0']);
    q(el, '[data-testid="home-waiting-show-all"]')!.click();
    fixture.detectChanges();
    expect(text(q(el, '[data-testid="home-drawer-wait"] .dlg-head h1'))).toBe('Waiting on others (9)');
  });

  it('shows the all-caught-up card when nothing needs you or waits on others, and an empty Coming up list', () => {
    const { el } = mount();
    expect(q(el, '[data-testid="home-needs-empty"]')!.className).toBe('card pad');
    const list = q(el, '[data-testid="home-coming-up-list"]')!;
    expect(list.querySelectorAll('li')).toHaveLength(0);
    expect(list.className).toBe('card list home-keep-4');
  });

  it('keeps 4 meetings, hides Team meetings from a client, and opens the Coming up drawer', () => {
    const meetings = [meeting('m1', { band: 'Team' }), meeting('m2'), meeting('m3'), meeting('m4'), meeting('m5')];
    const staff = mount({ ComingMeetings: meetings, ShowStaffControls: true });
    expect(qa(staff.el, '[data-testid^="home-meeting-"]')).toHaveLength(4);
    expect(q(staff.el, '[data-testid="home-meeting-m1"] .chip.team')).not.toBeNull();
    q(staff.el, '[data-testid="home-coming-view-all"]')!.click();
    staff.fixture.detectChanges();
    expect(text(q(staff.el, '[data-testid="home-drawer-coming"] .dlg-head h1'))).toBe('Coming up (5)');
    const opened: string[] = [];
    staff.cmp.MeetingOpened.subscribe((m) => opened.push(m.id));
    q(staff.el, '[data-testid="home-drawer-meeting-m5"]')!.click();
    staff.fixture.detectChanges();
    expect(opened).toEqual(['m5']);
    expect(q(staff.el, '[data-testid="home-drawer-coming"]')).toBeNull();
    TestBed.resetTestingModule();

    const client = mount({ ComingMeetings: meetings, ShowStaffControls: false });
    expect(q(client.el, '[data-testid="home-meeting-m1"]')).toBeNull();
    expect(q(client.el, '[data-testid="home-coming-view-all"]')).toBeNull();
  });

  it('shows 3 starred spaces with a View all drawer that opens a space', () => {
    const { el, fixture, cmp } = mount({ Spaces: [...SPACES, space('FF666666-6666-6666-6666-666666666666', 'Fourth star', { isStarred: true })] });
    expect(qa(el, '[data-testid="home-starred-list"] li')).toHaveLength(3);
    expect(text(q(el, `[data-testid="home-starred-card-${CHILD}"] .t-sm.muted`))).toBe('Root Co');
    q(el, '[data-testid="home-starred-view-all"]')!.click();
    fixture.detectChanges();
    const picked: string[] = [];
    cmp.SpaceSelected.subscribe((id) => picked.push(id));
    q(el, `[data-testid="home-drawer-starred-${PAUSED}"]`)!.click();
    fixture.detectChanges();
    expect(picked).toEqual([PAUSED]);
    expect(q(el, '[data-testid="home-drawer-starred"]')).toBeNull();
  });

  it('puts Recently active spaces after the columns, freshest first, with the design card', () => {
    const { el } = mount({ FirmName: 'Acme Advisors' });
    const recent = q(el, 'section.home-recent')!;
    expect(recent.previousElementSibling?.classList.contains('cols')).toBe(true);
    const ids = qa(recent, '[data-testid^="home-recent-space-"]').map((b) => b.dataset['testid']!.replace('home-recent-space-', ''));
    expect(ids.slice(0, 2)).toEqual([GRANDCHILD, CHILD]);
    expect(ids).not.toContain(PAUSED);
    expect(text(q(recent, `[data-testid="home-recent-space-${CHILD}"] .chip.brand`))).toBe('2 unread');
    expect(text(q(recent, `[data-testid="home-recent-space-${CHILD}"] .t-xs.muted`))).toBe('in Root Co');
    expect(text(q(recent, `[data-testid="home-recent-space-${OTHER}"] .t-xs.muted`))).toBe('Acme Advisors');
  });

  it('groups My tasks, ticks a task done with a toast and Undo, and keeps Done unfiltered', () => {
    const tasks = [task('t1', { dueBucket: 'Overdue', lateLabel: '2 days late' }), task('t2', { dueBucket: 'Later' }), task('t3', { isDone: true, title: 'Old done' }), task('t4', { canToggle: false, dueBucket: 'Later', isBlocked: true })];
    const { el, fixture, cmp } = mount({ ActiveTab: 'tasks', MyTasks: tasks });
    expect(q(el, '.container')!.className).toBe('container wide');
    expect(qa(el, '.sec-title').map(text)).toEqual(['Overdue (1)', 'Later (2)']);
    expect(text(q(el, '[data-testid="home-task-open-t1"] .late'))).toBe('2 days late');
    expect(q(el, '[data-testid="home-task-open-t4"] .chip.err')).not.toBeNull();
    expect((q(el, '[data-testid="home-task-tick-t4"]') as HTMLInputElement).disabled).toBe(true);
    expect(q(el, '.bulk-bar, .circle-chk, .bulk-cb')).toBeNull();

    const toggled: string[] = [];
    cmp.TaskToggled.subscribe((id) => toggled.push(id));
    const tick = q(el, '[data-testid="home-task-tick-t1"]') as HTMLInputElement;
    tick.checked = true;
    tick.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(toggled).toEqual(['t1']);
    expect(q(el, '[data-testid="home-tasks-group-Overdue"]')).toBeNull();
    const toasts = TestBed.inject(CollabToastService);
    expect(toasts.Current()?.Message).toBe('Task completed');

    const showDone = q(el, '[data-testid="home-tasks-show-done"]') as HTMLInputElement;
    showDone.checked = true;
    showDone.dispatchEvent(new Event('change'));
    (q(el, '[data-testid="home-tasks-filter-input"]') as HTMLInputElement).value = 'zzz';
    q(el, '[data-testid="home-tasks-filter-input"]')!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text(q(el, '[data-testid="home-tasks-group-Done"] .sec-title'))).toBe('Done (2)');
    expect(q(el, '[data-testid="home-task-open-t1"] .row-title.done-text')).not.toBeNull();

    toasts.Current()?.Undo?.();
    fixture.detectChanges();
    expect(toggled).toEqual(['t1', 't1']);
    expect(toasts.Current()?.Message).toBe('Task reopened');
  });

  it('lets fresh host data take over a tick once it agrees', () => {
    const { el, fixture } = mount({ ActiveTab: 'tasks', MyTasks: [task('t1')] });
    const tick = q(el, '[data-testid="home-task-tick-t1"]') as HTMLInputElement;
    tick.checked = true;
    tick.dispatchEvent(new Event('change'));
    // A host getter hands a new array with the old state: the tick holds.
    fixture.componentRef.setInput('MyTasks', [task('t1')]);
    fixture.detectChanges();
    expect(q(el, '[data-testid="home-task-open-t1"]')).toBeNull();
    // The host has saved it; later data reopening it wins.
    fixture.componentRef.setInput('MyTasks', [task('t1', { isDone: true })]);
    fixture.detectChanges();
    fixture.componentRef.setInput('MyTasks', [task('t1', { isDone: false })]);
    fixture.detectChanges();
    expect(q(el, '[data-testid="home-task-open-t1"]')).not.toBeNull();
  });

  it('renders Recent files with pins, filters, and Team marks for staff only', () => {
    const files = [file('f1', { isPinned: true, band: 'Team' }), file('f2', { isMine: true, band: 'Shared', kind: 'other' }), file('f3', { title: 'Budget', kind: 'xls' })];
    const staff = mount({ ActiveTab: 'files', RecentFiles: files, ShowStaffControls: true, FirmName: 'Acme' });
    expect(qa(staff.el, '[data-testid^="home-pinned-file-"]')).toHaveLength(1);
    expect(q(staff.el, '[data-testid="home-recent-file-f1"] .chip.team')).not.toBeNull();
    expect(q(staff.el, '[data-testid="home-recent-file-f1"] .row-title .muted')!.getAttribute('title')).toBe('Acme team only');
    expect(q(staff.el, '[data-testid="home-recent-file-f2"] .chip.shared')).not.toBeNull();
    expect(text(q(staff.el, '[data-testid="home-recent-file-f2"] .ftype'))).toBe('FILE');
    expect(Array.from(q(staff.el, '[data-testid="home-recent-file-f3"] .ftype')!.classList).sort()).toEqual(['ft-xls', 'ftype']);
    expect(staff.el.textContent).not.toContain('MJ Doc');
    const mine = q(staff.el, '[data-testid="home-files-mine-checkbox"]') as HTMLInputElement;
    mine.checked = true;
    mine.dispatchEvent(new Event('change'));
    staff.fixture.detectChanges();
    expect(text(q(staff.el, '[data-testid="home-files-recent-section"] .sec-title'))).toBe('Recent for you (1)');
    const filter = q(staff.el, '[data-testid="home-files-filter-input"]') as HTMLInputElement;
    filter.value = 'x';
    filter.dispatchEvent(new Event('input'));
    staff.fixture.detectChanges();
    expect(q(staff.el, '[data-testid="home-files-pinned-section"]')).toBeNull();
    TestBed.resetTestingModule();

    const client = mount({ ActiveTab: 'files', RecentFiles: files, ShowStaffControls: false });
    expect(q(client.el, '[data-testid="home-recent-file-f1"]')).toBeNull();
    expect(q(client.el, '.chip.shared, .chip.team')).toBeNull();
  });

  it('renders the since bar from real items and the timestamp it is given', () => {
    const { el, cmp } = mount({ SinceItems: [{ id: 's1', spaceId: CHILD, kind: 'doc', label: 'Readout (Child Eng)' }], SinceTimestampLabel: 'Since Monday' });
    expect(text(q(el, '.since-bar .since-pill'))).toBe('Readout (Child Eng)');
    expect(text(q(el, '[data-testid="home-since-when"]'))).toBe('Since Monday');
    const got: string[] = [];
    cmp.SinceItemClicked.subscribe((s) => got.push(s.id));
    q(el, '[data-testid="home-since-pill-s1"]')!.click();
    expect(got).toEqual(['s1']);
  });

  it('renders the Home phone bar with counts, switches tabs, and asks for the space picker', () => {
    const { el, fixture, cmp } = mount({ NeedsItems: [need('n1', 'task', CHILD), need('n2', 'seat', CHILD)] });
    const buttons = qa(el, 'nav.phone-nav > button');
    expect(buttons.map((b) => text(b.lastElementChild))).toEqual(['Brief', 'My tasks', 'Recent files', 'Spaces']);
    expect(buttons[0].getAttribute('aria-current')).toBe('page');
    expect(buttons[0].getAttribute('aria-label')).toBe('Brief, 2');
    expect((buttons[1].querySelector('.nav-cnt') as HTMLElement).hidden).toBe(true);
    expect(buttons[3].getAttribute('aria-haspopup')).toBe('dialog');
    let spaces = 0;
    cmp.SpacesRequested.subscribe(() => spaces++);
    buttons[3].click();
    expect(spaces).toBe(1);
    const tabs: string[] = [];
    cmp.ActiveTabChanged.subscribe((t) => tabs.push(t));
    buttons[2].click();
    fixture.detectChanges();
    expect(tabs).toEqual(['files']);
    expect(q(el, '[data-testid="home-files-recent-section"]')).not.toBeNull();
  });

  it('keeps the sealed eye-off icon visible on tree rows even when a sealed space also has needs or unread dots', () => {
    const spacesWithSealedNeeds: CollabDec11HomeSpace[] = [
      space(ROOT, 'Root Co'),
      space(CHILD, 'Sealed Sub-Space', { parentId: ROOT, isSealed: true, needsCount: 3, unreadCount: 2 }),
    ];
    TestBed.configureTestingModule({ imports: [CollabDec11HomeComponent] });
    const fixture = TestBed.createComponent(CollabDec11HomeComponent);
    fixture.componentRef.setInput('Spaces', spacesWithSealedNeeds);
    fixture.componentRef.setInput('ActiveSpaceId', CHILD);
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const row = q(el, `[data-testid="home-rail-space-${CHILD}"]`);
    expect(row).not.toBeNull();
    expect(q(row!, `[data-testid="home-tree-sealed-${CHILD}"]`)).not.toBeNull();
    expect(q(row!, '.unread-dot')).not.toBeNull();
  });
});
