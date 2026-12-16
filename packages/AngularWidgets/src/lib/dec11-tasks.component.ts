import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UUIDMap, UUIDSet, UUIDsEqual } from '@memberjunction/global';
import type {
  CollabKpiCreateEvent,
  CollabKpiMetricItem,
  CollabKpiUpdateEvent,
  CollabPriorityCreateEvent,
  CollabPriorityOkrItem,
} from './space-priorities-okrs.component';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { CollabToastService } from './toast';
import { AvatarTintOf } from './ui-helpers';

/** Task lifecycle state displayed in the Tasks surface. */
export type CollabDec11TaskStatus = 'Open' | 'In progress' | 'Blocked' | 'Done';

/** View shown by the Tasks toolbar's view switch. `priorities` is the Outcomes view. */
export type CollabDec11TasksViewMode = 'list' | 'priorities' | 'board' | 'timeline';

/** Quick date filter presets for the Timeline view. */
export type CollabDec11TimelineDatePreset = '' | 'overdue' | '7d' | '30d' | 'undated';

/**
 * The Status filter: `''` all tasks, `open` active, `mine` assigned to you, `signoff` waiting on a sign-off,
 * `blocked`, `done`. `others` and `outcomes` are older values the Status filter no longer offers; they filter nothing.
 */
export type CollabDec11TasksStatFilter = '' | 'open' | 'mine' | 'signoff' | 'blocked' | 'done' | 'others' | 'outcomes';

/** Exact widget metric item alias re-exported from Priorities & OKRs. */
export type SpaceKpiMetricWidgetItem = CollabKpiMetricItem;

/** Exact widget priority item alias re-exported from Priorities & OKRs. */
export type SpacePriorityWidgetItem = CollabPriorityOkrItem;

/** Full metric edit payload emitted from the Edit key metric modal. */
export interface CollabKpiEditEvent extends CollabKpiCreateEvent {
  Id: string;
}

/** One task row rendered across List, Board, Timeline and Outcomes views. */
export interface CollabDec11TaskItem {
  id: string;
  parentId?: string | null;
  /** The outcome this task is linked to; the Outcomes view lists it under that outcome. */
  outcomeId?: string | null;
  title: string;
  kind?: string | null;
  status: CollabDec11TaskStatus;
  priority?: string | null;
  dueLabel: string;
  dueOffsetDays: number | null;
  lateLabel?: string | null;
  assigneeName: string;
  assigneeInitials: string;
  assigneeExternal?: boolean;
  assignedByName?: string | null;
  band?: 'Team' | 'Shared';
  /** The sign-off line (`Waiting for Casey to sign off`); a task with one counts under Sign-offs. */
  signoffLabel?: string | null;
  canToggle: boolean;
  isNotifyOn: boolean;
}

/** Emitted when a supporting priority task or deliverable changes progress inside Priorities & OKRs. */
export interface CollabDec11PriorityProgressEvent {
  source: 'task' | 'deliverable';
  id: string;
  priorityId: string | null;
}

/** How an outcome measures progress: from its linked tasks, from a number, or done / not done. */
export type CollabDec11OutcomeKind = 'tasks' | 'metric' | 'milestone';

/** An outcome's state, in the order the Outcomes view sorts them. */
export type CollabDec11OutcomeStatus = 'At risk' | 'On track' | 'Not started' | 'Achieved';

/**
 * One agreed outcome in the Outcomes view. Its tasks are the `Tasks` whose `outcomeId` is this outcome's `Id`.
 * A `tasks` outcome counts progress from them; a `metric` outcome from `Base` → `Current` → `Target`;
 * a `milestone` outcome is `Done` or not, by `DueLabel`.
 */
export interface CollabDec11TaskOutcomeItem {
  Id: string;
  Title: string;
  Kind: CollabDec11OutcomeKind;
  Status?: CollabDec11OutcomeStatus | null;
  OwnerName?: string | null;
  Band?: 'Team' | 'Shared';
  Base?: number | null;
  Current?: number | null;
  Target?: number | null;
  Prefix?: string;
  Suffix?: string;
  DueLabel?: string | null;
  Done?: boolean;
}

type TaskRowMode = 'top' | 'sub' | 'flat';
type TasksBody = 'list' | 'filtered' | 'board' | 'timeline' | 'outcomes';

interface StatusOptionModel {
  Id: CollabDec11TasksStatFilter;
  Label: string;
  Count: number;
}

interface ViewModeOption {
  Id: CollabDec11TasksViewMode;
  Label: string;
}

interface BoardColumnModel {
  status: CollabDec11TaskStatus;
  items: CollabDec11TaskItem[];
}

interface TimelineGroupModel {
  key: string;
  dateLabel: string;
  relativeLabel: string;
  isNow: boolean;
  isLate: boolean;
  items: CollabDec11TaskItem[];
}

interface OutcomeCardModel {
  Outcome: CollabDec11TaskOutcomeItem;
  /** Every visible task linked to the outcome. */
  Linked: CollabDec11TaskItem[];
  /** The linked tasks that match the toolbar filters. */
  Shown: CollabDec11TaskItem[];
  ShownDone: number;
  IsOpen: boolean;
  Pct: number;
  Measure: string;
  BarClass: string;
  BarLabel: string;
  ChipClass: string;
  How: string;
}

interface AlignStatusTileModel {
  Id: '' | CollabDec11OutcomeStatus;
  Label: string;
  Count: number;
  ToneClass: string;
}

interface AlignKpiCardModel {
  Metric: CollabKpiMetricItem;
  Pct: number;
  Tone: 'ok' | 'warn' | 'err';
  BarClass: string;
  CurrentText: string;
  TargetText: string;
}

const BOARD_STATUSES: readonly CollabDec11TaskStatus[] = ['Open', 'In progress', 'Blocked', 'Done'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const OUTCOME_ORDER: readonly CollabDec11OutcomeStatus[] = ['At risk', 'On track', 'Not started', 'Achieved'];
const OUTCOME_CHIP: Readonly<Record<CollabDec11OutcomeStatus, string>> = {
  'Not started': '',
  'On track': 'brand',
  'At risk': 'warn',
  Achieved: 'ok',
};
/** Tasks with no due date sort after every dated task on the Timeline. */
const NO_DUE_SORT_KEY = 9999;

const TIMELINE_DATE_PRESETS: ReadonlyArray<{ Id: CollabDec11TimelineDatePreset; Label: string }> = [
  { Id: '', Label: 'All dates' },
  { Id: 'overdue', Label: 'Overdue' },
  { Id: '7d', Label: 'Next 7 days' },
  { Id: '30d', Label: 'Next 30 days' },
  { Id: 'undated', Label: 'No due date' },
];

const DEFAULT_KPI_GROUPS: readonly string[] = ['Delivery', 'Adoption', 'Quality', 'SLA', 'Finance', 'Operations'];

/**
 * The space's Tasks surface: search and filters (Status, Assigned to, Assigned by; a Filters sheet on a phone), and four
 * views: List (open tasks with their sub-tasks, then Done), Board, Timeline by due date, and Outcomes (agreed outcomes with
 * their linked tasks). A pure widget: it reports opens, completions and requests through outputs.
 */
@Component({
  selector: 'mjc-dec11-tasks',
  standalone: true,
  imports: [NgTemplateOutlet, CollabDialogComponent, CollabIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (VisibleTasks.length === 0 && OutcomeList.length === 0 && VisibleKpiMetrics.length === 0 && !(AlwaysShowOutcomes && CanEditOutcomes)) {
      <main class="main-pane" data-testid="dec11-tasks-root"><div class="container"><div class="card pad" data-testid="tasks-empty-state"><p class="fw6">No tasks yet.</p><p class="t-sm muted" style="margin-top:var(--mj-space-1)">Tasks appear here when someone assigns work in this space.</p></div></div></main>
    } @else {
      <main class="main-pane" data-testid="dec11-tasks-root"><div class="container wide">
        <div class="toolbar" data-testid="tasks-toolbar">
          <div class="toolbar-l">
            <input class="input" id="task-q" style="min-width:210px" placeholder="Search tasks…" aria-label="Search tasks" data-testid="tasks-search-input" [value]="SearchQuery" (input)="OnSearchInput($event)" />
            <button type="button" class="filt-trigger show-narrow" [class.is-on]="ActiveFilterCount > 0" data-testid="tasks-filters-trigger" aria-haspopup="dialog" [attr.aria-label]="ActiveFilterCount ? 'Filters, ' + ActiveFilterCount + ' active' : 'Filters'" (click)="OpenFilters()"><mjc-icon Name="filter" />@if (ActiveFilterCount) {<span class="filt-badge" aria-hidden="true">{{ ActiveFilterCount }}</span>}</button>
            <div class="task-filters">
              <ng-container *ngTemplateOutlet="statusSelectTpl; context: { $implicit: true }" />
              <ng-container *ngTemplateOutlet="assignedToSelectTpl; context: { $implicit: true }" />
              <ng-container *ngTemplateOutlet="assignedBySelectTpl; context: { $implicit: true }" />
              @if (IsFiltered) {<button type="button" class="btn ghost sm" data-testid="tasks-clear-btn" (click)="ClearFilters()">Clear</button>}
            </div>
          </div>
          <div class="toolbar-r">
            <div class="seg" role="group" aria-label="Task view" data-testid="tasks-view-switch">
              @for (mode of ViewModes; track mode.Id) {
                <button type="button" class="seg-btn" [attr.data-testid]="'tasks-view-' + mode.Id" [attr.aria-pressed]="ActiveView === mode.Id" (click)="SelectViewMode(mode.Id)">{{ mode.Label }}</button>
              }
            </div>
          </div>
        </div>

        @switch (Body) {
          @case ('board') {
            <div class="grid-board" data-testid="tasks-board-view">
              @for (col of BoardColumns; track col.status) {
                <section class="card" [attr.data-testid]="'tasks-board-col-' + col.status"><div class="card-head"><span class="fw7 t-sm">{{ col.status }}</span><span class="tab-cnt">{{ col.items.length }}</span></div>
                  <div class="col" style="padding:var(--mj-space-2-5);gap:var(--mj-space-2)">
                    @for (task of col.items; track task.id) {
                      <button type="button" class="card pad" style="text-align:left;padding:var(--mj-space-3);display:flex;flex-direction:column;gap:var(--mj-space-1-5);box-shadow:none" [attr.data-testid]="'tasks-board-card-' + task.id" (click)="TaskOpened.emit(task.id)">
                        <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1)">@if (task.kind) {<span class="chip brand">{{ task.kind }}</span>}@if (task.lateLabel && !IsDone(task)) {<span class="chip err">{{ task.lateLabel }}</span>}<ng-container *ngTemplateOutlet="lockMarkTpl; context: { $implicit: task }" /></div>
                        <div class="fw6 t-sm">{{ task.title }}</div>
                        <div class="row" style="justify-content:space-between;margin-top:var(--mj-space-0-5)"><span class="t-xs muted">Due {{ task.dueLabel }}</span><span [class]="AvatarClass(task, 'xs')" aria-hidden="true">{{ task.assigneeInitials }}</span></div>
                      </button>
                    } @empty {
                      <p class="t-sm muted" style="padding:var(--mj-space-1-5)">None</p>
                    }
                  </div></section>
              }
            </div>
          }

          @case ('timeline') {
            @if (MatchingTasks.length) {
              <div class="card pad" data-testid="tasks-timeline-view">
                <div class="sec-head"><h2 class="sec-title">Timeline by due date</h2><span class="t-sm muted">{{ HasTimelineDateFilter ? TimelineFilteredTasks.length + ' of ' + MatchingTasks.length : TimelineFilteredTasks.length }} tasks · earliest first</span></div>
                <div class="mjc-tl-filter-bar" role="region" aria-label="Filter timeline by due date" data-testid="tasks-timeline-date-filter">
                  <div class="mjc-tl-presets" role="group" aria-label="Date range presets">
                    @for (preset of TimelineDatePresets; track preset.Id) {
                      <button
                        type="button"
                        class="mjc-tl-preset"
                        [class.is-on]="IsTimelinePresetActive(preset.Id)"
                        [attr.aria-pressed]="IsTimelinePresetActive(preset.Id)"
                        [attr.data-testid]="'tasks-tl-preset-' + (preset.Id || 'all')"
                        (click)="SelectTimelineDatePreset(preset.Id)">
                        {{ preset.Label }}
                      </button>
                    }
                  </div>
                  <div class="mjc-tl-dates">
                    <label class="mjc-tl-date-field">
                      <span>From</span>
                      <input type="date" class="input" aria-label="Due from" data-testid="tasks-tl-from" [value]="TimelineDateFrom" (change)="OnTimelineDateFromChange($event)" />
                    </label>
                    <label class="mjc-tl-date-field">
                      <span>To</span>
                      <input type="date" class="input" aria-label="Due to" data-testid="tasks-tl-to" [value]="TimelineDateTo" (change)="OnTimelineDateToChange($event)" />
                    </label>
                    @if (HasTimelineDateFilter) {
                      <button type="button" class="btn ghost sm" data-testid="tasks-tl-clear-dates" (click)="ClearTimelineDateFilter()">Clear dates</button>
                    }
                  </div>
                </div>
                @if (TimelineGroups.length) {
                  <ol class="tl">
                    @for (group of TimelineGroups; track group.key) {
                      <li class="tl-group" [class.now]="group.isNow" [class.is-late]="group.isLate" [attr.data-testid]="'tasks-tl-group-' + group.key">
                        <div class="tl-date"><span class="fw7">{{ group.dateLabel }}</span><span class="t-sm" [class.late]="group.isLate" [class.muted]="!group.isLate">{{ group.relativeLabel }}{{ group.isLate ? ' · overdue' : '' }}</span></div>
                        <span class="tl-dot" aria-hidden="true"></span>
                        <ul class="tl-items">
                          @for (task of group.items; track task.id) {
                            <li><button type="button" class="tl-item" [attr.data-testid]="'tasks-tl-item-' + task.id" (click)="TaskOpened.emit(task.id)">
                              <span class="grow"><span class="row-title" [class.done-text]="IsDone(task)" style="display:block"><ng-container *ngTemplateOutlet="lockMarkTpl; context: { $implicit: task }" />{{ task.title }}</span><span class="t-sm muted">{{ task.kind ? task.kind + ' · ' : '' }}{{ task.assigneeName }}{{ task.signoffLabel && !IsDone(task) ? ' · ' + task.signoffLabel : '' }}</span></span>
                              @if (IsDone(task)) {<span class="chip ok">Done</span>} @else if (StateOf(task) === 'Blocked') {<span class="chip err">Blocked</span>} @else if (StateOf(task) === 'In progress') {<span class="chip">In progress</span>}
                              <span [class]="AvatarClass(task, 'sm')" aria-hidden="true">{{ task.assigneeInitials }}</span>
                            </button></li>
                          }
                        </ul>
                      </li>
                    }
                  </ol>
                } @else {
                  <div class="mjc-align-empty" data-testid="tasks-tl-date-empty">
                    <span class="t-sm muted">No tasks due in this date range.</span>
                    <button type="button" class="btn sm" data-testid="tasks-tl-empty-clear" (click)="ClearTimelineDateFilter()">Show all dates</button>
                  </div>
                }
              </div>
            } @else {
              <ng-container *ngTemplateOutlet="noMatchTpl" />
            }
          }

          @case ('outcomes') {
            <div class="col" style="gap:var(--mj-space-4)" data-testid="tasks-outcomes-view">
              <!-- Align-style Executive Alignment Dashboard -->
              <section class="card mjc-align-dash" aria-label="Outcomes alignment summary" data-testid="tasks-outcomes-align-dash">
                @if (CanEditOutcomes) {
                  <div class="mjc-align-dash-head" data-testid="tasks-outcomes-actions">
                    <div class="col" style="gap:2px">
                      <span class="fw7 t-sm">Outcomes &amp; Metrics</span>
                      <span class="t-xs muted">Track agreed outcomes, linked deliverables, and key metrics</span>
                    </div>
                    <div class="row" style="gap:var(--mj-space-2);flex-wrap:wrap">
                      <button type="button" class="btn sm" data-testid="tasks-hero-add-kpi-btn" (click)="OpenKpiDialog()"><mjc-icon Name="plus" /><span>Add metric</span></button>
                      <button type="button" class="btn primary sm" data-testid="tasks-hero-add-outcome-btn" (click)="AddOutcomeRequested.emit()"><mjc-icon Name="plus" /><span>Add outcome</span></button>
                    </div>
                  </div>
                }
                <div class="mjc-align-hero">
                  <div class="mjc-align-score">
                    <div class="mjc-align-score-top">
                      <span class="t-xs fw7 muted" style="text-transform:uppercase;letter-spacing:0.04em">Overall alignment</span>
                      <span class="mjc-align-score-num" data-testid="tasks-align-overall-pct">{{ OverallAlignmentPct }}%</span>
                    </div>
                    <span [class]="OverallAlignmentBarClass" role="img" [attr.aria-label]="'Overall alignment ' + OverallAlignmentPct + '%'"><span [style.width.%]="OverallAlignmentPct"></span></span>
                    <span class="t-xs muted">{{ AlignSummarySub }}</span>
                  </div>
                  <div class="mjc-align-tiles" role="group" aria-label="Filter outcomes by status" data-testid="tasks-align-tiles">
                    @for (tile of AlignStatusTiles; track tile.Id) {
                      <button
                        type="button"
                        [class]="'mjc-align-tile ' + tile.ToneClass"
                        [class.is-on]="OutcomeStatusFilter === tile.Id"
                        [attr.aria-pressed]="OutcomeStatusFilter === tile.Id"
                        [attr.data-testid]="'tasks-align-tile-' + (tile.Id || 'all')"
                        (click)="SelectOutcomeStatusFilter(tile.Id)">
                        <span class="mjc-align-tile-n">{{ tile.Count }}</span>
                        <span class="mjc-align-tile-lbl">{{ tile.Label }}</span>
                      </button>
                    }
                  </div>
                </div>
              </section>

              <!-- Key Metrics Grid -->
              @if (AlignKpiCards.length || CanEditOutcomes) {
                <section class="col" style="gap:var(--mj-space-2)" aria-label="Key metrics" data-testid="tasks-outcomes-kpi-grid">
                  <div class="mjc-align-sec-head">
                    <h3 class="mjc-align-sec-title"><mjc-icon Name="target" /><span>Key metrics ({{ AlignKpiCards.length }})</span></h3>
                    <div class="row" style="gap:var(--mj-space-2-5);flex-wrap:wrap">
                      @if (AlignKpiCards.length) {
                        <span class="t-xs muted">{{ KpiOnTargetCount }} of {{ AlignKpiCards.length }} on target{{ CanEditOutcomes ? ' · click a metric to update' : '' }}</span>
                      }
                      @if (CanEditOutcomes) {
                        <button type="button" class="btn sm" data-testid="tasks-add-kpi-btn" (click)="OpenKpiDialog()"><mjc-icon Name="plus" /><span>Add metric</span></button>
                      }
                    </div>
                  </div>
                  @if (AlignKpiCards.length) {
                    <div class="mjc-align-kpi-grid">
                      @for (kpi of AlignKpiCards; track kpi.Metric.Id) {
                        <article class="mjc-align-kpi-card" [class.is-editable]="CanEditOutcomes" [attr.data-testid]="'tasks-kpi-card-' + kpi.Metric.Id">
                          @if (EditingKpiId && SameUuid(EditingKpiId, kpi.Metric.Id)) {
                            <div class="col" style="gap:var(--mj-space-2)" data-testid="tasks-kpi-inline-edit">
                              <div class="mjc-align-kpi-top">
                                <span class="fw6 t-sm">{{ kpi.Metric.Title }}</span>
                                <button type="button" class="btn ghost sm" [attr.data-testid]="'tasks-kpi-inline-details-' + kpi.Metric.Id" (click)="OpenEditKpiDialog(kpi.Metric)"><mjc-icon Name="edit" /><span>Details</span></button>
                              </div>
                              <div class="mjc-align-kpi-edit">
                                <input
                                  type="number"
                                  class="input"
                                  [attr.aria-label]="'Current value for ' + kpi.Metric.Title"
                                  data-testid="tasks-kpi-edit-input"
                                  [value]="EditingKpiValue"
                                  (input)="OnEditingKpiInput($event)"
                                  (keydown.enter)="SaveKpiEdit(kpi.Metric)"
                                  (keydown.escape)="CancelKpiEdit()" />
                                <button type="button" class="btn primary sm" data-testid="tasks-kpi-edit-save" (click)="SaveKpiEdit(kpi.Metric)">Save</button>
                                <button type="button" class="btn ghost sm" (click)="CancelKpiEdit()">Cancel</button>
                              </div>
                            </div>
                          } @else {
                            <div class="mjc-align-kpi-top">
                              <div class="row" style="gap:var(--mj-space-1-5);flex-wrap:wrap">
                                <span class="chip">{{ kpi.Metric.Group }}</span>
                                @if (IsStaff && IsMixedSpace && kpi.Metric.Band === 'Team') {
                                  <span class="chip team" [title]="TeamOnlyLabel"><mjc-icon Name="lock" /> Team</span>
                                }
                              </div>
                              @if (CanEditOutcomes) {
                                <button
                                  type="button"
                                  class="icon-btn"
                                  style="width:26px;height:26px"
                                  title="Edit metric details"
                                  [attr.aria-label]="'Edit ' + kpi.Metric.Title + ' details'"
                                  [attr.data-testid]="'tasks-kpi-edit-details-' + kpi.Metric.Id"
                                  (click)="OpenEditKpiDialog(kpi.Metric)">
                                  <mjc-icon Name="edit" />
                                </button>
                              }
                            </div>
                            <button
                              type="button"
                              class="mjc-align-kpi-btn"
                              [disabled]="!CanEditOutcomes"
                              [attr.aria-label]="CanEditOutcomes ? 'Update ' + kpi.Metric.Title : kpi.Metric.Title"
                              [attr.data-testid]="'tasks-kpi-trigger-' + kpi.Metric.Id"
                              (click)="StartKpiEdit(kpi.Metric)">
                              <span class="fw6 t-sm">{{ kpi.Metric.Title }}</span>
                              <div class="mjc-align-kpi-val">
                                <span class="mjc-align-kpi-cur">{{ kpi.CurrentText }}</span>
                                <span class="mjc-align-kpi-tgt">/ {{ kpi.TargetText }}</span>
                                <span [class]="'mjc-align-kpi-pct ' + kpi.Tone">{{ kpi.Pct }}%</span>
                              </div>
                              <span [class]="kpi.BarClass" role="img" [attr.aria-label]="kpi.Metric.Title + ' at ' + kpi.Pct + '%'"><span [style.width.%]="kpi.Pct"></span></span>
                              @if (kpi.Metric.OwnerName || kpi.Metric.DueDate) {
                                <div class="mjc-align-kpi-meta">
                                  <span>{{ kpi.Metric.OwnerName || '' }}</span>
                                  <span>{{ kpi.Metric.DueDate ? 'Target ' + kpi.Metric.DueDate : '' }}</span>
                                </div>
                              }
                            </button>
                          }
                        </article>
                      }
                    </div>
                  } @else {
                    <div class="mjc-align-empty" data-testid="tasks-kpi-empty">
                      <span class="t-sm muted">No key metrics yet. Add measurable metrics (SLA, adoption, delivery rate) to track alongside your outcomes.</span>
                      <button type="button" class="btn sm" data-testid="tasks-kpi-empty-add-btn" (click)="OpenKpiDialog()"><mjc-icon Name="plus" /><span>Add metric</span></button>
                    </div>
                  }
                </section>
              }

              <div class="col" style="gap:var(--mj-space-2-5)">
                <div class="sec-head">
                  <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1) var(--mj-space-3)"><h2 class="sec-title"><mjc-icon Name="target" /><span>Agreed outcomes ({{ OutcomeList.length }})</span></h2><span class="t-sm muted">{{ OutcomeTally }}</span>@if (OutcomeStatusFilter) {<button type="button" class="btn ghost sm" data-testid="tasks-align-clear-filter" (click)="SelectOutcomeStatusFilter('')">Show all</button>}</div>
                  @if (CanEditOutcomes) {<button type="button" class="btn sm" data-testid="tasks-add-outcome-btn" (click)="AddOutcomeRequested.emit()"><mjc-icon Name="plus" /><span>Add outcome</span></button>}
                </div>
                @for (card of FilteredOutcomeCards; track card.Outcome.Id) {
                  <section class="card o-card" [id]="'oc-' + card.Outcome.Id" [attr.data-testid]="'tasks-outcome-' + card.Outcome.Id">
                    <div class="o-head">
                      <button type="button" class="o-title" title="Open outcome details and check-ins" [attr.data-testid]="'tasks-outcome-open-' + card.Outcome.Id" (click)="OutcomeOpened.emit(card.Outcome.Id)">
                        <span class="row-title" style="display:block">{{ card.Outcome.Title }}</span>
                        <span class="t-sm muted">{{ card.Measure }}{{ card.Outcome.OwnerName ? ' · ' + card.Outcome.OwnerName : '' }}</span>
                      </button>
                      <span class="t-sm fw6 o-pct">{{ card.Pct }}%</span>
                      <span [class]="card.BarClass" role="img" [attr.aria-label]="card.BarLabel"><span [style.width.%]="card.Pct"></span></span>
                      @if (card.Outcome.Status) {<span [class]="card.ChipClass">{{ card.Outcome.Status }}</span>}
                      @if (EffectiveCanWrite) {
                        <button type="button" class="btn ghost sm" title="Add a task under this outcome" [attr.aria-label]="'Add task under ' + card.Outcome.Title" [attr.data-testid]="'tasks-outcome-add-task-' + card.Outcome.Id" (click)="NewTaskRequested.emit({ outcomeId: card.Outcome.Id })"><mjc-icon Name="plus" /><span>Add task</span></button>
                      }
                      @if (card.Linked.length) {
                        <button type="button" class="btn ghost sm o-twist" [attr.aria-expanded]="card.IsOpen" [attr.aria-label]="(card.IsOpen ? 'Hide' : 'Show') + ' tasks for ' + card.Outcome.Title + ', ' + card.ShownDone + ' of ' + card.Shown.length + ' done'" [attr.data-testid]="'tasks-outcome-twist-' + card.Outcome.Id" (click)="ToggleOutcome(card.Outcome.Id)">{{ card.ShownDone }}/{{ card.Shown.length }} <mjc-icon [Name]="card.IsOpen ? 'up' : 'down'" /></button>
                      }
                    </div>
                    @if (card.IsOpen && card.Linked.length) {
                      <div class="o-kids">
                        @if (card.Shown.length) {
                          <p class="t-xs muted" style="padding:var(--mj-space-2-5) var(--mj-space-4) var(--mj-space-0-5)">{{ card.How }}</p>
                          <ul class="list">
                            @for (task of card.Shown; track task.id) {
                              <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task, mode: 'top' }" />
                            }
                          </ul>
                        } @else {
                          <p class="t-sm muted" style="padding:var(--mj-space-2) var(--mj-space-4) var(--mj-space-3)">{{ IsFiltered ? 'No linked tasks match the filters.' : 'No tasks linked yet.' + (CanEditOutcomes ? ' Open the outcome and choose Edit to pick them.' : '') }}</p>
                        }
                      </div>
                    }
                  </section>
                } @empty {
                  @if (OutcomeStatusFilter) {
                    <div class="card pad" data-testid="tasks-outcomes-filter-empty"><p class="t-sm muted">No outcomes with status "{{ OutcomeStatusFilter }}".</p></div>
                  } @else {
                    <div class="mjc-align-empty" data-testid="tasks-outcomes-empty">
                      <span class="t-sm muted">No agreed outcomes yet. Add an outcome to track deliverables, metrics, or milestones.</span>
                      @if (CanEditOutcomes) {
                        <button type="button" class="btn primary sm" data-testid="tasks-outcomes-empty-add-btn" (click)="AddOutcomeRequested.emit()"><mjc-icon Name="plus" /><span>Add outcome</span></button>
                      }
                    </div>
                  }
                }
                @if (LooseTasks.length) {
                  <details class="card" data-testid="tasks-outcomes-loose"><summary style="padding:var(--mj-space-3) var(--mj-space-4);font-weight:600;cursor:pointer">Not linked to an outcome ({{ LooseTasks.length }})</summary><ul class="list">
                    @for (task of LooseTasks; track task.id) {
                      <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task, mode: 'top' }" />
                    }
                  </ul></details>
                }
              </div>
            </div>
          }

          @case ('filtered') {
            @if (FilteredRows.length) {
              <ul class="card list" data-testid="tasks-filtered-list">
                @for (task of FilteredRows; track task.id) {
                  <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task, mode: 'flat' }" />
                }
              </ul>
            } @else {
              <ng-container *ngTemplateOutlet="noMatchTpl" />
            }
          }

          @default {
            <section data-testid="tasks-list-view"><div class="sec-head"><h2 class="sec-title" data-testid="tasks-open-heading">Open tasks ({{ OpenCount }})</h2><span class="t-sm muted">{{ MineOpenCount ? MineOpenCount + ' assigned to you, shown first' : 'None assigned to you' }} · use Status above to filter</span></div>
              @if (OneList.length) {
                <ul class="card list" data-testid="tasks-open-list">
                  @for (task of OneList; track task.id) {
                    <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task, mode: 'top' }" />
                  }
                </ul>
              } @else {
                <div class="card pad" data-testid="tasks-open-empty"><p class="t-sm muted">No open tasks.</p></div>
              }
            </section>
            @if (DoneTop.length) {
              <details class="card" data-testid="tasks-done-details"><summary style="padding:var(--mj-space-3) var(--mj-space-4);font-weight:600;cursor:pointer">Done ({{ DoneTop.length }})</summary><ul class="list" data-testid="tasks-done-list">
                @for (task of DoneTop; track task.id) {
                  <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task, mode: 'top' }" />
                }
              </ul></details>
            }
          }
        }
      </div></main>
    }

    @if (FiltersOpen) {
      <mjc-dlg #filtersDlg Mode="modal" Title="Filters" (Closed)="OnFiltersClosed()">
        <div class="filt-sheet" data-testid="tasks-filter-sheet">
          @if (ActiveFilterCount) {<div class="filt-head"><span class="t-sm muted">{{ ActiveFilterCount }} active</span><button type="button" class="link-btn" data-testid="tasks-filters-clear-all" (click)="ClearSheetFilters(filtersDlg)">Clear all</button></div>}
          <label class="filt-field"><span class="filt-lbl">Status</span><ng-container *ngTemplateOutlet="statusSelectTpl; context: { $implicit: false }" /></label>
          <label class="filt-field"><span class="filt-lbl">Assigned to</span><ng-container *ngTemplateOutlet="assignedToSelectTpl; context: { $implicit: false }" /></label>
          <label class="filt-field"><span class="filt-lbl">Assigned by</span><ng-container *ngTemplateOutlet="assignedBySelectTpl; context: { $implicit: false }" /></label>
        </div>
        <ng-container ngProjectAs="[dlgFoot]"><button type="button" class="btn primary sm" (click)="filtersDlg.Close()">Done</button></ng-container>
      </mjc-dlg>
    }

    @if (KpiDialogOpen) {
      <mjc-dlg #kpiDlg Mode="modal" [Title]="EditingMetricId ? 'Edit key metric' : 'Add key metric'" (Closed)="OnKpiDialogClosed()" (Submitted)="SubmitNewKpi(kpiDlg)">
        <div class="col" style="gap:var(--mj-space-3)" data-testid="tasks-add-kpi-dialog">
          <div class="form-field">
            <label for="nkpi-title">Metric name</label>
            <input
              id="nkpi-title"
              class="input"
              required
              placeholder="e.g., Onboarding completion rate"
              data-testid="kpi-new-title"
              [value]="NewKpiTitle"
              (input)="OnNewKpiField('title', $event)" />
          </div>
          <div class="cols even">
            <div class="form-field">
              <label for="nkpi-group">Category</label>
              <input
                id="nkpi-group"
                class="input"
                list="nkpi-group-list"
                placeholder="Delivery"
                data-testid="kpi-new-group"
                [value]="NewKpiGroup"
                (input)="OnNewKpiField('group', $event)" />
              <datalist id="nkpi-group-list">
                @for (grp of KpiGroupSuggestions; track grp) {
                  <option [value]="grp"></option>
                }
              </datalist>
            </div>
            <div class="form-field">
              <label for="nkpi-owner">Owner (optional)</label>
              <input
                id="nkpi-owner"
                class="input"
                list="nkpi-owner-list"
                placeholder="e.g., Ada Lovell"
                data-testid="kpi-new-owner"
                [value]="NewKpiOwner"
                (input)="OnNewKpiField('owner', $event)" />
              <datalist id="nkpi-owner-list">
                @for (person of KpiOwnerSuggestions; track person) {
                  <option [value]="person"></option>
                }
              </datalist>
            </div>
          </div>
          <div class="cols even">
            <div class="form-field">
              <label for="nkpi-current">Current value</label>
              <input
                id="nkpi-current"
                type="number"
                step="any"
                class="input"
                data-testid="kpi-new-current"
                [value]="NewKpiCurrent"
                (input)="OnNewKpiField('current', $event)" />
            </div>
            <div class="form-field">
              <label for="nkpi-target">Target value</label>
              <input
                id="nkpi-target"
                type="number"
                step="any"
                class="input"
                required
                data-testid="kpi-new-target"
                [value]="NewKpiTarget"
                (input)="OnNewKpiField('target', $event)" />
            </div>
          </div>
          <div class="cols even">
            <div class="form-field">
              <label for="nkpi-prefix">Prefix (optional)</label>
              <input
                id="nkpi-prefix"
                class="input"
                placeholder="e.g., $"
                data-testid="kpi-new-prefix"
                [value]="NewKpiPrefix"
                (input)="OnNewKpiField('prefix', $event)" />
            </div>
            <div class="form-field">
              <label for="nkpi-suffix">Unit / Suffix (optional)</label>
              <input
                id="nkpi-suffix"
                class="input"
                placeholder="e.g., %, sites, ms"
                data-testid="kpi-new-suffix"
                [value]="NewKpiSuffix"
                (input)="OnNewKpiField('suffix', $event)" />
            </div>
          </div>
          <div class="form-field">
            <label for="nkpi-due">Target date (optional)</label>
            <input
              id="nkpi-due"
              type="date"
              class="input"
              data-testid="kpi-new-due"
              [value]="NewKpiDueDate"
              (input)="OnNewKpiField('due', $event)" />
          </div>
          @if (IsStaff && IsMixedSpace) {
            <div class="form-field" data-testid="kpi-new-audience">
              <span class="filt-lbl">Who can see this?</span>
              <div class="cols even">
                <label class="radio-card" [class.is-on]="NewKpiBand === 'Shared'">
                  <input type="radio" name="nkpi-band" value="Shared" data-testid="kpi-new-band-shared" [checked]="NewKpiBand === 'Shared'" (change)="NewKpiBand = 'Shared'" />
                  <span>Shared with {{ ClientLabel }}</span>
                </label>
                <label class="radio-card" [class.is-on]="NewKpiBand === 'Team'">
                  <input type="radio" name="nkpi-band" value="Team" data-testid="kpi-new-band-team" [checked]="NewKpiBand === 'Team'" (change)="NewKpiBand = 'Team'" />
                  <span>{{ TeamOnlyLabel }}</span>
                </label>
              </div>
            </div>
          }
          @if (NewKpiError) {
            <p class="t-sm late" role="alert" data-testid="kpi-new-error">{{ NewKpiError }}</p>
          }
        </div>
        <ng-container ngProjectAs="[dlgFoot]">
          <button type="submit" class="btn primary sm" data-testid="kpi-new-submit">{{ EditingMetricId ? 'Save changes' : 'Add metric' }}</button>
          <button type="button" class="btn sm" data-testid="kpi-new-cancel" (click)="kpiDlg.Close()">Cancel</button>
          @if (EditingMetricId) {
            <button type="button" class="btn ghost sm" style="margin-left:auto;color:var(--mj-status-error-text)" data-testid="kpi-edit-delete" (click)="DeleteEditingMetric(kpiDlg)"><mjc-icon Name="trash" /><span>Delete</span></button>
          }
        </ng-container>
      </mjc-dlg>
    }

    <ng-template #statusSelectTpl let-inToolbar>
      <select class="select" [attr.id]="inToolbar ? 'task-st' : null" aria-label="Status" [attr.data-testid]="inToolbar ? 'tasks-filter-status' : 'tasks-sheet-status'" (change)="OnStatusChange($event)">
        @for (opt of StatusOptions; track opt.Id) {
          <option [value]="opt.Id" [selected]="StatFilter === opt.Id">{{ opt.Id ? '' : 'Status: ' }}{{ opt.Label }} ({{ opt.Count }})</option>
        }
      </select>
    </ng-template>

    <ng-template #assignedToSelectTpl let-inToolbar>
      <select class="select" [attr.id]="inToolbar ? 'task-to' : null" aria-label="Assigned to" [attr.data-testid]="inToolbar ? 'tasks-filter-to' : 'tasks-sheet-to'" (change)="OnAssignedToChange($event)">
        <option value="" [selected]="!AssignedToFilter">Assigned to: Anyone</option>
        @if (HasMineTask) {<option [value]="CurrentUserName" [selected]="AssignedToFilter !== '' && SameName(AssignedToFilter, CurrentUserName)">Assigned to: You</option>}
        @for (name of AssigneeOptions; track name) {<option [value]="name" [selected]="AssignedToFilter === name">{{ name }}</option>}
      </select>
    </ng-template>

    <ng-template #assignedBySelectTpl let-inToolbar>
      <select class="select" [attr.id]="inToolbar ? 'task-by' : null" aria-label="Assigned by" [attr.data-testid]="inToolbar ? 'tasks-filter-by' : 'tasks-sheet-by'" (change)="OnAssignedByChange($event)">
        <option value="" [selected]="!AssignedByFilter">Assigned by: Anyone</option>
        @for (name of AssignedByOptions; track name) {<option [value]="name" [selected]="AssignedByFilter === name">{{ name }}</option>}
      </select>
    </ng-template>

    <ng-template #noMatchTpl>
      <div class="card pad" data-testid="tasks-no-match"><p class="fw6">No tasks match.</p><button type="button" class="btn sm" style="margin-top:var(--mj-space-2)" data-testid="tasks-empty-clear-btn" (click)="ClearFilters()">Clear filters</button></div>
    </ng-template>

    <ng-template #lockMarkTpl let-item>
      @if (ShowLock(item)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyLabel"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}
    </ng-template>

    <ng-template #taskRowTpl let-task let-mode="mode">
      <li class="task-li" [attr.data-testid]="'tasks-li-' + task.id"><div class="task-row" [class.sub]="mode === 'sub'" [attr.data-testid]="'tasks-row-' + task.id">
        <label class="tick"><input type="checkbox" [checked]="IsDone(task)" [disabled]="!MayTick(task)" [attr.aria-label]="'Done: ' + task.title" [attr.data-testid]="'tasks-check-' + task.id" (change)="OnTaskChecked(task, $event)" /></label>
        <button type="button" class="task-open" [attr.data-testid]="'tasks-open-' + task.id" (click)="TaskOpened.emit(task.id)">
          <span class="grow">
            <span class="row-title" [class.done-text]="IsDone(task)" style="display:block"><ng-container *ngTemplateOutlet="lockMarkTpl; context: { $implicit: task }" />{{ task.title }}</span>
            <span class="t-sm muted">{{ task.kind ? task.kind + ' · ' : '' }}{{ IsDone(task) ? 'Done' : 'due ' + task.dueLabel }}@if (task.lateLabel && !IsDone(task)) {&ngsp;·&ngsp;<span class="late">{{ task.lateLabel }}</span>}&ngsp;· {{ task.assigneeName }}@if (task.signoffLabel && !IsDone(task)) {&ngsp;·&ngsp;<strong>{{ task.signoffLabel }}</strong>}</span>
          </span>
          @if (StateOf(task) === 'Blocked') {<span class="chip err">Blocked</span>}
          @if (task.priority === 'High' && !IsDone(task)) {<span class="chip warn hide-narrow">High</span>}
          <span [class]="AvatarClass(task, 'sm')" aria-hidden="true">{{ task.assigneeInitials }}</span>
        </button>
        @if (mode === 'top' && KidsOf(task).length) {
          <button type="button" class="btn ghost sm" [attr.aria-expanded]="!IsShut(task)" [attr.data-testid]="'tasks-twist-' + task.id" (click)="ToggleKids(task)">{{ KidsDoneCount(task) }}/{{ KidsOf(task).length }} <mjc-icon [Name]="IsShut(task) ? 'down' : 'up'" /></button>
        }
        @if (IsDone(task) && mode === 'sub') {<span class="chip ok hide-narrow">Done</span>}
        @if (IsDone(task) && mode !== 'sub' && IsKept(task) && StatFilter !== 'done') {
          <span class="chip ok hide-narrow">Done</span><button type="button" class="icon-btn" [attr.aria-label]="'Clear ' + task.title + ' from this list'" title="Clear from this list. It stays under Done." [attr.data-testid]="'tasks-clear-' + task.id" (click)="ClearKept(task)"><mjc-icon Name="x" /></button>
        }
      </div>
        @if (mode === 'top' && KidsOf(task).length && !IsShut(task)) {
          <ul class="list subs" [attr.data-testid]="'tasks-subs-' + task.id">
            @for (kid of KidsOf(task); track kid.id) {
              <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: kid, mode: 'sub' }" />
            }
          </ul>
        }
      </li>
    </ng-template>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabDec11TasksComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly toasts = inject(CollabToastService);

  private tasksInput: ReadonlyArray<CollabDec11TaskItem> = [];
  private kidsByParent = new UUIDMap<CollabDec11TaskItem[]>();
  private initialView: CollabDec11TasksViewMode = 'list';
  private spaceIdValue = '';

  @Input()
  public set SpaceId(value: string | null | undefined) {
    const next = (value ?? '').trim();
    if (this.spaceIdValue && !UUIDsEqual(this.spaceIdValue, next)) {
      this.doneOverrides.Clear();
      this.keptIds.Clear();
      this.shutIds.Clear();
      this.openOutcomeIds.Clear();
      this.outcomesOpenedByDefault = false;
      this.StatFilter = '';
      this.KpiDialogOpen = false;
      this.EditingMetricId = null;
      this.EditingKpiId = null;
      this.EditingKpiValue = '';
      this.NewKpiError = '';
      this.cdr.markForCheck();
    }
    this.spaceIdValue = next;
  }

  public get SpaceId(): string {
    return this.spaceIdValue;
  }

  @Input()
  public set Tasks(value: ReadonlyArray<CollabDec11TaskItem>) {
    this.tasksInput = value ?? [];
    this.kidsByParent = new UUIDMap<CollabDec11TaskItem[]>();
    for (const task of this.tasksInput) {
      if (!task.parentId) continue;
      const kids = this.kidsByParent.Get(task.parentId);
      if (kids) kids.push(task);
      else this.kidsByParent.Set(task.parentId, [task]);
    }
    // A completion made here stays until the data agrees with it, so a refresh in flight does not undo it on screen.
    for (const task of this.tasksInput) {
      const override = this.doneOverrides.Get(task.id);
      if (override !== undefined && override === (task.status === 'Done')) this.doneOverrides.Delete(task.id);
    }
    this.cdr.markForCheck();
  }

  public get Tasks(): ReadonlyArray<CollabDec11TaskItem> {
    return this.tasksInput;
  }

  /** No longer shown: the Tasks surface has no stat strip. */
  @Input() public OutcomesCount = 0;
  /** No longer shown: the Tasks surface has no metric cards. */
  @Input() public PrioritiesMetrics: ReadonlyArray<CollabKpiMetricItem> = [];
  /** The space's priorities. The Outcomes view shows them when `Outcomes` is empty. */
  @Input() public PrioritiesItems: ReadonlyArray<CollabPriorityOkrItem> = [];
  /** No longer shown. */
  @Input() public PriorityGroups: ReadonlyArray<string> = [];
  @Input() public CanWrite = false;
  @Input() public ShowStaffControls = false;
  @Input() public IsClientPreview = false;
  @Input() public CurrentUserName = '';
  /** The space has people from outside the firm, so Team-only items carry a lock mark. */
  @Input() public IsMixedSpace = true;
  /** The outside organization's name ("Shared with Northwind"). */
  @Input() public ClientOrgName = '';
  /** The firm's name ("Meridian team only"). */
  @Input() public FirmName = '';
  /** The space's agreed outcomes for the Outcomes view. Empty: the view is built from `PrioritiesItems`. */
  @Input() public Outcomes: ReadonlyArray<CollabDec11TaskOutcomeItem> = [];
  /** When true, always expose the Outcomes & Scorecard view for editors even when no outcomes or KPIs exist yet. */
  @Input() public AlwaysShowOutcomes = false;

  @Input()
  public set FocusOutcomeId(value: string | null) {
    const clean = (value ?? '').trim();
    if (!clean) return;
    this.openOutcomeIds.Add(clean);
    this.OutcomeStatusFilter = '';
    this.ActiveView = 'priorities';
    this.cdr.markForCheck();
  }

  /** Clears a failed optimistic checkbox override so the row reflects server truth again. */
  public ClearDoneOverride(taskId: string): void {
    this.doneOverrides.Delete(taskId);
    this.keptIds.Delete(taskId);
    this.cdr.markForCheck();
  }

  @Input()
  public set InitialView(value: CollabDec11TasksViewMode) {
    this.initialView = value;
    this.ActiveView = value;
    if (value === 'priorities') this.StatFilter = '';
    this.cdr.markForCheck();
  }

  public get InitialView(): CollabDec11TasksViewMode {
    return this.initialView;
  }

  /** A task was clicked: the host opens its drawer. */
  @Output() public TaskOpened = new EventEmitter<string>();
  /** A task's Done box was ticked or cleared. */
  @Output() public TaskToggled = new EventEmitter<string>();
  /** No longer emitted: the design has no bulk selection. */
  @Output() public TasksBulkDone = new EventEmitter<string[]>();
  /** No longer emitted: the design has no per-task bell. */
  @Output() public TaskNotifyToggled = new EventEmitter<string>();
  /** No longer emitted here: the New task button is in the space header. */
  @Output() public NewTaskRequested = new EventEmitter<{ outcomeId?: string | null }>();
  /** No longer emitted: outcomes are added through `AddOutcomeRequested`. */
  @Output() public PriorityCreateRequested = new EventEmitter<CollabPriorityCreateEvent>();
  /** Emitted when a new key metric is submitted from the Add key metric modal. */
  @Output() public MetricCreateRequested = new EventEmitter<CollabKpiCreateEvent>();
  /** Emitted when an existing key metric's current value is edited inline. */
  @Output() public MetricUpdated = new EventEmitter<CollabKpiUpdateEvent>();
  /** Emitted when an existing key metric's full details are saved from the Edit key metric modal. */
  @Output() public MetricEdited = new EventEmitter<CollabKpiEditEvent>();
  /** Emitted when an existing key metric is deleted from the Edit key metric modal. */
  @Output() public MetricDeleted = new EventEmitter<string>();
  /** No longer emitted. */
  @Output() public PriorityProgressUpdated = new EventEmitter<CollabDec11PriorityProgressEvent>();
  @Output() public ViewModeChanged = new EventEmitter<CollabDec11TasksViewMode>();
  /** An outcome's title was clicked: the host opens its details and check-ins. */
  @Output() public OutcomeOpened = new EventEmitter<string>();
  /** Add outcome was clicked in the Outcomes view. */
  @Output() public AddOutcomeRequested = new EventEmitter<void>();

  public readonly TimelineDatePresets = TIMELINE_DATE_PRESETS;
  public ActiveView: CollabDec11TasksViewMode = 'list';
  public StatFilter: CollabDec11TasksStatFilter = '';
  public SearchQuery = '';
  public AssignedToFilter = '';
  public AssignedByFilter = '';
  public FiltersOpen = false;
  public TimelineDatePreset: CollabDec11TimelineDatePreset = '';
  public TimelineDateFrom = '';
  public TimelineDateTo = '';
  public OutcomeStatusFilter: '' | CollabDec11OutcomeStatus = '';
  public EditingKpiId: string | null = null;
  public EditingKpiValue = '';
  public KpiDialogOpen = false;
  public EditingMetricId: string | null = null;
  public NewKpiTitle = '';
  public NewKpiGroup = 'Delivery';
  public NewKpiCurrent = '0';
  public NewKpiTarget = '100';
  public NewKpiPrefix = '';
  public NewKpiSuffix = '%';
  public NewKpiOwner = '';
  public NewKpiDueDate = '';
  public NewKpiBand: 'Shared' | 'Team' = 'Shared';
  public NewKpiError = '';

  private readonly doneOverrides = new UUIDMap<boolean>();
  /** Tasks completed in this session stay in the open list, marked Done, until cleared. */
  private readonly keptIds = new UUIDSet();
  private readonly shutIds = new UUIDSet();
  private readonly openOutcomeIds = new UUIDSet();
  private outcomesOpenedByDefault = false;

  // ---- Viewer ----

  public get IsStaff(): boolean {
    return this.ShowStaffControls && !this.IsClientPreview;
  }

  public get EffectiveCanWrite(): boolean {
    return this.CanWrite && !this.IsClientPreview;
  }

  public get CanEditOutcomes(): boolean {
    return this.IsStaff && this.EffectiveCanWrite;
  }

  public get TeamOnlyLabel(): string {
    return this.FirmName ? `${this.FirmName} team only` : 'Team only';
  }

  public get ClientLabel(): string {
    return this.ClientOrgName || 'the client';
  }

  // ---- Task sets ----

  /** The tasks this viewer may see: a client never sees Team-only work. */
  public get VisibleTasks(): CollabDec11TaskItem[] {
    return this.IsStaff ? [...this.tasksInput] : this.tasksInput.filter((t) => t.band !== 'Team');
  }

  public get TopLevelTasks(): CollabDec11TaskItem[] {
    const ts = this.VisibleTasks;
    const ids = new UUIDSet();
    for (const t of ts) ids.Add(t.id);
    return ts.filter((t) => !t.parentId || !ids.Has(t.parentId));
  }

  public get StatusOptions(): StatusOptionModel[] {
    const ts = this.VisibleTasks;
    const count = (f: CollabDec11TasksStatFilter): number => ts.filter((t) => this.matchesStatus(t, f)).length;
    return [
      { Id: '', Label: 'All tasks', Count: ts.length },
      { Id: 'open', Label: 'Active', Count: count('open') },
      { Id: 'mine', Label: 'Assigned to you', Count: count('mine') },
      { Id: 'signoff', Label: 'Sign-offs', Count: count('signoff') },
      { Id: 'blocked', Label: 'Blocked', Count: count('blocked') },
      { Id: 'done', Label: 'Done', Count: count('done') },
    ];
  }

  public get HasMineTask(): boolean {
    return this.VisibleTasks.some((t) => this.isMine(t));
  }

  /** Everyone tasks are assigned to, except the viewer (who is the "You" option). */
  public get AssigneeOptions(): string[] {
    const names = new Set<string>();
    for (const t of this.VisibleTasks) {
      const n = t.assigneeName.trim();
      if (n && !this.isMine(t)) names.add(n);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  public get AssignedByOptions(): string[] {
    const names = new Set<string>();
    for (const t of this.VisibleTasks) {
      const n = (t.assignedByName ?? '').trim();
      if (n) names.add(n);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  public get ActiveFilterCount(): number {
    return [this.StatFilter, this.AssignedToFilter, this.AssignedByFilter].filter(Boolean).length;
  }

  public get IsFiltered(): boolean {
    return Boolean(this.SearchQuery.trim() || this.AssignedToFilter || this.AssignedByFilter || this.StatFilter);
  }

  /** The tasks that match the search and the three filters. */
  public get MatchingTasks(): CollabDec11TaskItem[] {
    const q = this.SearchQuery.trim().toLowerCase();
    return this.VisibleTasks.filter(
      (t) =>
        (!q || t.title.toLowerCase().includes(q) || t.assigneeName.toLowerCase().includes(q)) &&
        (!this.AssignedToFilter || this.SameName(t.assigneeName, this.AssignedToFilter)) &&
        (!this.AssignedByFilter || (t.assignedByName ?? '') === this.AssignedByFilter) &&
        this.matchesStatus(t, this.StatFilter),
    );
  }

  public get HasOutcomesView(): boolean {
    return Boolean(
      this.OutcomeList.length ||
      this.VisibleKpiMetrics.length ||
      (this.AlwaysShowOutcomes && this.CanEditOutcomes),
    );
  }

  public get ViewModes(): ViewModeOption[] {
    const modes: ViewModeOption[] = [
      { Id: 'list', Label: 'List' },
      { Id: 'board', Label: 'Board' },
      { Id: 'timeline', Label: 'Timeline' },
    ];
    if (this.HasOutcomesView) modes.push({ Id: 'priorities', Label: 'Outcomes' });
    return modes;
  }

  public get Body(): TasksBody {
    if (this.ActiveView === 'board') return 'board';
    if (this.ActiveView === 'timeline') return 'timeline';
    if (this.ActiveView === 'priorities' && this.HasOutcomesView) return 'outcomes';
    return this.IsFiltered ? 'filtered' : 'list';
  }

  // ---- List ----

  public get OneList(): CollabDec11TaskItem[] {
    return this.TopLevelTasks.filter((t) => !this.IsDone(t) || this.IsKept(t)).sort(
      (a, b) => (this.hasMine(b) ? 1 : 0) - (this.hasMine(a) ? 1 : 0),
    );
  }

  public get DoneTop(): CollabDec11TaskItem[] {
    return this.TopLevelTasks.filter((t) => this.IsDone(t) && !this.IsKept(t));
  }

  public get OpenCount(): number {
    return this.TopLevelTasks.filter((t) => !this.IsDone(t)).length;
  }

  public get MineOpenCount(): number {
    return this.TopLevelTasks.filter((t) => this.hasMine(t) && !this.IsDone(t)).length;
  }

  /** Filtered list: every match, plus tasks completed here that still sit in the list (except under Done). */
  public get FilteredRows(): CollabDec11TaskItem[] {
    const hit = this.MatchingTasks;
    if (!this.StatFilter || this.StatFilter === 'done') return hit;
    const extra = this.VisibleTasks.filter((t) => this.IsKept(t) && this.IsDone(t) && !hit.includes(t));
    return [...hit, ...extra];
  }

  // ---- Board and Timeline ----

  public get BoardColumns(): BoardColumnModel[] {
    const hit = this.MatchingTasks;
    return BOARD_STATUSES.map((status) => ({ status, items: hit.filter((t) => this.StateOf(t) === status) }));
  }

  public get HasTimelineDateFilter(): boolean {
    return Boolean(this.TimelineDatePreset || this.TimelineDateFrom.trim() || this.TimelineDateTo.trim());
  }

  public get TimelineFilteredTasks(): CollabDec11TaskItem[] {
    const base = this.MatchingTasks;
    if (!this.HasTimelineDateFilter) return base;
    const fromOffset = this.parseDateInputToOffset(this.TimelineDateFrom);
    const toOffset = this.parseDateInputToOffset(this.TimelineDateTo);
    if (fromOffset !== null || toOffset !== null) {
      return base.filter((t) => {
        if (t.dueOffsetDays === null) return false;
        if (fromOffset !== null && t.dueOffsetDays < fromOffset) return false;
        if (toOffset !== null && t.dueOffsetDays > toOffset) return false;
        return true;
      });
    }
    switch (this.TimelineDatePreset) {
      case 'overdue':
        return base.filter((t) => t.dueOffsetDays !== null && t.dueOffsetDays < 0 && !this.IsDone(t));
      case '7d':
        return base.filter((t) => t.dueOffsetDays !== null && t.dueOffsetDays >= 0 && t.dueOffsetDays <= 7);
      case '30d':
        return base.filter((t) => t.dueOffsetDays !== null && t.dueOffsetDays >= 0 && t.dueOffsetDays <= 30);
      case 'undated':
        return base.filter((t) => t.dueOffsetDays === null);
      default:
        return base;
    }
  }

  public get TimelineGroups(): TimelineGroupModel[] {
    const sorted = [...this.TimelineFilteredTasks].sort(
      (a, b) => (a.dueOffsetDays ?? NO_DUE_SORT_KEY) - (b.dueOffsetDays ?? NO_DUE_SORT_KEY),
    );
    const groups: { offset: number | null; items: CollabDec11TaskItem[] }[] = [];
    for (const task of sorted) {
      const group = groups.find((g) => g.offset === task.dueOffsetDays);
      if (group) group.items.push(task);
      else groups.push({ offset: task.dueOffsetDays, items: [task] });
    }
    return groups.map((g) => {
      const isLate = g.offset !== null && g.offset < 0 && g.items.some((t) => !this.IsDone(t));
      return {
        key: g.offset === null ? 'none' : String(g.offset),
        dateLabel: this.timelineDateLabel(g.offset),
        relativeLabel: this.timelineRelativeLabel(g.offset),
        isNow: g.offset === 0,
        isLate,
        items: g.items,
      };
    });
  }

  public IsTimelinePresetActive(preset: CollabDec11TimelineDatePreset): boolean {
    if (preset === '') return !this.HasTimelineDateFilter;
    return !this.TimelineDateFrom.trim() && !this.TimelineDateTo.trim() && this.TimelineDatePreset === preset;
  }

  public SelectTimelineDatePreset(preset: CollabDec11TimelineDatePreset): void {
    this.TimelineDatePreset = preset;
    this.TimelineDateFrom = '';
    this.TimelineDateTo = '';
    this.cdr.markForCheck();
  }

  public OnTimelineDateFromChange(event: Event): void {
    this.TimelineDateFrom = (event.target as HTMLInputElement).value;
    if (this.TimelineDateFrom) this.TimelineDatePreset = '';
    this.cdr.markForCheck();
  }

  public OnTimelineDateToChange(event: Event): void {
    this.TimelineDateTo = (event.target as HTMLInputElement).value;
    if (this.TimelineDateTo) this.TimelineDatePreset = '';
    this.cdr.markForCheck();
  }

  public ClearTimelineDateFilter(): void {
    this.TimelineDatePreset = '';
    this.TimelineDateFrom = '';
    this.TimelineDateTo = '';
    this.cdr.markForCheck();
  }

  public get KpiGroupSuggestions(): string[] {
    const groups = new Set<string>(DEFAULT_KPI_GROUPS);
    for (const g of this.PriorityGroups ?? []) {
      const clean = g.trim();
      if (clean) groups.add(clean);
    }
    for (const m of this.VisibleKpiMetrics) {
      const clean = m.Group.trim();
      if (clean) groups.add(clean);
    }
    return [...groups];
  }

  public get KpiOwnerSuggestions(): string[] {
    const names = new Set<string>();
    const me = this.CurrentUserName.trim();
    if (me) names.add(me);
    for (const t of this.VisibleTasks) {
      const n = t.assigneeName.trim();
      if (n) names.add(n);
    }
    for (const o of this.OutcomeList) {
      const n = (o.OwnerName ?? '').trim();
      if (n) names.add(n);
    }
    for (const m of this.VisibleKpiMetrics) {
      const n = (m.OwnerName ?? '').trim();
      if (n) names.add(n);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  public OpenKpiDialog(): void {
    if (!this.CanEditOutcomes) return;
    this.EditingMetricId = null;
    this.NewKpiTitle = '';
    this.NewKpiGroup = 'Delivery';
    this.NewKpiCurrent = '0';
    this.NewKpiTarget = '100';
    this.NewKpiPrefix = '';
    this.NewKpiSuffix = '%';
    this.NewKpiOwner = this.CurrentUserName.trim();
    this.NewKpiDueDate = '';
    this.NewKpiBand = this.IsMixedSpace ? 'Shared' : 'Team';
    this.NewKpiError = '';
    this.KpiDialogOpen = true;
    this.cdr.markForCheck();
  }

  public OpenEditKpiDialog(metric: CollabKpiMetricItem): void {
    if (!this.CanEditOutcomes) return;
    this.EditingKpiId = null;
    this.EditingMetricId = metric.Id;
    this.NewKpiTitle = metric.Title;
    this.NewKpiGroup = metric.Group || 'Delivery';
    this.NewKpiCurrent = String(metric.Current);
    this.NewKpiTarget = String(metric.Target);
    this.NewKpiPrefix = metric.Prefix ?? '';
    this.NewKpiSuffix = metric.Suffix ?? '';
    this.NewKpiOwner = metric.OwnerName ?? '';
    this.NewKpiDueDate = metric.DueDate ?? '';
    this.NewKpiBand = metric.Band === 'Team' ? 'Team' : 'Shared';
    this.NewKpiError = '';
    this.KpiDialogOpen = true;
    this.cdr.markForCheck();
  }

  public OnKpiDialogClosed(): void {
    this.KpiDialogOpen = false;
    this.EditingMetricId = null;
    this.NewKpiError = '';
    this.cdr.markForCheck();
  }

  public DeleteEditingMetric(dialog: CollabDialogComponent): void {
    if (!this.CanEditOutcomes || !this.EditingMetricId) return;
    const id = this.EditingMetricId;
    this.KpiDialogOpen = false;
    this.EditingMetricId = null;
    this.NewKpiError = '';
    this.MetricDeleted.emit(id);
    dialog.Close();
    this.toasts.Show('Metric deleted');
    this.cdr.markForCheck();
  }

  public OnNewKpiField(
    field: 'title' | 'group' | 'current' | 'target' | 'prefix' | 'suffix' | 'owner' | 'due',
    event: Event,
  ): void {
    const val = (event.target as HTMLInputElement).value;
    switch (field) {
      case 'title':
        this.NewKpiTitle = val;
        break;
      case 'group':
        this.NewKpiGroup = val;
        break;
      case 'current':
        this.NewKpiCurrent = val;
        break;
      case 'target':
        this.NewKpiTarget = val;
        break;
      case 'prefix':
        this.NewKpiPrefix = val;
        break;
      case 'suffix':
        this.NewKpiSuffix = val;
        break;
      case 'owner':
        this.NewKpiOwner = val;
        break;
      case 'due':
        this.NewKpiDueDate = val;
        break;
    }
    if (this.NewKpiError) this.NewKpiError = '';
    this.cdr.markForCheck();
  }

  public SubmitNewKpi(dialog: CollabDialogComponent): void {
    if (!this.CanEditOutcomes) return;
    const title = this.NewKpiTitle.trim();
    if (!title) {
      this.NewKpiError = 'Enter a metric name.';
      this.cdr.markForCheck();
      return;
    }
    const current = this.NewKpiCurrent.trim() === '' ? 0 : Number(this.NewKpiCurrent);
    const target = Number(this.NewKpiTarget);
    if (!Number.isFinite(current)) {
      this.NewKpiError = 'Current value must be a valid number.';
      this.cdr.markForCheck();
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      this.NewKpiError = 'Target value must be a number greater than 0.';
      this.cdr.markForCheck();
      return;
    }
    const group = this.NewKpiGroup.trim() || 'Delivery';
    const owner = this.NewKpiOwner.trim() || undefined;
    const dueDate = this.NewKpiDueDate.trim() || null;
    const band: 'Shared' | 'Team' = this.IsStaff && this.IsMixedSpace ? this.NewKpiBand : 'Team';
    const payload: CollabKpiCreateEvent = {
      Title: title,
      Group: group,
      Current: current,
      Target: target,
      Prefix: this.NewKpiPrefix.trim(),
      Suffix: this.NewKpiSuffix.trim(),
      Band: band,
      OwnerName: owner,
      DueDate: dueDate,
    };
    const editId = this.EditingMetricId;
    this.KpiDialogOpen = false;
    this.EditingMetricId = null;
    this.NewKpiError = '';
    if (editId) {
      this.MetricEdited.emit({ Id: editId, ...payload });
      dialog.Close();
      this.toasts.Show('Metric updated');
    } else {
      this.MetricCreateRequested.emit(payload);
      dialog.Close();
      this.toasts.Show('Metric added');
    }
    this.cdr.markForCheck();
  }

  // ---- Outcomes ----

  /** The outcomes this viewer may see, from `Outcomes` or else the space's priorities. */
  public get OutcomeList(): CollabDec11TaskOutcomeItem[] {
    const all: CollabDec11TaskOutcomeItem[] = this.Outcomes.length
      ? [...this.Outcomes]
      : this.PrioritiesItems.map((p) => ({
          Id: p.Id,
          Title: p.Title,
          Kind: p.RollupMode,
          OwnerName: p.OwnerName ?? null,
          Band: p.Band,
          Base: 0,
          Current: p.MetricCurrent ?? null,
          Target: p.MetricTarget ?? null,
          Prefix: p.MetricPrefix,
          Suffix: p.MetricSuffix,
          DueLabel: p.DueDate ?? null,
        }));
    const visible = this.IsStaff ? all : all.filter((o) => o.Band !== 'Team');
    const rank = (o: CollabDec11TaskOutcomeItem): number => (o.Status ? OUTCOME_ORDER.indexOf(o.Status) : -1);
    return visible.sort((x, y) => rank(x) - rank(y));
  }

  public get OutcomeTally(): string {
    const list = this.OutcomeList;
    return OUTCOME_ORDER.map((k) => [k, list.filter((o) => o.Status === k).length] as const)
      .filter(([, n]) => n)
      .map(([k, n]) => `${n} ${k.toLowerCase()}`)
      .join(' · ');
  }

  public get OutcomeCards(): OutcomeCardModel[] {
    const list = this.OutcomeList;
    if (!this.outcomesOpenedByDefault && list.length) {
      this.outcomesOpenedByDefault = true;
      for (const o of list) if (o.Status === 'At risk') this.openOutcomeIds.Add(o.Id);
    }
    const hit = this.MatchingTasks;
    return list.map((o) => {
      const linked = this.VisibleTasks.filter((t) => t.outcomeId != null && UUIDsEqual(t.outcomeId, o.Id));
      const shown = linked.filter((t) => hit.includes(t));
      const pct = this.outcomePct(o, linked);
      const tone = o.Status === 'On track' ? '' : o.Status === 'At risk' ? 'warn' : o.Status === 'Achieved' ? 'ok' : 'idle';
      return {
        Outcome: o,
        Linked: linked,
        Shown: shown,
        ShownDone: shown.filter((t) => this.IsDone(t)).length,
        IsOpen: this.openOutcomeIds.Has(o.Id),
        Pct: pct,
        Measure: this.outcomeMeasure(o, linked),
        BarClass: `o-bar ${tone} hide-narrow`,
        BarLabel:
          o.Kind === 'milestone'
            ? `${pct}% complete`
            : `${pct}% of the way from ${this.outcomeValue(o, this.outcomeBase(o))} to ${this.outcomeValue(o, this.outcomeTarget(o, linked))}`,
        ChipClass: `chip ${o.Status ? OUTCOME_CHIP[o.Status] : ''}`,
        How: this.outcomeHow(o, linked),
      };
    });
  }

  /** Top-level tasks matching the filters that are not linked to any outcome shown. */
  public get LooseTasks(): CollabDec11TaskItem[] {
    const outcomes = this.OutcomeList;
    const hit = this.MatchingTasks;
    return this.TopLevelTasks.filter(
      (t) => hit.includes(t) && !outcomes.some((o) => t.outcomeId != null && UUIDsEqual(t.outcomeId, o.Id)),
    );
  }

  // ---- Align Dashboard (Outcomes & KPIs) ----

  /** Audience-safe KPI metrics: clients and Client Preview never see Team-band metrics. */
  public get VisibleKpiMetrics(): CollabKpiMetricItem[] {
    const metrics = this.PrioritiesMetrics ?? [];
    return this.IsStaff ? [...metrics] : metrics.filter((m) => m.Band !== 'Team');
  }

  public get AlignKpiCards(): AlignKpiCardModel[] {
    return this.VisibleKpiMetrics.map((m) => {
      const pct = m.Target > 0 ? Math.max(0, Math.min(100, Math.round((m.Current / m.Target) * 100))) : 0;
      const tone: 'ok' | 'warn' | 'err' = pct >= 70 ? 'ok' : pct >= 40 ? 'warn' : 'err';
      const barTone = tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'idle';
      return {
        Metric: m,
        Pct: pct,
        Tone: tone,
        BarClass: `o-bar big ${barTone}`,
        CurrentText: `${m.Prefix ?? ''}${m.Current.toLocaleString()}${m.Suffix ?? ''}`,
        TargetText: `${m.Prefix ?? ''}${m.Target.toLocaleString()}${m.Suffix ?? ''}`,
      };
    });
  }

  public get KpiOnTargetCount(): number {
    return this.AlignKpiCards.filter((k) => k.Pct >= 70).length;
  }

  public get OverallAlignmentPct(): number {
    const cards = this.OutcomeCards;
    if (cards.length > 0) {
      return Math.round(cards.reduce((sum, c) => sum + c.Pct, 0) / cards.length);
    }
    const kpis = this.AlignKpiCards;
    if (kpis.length > 0) {
      return Math.round(kpis.reduce((sum, k) => sum + k.Pct, 0) / kpis.length);
    }
    return 0;
  }

  public get OverallAlignmentBarClass(): string {
    const pct = this.OverallAlignmentPct;
    const tone = pct >= 70 ? 'ok' : pct >= 40 ? '' : 'warn';
    return `o-bar big ${tone}`.trim();
  }

  public get AlignSummarySub(): string {
    const parts: string[] = [];
    if (this.OutcomeList.length) {
      parts.push(`${this.OutcomeList.length} ${this.OutcomeList.length === 1 ? 'outcome' : 'outcomes'}`);
    }
    if (this.AlignKpiCards.length) {
      parts.push(`${this.KpiOnTargetCount}/${this.AlignKpiCards.length} metrics on target`);
    }
    const linked = this.VisibleTasks.filter((t) => t.outcomeId != null && this.OutcomeList.some((o) => UUIDsEqual(t.outcomeId!, o.Id)));
    if (linked.length) {
      const done = linked.filter((t) => this.IsDone(t)).length;
      parts.push(`${done}/${linked.length} linked tasks done`);
    }
    return parts.join(' · ') || 'No outcomes tracked yet';
  }

  public get AlignStatusTiles(): AlignStatusTileModel[] {
    const list = this.OutcomeList;
    const count = (status: CollabDec11OutcomeStatus): number => list.filter((o) => o.Status === status).length;
    return [
      { Id: '', Label: 'All outcomes', Count: list.length, ToneClass: '' },
      { Id: 'On track', Label: 'On track', Count: count('On track'), ToneClass: 'is-brand' },
      { Id: 'At risk', Label: 'At risk', Count: count('At risk'), ToneClass: 'is-warn' },
      { Id: 'Achieved', Label: 'Achieved', Count: count('Achieved'), ToneClass: 'is-ok' },
      { Id: 'Not started', Label: 'Not started', Count: count('Not started'), ToneClass: '' },
    ];
  }

  public get FilteredOutcomeCards(): OutcomeCardModel[] {
    const cards = this.OutcomeCards;
    if (!this.OutcomeStatusFilter) return cards;
    return cards.filter((c) => c.Outcome.Status === this.OutcomeStatusFilter);
  }

  public SelectOutcomeStatusFilter(status: '' | CollabDec11OutcomeStatus): void {
    this.OutcomeStatusFilter = this.OutcomeStatusFilter === status ? '' : status;
    this.cdr.markForCheck();
  }

  public SameUuid(a: string, b: string): boolean {
    return UUIDsEqual(a, b);
  }

  public StartKpiEdit(metric: CollabKpiMetricItem): void {
    if (!this.CanEditOutcomes) return;
    this.EditingKpiId = metric.Id;
    this.EditingKpiValue = String(metric.Current);
    this.cdr.markForCheck();
  }

  public OnEditingKpiInput(event: Event): void {
    this.EditingKpiValue = (event.target as HTMLInputElement).value;
  }

  public SaveKpiEdit(metric: CollabKpiMetricItem): void {
    if (!this.CanEditOutcomes) return;
    const parsed = Number(this.EditingKpiValue);
    if (!Number.isFinite(parsed)) {
      this.CancelKpiEdit();
      return;
    }
    this.EditingKpiId = null;
    this.MetricUpdated.emit({ Id: metric.Id, Current: parsed });
    this.cdr.markForCheck();
  }

  public CancelKpiEdit(): void {
    this.EditingKpiId = null;
    this.cdr.markForCheck();
  }

  // ---- Row helpers ----

  public IsDone(task: CollabDec11TaskItem): boolean {
    return this.doneOverrides.Get(task.id) ?? task.status === 'Done';
  }

  public StateOf(task: CollabDec11TaskItem): CollabDec11TaskStatus {
    if (this.IsDone(task)) return 'Done';
    return task.status === 'Done' ? 'Open' : task.status;
  }

  public IsKept(task: CollabDec11TaskItem): boolean {
    return this.keptIds.Has(task.id);
  }

  public IsShut(task: CollabDec11TaskItem): boolean {
    return this.shutIds.Has(task.id);
  }

  /** Staff tick any task; anyone else only their own. */
  public MayTick(task: CollabDec11TaskItem): boolean {
    return this.EffectiveCanWrite && task.canToggle && (this.IsStaff || this.isMine(task));
  }

  public KidsOf(task: CollabDec11TaskItem): CollabDec11TaskItem[] {
    const kids = this.kidsByParent.Get(task.id) ?? [];
    return this.IsStaff ? kids : kids.filter((k) => k.band !== 'Team');
  }

  public KidsDoneCount(task: CollabDec11TaskItem): number {
    return this.KidsOf(task).filter((k) => this.IsDone(k)).length;
  }

  public ShowLock(task: CollabDec11TaskItem): boolean {
    return this.IsStaff && task.band === 'Team' && this.IsMixedSpace;
  }

  public AvatarClass(task: CollabDec11TaskItem, size: 'xs' | 'sm'): string {
    return `av ${this.AvatarColorClass(task.assigneeName)} ${size}${task.assigneeExternal && this.IsStaff ? ' ext' : ''}`;
  }

  public AvatarColorClass(name: string): string {
    return AvatarTintOf(name);
  }

  public SameName(a: string, b: string): boolean {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }

  // ---- Actions ----

  public OnSearchInput(event: Event): void {
    this.SearchQuery = (event.target as HTMLInputElement).value;
    this.cdr.markForCheck();
  }

  public OnStatusChange(event: Event): void {
    this.StatFilter = this.toStatFilter((event.target as HTMLSelectElement).value);
    this.cdr.markForCheck();
  }

  public OnAssignedToChange(event: Event): void {
    this.AssignedToFilter = (event.target as HTMLSelectElement).value;
    this.cdr.markForCheck();
  }

  public OnAssignedByChange(event: Event): void {
    this.AssignedByFilter = (event.target as HTMLSelectElement).value;
    this.cdr.markForCheck();
  }

  public SelectViewMode(mode: CollabDec11TasksViewMode): void {
    this.ActiveView = mode;
    this.ViewModeChanged.emit(mode);
    this.cdr.markForCheck();
  }

  /** Clears the search, all three filters, and timeline date filters. */
  public ClearFilters(): void {
    this.SearchQuery = '';
    this.AssignedToFilter = '';
    this.AssignedByFilter = '';
    this.StatFilter = '';
    this.TimelineDatePreset = '';
    this.TimelineDateFrom = '';
    this.TimelineDateTo = '';
    this.cdr.markForCheck();
  }

  public OpenFilters(): void {
    this.FiltersOpen = true;
    this.cdr.markForCheck();
  }

  public OnFiltersClosed(): void {
    this.FiltersOpen = false;
    this.cdr.markForCheck();
  }

  /** The Filters sheet's Clear all: the three filters (not the search), then the sheet closes. */
  public ClearSheetFilters(dialog: CollabDialogComponent): void {
    this.AssignedToFilter = '';
    this.AssignedByFilter = '';
    this.StatFilter = '';
    dialog.Close();
    this.cdr.markForCheck();
  }

  public OnTaskChecked(task: CollabDec11TaskItem, event: Event): void {
    const done = (event.target as HTMLInputElement).checked;
    if (done) this.keptIds.Add(task.id);
    else this.keptIds.Delete(task.id);
    if (!this.MayTick(task)) {
      this.cdr.markForCheck();
      return;
    }
    this.doneOverrides.Set(task.id, done);
    this.TaskToggled.emit(task.id);
    this.toasts.Show(done ? 'Task completed' : 'Task reopened');
    this.cdr.markForCheck();
  }

  public ClearKept(task: CollabDec11TaskItem): void {
    this.keptIds.Delete(task.id);
    this.toasts.Show('Cleared from this list. It is under Done.', () => {
      this.keptIds.Add(task.id);
      this.cdr.markForCheck();
    });
    this.cdr.markForCheck();
  }

  public ToggleKids(task: CollabDec11TaskItem): void {
    if (this.shutIds.Has(task.id)) this.shutIds.Delete(task.id);
    else this.shutIds.Add(task.id);
    this.cdr.markForCheck();
  }

  public ToggleOutcome(outcomeId: string): void {
    if (this.openOutcomeIds.Has(outcomeId)) this.openOutcomeIds.Delete(outcomeId);
    else this.openOutcomeIds.Add(outcomeId);
    this.cdr.markForCheck();
  }

  // ---- Private ----

  private isMine(task: CollabDec11TaskItem): boolean {
    return this.CurrentUserName.trim() !== '' && this.SameName(task.assigneeName, this.CurrentUserName);
  }

  /** The task, or one of its open sub-tasks, is the viewer's: it sorts first. */
  private hasMine(task: CollabDec11TaskItem): boolean {
    return this.isMine(task) || this.KidsOf(task).some((k) => this.isMine(k) && !this.IsDone(k));
  }

  private matchesStatus(task: CollabDec11TaskItem, filter: CollabDec11TasksStatFilter): boolean {
    switch (filter) {
      case 'open':
        return !this.IsDone(task);
      case 'mine':
        return this.isMine(task) && !this.IsDone(task);
      case 'signoff':
        return Boolean(task.signoffLabel) && !this.IsDone(task);
      case 'blocked':
        return this.StateOf(task) === 'Blocked';
      case 'done':
        return this.IsDone(task);
      case '':
      case 'others':
      case 'outcomes':
        return true;
    }
  }

  private toStatFilter(value: string): CollabDec11TasksStatFilter {
    switch (value) {
      case 'open':
      case 'mine':
      case 'signoff':
      case 'blocked':
      case 'done':
        return value;
      default:
        return '';
    }
  }

  private parseDateInputToOffset(isoDate: string): number | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return null;
    const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(target.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target.getTime() - today.getTime()) / 86_400_000);
  }

  private timelineDateLabel(offset: number | null): string {
    if (offset === null) return 'No due date';
    if (offset === 0) return 'Today';
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${DAY_NAMES[d.getDay()]} ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
  }

  private timelineRelativeLabel(offset: number | null): string {
    if (offset === null) return '';
    if (offset === 0) return 'Due today';
    if (offset < 0) return `${-offset} ${offset === -1 ? 'day' : 'days'} ago`;
    return `in ${offset} ${offset === 1 ? 'day' : 'days'}`;
  }

  /** The linked tasks a `tasks` outcome counts: Shared ones only when outside people could see the number. */
  private countedTasks(linked: readonly CollabDec11TaskItem[]): CollabDec11TaskItem[] {
    return linked.filter((t) => t.band !== 'Team' || !this.IsMixedSpace);
  }

  private outcomeBase(o: CollabDec11TaskOutcomeItem): number {
    return o.Kind === 'tasks' ? 0 : (o.Base ?? 0);
  }

  private outcomeCurrent(o: CollabDec11TaskOutcomeItem, linked: readonly CollabDec11TaskItem[]): number {
    return o.Kind === 'tasks' ? this.countedTasks(linked).filter((t) => this.IsDone(t)).length : (o.Current ?? 0);
  }

  private outcomeTarget(o: CollabDec11TaskOutcomeItem, linked: readonly CollabDec11TaskItem[]): number {
    return o.Kind === 'tasks' ? this.countedTasks(linked).length : (o.Target ?? 0);
  }

  private outcomePct(o: CollabDec11TaskOutcomeItem, linked: readonly CollabDec11TaskItem[]): number {
    if (o.Kind === 'milestone') return o.Done ? 100 : 0;
    const base = this.outcomeBase(o);
    const span = this.outcomeTarget(o, linked) - base;
    if (!span) return 0;
    return Math.max(0, Math.min(100, Math.round(((this.outcomeCurrent(o, linked) - base) / span) * 100)));
  }

  private outcomeValue(o: CollabDec11TaskOutcomeItem, value: number): string {
    return o.Kind === 'tasks' ? String(value) : `${o.Prefix ?? ''}${value.toLocaleString()}${o.Suffix ?? ''}`;
  }

  private outcomeMeasure(o: CollabDec11TaskOutcomeItem, linked: readonly CollabDec11TaskItem[]): string {
    if (o.Kind === 'milestone') {
      if (o.Done) return `Completed ${o.DueLabel ?? ''}`.trim();
      return o.DueLabel ? `Due ${o.DueLabel}` : 'No date set';
    }
    const current = this.outcomeCurrent(o, linked);
    const target = this.outcomeTarget(o, linked);
    if (o.Kind === 'tasks') return `${current} of ${target} tasks done`;
    return `${this.outcomeValue(o, current)} · target ${this.outcomeValue(o, target)}`;
  }

  private outcomeHow(o: CollabDec11TaskOutcomeItem, linked: readonly CollabDec11TaskItem[]): string {
    if (o.Kind === 'tasks') {
      const hidden = linked.some((t) => t.band === 'Team') && this.IsMixedSpace;
      return `Progress is counted from these tasks.${hidden ? ` Team-only tasks are not counted, so ${this.ClientLabel} sees the same number.` : ''}`;
    }
    if (o.Kind === 'metric') {
      return 'Progress comes from the number, updated at each check-in. These tasks support it and do not move the number.';
    }
    return 'Done or not done. These tasks support it.';
  }
}
