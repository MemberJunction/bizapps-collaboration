// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Component, EventEmitter, Input, Output, type Type } from '@angular/core';
import { TestBed, getTestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { CollabDialogComponent } from '../dialog.component.ts';
import { CollabToastService } from '../toast.ts';
import {
  CollabDec11TasksComponent,
  type CollabDec11TaskItem,
  type CollabDec11TaskOutcomeItem,
  type CollabDec11TasksViewMode,
} from '../dec11-tasks.component.ts';
import {
  CollabTaskDrawerComponent,
  type CollabTaskCommentEvent,
  type CollabTaskDescriptionSaveEvent,
  type CollabTaskDrawerTask,
  type CollabTaskSignOffDecisionEvent,
  type CollabTaskStatusChangeEvent,
  type CollabTaskSubTaskAddEvent,
  type CollabTaskSubTaskToggleEvent,
} from '../task-drawer.component.ts';
import { CollabTaskNewDialogComponent, type CollabTaskCreateEvent } from '../task-new-dialog.component.ts';
import type { CollabPriorityOkrItem } from '../space-priorities-okrs.component.ts';

/** Stands in for the native-dialog shell, which jsdom cannot open; it renders the projected slots in place. */
@Component({
  selector: 'mjc-dlg',
  standalone: true,
  template: `<div class="stub-dlg" [attr.data-mode]="Mode"><h1 class="stub-title">{{ Title }}</h1><ng-content select="[dlgMark]" /><div class="dlg-body"><ng-content /></div><div class="dlg-foot"><ng-content select="[dlgFoot]" /></div></div>`,
})
class StubDialogComponent {
  @Input() public Mode = '';
  @Input() public Wide = false;
  @Input() public Title = '';
  @Output() public Closed = new EventEmitter<void>();
  @Output() public Submitted = new EventEmitter<void>();
  public CloseCount = 0;
  public Close(): void {
    this.CloseCount++;
    this.Closed.emit();
  }
}

function withStubDialog<T>(component: Type<T>): ComponentFixture<T> {
  TestBed.overrideComponent(component, { remove: { imports: [CollabDialogComponent] }, add: { imports: [StubDialogComponent] } });
  return TestBed.createComponent(component);
}

function q<E extends Element = HTMLElement>(root: Element, selector: string): E {
  const el = root.querySelector<E>(selector);
  if (!el) throw new Error(`Not found: ${selector}`);
  return el;
}

/** The element's text nodes joined by spaces, as a reader sees separate pieces. */
function text(el: Element | null): string {
  if (!el) return '';
  const parts: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.textContent ?? '');
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function choose(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterEach(() => {
  TestBed.inject(CollabToastService).Dismiss();
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const ID = {
  readout: 'AA000001-0000-4000-8000-000000000001',
  outline: 'AA000002-0000-4000-8000-000000000002',
  budget: 'AA000003-0000-4000-8000-000000000003',
  staffing: 'AA000004-0000-4000-8000-000000000004',
  kickoff: 'AA000005-0000-4000-8000-000000000005',
  outcome: 'BB000001-0000-4000-8000-000000000001',
};

function task(over: Partial<CollabDec11TaskItem> & Pick<CollabDec11TaskItem, 'id' | 'title'>): CollabDec11TaskItem {
  return {
    status: 'Open',
    dueLabel: 'Fri Oct 10',
    dueOffsetDays: null,
    assigneeName: 'Ada Lovell',
    assigneeInitials: 'AL',
    band: 'Shared',
    canToggle: true,
    isNotifyOn: false,
    ...over,
  };
}

const TASKS: readonly CollabDec11TaskItem[] = [
  task({ id: ID.readout, title: 'Discovery readout', kind: 'Deliverable', priority: 'High', dueOffsetDays: 2, outcomeId: ID.outcome, signoffLabel: 'Waiting for Casey Morgan to sign off', assignedByName: 'Ben Ortiz' }),
  task({ id: ID.outline, title: 'Draft outline', parentId: ID.readout, assigneeName: 'Ben Ortiz', assigneeInitials: 'BO', dueOffsetDays: 0, dueLabel: 'Today' }),
  task({ id: ID.budget, title: 'Budget review', status: 'Blocked', assigneeName: 'Casey Morgan', assigneeInitials: 'CM', assigneeExternal: true, lateLabel: '2 days late', dueOffsetDays: -2, assignedByName: 'Ada Lovell' }),
  task({ id: ID.staffing, title: 'Internal staffing', status: 'In progress', band: 'Team', assigneeName: 'Ben Ortiz', assigneeInitials: 'BO', dueOffsetDays: 5 }),
  task({ id: ID.kickoff, title: 'Kickoff deck', status: 'Done', dueOffsetDays: -5 }),
];

const PRIORITIES: readonly CollabPriorityOkrItem[] = [
  { Id: ID.outcome, Title: 'Faster onboarding', Group: 'Delivery', Band: 'Shared', RollupMode: 'tasks', OwnerName: 'Ada Lovell' },
];

function createTasks(opts: { staff?: boolean; write?: boolean; me?: string; tasks?: readonly CollabDec11TaskItem[] } = {}): ComponentFixture<CollabDec11TasksComponent> {
  const fixture = withStubDialog(CollabDec11TasksComponent);
  fixture.componentRef.setInput('Tasks', opts.tasks ?? TASKS);
  fixture.componentRef.setInput('ShowStaffControls', opts.staff ?? true);
  fixture.componentRef.setInput('CanWrite', opts.write ?? true);
  fixture.componentRef.setInput('CurrentUserName', opts.me ?? 'Ada Lovell');
  fixture.componentRef.setInput('FirmName', 'Meridian');
  fixture.componentRef.setInput('ClientOrgName', 'Northwind');
  fixture.detectChanges();
  return fixture;
}

describe('CollabDec11TasksComponent', () => {
  it('shows the design empty state, and no toolbar, when there are no tasks', () => {
    const fixture = createTasks({ tasks: [] });
    const host = fixture.nativeElement as HTMLElement;
    expect(text(q(host, 'main.main-pane > .container > .card.pad'))).toBe('No tasks yet. Tasks appear here when someone assigns work in this space.');
    expect(host.querySelector('.container.wide')).toBeNull();
    expect(host.querySelector('.toolbar')).toBeNull();
  });

  it('renders the toolbar: search, phone filter trigger, Status with counts, Assigned to / by, and the view switch', () => {
    const host = createTasks().nativeElement as HTMLElement;
    expect(q<HTMLInputElement>(host, '.toolbar-l > input#task-q.input').placeholder).toBe('Search tasks…');
    expect(q(host, '.toolbar-l > button.filt-trigger.show-narrow').getAttribute('aria-label')).toBe('Filters');
    const status = q<HTMLSelectElement>(host, '.task-filters > select#task-st');
    expect([...status.options].map((o) => text(o))).toEqual([
      'Status: All tasks (5)',
      'Active (4)',
      'Assigned to you (1)',
      'Sign-offs (1)',
      'Blocked (1)',
      'Done (1)',
    ]);
    const to = q<HTMLSelectElement>(host, '.task-filters > select#task-to');
    expect([...to.options].map((o) => text(o))).toEqual(['Assigned to: Anyone', 'Assigned to: You', 'Ben Ortiz', 'Casey Morgan']);
    const by = q<HTMLSelectElement>(host, '.task-filters > select#task-by');
    expect([...by.options].map((o) => text(o))).toEqual(['Assigned by: Anyone', 'Ada Lovell', 'Ben Ortiz']);
    expect([...host.querySelectorAll('.toolbar-r .seg .seg-btn')].map((b) => text(b))).toEqual(['List', 'Board', 'Timeline']);
    expect(host.querySelector('.stat-strip')).toBeNull();
    expect(host.querySelector('[data-testid="tasks-new-task-btn"]')).toBeNull();
  });

  it('lists open tasks with yours first, sub-tasks under the parent with a twist, and Done in a details block', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    expect(text(q(host, 'section > .sec-head'))).toBe('Open tasks (3) 1 assigned to you, shown first · use Status above to filter');
    const rows = [...host.querySelectorAll('[data-testid="tasks-open-list"] > li.task-li > .task-row:not(.sub) .row-title')].map((r) => text(r));
    expect(rows).toEqual(['Discovery readout', 'Budget review', 'Team only. Internal staffing']);
    const readoutMeta = text(q(host, `[data-testid="tasks-row-${ID.readout}"] .task-open .t-sm.muted`));
    expect(readoutMeta).toBe('Deliverable · due Fri Oct 10 · Ada Lovell · Waiting for Casey Morgan to sign off');
    expect(text(q(host, `[data-testid="tasks-row-${ID.budget}"] .t-sm.muted`))).toBe('due Fri Oct 10 · 2 days late · Casey Morgan');
    expect(q(host, `[data-testid="tasks-row-${ID.budget}"] .chip.err`).textContent).toBe('Blocked');
    expect(q(host, `[data-testid="tasks-row-${ID.readout}"] .chip.warn.hide-narrow`).textContent).toBe('High');
    expect(q(host, `[data-testid="tasks-row-${ID.budget}"] .av`).className).toContain('ext');
    expect(q(host, `[data-testid="tasks-subs-${ID.readout}"].list.subs .task-row.sub .row-title`).textContent).toContain('Draft outline');
    const twist = q<HTMLButtonElement>(host, `[data-testid="tasks-twist-${ID.readout}"]`);
    expect(twist.className).toBe('btn ghost sm');
    expect(text(twist)).toBe('0/1');
    expect(twist.getAttribute('aria-expanded')).toBe('true');
    twist.click();
    fixture.detectChanges();
    expect(host.querySelector(`[data-testid="tasks-subs-${ID.readout}"]`)).toBeNull();
    expect(twist.getAttribute('aria-expanded')).toBe('false');
    const done = q<HTMLDetailsElement>(host, 'details.card[data-testid="tasks-done-details"]');
    expect(text(done.querySelector('summary'))).toBe('Done (1)');
    expect(text(done.querySelector('.row-title'))).toBe('Kickoff deck');
    expect(q(host, `[data-testid="tasks-row-${ID.staffing}"] .muted[title="Meridian team only"]`)).toBeTruthy();
  });

  it('hides Team-only tasks, lock marks and outside-member rings from a client, who may tick only their own tasks', () => {
    const host = createTasks({ staff: false, me: 'Casey Morgan' }).nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('Internal staffing');
    expect(host.querySelector('.sr')).toBeNull();
    expect(host.querySelector('.av.ext')).toBeNull();
    expect(text(q(host, 'select#task-st').querySelector('option'))).toBe('Status: All tasks (4)');
    expect(q<HTMLInputElement>(host, `[data-testid="tasks-check-${ID.budget}"]`).disabled).toBe(false);
    expect(q<HTMLInputElement>(host, `[data-testid="tasks-check-${ID.readout}"]`).disabled).toBe(true);
  });

  it('puts no lock mark on Team tasks in a space with no outside people', () => {
    const fixture = createTasks();
    fixture.componentRef.setInput('IsMixedSpace', false);
    fixture.detectChanges();
    const row = q(fixture.nativeElement as HTMLElement, `[data-testid="tasks-row-${ID.staffing}"]`);
    expect(row.querySelector('.sr')).toBeNull();
    expect(text(row.querySelector('.row-title'))).toBe('Internal staffing');
  });

  it('ticks a task done in place: emits, toasts, keeps it in the list until cleared, and Clear can be undone', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    const toasts = TestBed.inject(CollabToastService);
    const toggled: string[] = [];
    fixture.componentInstance.TaskToggled.subscribe((id) => toggled.push(id));
    const box = q<HTMLInputElement>(host, `[data-testid="tasks-check-${ID.budget}"]`);
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(toggled).toEqual([ID.budget]);
    expect(toasts.Current()?.Message).toBe('Task completed');
    expect(toasts.Current()?.Undo).toBeUndefined();
    const row = q(host, `[data-testid="tasks-open-list"] [data-testid="tasks-row-${ID.budget}"]`);
    expect(row.querySelector('.row-title')?.className).toContain('done-text');
    expect(text(row.querySelector('.chip.ok.hide-narrow'))).toBe('Done');
    q<HTMLButtonElement>(host, `[data-testid="tasks-clear-${ID.budget}"]`).click();
    fixture.detectChanges();
    expect(host.querySelector(`[data-testid="tasks-open-list"] [data-testid="tasks-row-${ID.budget}"]`)).toBeNull();
    expect(text(q(host, '[data-testid="tasks-done-details"] summary'))).toBe('Done (2)');
    expect(toasts.Current()?.Message).toBe('Cleared from this list. It is under Done.');
    toasts.Current()?.Undo?.();
    fixture.detectChanges();
    expect(host.querySelector(`[data-testid="tasks-open-list"] [data-testid="tasks-row-${ID.budget}"]`)).toBeTruthy();
  });

  it('filters by Status into one flat list, shows Clear, and shows the no-match state with Clear filters', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    choose(q<HTMLSelectElement>(host, 'select#task-st'), 'blocked');
    fixture.detectChanges();
    const flat = [...host.querySelectorAll('[data-testid="tasks-filtered-list"] .row-title')].map((r) => text(r));
    expect(flat).toEqual(['Budget review']);
    expect(host.querySelector('.task-row.sub')).toBeNull();
    expect(q(host, '.filt-trigger').classList.contains('is-on')).toBe(true);
    expect(q(host, '.filt-trigger .filt-badge').textContent).toBe('1');
    q<HTMLButtonElement>(host, '.task-filters > button.btn.ghost.sm').click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-filtered-list"]')).toBeNull();
    const search = q<HTMLInputElement>(host, '#task-q');
    search.value = 'nothing like this';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text(q(host, '.card.pad p.fw6'))).toBe('No tasks match.');
    q<HTMLButtonElement>(host, '[data-testid="tasks-empty-clear-btn"]').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.SearchQuery).toBe('');
    expect(host.querySelector('[data-testid="tasks-open-list"]')).toBeTruthy();
  });

  it('filters by Assigned to: You, and by Assigned by', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    choose(q<HTMLSelectElement>(host, 'select#task-to'), 'Ada Lovell');
    fixture.detectChanges();
    expect([...host.querySelectorAll('[data-testid="tasks-filtered-list"] .row-title')].map((r) => text(r))).toEqual(['Discovery readout', 'Kickoff deck']);
    choose(q<HTMLSelectElement>(host, 'select#task-to'), '');
    choose(q<HTMLSelectElement>(host, 'select#task-by'), 'Ada Lovell');
    fixture.detectChanges();
    expect([...host.querySelectorAll('[data-testid="tasks-filtered-list"] .row-title')].map((r) => text(r))).toEqual(['Budget review']);
  });

  it('opens the phone Filters sheet with the three filters, and Clear all clears them and closes it', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    choose(q<HTMLSelectElement>(host, 'select#task-st'), 'open');
    fixture.detectChanges();
    q<HTMLButtonElement>(host, '.filt-trigger').click();
    fixture.detectChanges();
    const sheet = q(host, '.stub-dlg[data-mode="modal"] .filt-sheet');
    expect(text(host.querySelector('.stub-title'))).toBe('Filters');
    expect([...sheet.querySelectorAll('.filt-field > .filt-lbl')].map((l) => text(l))).toEqual(['Status', 'Assigned to', 'Assigned by']);
    expect(sheet.querySelectorAll('.filt-field > select.select').length).toBe(3);
    expect(sheet.querySelector('select#task-st')).toBeNull();
    expect(text(q(sheet, '.filt-head'))).toBe('1 active Clear all');
    q<HTMLButtonElement>(sheet, '.filt-head .link-btn').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.StatFilter).toBe('');
    expect(host.querySelector('.filt-sheet')).toBeNull();
  });

  it('shows the Board with Open / In progress / Blocked / Done columns and their counts', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    const views: CollabDec11TasksViewMode[] = [];
    fixture.componentInstance.ViewModeChanged.subscribe((v) => views.push(v));
    q<HTMLButtonElement>(host, '[data-testid="tasks-view-board"]').click();
    fixture.detectChanges();
    expect(views).toEqual(['board']);
    const heads = [...host.querySelectorAll('.grid-board > section.card > .card-head')].map((h) => text(h));
    expect(heads).toEqual(['Open 2', 'In progress 1', 'Blocked 1', 'Done 1']);
    expect(text(q(host, `[data-testid="tasks-board-card-${ID.budget}"] .chip.err`))).toBe('2 days late');
    expect(text(q(host, `[data-testid="tasks-board-card-${ID.budget}"] .t-xs.muted`))).toBe('Due Fri Oct 10');
  });

  it('shows the Timeline grouped by due date, earliest first, marking today and overdue', () => {
    const fixture = createTasks();
    const host = fixture.nativeElement as HTMLElement;
    q<HTMLButtonElement>(host, '[data-testid="tasks-view-timeline"]').click();
    fixture.detectChanges();
    expect(text(q(host, '.card.pad > .sec-head'))).toBe('Timeline by due date 5 tasks · earliest first');
    const groups = [...host.querySelectorAll('ol.tl > li.tl-group')];
    expect(groups.map((g) => g.getAttribute('data-testid'))).toEqual(['tasks-tl-group--5', 'tasks-tl-group--2', 'tasks-tl-group-0', 'tasks-tl-group-2', 'tasks-tl-group-5']);
    expect(groups[0].className).toBe('tl-group');
    expect(groups[1].classList.contains('is-late')).toBe(true);
    expect(text(groups[1].querySelector('.tl-date .t-sm'))).toBe('2 days ago · overdue');
    expect(groups[2].classList.contains('now')).toBe(true);
    expect(text(groups[2].querySelector('.tl-date'))).toBe('Today Due today');
    expect(text(groups[0].querySelector('.chip.ok'))).toBe('Done');
  });

  it('opens a task from a row', () => {
    const fixture = createTasks();
    const opened: string[] = [];
    fixture.componentInstance.TaskOpened.subscribe((id) => opened.push(id));
    q<HTMLButtonElement>(fixture.nativeElement as HTMLElement, `[data-testid="tasks-open-${ID.budget}"]`).click();
    expect(opened).toEqual([ID.budget]);
  });

  it('shows Outcomes built from the space priorities: cards, twist to linked tasks, open, add, and the unlinked tasks', () => {
    const fixture = createTasks();
    fixture.componentRef.setInput('PrioritiesItems', PRIORITIES);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const opened: string[] = [];
    let added = 0;
    fixture.componentInstance.OutcomeOpened.subscribe((id) => opened.push(id));
    fixture.componentInstance.AddOutcomeRequested.subscribe(() => added++);
    q<HTMLButtonElement>(host, '[data-testid="tasks-view-priorities"]').click();
    fixture.detectChanges();
    expect(text(q(host, '[data-testid="tasks-view-priorities"]'))).toBe('Outcomes');
    expect(text(q(host, '.sec-head h2.sec-title'))).toBe('Agreed outcomes (1)');
    const card = q(host, `section.card.o-card#oc-${ID.outcome}`);
    expect(text(card.querySelector('.o-title'))).toBe('Faster onboarding 0 of 1 tasks done · Ada Lovell');
    expect(text(card.querySelector('.o-pct'))).toBe('0%');
    expect(card.querySelector('.o-bar')?.getAttribute('aria-label')).toBe('0% of the way from 0 to 1');
    expect(card.querySelector('.o-kids')).toBeNull();
    const twist = q<HTMLButtonElement>(card, '.o-twist');
    expect(twist.getAttribute('aria-label')).toBe('Show tasks for Faster onboarding, 0 of 1 done');
    twist.click();
    fixture.detectChanges();
    expect(text(card.querySelector('.o-kids > p.t-xs.muted'))).toBe('Progress is counted from these tasks.');
    expect(text(card.querySelector('.o-kids .task-row .row-title'))).toBe('Discovery readout');
    q<HTMLButtonElement>(card, '.o-title').click();
    q<HTMLButtonElement>(host, '[data-testid="tasks-add-outcome-btn"]').click();
    const newTasks: Array<{ outcomeId?: string | null }> = [];
    fixture.componentInstance.NewTaskRequested.subscribe((e) => newTasks.push(e));
    q<HTMLButtonElement>(card, `[data-testid="tasks-outcome-add-task-${ID.outcome}"]`).click();
    expect(opened).toEqual([ID.outcome]);
    expect(added).toBe(1);
    expect(newTasks).toEqual([{ outcomeId: ID.outcome }]);
    expect(text(q(host, '[data-testid="tasks-outcomes-loose"] summary'))).toBe('Not linked to an outcome (3)');
  });

  it('opens At-risk outcomes by default, shows their status chip, and hides Add outcome from a client', () => {
    const outcomes: CollabDec11TaskOutcomeItem[] = [
      { Id: ID.outcome, Title: 'Margin to 45%', Kind: 'metric', Status: 'At risk', Base: 30, Current: 41, Target: 45, Suffix: '%' },
    ];
    const fixture = createTasks({ staff: false, me: 'Casey Morgan' });
    fixture.componentRef.setInput('Outcomes', outcomes);
    fixture.componentRef.setInput('InitialView', 'priorities');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const card = q(host, '.o-card');
    expect(text(card.querySelector('.chip.warn'))).toBe('At risk');
    const bar = q(card, '.o-bar');
    expect(['warn', 'hide-narrow'].every((c) => bar.classList.contains(c))).toBe(true);
    expect(text(card.querySelector('.o-pct'))).toBe('73%');
    expect(text(card.querySelector('.o-title .t-sm'))).toBe('41% · target 45%');
    expect(text(card.querySelector('.o-kids > p'))).toBe('Progress comes from the number, updated at each check-in. These tasks support it and do not move the number.');
    expect(text(q(host, '.sec-head .t-sm.muted'))).toBe('1 at risk');
    expect(host.querySelector('[data-testid="tasks-add-outcome-btn"]')).toBeNull();
  });

  it('renders the Align-style Outcomes dashboard: overall alignment score, clickable status tiles, and audience-filtered KPI scorecard editing', () => {
    const outcomes: CollabDec11TaskOutcomeItem[] = [
      { Id: ID.outcome, Title: 'Publish v2.1 standard', Kind: 'metric', Status: 'On track', Base: 0, Current: 80, Target: 100, Suffix: '%' },
      { Id: '10000000-0000-4000-8000-000000000099', Title: 'Certify partner labs', Kind: 'metric', Status: 'At risk', Base: 0, Current: 40, Target: 100, Suffix: '%' },
    ];
    const metrics = [
      { Id: '20000000-0000-4000-8000-000000000001', Title: 'Review turnaround', Group: 'Delivery', Current: 84, Target: 95, Suffix: '%', Band: 'Shared' as const, OwnerName: 'Ada Lovell', DueDate: 'Q4' },
      { Id: '20000000-0000-4000-8000-000000000002', Title: 'Internal margin', Group: 'Finance', Current: 52, Target: 60, Suffix: '%', Band: 'Team' as const, OwnerName: 'Ada Lovell' },
    ];
    const fixture = createTasks({ staff: true, write: true });
    fixture.componentRef.setInput('Outcomes', outcomes);
    fixture.componentRef.setInput('PrioritiesMetrics', metrics);
    fixture.componentRef.setInput('InitialView', 'priorities');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(text(q(host, '[data-testid="tasks-align-overall-pct"]'))).toBe('60%');
    expect(host.querySelectorAll('[data-testid^="tasks-kpi-card-"]').length).toBe(2);

    // Clicking "At risk" tile filters outcomes to only At risk.
    q<HTMLButtonElement>(host, '[data-testid="tasks-align-tile-At risk"]').click();
    fixture.detectChanges();
    expect(host.querySelectorAll('section.card.o-card').length).toBe(1);
    expect(host.querySelector('#oc-10000000-0000-4000-8000-000000000099')).not.toBeNull();

    // Staff can click a KPI card to update its value inline.
    const updates: Array<{ Id: string; Current: number }> = [];
    fixture.componentInstance.MetricUpdated.subscribe((e) => updates.push(e));
    q<HTMLButtonElement>(host, '[data-testid="tasks-kpi-trigger-20000000-0000-4000-8000-000000000001"]').click();
    fixture.detectChanges();
    const input = q<HTMLInputElement>(host, '[data-testid="tasks-kpi-edit-input"]');
    input.value = '91';
    input.dispatchEvent(new Event('input'));
    q<HTMLButtonElement>(host, '[data-testid="tasks-kpi-edit-save"]').click();
    fixture.detectChanges();
    expect(updates).toEqual([{ Id: '20000000-0000-4000-8000-000000000001', Current: 91 }]);

    // Staff can also open the full Edit key metric modal to update title/target/owner/unit or delete the metric.
    const edits: Array<{ Id: string; Title: string; Target: number; Suffix: string }> = [];
    const deletes: string[] = [];
    fixture.componentInstance.MetricEdited.subscribe((e) => edits.push({ Id: e.Id, Title: e.Title, Target: e.Target, Suffix: e.Suffix }));
    fixture.componentInstance.MetricDeleted.subscribe((id) => deletes.push(id));
    q<HTMLButtonElement>(host, '[data-testid="tasks-kpi-edit-details-20000000-0000-4000-8000-000000000001"]').click();
    fixture.detectChanges();
    expect(text(q(host, '.stub-title'))).toBe('Edit key metric');
    const titleInput = q<HTMLInputElement>(host, '[data-testid="kpi-new-title"]');
    titleInput.value = 'Review turnaround SLA';
    titleInput.dispatchEvent(new Event('input'));
    const targetInput = q<HTMLInputElement>(host, '[data-testid="kpi-new-target"]');
    targetInput.value = '98';
    targetInput.dispatchEvent(new Event('input'));
    const stub = fixture.debugElement.query(By.directive(StubDialogComponent)).componentInstance as StubDialogComponent;
    stub.Submitted.emit();
    fixture.detectChanges();
    expect(edits).toEqual([{ Id: '20000000-0000-4000-8000-000000000001', Title: 'Review turnaround SLA', Target: 98, Suffix: '%' }]);

    q<HTMLButtonElement>(host, '[data-testid="tasks-kpi-edit-details-20000000-0000-4000-8000-000000000001"]').click();
    fixture.detectChanges();
    q<HTMLButtonElement>(host, '[data-testid="kpi-edit-delete"]').click();
    fixture.detectChanges();
    expect(deletes).toEqual(['20000000-0000-4000-8000-000000000001']);

    // Client preview strips Team KPIs and disables editing.
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();
    expect(host.querySelectorAll('[data-testid^="tasks-kpi-card-"]').length).toBe(1);
    expect(host.querySelector('[data-testid="tasks-kpi-card-20000000-0000-4000-8000-000000000002"]')).toBeNull();
    expect(q<HTMLButtonElement>(host, '[data-testid="tasks-kpi-trigger-20000000-0000-4000-8000-000000000001"]').disabled).toBe(true);
    expect(host.querySelector('[data-testid="tasks-add-kpi-btn"]')).toBeNull();
    expect(host.querySelector('[data-testid="tasks-hero-add-outcome-btn"]')).toBeNull();
  });

  it('filters the Timeline by quick date presets and custom From / To dates, with empty-range recovery', () => {
    const tasksWithUndated: CollabDec11TaskItem[] = [
      ...TASKS,
      {
        id: '10000000-0000-4000-8000-000000000088',
        title: 'Backlog spike',
        status: 'Open',
        dueLabel: 'No due date',
        dueOffsetDays: null,
        assigneeName: 'Ada Lovell',
        assigneeInitials: 'AL',
        band: 'Shared',
        canToggle: true,
        isNotifyOn: false,
      },
    ];
    const fixture = createTasks({ tasks: tasksWithUndated });
    const host = fixture.nativeElement as HTMLElement;
    q<HTMLButtonElement>(host, '[data-testid="tasks-view-timeline"]').click();
    fixture.detectChanges();
    expect(host.querySelectorAll('ol.tl > li.tl-group').length).toBe(6);

    // Preset: Overdue (only incomplete past-due tasks, not Done Kickoff deck at -5).
    q<HTMLButtonElement>(host, '[data-testid="tasks-tl-preset-overdue"]').click();
    fixture.detectChanges();
    expect([...host.querySelectorAll('ol.tl > li.tl-group')].map((g) => g.getAttribute('data-testid'))).toEqual(['tasks-tl-group--2']);
    expect(text(q(host, '.card.pad > .sec-head'))).toBe('Timeline by due date 1 of 6 tasks · earliest first');

    // Preset: Next 7 days (offsets 0, 2, 5).
    q<HTMLButtonElement>(host, '[data-testid="tasks-tl-preset-7d"]').click();
    fixture.detectChanges();
    expect([...host.querySelectorAll('ol.tl > li.tl-group')].map((g) => g.getAttribute('data-testid'))).toEqual([
      'tasks-tl-group-0',
      'tasks-tl-group-2',
      'tasks-tl-group-5',
    ]);

    // Preset: No due date.
    q<HTMLButtonElement>(host, '[data-testid="tasks-tl-preset-undated"]').click();
    fixture.detectChanges();
    expect([...host.querySelectorAll('ol.tl > li.tl-group')].map((g) => g.getAttribute('data-testid'))).toEqual(['tasks-tl-group-none']);

    // Custom From / To date range (today .. today + 2 days).
    const isoPlus = (days: number): string => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const fromInput = q<HTMLInputElement>(host, '[data-testid="tasks-tl-from"]');
    const toInput = q<HTMLInputElement>(host, '[data-testid="tasks-tl-to"]');
    fromInput.value = isoPlus(0);
    fromInput.dispatchEvent(new Event('change'));
    toInput.value = isoPlus(2);
    toInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect([...host.querySelectorAll('ol.tl > li.tl-group')].map((g) => g.getAttribute('data-testid'))).toEqual([
      'tasks-tl-group-0',
      'tasks-tl-group-2',
    ]);

    // Empty date range keeps filter bar visible and offers recovery.
    fromInput.value = isoPlus(60);
    fromInput.dispatchEvent(new Event('change'));
    toInput.value = isoPlus(90);
    toInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-timeline-date-filter"]')).not.toBeNull();
    expect(text(q(host, '[data-testid="tasks-tl-date-empty"]'))).toContain('No tasks due in this date range.');
    q<HTMLButtonElement>(host, '[data-testid="tasks-tl-empty-clear"]').click();
    fixture.detectChanges();
    expect(host.querySelectorAll('ol.tl > li.tl-group').length).toBe(6);
  });

  it('always exposes the Outcomes tab when AlwaysShowOutcomes is set and lets staff create a scorecard KPI via modal', () => {
    const fixture = createTasks({ tasks: [], staff: true, write: true });
    fixture.componentRef.setInput('AlwaysShowOutcomes', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="tasks-view-priorities"]')).not.toBeNull();

    q<HTMLButtonElement>(host, '[data-testid="tasks-view-priorities"]').click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-kpi-empty"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="tasks-outcomes-empty"]')).not.toBeNull();

    const created: Array<{ Title: string; Group: string; Current: number; Target: number; Prefix: string; Suffix: string; Band: string; OwnerName?: string; DueDate?: string | null }> = [];
    fixture.componentInstance.MetricCreateRequested.subscribe((e) => created.push(e));

    q<HTMLButtonElement>(host, '[data-testid="tasks-add-kpi-btn"]').click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-add-kpi-dialog"]')).not.toBeNull();

    const setInput = (testid: string, value: string): void => {
      const el = q<HTMLInputElement>(host, `[data-testid="${testid}"]`);
      el.value = value;
      el.dispatchEvent(new Event('input'));
    };
    const stub = fixture.debugElement.query(By.directive(StubDialogComponent)).componentInstance as StubDialogComponent;

    // Empty title shows validation error and does not emit.
    stub.Submitted.emit();
    fixture.detectChanges();
    expect(created).toEqual([]);
    expect(text(q(host, '[data-testid="kpi-new-error"]'))).toContain('Enter a metric name.');

    // Valid KPI emits MetricCreateRequested, closes modal, and toasts.
    setInput('kpi-new-title', 'Pilot site uptime');
    setInput('kpi-new-group', 'SLA');
    setInput('kpi-new-current', '98.5');
    setInput('kpi-new-target', '99.9');
    setInput('kpi-new-suffix', '%');
    setInput('kpi-new-owner', 'Ada Lovell');
    setInput('kpi-new-due', '2026-12-31');
    stub.Submitted.emit();
    fixture.detectChanges();

    expect(created).toEqual([
      {
        Title: 'Pilot site uptime',
        Group: 'SLA',
        Current: 98.5,
        Target: 99.9,
        Prefix: '',
        Suffix: '%',
        Band: 'Shared',
        OwnerName: 'Ada Lovell',
        DueDate: '2026-12-31',
      },
    ]);
    expect(host.querySelector('[data-testid="tasks-add-kpi-dialog"]')).toBeNull();
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Metric added');
  });
});

// ---------------------------------------------------------------------------------------------------------------------

const DRAWER_TASK: CollabTaskDrawerTask = {
  Id: ID.readout,
  Title: 'Discovery readout',
  Kind: 'Deliverable',
  Band: 'Shared',
  Status: 'Open',
  Priority: 'High',
  OwnerName: 'Ada Lovell',
  AssignedByName: 'Ben Ortiz',
  DueLabel: 'Thu Oct 9',
  LateLabel: '1 day late',
  Description: 'Summarise interviews.',
  SignOff: { State: 'requested', ByName: 'Casey Morgan' },
};

function createDrawer(opts: { task?: CollabTaskDrawerTask; staff?: boolean; write?: boolean; me?: string } = {}): ComponentFixture<CollabTaskDrawerComponent> {
  const fixture = withStubDialog(CollabTaskDrawerComponent);
  fixture.componentRef.setInput('Task', opts.task ?? DRAWER_TASK);
  fixture.componentRef.setInput('SubTasks', [{ Id: ID.outline, Title: 'Draft outline', OwnerName: 'Ben Ortiz', DueLabel: 'Today', Done: false }]);
  fixture.componentRef.setInput('Comments', [{ AuthorName: 'Ben Ortiz', TimeLabel: '2h ago', Text: 'First pass is up.' }]);
  fixture.componentRef.setInput('LinkedFile', { Id: 'F1', Title: 'Readout.pdf', Folder: 'Deliverables', FileName: 'Readout.pdf' });
  fixture.componentRef.setInput('People', [{ Name: 'Ada Lovell' }, { Name: 'Ben Ortiz' }, { Name: 'Casey Morgan', IsExternal: true }]);
  fixture.componentRef.setInput('TimeCost', { Logged: '4.5 h (3.6 h billable)', Estimate: '7 h', AIRuns: '2 runs · $0.38' });
  fixture.componentRef.setInput('IsStaff', opts.staff ?? true);
  fixture.componentRef.setInput('CanWrite', opts.write ?? true);
  fixture.componentRef.setInput('CurrentUserName', opts.me ?? 'Ada Lovell');
  fixture.componentRef.setInput('ClientOrgName', 'Northwind');
  fixture.componentRef.setInput('FirmName', 'Meridian');
  fixture.detectChanges();
  return fixture;
}

describe('CollabTaskDrawerComponent', () => {
  it('renders the design drawer: chips, sign-off, facts, description, file, sub-tasks, time & cost, comments, footer', () => {
    const host = createDrawer().nativeElement as HTMLElement;
    expect(q(host, '.stub-dlg').getAttribute('data-mode')).toBe('drawer');
    expect(text(q(host, '.stub-title'))).toBe('Discovery readout');
    expect([...q(host, '[data-testid="task-drawer-chips"]').children].map((c) => `${c.className}|${text(c)}`)).toEqual([
      'chip brand|Deliverable',
      'chip shared|Shared with Northwind',
      'chip warn|High priority',
    ]);
    expect(text(q(host, '.signoff-card .fw7.t-sm'))).toBe('Waiting for Casey Morgan to sign off');
    expect(host.querySelector('[data-testid="task-drawer-signoff-btn"]')).toBeNull();
    expect([...host.querySelectorAll('dl.facts:not(.team-cost dl) > dt')].map((d) => text(d))).toEqual(['Status', 'Owner', 'Due']);
    expect([...q<HTMLSelectElement>(host, 'select[aria-label="Status"]').options].map((o) => o.value)).toEqual(['Open', 'In progress', 'Blocked', 'Done']);
    expect(text(host.querySelectorAll('dl.facts > dd')[1])).toBe('AL Ada Lovell assigned by Ben Ortiz');
    expect(text(host.querySelectorAll('dl.facts > dd')[2])).toBe('Thu Oct 9 · 1 day late');
    expect(text(q(host, '[data-testid="task-drawer-description"] p.secondary'))).toBe('Summarise interviews.');
    expect(text(q(host, '.link-card'))).toBe('PDF Readout.pdf Deliverables · Open file');
    expect(text(q(host, '[data-testid="task-drawer-subtasks"] h3'))).toBe('Sub-tasks (0 of 1 done)');
    expect(text(q(host, '.check-list > label'))).toBe('Draft outline Ben · Today');
    expect(q(host, '.sub-new input#new-sub')).toBeTruthy();
    expect([...q<HTMLSelectElement>(host, 'select#new-sub-w').options].map((o) => `${o.value}${o.selected ? '*' : ''}`)).toEqual(['Ada Lovell*', 'Ben Ortiz', 'Casey Morgan']);
    expect(text(q(host, 'details.team-cost > summary'))).toBe('Time & cost Meridian team only, never sent to clients');
    expect(text(q(host, 'details.team-cost dl.facts'))).toBe('Logged 4.5 h (3.6 h billable) Estimate 7 h AI runs 2 runs · $0.38');
    expect(text(q(host, '[data-testid="task-drawer-comments"] h3'))).toBe('Comments (1)');
    expect(text(q(host, '.quote-box'))).toBe('Ben Ortiz 2h ago First pass is up.');
    expect([...q(host, '.dlg-foot').querySelectorAll('button')].map((b) => text(b))).toEqual(['Discuss in chat', 'Close']);
  });

  it('projects into the real dialog shell: drawer mode, title, body and footer', () => {
    // jsdom has no modal dialogs; open it as a plain open dialog.
    const proto = HTMLDialogElement.prototype;
    const polyfilled = !('showModal' in proto);
    if (polyfilled) {
      Object.defineProperty(proto, 'showModal', { configurable: true, value(this: HTMLDialogElement) { this.setAttribute('open', ''); } });
      Object.defineProperty(proto, 'close', { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute('open'); } });
    }
    const fixture = TestBed.createComponent(CollabTaskDrawerComponent);
    fixture.componentRef.setInput('Task', DRAWER_TASK);
    fixture.componentRef.setInput('CanWrite', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const dialog = q<HTMLDialogElement>(host, 'dialog');
    expect(dialog.className).toBe('drawer');
    expect(text(q(dialog, '.dlg-head h2'))).toBe('Discovery readout');
    expect(q(dialog, '.dlg-body [data-testid="task-drawer-description"]')).toBeTruthy();
    expect([...q(dialog, '.dlg-foot').querySelectorAll('button')].map((b) => text(b))).toEqual(['Discuss in chat', 'Close']);
    fixture.destroy();
    if (polyfilled) {
      Reflect.deleteProperty(proto, 'showModal');
      Reflect.deleteProperty(proto, 'close');
    }
  });

  it('shows a client no audience chip, no time & cost and no sub-task form, and a read-only status on a task not theirs', () => {
    const host = createDrawer({ staff: false, me: 'Casey Morgan' }).nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="task-drawer-band"]')).toBeNull();
    expect(host.querySelector('details.team-cost')).toBeNull();
    expect(host.querySelector('.sub-new')).toBeNull();
    expect(text(q(host, '[data-testid="task-drawer-status-chip"]'))).toBe('Open');
    expect(q<HTMLInputElement>(host, '.check-list input[type="checkbox"]').disabled).toBe(true);
    expect(host.querySelector('[data-testid="task-drawer-desc-edit"]')).toBeNull();
  });

  it('shows the Team-only chip to staff in a mixed space, and the blocked card while blocked', () => {
    const host = createDrawer({ task: { ...DRAWER_TASK, Band: 'Team', Status: 'Blocked', BlockedReason: 'Waiting on data access' } }).nativeElement as HTMLElement;
    expect(text(q(host, '[data-testid="task-drawer-band"]'))).toBe('Team only');
    expect(q(host, '[data-testid="task-drawer-band"]').className).toBe('chip team');
    expect(text(q(host, '.card.warn-card.pad'))).toBe('Blocked: Waiting on data access');
    expect(text(q(host, '[data-testid="task-drawer-chips"] .chip.err'))).toBe('Blocked');
  });

  it('changes status and emits it', () => {
    const fixture = createDrawer();
    const host = fixture.nativeElement as HTMLElement;
    const events: CollabTaskStatusChangeEvent[] = [];
    fixture.componentInstance.StatusChanged.subscribe((e) => events.push(e));
    choose(q<HTMLSelectElement>(host, '[data-testid="task-drawer-status"]'), 'Blocked');
    fixture.detectChanges();
    expect(events).toEqual([{ TaskId: ID.readout, Status: 'Blocked' }]);
    expect(text(q(host, '[data-testid="task-drawer-chips"] .chip.err'))).toBe('Blocked');
  });

  it('edits, saves and cancels the description', () => {
    const fixture = createDrawer();
    const host = fixture.nativeElement as HTMLElement;
    const toasts = TestBed.inject(CollabToastService);
    const saved: CollabTaskDescriptionSaveEvent[] = [];
    fixture.componentInstance.DescriptionSaved.subscribe((e) => saved.push(e));
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-desc-edit"]').click();
    fixture.detectChanges();
    const area = q<HTMLTextAreaElement>(host, 'textarea#task-desc.textarea');
    expect(area.value).toBe('Summarise interviews.');
    expect(document.activeElement).toBe(area);
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-desc-cancel"]').click();
    fixture.detectChanges();
    expect(host.querySelector('textarea')).toBeNull();
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-desc-edit"]').click();
    fixture.detectChanges();
    q<HTMLTextAreaElement>(host, 'textarea#task-desc').value = '  Readout with three options.  ';
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-desc-save"]').click();
    fixture.detectChanges();
    expect(saved).toEqual([{ TaskId: ID.readout, Description: 'Readout with three options.' }]);
    expect(toasts.Current()?.Message).toBe('Description saved');
    expect(text(q(host, 'p.secondary'))).toBe('Readout with three options.');
  });

  it('opens an empty description straight in the editor, with no Cancel', () => {
    const emptyHost = createDrawer({ task: { ...DRAWER_TASK, Description: '' } }).nativeElement as HTMLElement;
    expect(emptyHost.querySelector('textarea#task-desc')).toBeTruthy();
    expect(emptyHost.querySelector('[data-testid="task-drawer-desc-cancel"]')).toBeNull();
  });

  it('lets the signer sign off: emits, toasts, records the comment and shows the new state', () => {
    const fixture = createDrawer({ me: 'Casey Morgan' });
    const host = fixture.nativeElement as HTMLElement;
    const toasts = TestBed.inject(CollabToastService);
    const signed: CollabTaskSignOffDecisionEvent[] = [];
    fixture.componentInstance.SignedOff.subscribe((e) => signed.push(e));
    expect(text(q(host, '.signoff-card .fw7'))).toBe('Ada Lovell requested your sign-off');
    expect(text(q(host, '.signoff-card p.t-sm.muted'))).toBe('Signing off confirms this deliverable is accepted as presented.');
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-signoff-btn"]').click();
    fixture.detectChanges();
    expect(signed).toEqual([{ TaskId: ID.readout, Comment: 'Signed off and approved.' }]);
    expect(toasts.Current()?.Message).toBe('Deliverable signed off');
    expect(text(q(host, '.signoff-card .fw7'))).toBe('Signed off by you');
    expect(host.querySelector('[data-testid="task-drawer-signoff-btn"]')).toBeNull();
    expect(text(host.querySelectorAll('.quote-box')[1])).toBe('Casey Morgan Just now Signed off and approved.');
    expect(text(q(host, '[data-testid="task-drawer-comments"] h3'))).toBe('Comments (2)');
  });

  it('asks for changes with the comment box text', () => {
    const fixture = createDrawer({ me: 'Casey Morgan' });
    const host = fixture.nativeElement as HTMLElement;
    const asked: CollabTaskSignOffDecisionEvent[] = [];
    fixture.componentInstance.ChangesRequested.subscribe((e) => asked.push(e));
    q<HTMLInputElement>(host, '#task-cmt').value = 'Add the cost table.';
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-changes-btn"]').click();
    fixture.detectChanges();
    expect(asked).toEqual([{ TaskId: ID.readout, Comment: 'Add the cost table.' }]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Sent back for changes');
    expect(text(q(host, '.signoff-card .fw7'))).toBe('You asked for changes');
  });

  it('asks for changes with the standard line when the comment box is empty', () => {
    const fixture = createDrawer({ me: 'Casey Morgan' });
    const asked: CollabTaskSignOffDecisionEvent[] = [];
    fixture.componentInstance.ChangesRequested.subscribe((e) => asked.push(e));
    q<HTMLButtonElement>(fixture.nativeElement as HTMLElement, '[data-testid="task-drawer-changes-btn"]').click();
    expect(asked).toEqual([{ TaskId: ID.readout, Comment: 'Requested revisions before final sign-off.' }]);
  });

  it('posts a comment with Post or Enter, ignores an empty one, and drops its echo once the host feeds it back', () => {
    const fixture = createDrawer();
    const host = fixture.nativeElement as HTMLElement;
    const posted: CollabTaskCommentEvent[] = [];
    fixture.componentInstance.CommentPosted.subscribe((e) => posted.push(e));
    const input = q<HTMLInputElement>(host, '#task-cmt');
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-comment-post"]').click();
    expect(posted).toEqual([]);
    input.value = 'Looks good';
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-comment-post"]').click();
    input.value = 'Shipping Friday';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(posted.map((p) => p.Text)).toEqual(['Looks good', 'Shipping Friday']);
    expect(input.value).toBe('');
    expect(host.querySelectorAll('.quote-box').length).toBe(3);
    fixture.componentRef.setInput('Comments', [
      { AuthorName: 'Ben Ortiz', TimeLabel: '2h ago', Text: 'First pass is up.' },
      { AuthorName: 'Ada Lovell', TimeLabel: 'Just now', Text: 'Looks good' },
    ]);
    fixture.detectChanges();
    expect([...host.querySelectorAll('.quote-box')].map((b) => text(b.lastElementChild))).toEqual(['First pass is up.', 'Looks good', 'Shipping Friday']);
  });

  it('shows No comments yet, and hides the comment box and Discuss when the viewer cannot write', () => {
    const fixture = createDrawer({ write: false });
    fixture.componentRef.setInput('Comments', []);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(text(q(host, '[data-testid="task-drawer-comments"] p.t-sm.muted'))).toBe('No comments yet.');
    expect(host.querySelector('#task-cmt')).toBeNull();
    expect([...q(host, '.dlg-foot').querySelectorAll('button')].map((b) => text(b))).toEqual(['Close']);
  });

  it('adds a sub-task with owner and due date (Add or Enter) and toggles one with an undoable toast', () => {
    const fixture = createDrawer();
    const host = fixture.nativeElement as HTMLElement;
    const added: CollabTaskSubTaskAddEvent[] = [];
    const toggled: CollabTaskSubTaskToggleEvent[] = [];
    fixture.componentInstance.SubTaskAdded.subscribe((e) => added.push(e));
    fixture.componentInstance.SubTaskToggled.subscribe((e) => toggled.push(e));
    q<HTMLInputElement>(host, '#new-sub').value = 'Book room';
    choose(q<HTMLSelectElement>(host, '#new-sub-w'), 'Casey Morgan');
    q<HTMLInputElement>(host, '#new-sub-d').value = '2026-12-20';
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-sub-add"]').click();
    const title = q<HTMLInputElement>(host, '#new-sub');
    title.value = 'Send agenda';
    title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(added).toEqual([
      { ParentTaskId: ID.readout, Title: 'Book room', Owner: { Name: 'Casey Morgan', IsExternal: true }, DueDate: '2026-12-20' },
      { ParentTaskId: ID.readout, Title: 'Send agenda', Owner: { Name: 'Casey Morgan', IsExternal: true }, DueDate: null },
    ]);
    expect(title.value).toBe('');

    const toasts = TestBed.inject(CollabToastService);
    const box = q<HTMLInputElement>(host, `[data-testid="task-drawer-sub-${ID.outline}"]`);
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(toggled).toEqual([{ TaskId: ID.outline, Done: true }]);
    expect(toasts.Current()?.Message).toBe('Task completed');
    expect(text(q(host, '[data-testid="task-drawer-subtasks"] h3'))).toBe('Sub-tasks (1 of 1 done)');
    toasts.Current()?.Undo?.();
    fixture.detectChanges();
    expect(toggled[1]).toEqual({ TaskId: ID.outline, Done: false });
    expect(toasts.Current()?.Message).toBe('Task reopened');
    expect(text(q(host, '[data-testid="task-drawer-subtasks"] h3'))).toBe('Sub-tasks (0 of 1 done)');
  });

  it('opens the linked file, asks to discuss in chat, and closes', () => {
    const fixture = createDrawer();
    const host = fixture.nativeElement as HTMLElement;
    const files: string[] = [];
    const discuss: string[] = [];
    let closed = 0;
    fixture.componentInstance.FileOpened.subscribe((id) => files.push(id));
    fixture.componentInstance.DiscussRequested.subscribe((id) => discuss.push(id));
    fixture.componentInstance.Closed.subscribe(() => closed++);
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-file-open"]').click();
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-discuss"]').click();
    q<HTMLButtonElement>(host, '[data-testid="task-drawer-close"]').click();
    expect(files).toEqual(['F1']);
    expect(discuss).toEqual([ID.readout]);
    expect(closed).toBe(1);
  });

  it('has no sub-task section on a sub-task with no children, and none when nothing can be added', () => {
    const fixture = createDrawer({ task: { ...DRAWER_TASK, ParentId: ID.budget } });
    fixture.componentRef.setInput('SubTasks', []);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="task-drawer-subtasks"]')).toBeNull();
  });
});

// ---------------------------------------------------------------------------------------------------------------------

function createNewDialog(mixed = true): ComponentFixture<CollabTaskNewDialogComponent> {
  const fixture = withStubDialog(CollabTaskNewDialogComponent);
  fixture.componentRef.setInput('People', [{ Name: 'Ada Lovell' }, { Name: 'Casey Morgan', IsExternal: true }]);
  fixture.componentRef.setInput('IsMixedSpace', mixed);
  fixture.componentRef.setInput('ClientOrgName', 'Northwind');
  fixture.componentRef.setInput('FirmName', 'Meridian');
  fixture.detectChanges();
  return fixture;
}

function stubOf<T>(fixture: ComponentFixture<T>): StubDialogComponent {
  return fixture.debugElement.query(By.directive(StubDialogComponent)).componentInstance as StubDialogComponent;
}

describe('CollabTaskNewDialogComponent', () => {
  it('renders the design form: title, owner, due in three days, deliverable, and who can see it', () => {
    const host = createNewDialog().nativeElement as HTMLElement;
    expect(q(host, '.stub-dlg').getAttribute('data-mode')).toBe('modal');
    expect(text(q(host, '.stub-title'))).toBe('New task or deliverable');
    const title = q<HTMLInputElement>(host, '.form-field > input#ntk-t.input');
    expect(title.required).toBe(true);
    expect(title.placeholder).toBe('e.g., Confirm Phase 2 kickoff date');
    expect([...q<HTMLSelectElement>(host, '.cols.even select#ntk-w').options].map((o) => text(o))).toEqual(['Ada Lovell', 'Casey Morgan']);
    const expected = new Date();
    expected.setDate(expected.getDate() + 3);
    expect(q<HTMLInputElement>(host, 'input#ntk-d[type="date"]').value).toBe(
      `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}-${String(expected.getDate()).padStart(2, '0')}`,
    );
    expect(text(q<HTMLInputElement>(host, '#ntk-k').parentElement)).toBe('Deliverable (supports formal sign-off)');
    expect(text(q(host, '[data-testid="task-new-audience"]'))).toBe('Who can see this? Shared with Northwind Meridian team only');
    expect(q<HTMLInputElement>(host, '[data-testid="task-new-shared"]').checked).toBe(true);
    expect([...q(host, '.dlg-foot').querySelectorAll('button')].map((b) => `${b.type}|${text(b)}`)).toEqual(['submit|Create task', 'button|Cancel']);
  });

  it('creates the task with what was entered, closes and toasts; an empty title creates nothing', () => {
    const fixture = createNewDialog();
    const host = fixture.nativeElement as HTMLElement;
    const created: CollabTaskCreateEvent[] = [];
    fixture.componentInstance.Created.subscribe((e) => created.push(e));
    const stub = stubOf(fixture);
    stub.Submitted.emit();
    expect(created).toEqual([]);
    expect(stub.CloseCount).toBe(0);
    q<HTMLInputElement>(host, '#ntk-t').value = '  Confirm kickoff date ';
    choose(q<HTMLSelectElement>(host, '#ntk-w'), '1');
    q<HTMLInputElement>(host, '#ntk-d').value = '2026-12-31';
    q<HTMLInputElement>(host, '#ntk-k').checked = true;
    const team = q<HTMLInputElement>(host, '[data-testid="task-new-team"]');
    team.checked = true;
    team.dispatchEvent(new Event('change'));
    stub.Submitted.emit();
    expect(created).toEqual([
      { Title: 'Confirm kickoff date', Owner: { Name: 'Casey Morgan', IsExternal: true }, DueDate: '2026-12-31', IsDeliverable: true, Band: 'Team' },
    ]);
    expect(stub.CloseCount).toBe(1);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Task created');
  });

  it('has no audience choice in a space with no outside people, and creates Team tasks there; Cancel only closes', () => {
    const fixture = createNewDialog(false);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="task-new-audience"]')).toBeNull();
    const created: CollabTaskCreateEvent[] = [];
    let closed = 0;
    fixture.componentInstance.Created.subscribe((e) => created.push(e));
    fixture.componentInstance.Closed.subscribe(() => closed++);
    q<HTMLButtonElement>(host, '[data-testid="task-new-cancel"]').click();
    expect(closed).toBe(1);
    expect(created).toEqual([]);
    q<HTMLInputElement>(host, '#ntk-t').value = 'Prep notes';
    stubOf(fixture).Submitted.emit();
    expect(created[0].Band).toBe('Team');
    expect(created[0].Owner).toEqual({ Name: 'Ada Lovell' });
  });

  it('offers an Outcome picker when Outcomes are provided, preselects DefaultOutcomeId, and emits OutcomeId', () => {
    const fixture = createNewDialog();
    fixture.componentRef.setInput('Outcomes', [
      { Id: ID.outcome, Title: 'Faster onboarding' },
      { Id: '10000000-0000-4000-8000-000000000099', Title: 'Launch compliance' },
    ]);
    fixture.componentRef.setInput('DefaultOutcomeId', ID.outcome);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const select = q<HTMLSelectElement>(host, '[data-testid="task-new-outcome"]');
    expect([...select.options].map((o) => text(o))).toEqual(['No outcome', 'Faster onboarding', 'Launch compliance']);
    expect(select.value).toBe(ID.outcome);

    const created: CollabTaskCreateEvent[] = [];
    fixture.componentInstance.Created.subscribe((e) => created.push(e));
    q<HTMLInputElement>(host, '#ntk-t').value = 'Verify pilot checklist';
    stubOf(fixture).Submitted.emit();
    expect(created[0].OutcomeId).toBe(ID.outcome);
  });
});
