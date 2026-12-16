import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UUIDsEqual } from '@memberjunction/global';
import {
  MJButtonDirective,
  MJDialogActionsComponent,
  MJDialogComponent,
  MJFilterChipComponent,
} from '@memberjunction/ng-ui-components';
import { CollabBandChipComponent } from './band-chip.component';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { SpaceBand } from './types';

export type CollabWorkViewMode = 'list' | 'priorities' | 'board' | 'timeline';

export type CollabWorkStatFilter = 'all' | 'mine' | 'others' | 'priorities' | 'blocked' | 'done';

export type CollabProgressTone = 'success' | 'warning' | 'error';

export type CollabPriorityRollupMode = 'tasks' | 'metric';

export interface CollabKpiMetricItem {
  Id: string;
  Title: string;
  Description?: string;
  Group: string;
  Current: number;
  Target: number;
  Prefix?: string;
  Suffix?: string;
  Band: SpaceBand;
  OwnerName?: string;
  DueDate?: string | null;
  UpdatedLabel?: string;
}

export interface CollabPriorityTaskItem {
  Id: string;
  Title: string;
  PriorityId?: string | null;
  Group?: string;
  Status: 'Open' | 'InProgress' | 'Blocked' | 'Completed' | 'Cancelled' | string;
  Priority?: 'Low' | 'Medium' | 'High' | 'Critical' | string;
  Band: SpaceBand;
  AssigneeId?: string | null;
  AssigneeName?: string;
  IsAssignedToCurrentUser?: boolean;
  DueDate?: string | null;
  NotifyEnabled?: boolean;
  BlockedReason?: string | null;
  TimeHours?: number | null;
  CostAmount?: number | null;
  CostCurrencySymbol?: string;
}

export interface CollabPriorityOkrItem {
  Id: string;
  Title: string;
  Description?: string;
  Group: string;
  Band: SpaceBand;
  RollupMode: CollabPriorityRollupMode;
  MetricCurrent?: number | null;
  MetricTarget?: number | null;
  MetricPrefix?: string;
  MetricSuffix?: string;
  OwnerName?: string;
  DueDate?: string | null;
  Tasks?: readonly CollabPriorityTaskItem[];
}

export interface CollabDeliverableSignOffItem {
  Id: string;
  Title: string;
  Description?: string;
  PriorityId?: string | null;
  Band: SpaceBand;
  Status: 'Pending' | 'SignedOff' | 'ChangesRequested';
  OwnerName?: string;
  DueDate?: string | null;
}

export interface CollabKpiCreateEvent {
  Title: string;
  Description?: string;
  Group: string;
  Current: number;
  Target: number;
  Prefix: string;
  Suffix: string;
  Band: SpaceBand;
  OwnerName?: string;
  DueDate?: string | null;
}

export interface CollabKpiUpdateEvent {
  Id: string;
  Current: number;
}

export interface CollabPriorityCreateEvent {
  Title: string;
  Description: string;
  Group: string;
  Band: SpaceBand;
  RollupMode: CollabPriorityRollupMode;
  MetricCurrent: number | null;
  MetricTarget: number | null;
  MetricPrefix: string;
  MetricSuffix: string;
  OwnerName: string;
  DueDate: string | null;
}

export interface CollabDeliverableSignOffEvent {
  DeliverableId: string;
  Action: 'sign-off' | 'request-changes';
  Deliverable: CollabDeliverableSignOffItem;
}

export interface CollabAddTaskForPriorityEvent {
  PriorityId: string;
  PriorityTitle: string;
  Band: SpaceBand;
}

export interface CollabTaskNotifyToggleEvent {
  TaskId: string;
  NotifyEnabled: boolean;
  Task: CollabPriorityTaskItem;
}

/** Clamps a numeric progress ratio to an integer percentage 0–100. */
export function computeProgressPercent(current: number, target: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  const pct = Math.round((current / target) * 100);
  return Math.max(0, Math.min(100, pct));
}

/** Dec 11 scorecard threshold mapping: >=70% success, 40-69% warning, <40% error. */
export function getProgressTone(percent: number): CollabProgressTone {
  if (percent >= 70) {
    return 'success';
  }
  if (percent >= 40) {
    return 'warning';
  }
  return 'error';
}

/** Audience-safe filter stripping Team-band records whenever Team access is absent or client preview is active. */
export function filterAudienceVisible<T extends { Band: SpaceBand }>(
  items: readonly T[],
  canSeeTeam: boolean,
): T[] {
  if (canSeeTeam) {
    return [...items];
  }
  return items.filter((item) => item.Band !== 'Team');
}

/** Computes a priority card's rollup percentage from either its numeric target or its audience-visible tasks. */
export function computePriorityRollupPercent(
  priority: CollabPriorityOkrItem,
  visibleTasks: readonly CollabPriorityTaskItem[],
): number {
  if (priority.RollupMode === 'metric') {
    return computeProgressPercent(priority.MetricCurrent ?? 0, priority.MetricTarget ?? 0);
  }
  if (visibleTasks.length === 0) {
    return 0;
  }
  const completedCount = visibleTasks.filter((t) => t.Status === 'Completed').length;
  return Math.round((completedCount / visibleTasks.length) * 100);
}

interface StatFilterOption {
  Id: CollabWorkStatFilter;
  Label: string;
  Count: number;
  Tone: 'neutral' | 'info' | 'warn' | 'error' | 'success';
}

interface ViewModeOption {
  Id: CollabWorkViewMode;
  Label: string;
  IconClass: string;
}

interface BoardColumnModel {
  Key: string;
  Label: string;
  Tasks: CollabPriorityTaskItem[];
}

/**
 * Dec 11 Tasks / Priorities & OKRs / KPI Scorecard surface.
 * Pure Layer 2 widget: communicates strictly via @Input() / @Output() and enforces fail-closed
 * Team-band stripping and staff-only Time & Cost hiding for clients and Client Preview.
 */
@Component({
  selector: 'mjc-space-priorities-okrs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    CollabBandChipComponent,
    MJButtonDirective,
    MJDialogComponent,
    MJDialogActionsComponent,
    MJFilterChipComponent,
  ],
  template: `
    <div class="mjc-po-root" data-testid="space-priorities-okrs">
      <!-- Clickable Stat Filter Strip -->
      <div class="po-stat-strip" role="group" aria-label="Work summary filters" data-testid="po-stat-strip">
        @for (stat of statOptions; track stat.Id) {
          <button
            type="button"
            class="po-stat-card"
            [class.active]="ActiveStatFilter === stat.Id"
            [attr.aria-pressed]="ActiveStatFilter === stat.Id"
            [attr.data-testid]="'po-stat-' + stat.Id"
            (click)="selectStatFilter(stat.Id)"
          >
            <span class="po-stat-count" [class]="'po-tone-' + stat.Tone">{{ stat.Count }}</span>
            <span class="po-stat-label">{{ stat.Label }}</span>
          </button>
        }
      </div>

      <!-- Toolbar: 4-mode segmented switch + group filter + actions -->
      <div class="po-toolbar">
        @if (ShowViewModeToolbar) {
          <div class="po-segmented" role="tablist" aria-label="Work view mode" data-testid="po-view-switch">
            @for (mode of viewModes; track mode.Id) {
              <button
                type="button"
                role="tab"
                class="po-seg-btn"
                [class.active]="ActiveViewMode === mode.Id"
                [attr.aria-selected]="ActiveViewMode === mode.Id"
                [attr.data-testid]="'po-view-' + mode.Id"
                (click)="selectViewMode(mode.Id)"
              >
                <i [class]="mode.IconClass" aria-hidden="true"></i>
                <span>{{ mode.Label }}</span>
              </button>
            }
          </div>
        }

        <div class="po-toolbar-spacer"></div>

        <div class="po-toolbar-actions">
          <button
            type="button"
            mjButton
            Variant="outline"
            Size="sm"
            data-testid="po-toggle-metrics-btn"
            [attr.aria-expanded]="!metricsCollapsed"
            (click)="toggleMetricsStrip()"
          >
            <i class="fa-solid fa-chart-line" aria-hidden="true"></i>
            <span>{{ metricsCollapsed ? 'Show metrics (' + visibleMetrics.length + ')' : 'Hide metrics' }}</span>
          </button>

          @if (canShowTimeAndCost) {
            <button
              type="button"
              mjButton
              Variant="outline"
              Size="sm"
              data-testid="po-toggle-time-cost-btn"
              [attr.aria-expanded]="timeCostExpanded"
              (click)="toggleTimeCost()"
            >
              <i class="fa-solid fa-clock" aria-hidden="true"></i>
              <span>Time &amp; cost</span>
            </button>
          }

          @if (CanCreate && !ReadOnly) {
            <button
              type="button"
              mjButton
              Variant="primary"
              Size="sm"
              data-testid="po-new-priority-btn"
              (click)="openNewPriorityModal()"
            >
              <i class="fa-solid fa-bullseye" aria-hidden="true"></i>
              <span>New priority / OKR</span>
            </button>
          }
        </div>
      </div>

      <!-- Staff-only collapsible Time & Cost summary -->
      @if (canShowTimeAndCost && timeCostExpanded) {
        <section
          class="po-time-cost-card"
          aria-label="Time and cost summary"
          data-testid="po-time-cost-panel"
        >
          <div class="po-time-cost-head">
            <span class="po-section-title">
              <i class="fa-solid fa-clock" aria-hidden="true"></i>
              Time &amp; cost (staff only)
            </span>
            <mjc-band-chip Band="Team" Label="Staff only" Size="sm" />
          </div>
          <div class="po-time-cost-grid">
            <div class="po-tc-item">
              <span class="po-tc-label">Logged hours</span>
              <span class="po-tc-value" data-testid="po-total-hours">{{ totalLoggedHours.toFixed(1) }}h</span>
            </div>
            <div class="po-tc-item">
              <span class="po-tc-label">Estimated cost</span>
              <span class="po-tc-value" data-testid="po-total-cost">{{ formatCurrency(totalEstimatedCost) }}</span>
            </div>
            <div class="po-tc-item">
              <span class="po-tc-label">Tracked tasks</span>
              <span class="po-tc-value">{{ trackedTimeTaskCount }}</span>
            </div>
          </div>
        </section>
      }

      <!-- Collapsible KPI & Scorecard Metrics Strip -->
      @if (!metricsCollapsed) {
        <section class="po-kpi-section" aria-label="KPI and scorecard metrics" data-testid="po-kpi-section">
          <div class="po-section-header">
            <div class="po-section-title-group">
              <h3 class="po-section-title">KPI &amp; Scorecard Metrics</h3>
              <span class="po-section-count">{{ filteredMetrics.length }}</span>
            </div>
            @if (CanCreate && !ReadOnly) {
              <button
                type="button"
                mjButton
                Variant="secondary"
                Size="sm"
                data-testid="po-add-metric-btn"
                (click)="openAddMetricModal()"
              >
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
                <span>Add metric</span>
              </button>
            }
          </div>

          @if (filteredMetrics.length === 0) {
            <div class="po-empty-inline" data-testid="po-kpi-empty">
              No scorecard metrics in this view yet.
            </div>
          } @else {
            <div class="po-kpi-grid">
              @for (metric of filteredMetrics; track metric.Id) {
                <div
                  class="po-kpi-card"
                  [class.clickable]="CanEdit && !ReadOnly"
                  [attr.data-testid]="'po-kpi-card-' + metric.Id"
                >
                  @if (editingMetricId && idsEqual(editingMetricId, metric.Id)) {
                    <div class="po-kpi-edit-box" data-testid="po-kpi-inline-editor">
                      <div class="po-kpi-edit-title">Update {{ metric.Title }}</div>
                      <div class="po-kpi-edit-row">
                        <input
                          type="number"
                          class="mj-input po-kpi-edit-input"
                          [attr.aria-label]="'Current value for ' + metric.Title"
                          data-testid="po-kpi-edit-input"
                          [(ngModel)]="editingMetricValue"
                          (keydown.enter)="saveMetricUpdate(metric)"
                          (keydown.escape)="cancelMetricUpdate()"
                        />
                        <button
                          type="button"
                          mjButton
                          Variant="primary"
                          Size="sm"
                          data-testid="po-kpi-edit-save"
                          (click)="saveMetricUpdate(metric)"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          mjButton
                          Variant="flat"
                          Size="sm"
                          (click)="cancelMetricUpdate()"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  } @else {
                    <button
                      type="button"
                      class="po-kpi-card-btn"
                      [disabled]="!CanEdit || ReadOnly"
                      [attr.aria-label]="'Update metric ' + metric.Title"
                      [attr.data-testid]="'po-kpi-trigger-' + metric.Id"
                      (click)="startMetricUpdate(metric)"
                    >
                      <div class="po-kpi-top">
                        <span class="po-kpi-group">{{ metric.Group }}</span>
                        <mjc-band-chip [Band]="metric.Band" Size="sm" />
                      </div>
                      <div class="po-kpi-title">{{ metric.Title }}</div>
                      @if (metric.Description) {
                        <p class="po-kpi-desc">{{ metric.Description }}</p>
                      }
                      <div class="po-kpi-values">
                        <span class="po-kpi-current">{{ formatMetricValue(metric.Current, metric.Prefix, metric.Suffix) }}</span>
                        <span class="po-kpi-target">/ {{ formatMetricValue(metric.Target, metric.Prefix, metric.Suffix) }}</span>
                        <span class="po-kpi-pct" [class]="'po-tone-' + metricTone(metric)">
                          {{ metricPercent(metric) }}%
                        </span>
                      </div>
                      <div class="po-progress-track" aria-hidden="true">
                        <div
                          class="po-progress-fill"
                          [class]="'po-fill-' + metricTone(metric)"
                          [style.width.%]="metricPercent(metric)"
                          [attr.data-tone]="metricTone(metric)"
                          [attr.data-testid]="'po-kpi-bar-' + metric.Id"
                        ></div>
                      </div>
                      @if (metric.OwnerName || metric.DueDate || metric.UpdatedLabel) {
                        <div class="po-kpi-meta">
                          @if (metric.OwnerName) {
                            <span>Owner: {{ metric.OwnerName }}</span>
                          }
                          @if (metric.DueDate) {
                            <span>Target {{ metric.DueDate }}</span>
                          }
                          @if (metric.UpdatedLabel) {
                            <span>{{ metric.UpdatedLabel }}</span>
                          }
                        </div>
                      }
                    </button>
                  }
                </div>
              }
            </div>
          }
        </section>
      }

      <!-- Department / Group Filter Pills -->
      @if (availableGroups.length > 0) {
        <div class="po-group-bar" role="group" aria-label="Department and group filters" data-testid="po-group-filters">
          <mj-filter-chip
            Label="All groups"
            [Active]="selectedGroup === 'all'"
            (Clicked)="selectGroup('all')"
          />
          @for (group of availableGroups; track group) {
            <mj-filter-chip
              [Label]="group"
              [Active]="selectedGroup === group"
              (Clicked)="selectGroup(group)"
            />
          }
        </div>
      }

      <!-- Deliverable Sign-Off Strip -->
      @if (visibleDeliverables.length > 0) {
        <section class="po-deliverables-section" aria-label="Deliverable sign-offs" data-testid="po-deliverables-section">
          <div class="po-section-header">
            <div class="po-section-title-group">
              <h3 class="po-section-title">Deliverables awaiting sign-off</h3>
              <span class="po-section-count">{{ visibleDeliverables.length }}</span>
            </div>
          </div>
          <div class="po-deliverables-list">
            @for (deliv of visibleDeliverables; track deliv.Id) {
              <div class="po-deliverable-card" [attr.data-testid]="'po-deliverable-' + deliv.Id">
                <div class="po-deliverable-info">
                  <div class="po-deliverable-title-row">
                    <i class="fa-solid fa-file-signature po-deliv-icon" aria-hidden="true"></i>
                    <span class="po-deliverable-title">{{ deliv.Title }}</span>
                    <mjc-band-chip [Band]="deliv.Band" Size="sm" />
                    <span class="po-deliv-status" [class]="'po-deliv-' + deliv.Status.toLowerCase()">
                      {{ deliverableStatusLabel(deliv.Status) }}
                    </span>
                  </div>
                  @if (deliv.Description || deliv.OwnerName || deliv.DueDate) {
                    <div class="po-deliverable-meta">
                      @if (deliv.Description) {
                        <span>{{ deliv.Description }}</span>
                      }
                      @if (deliv.OwnerName) {
                        <span>Owner: {{ deliv.OwnerName }}</span>
                      }
                      @if (deliv.DueDate) {
                        <span>Due {{ deliv.DueDate }}</span>
                      }
                    </div>
                  }
                </div>
                @if (!ReadOnly) {
                  <div class="po-deliverable-actions">
                    <button
                      type="button"
                      mjButton
                      Variant="success"
                      Size="sm"
                      [attr.data-testid]="'po-signoff-btn-' + deliv.Id"
                      (click)="emitDeliverableSignOff(deliv, 'sign-off')"
                    >
                      <i class="fa-solid fa-check" aria-hidden="true"></i>
                      <span>Sign off</span>
                    </button>
                    <button
                      type="button"
                      mjButton
                      Variant="outline"
                      Size="sm"
                      [attr.data-testid]="'po-changes-btn-' + deliv.Id"
                      (click)="emitDeliverableSignOff(deliv, 'request-changes')"
                    >
                      <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
                      <span>Ask for changes</span>
                    </button>
                  </div>
                }
              </div>
            }
          </div>
        </section>
      }

      <!-- Main View Surface -->
      @switch (ActiveViewMode) {
        @case ('priorities') {
          <div class="po-priorities-list" data-testid="po-priorities-view">
            @if (filteredPriorities.length === 0) {
              <div class="po-empty-state">
                <i class="fa-solid fa-bullseye" aria-hidden="true"></i>
                <span>No priorities or OKRs match the current filters.</span>
              </div>
            } @else {
              @for (priority of filteredPriorities; track priority.Id) {
                <article
                  class="po-priority-card"
                  [attr.data-testid]="'po-priority-card-' + priority.Id"
                >
                  <header class="po-priority-head">
                    <div class="po-priority-title-col">
                      <div class="po-priority-badges">
                        <span class="po-group-pill">{{ priority.Group }}</span>
                        <mjc-band-chip [Band]="priority.Band" Size="sm" />
                        <span class="po-rollup-pill">
                          {{ priority.RollupMode === 'metric' ? 'Metric target' : 'Task rollup' }}
                        </span>
                      </div>
                      <h4 class="po-priority-title">{{ priority.Title }}</h4>
                      @if (priority.Description) {
                        <p class="po-priority-desc">{{ priority.Description }}</p>
                      }
                    </div>

                    <div class="po-priority-right">
                      <div class="po-priority-pct" [class]="'po-tone-' + priorityTone(priority)" [attr.data-testid]="'po-priority-pct-' + priority.Id">
                        {{ priorityPercent(priority) }}%
                      </div>
                      @if (CanCreate && !ReadOnly) {
                        <button
                          type="button"
                          mjButton
                          Variant="outline"
                          Size="sm"
                          [attr.data-testid]="'po-add-task-for-' + priority.Id"
                          (click)="emitAddTaskForPriority(priority)"
                        >
                          <i class="fa-solid fa-plus" aria-hidden="true"></i>
                          <span>+ Task</span>
                        </button>
                      }
                    </div>
                  </header>

                  <div class="po-priority-progress-wrap">
                    <div class="po-progress-track">
                      <div
                        class="po-progress-fill"
                        [class]="'po-fill-' + priorityTone(priority)"
                        [style.width.%]="priorityPercent(priority)"
                        [attr.data-tone]="priorityTone(priority)"
                      ></div>
                    </div>
                    <div class="po-priority-progress-meta">
                      @if (priority.RollupMode === 'metric') {
                        <span>
                          {{ formatMetricValue(priority.MetricCurrent ?? 0, priority.MetricPrefix, priority.MetricSuffix) }}
                          of
                          {{ formatMetricValue(priority.MetricTarget ?? 0, priority.MetricPrefix, priority.MetricSuffix) }}
                        </span>
                      } @else {
                        <span>
                          {{ completedSupportingTaskCount(priority) }} of {{ supportingTasksFor(priority).length }} tasks complete
                        </span>
                      }
                      @if (priority.OwnerName) {
                        <span>Owner: {{ priority.OwnerName }}</span>
                      }
                      @if (priority.DueDate) {
                        <span>Target {{ priority.DueDate }}</span>
                      }
                    </div>
                  </div>

                  @if (supportingTasksFor(priority).length > 0) {
                    <div class="po-supporting-tasks" [attr.data-testid]="'po-supporting-tasks-' + priority.Id">
                      @for (task of supportingTasksFor(priority); track task.Id) {
                        <div class="po-task-row" [attr.data-testid]="'po-task-row-' + task.Id">
                          <button
                            type="button"
                            class="po-circle-check"
                            [class.completed]="task.Status === 'Completed'"
                            [disabled]="ReadOnly"
                            [attr.aria-label]="(task.Status === 'Completed' ? 'Mark incomplete: ' : 'Mark complete: ') + task.Title"
                            [attr.aria-pressed]="task.Status === 'Completed'"
                            [attr.data-testid]="'po-circle-toggle-' + task.Id"
                            (click)="emitTaskCircleToggle(task)"
                          >
                            @if (task.Status === 'Completed') {
                              <i class="fa-solid fa-check" aria-hidden="true"></i>
                            }
                          </button>

                          <button
                            type="button"
                            class="po-task-title-btn"
                            [class.is-done]="task.Status === 'Completed'"
                            (click)="TaskSelected.emit(task)"
                          >
                            {{ task.Title }}
                          </button>

                          <div class="po-task-meta">
                            @if (task.Status === 'Blocked') {
                              <span class="po-status-chip is-blocked">Blocked</span>
                            }
                            <mjc-band-chip [Band]="task.Band" Size="sm" />
                            @if (task.AssigneeName) {
                              <span class="po-task-assignee">{{ task.AssigneeName }}</span>
                            }
                            @if (task.DueDate) {
                              <span class="po-task-due">{{ task.DueDate }}</span>
                            }
                            @if (canShowTimeAndCost && timeCostExpanded && (task.TimeHours != null || task.CostAmount != null)) {
                              <span class="po-task-tc" [attr.data-testid]="'po-task-tc-' + task.Id">
                                @if (task.TimeHours != null) {
                                  {{ task.TimeHours }}h
                                }
                                @if (task.CostAmount != null) {
                                  · {{ formatCurrency(task.CostAmount, task.CostCurrencySymbol) }}
                                }
                              </span>
                            }
                            <button
                              type="button"
                              class="po-notify-btn"
                              [class.active]="!!task.NotifyEnabled"
                              [attr.aria-label]="(task.NotifyEnabled ? 'Mute notifications for ' : 'Notify me about ') + task.Title"
                              [attr.aria-pressed]="!!task.NotifyEnabled"
                              [attr.data-testid]="'po-notify-toggle-' + task.Id"
                              (click)="emitTaskNotifyToggle(task)"
                            >
                              <i [class]="task.NotifyEnabled ? 'fa-solid fa-bell' : 'fa-regular fa-bell-slash'" aria-hidden="true"></i>
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </article>
              }
            }
          </div>
        }

        @case ('list') {
          <div class="po-list-view" data-testid="po-list-view">
            @if (filteredTasks.length === 0) {
              <div class="po-empty-state">
                <i class="fa-solid fa-list-check" aria-hidden="true"></i>
                <span>No tasks match the current filters.</span>
              </div>
            } @else {
              @for (task of filteredTasks; track task.Id) {
                <div class="po-task-row" [attr.data-testid]="'po-list-task-' + task.Id">
                  <button
                    type="button"
                    class="po-circle-check"
                    [class.completed]="task.Status === 'Completed'"
                    [disabled]="ReadOnly"
                    [attr.aria-label]="(task.Status === 'Completed' ? 'Mark incomplete: ' : 'Mark complete: ') + task.Title"
                    [attr.aria-pressed]="task.Status === 'Completed'"
                    [attr.data-testid]="'po-circle-toggle-' + task.Id"
                    (click)="emitTaskCircleToggle(task)"
                  >
                    @if (task.Status === 'Completed') {
                      <i class="fa-solid fa-check" aria-hidden="true"></i>
                    }
                  </button>

                  <button
                    type="button"
                    class="po-task-title-btn"
                    [class.is-done]="task.Status === 'Completed'"
                    (click)="TaskSelected.emit(task)"
                  >
                    {{ task.Title }}
                  </button>

                  <div class="po-task-meta">
                    @if (task.Group) {
                      <span class="po-group-pill">{{ task.Group }}</span>
                    }
                    <mjc-band-chip [Band]="task.Band" Size="sm" />
                    @if (task.AssigneeName) {
                      <span class="po-task-assignee">{{ task.AssigneeName }}</span>
                    }
                    @if (task.DueDate) {
                      <span class="po-task-due">{{ task.DueDate }}</span>
                    }
                    @if (canShowTimeAndCost && timeCostExpanded && (task.TimeHours != null || task.CostAmount != null)) {
                      <span class="po-task-tc" [attr.data-testid]="'po-task-tc-' + task.Id">
                        @if (task.TimeHours != null) {
                          {{ task.TimeHours }}h
                        }
                        @if (task.CostAmount != null) {
                          · {{ formatCurrency(task.CostAmount, task.CostCurrencySymbol) }}
                        }
                      </span>
                    }
                    <button
                      type="button"
                      class="po-notify-btn"
                      [class.active]="!!task.NotifyEnabled"
                      [attr.aria-label]="(task.NotifyEnabled ? 'Mute notifications for ' : 'Notify me about ') + task.Title"
                      [attr.aria-pressed]="!!task.NotifyEnabled"
                      [attr.data-testid]="'po-notify-toggle-' + task.Id"
                      (click)="emitTaskNotifyToggle(task)"
                    >
                      <i [class]="task.NotifyEnabled ? 'fa-solid fa-bell' : 'fa-regular fa-bell-slash'" aria-hidden="true"></i>
                    </button>
                  </div>
                </div>
              }
            }
          </div>
        }

        @case ('board') {
          <div class="po-board-view" data-testid="po-board-view">
            @for (col of boardColumns; track col.Key) {
              <section class="po-board-col" [attr.aria-label]="col.Label">
                <header class="po-board-col-head">
                  <span class="po-board-col-title">{{ col.Label }}</span>
                  <span class="po-section-count">{{ col.Tasks.length }}</span>
                </header>
                <div class="po-board-cards">
                  @for (task of col.Tasks; track task.Id) {
                    <div class="po-board-card" [attr.data-testid]="'po-board-task-' + task.Id">
                      <div class="po-board-card-top">
                        <button
                          type="button"
                          class="po-circle-check"
                          [class.completed]="task.Status === 'Completed'"
                          [disabled]="ReadOnly"
                          [attr.aria-label]="'Toggle completion for ' + task.Title"
                          (click)="emitTaskCircleToggle(task)"
                        >
                          @if (task.Status === 'Completed') {
                            <i class="fa-solid fa-check" aria-hidden="true"></i>
                          }
                        </button>
                        <button type="button" class="po-task-title-btn" (click)="TaskSelected.emit(task)">
                          {{ task.Title }}
                        </button>
                      </div>
                      <div class="po-board-card-foot">
                        <mjc-band-chip [Band]="task.Band" Size="sm" />
                        @if (task.DueDate) {
                          <span class="po-task-due">{{ task.DueDate }}</span>
                        }
                        <button
                          type="button"
                          class="po-notify-btn"
                          [class.active]="!!task.NotifyEnabled"
                          [attr.aria-label]="'Toggle notifications for ' + task.Title"
                          (click)="emitTaskNotifyToggle(task)"
                        >
                          <i [class]="task.NotifyEnabled ? 'fa-solid fa-bell' : 'fa-regular fa-bell-slash'" aria-hidden="true"></i>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </section>
            }
          </div>
        }

        @case ('timeline') {
          <div class="po-timeline-view" data-testid="po-timeline-view">
            @if (timelineItems.length === 0) {
              <div class="po-empty-state">
                <i class="fa-solid fa-timeline" aria-hidden="true"></i>
                <span>No scheduled items match the current filters.</span>
              </div>
            } @else {
              @for (task of timelineItems; track task.Id) {
                <div class="po-timeline-row" [attr.data-testid]="'po-timeline-task-' + task.Id">
                  <div class="po-timeline-date">{{ task.DueDate || 'Unscheduled' }}</div>
                  <div class="po-timeline-card">
                    <button
                      type="button"
                      class="po-circle-check"
                      [class.completed]="task.Status === 'Completed'"
                      [disabled]="ReadOnly"
                      [attr.aria-label]="'Toggle completion for ' + task.Title"
                      (click)="emitTaskCircleToggle(task)"
                    >
                      @if (task.Status === 'Completed') {
                        <i class="fa-solid fa-check" aria-hidden="true"></i>
                      }
                    </button>
                    <span class="po-timeline-title">{{ task.Title }}</span>
                    <mjc-band-chip [Band]="task.Band" Size="sm" />
                  </div>
                </div>
              }
            }
          </div>
        }
      }

      <!-- Add KPI Metric Modal -->
      @if (showAddMetricModal) {
        <mj-dialog
          [Visible]="true"
          Title="Add KPI Metric"
          [Width]="480"
          [Closeable]="true"
          (Close)="closeAddMetricModal()"
        >
          <div class="po-modal-body" data-testid="po-add-metric-modal">
            <div class="po-field">
              <label class="po-label" for="po-metric-title">Metric title *</label>
              <input
                id="po-metric-title"
                type="text"
                class="mj-input"
                [(ngModel)]="metricDraftTitle"
                placeholder="e.g. Controls Verified"
              />
            </div>

            <div class="po-field-row">
              <div class="po-field">
                <label class="po-label" for="po-metric-group">Group / Department</label>
                <input
                  id="po-metric-group"
                  type="text"
                  class="mj-input"
                  [(ngModel)]="metricDraftGroup"
                  placeholder="e.g. Audit"
                />
              </div>
              <div class="po-field">
                <label class="po-label" for="po-metric-band">Visibility</label>
                <div class="po-band-toggle" id="po-metric-band" role="group" aria-label="Metric visibility">
                  <button
                    type="button"
                    class="po-band-option"
                    [class.active]="metricDraftBand === 'Shared'"
                    (click)="metricDraftBand = 'Shared'"
                  >
                    Shared
                  </button>
                  @if (canSeeTeam) {
                    <button
                      type="button"
                      class="po-band-option"
                      [class.active]="metricDraftBand === 'Team'"
                      (click)="metricDraftBand = 'Team'"
                    >
                      Team
                    </button>
                  }
                </div>
              </div>
            </div>

            <div class="po-field-row">
              <div class="po-field">
                <label class="po-label" for="po-metric-current">Current value</label>
                <input id="po-metric-current" type="number" class="mj-input" [(ngModel)]="metricDraftCurrent" />
              </div>
              <div class="po-field">
                <label class="po-label" for="po-metric-target">Target value *</label>
                <input id="po-metric-target" type="number" class="mj-input" [(ngModel)]="metricDraftTarget" />
              </div>
            </div>

            <div class="po-field-row">
              <div class="po-field">
                <label class="po-label" for="po-metric-prefix">Prefix</label>
                <input id="po-metric-prefix" type="text" class="mj-input" [(ngModel)]="metricDraftPrefix" placeholder="e.g. $" />
              </div>
              <div class="po-field">
                <label class="po-label" for="po-metric-suffix">Suffix</label>
                <input id="po-metric-suffix" type="text" class="mj-input" [(ngModel)]="metricDraftSuffix" placeholder="e.g. %" />
              </div>
            </div>

            <div class="po-field">
              <label class="po-label" for="po-metric-desc">Description</label>
              <textarea
                id="po-metric-desc"
                rows="2"
                class="mj-textarea"
                [(ngModel)]="metricDraftDescription"
                placeholder="Measurement definition or source"
              ></textarea>
            </div>

            <div class="po-field-row">
              <div class="po-field">
                <label class="po-label" for="po-metric-owner">Owner</label>
                <input id="po-metric-owner" type="text" class="mj-input" [(ngModel)]="metricDraftOwner" />
              </div>
              <div class="po-field">
                <label class="po-label" for="po-metric-due">Target date</label>
                <input id="po-metric-due" type="date" class="mj-input" [(ngModel)]="metricDraftDueDate" />
              </div>
            </div>
          </div>

          <mj-dialog-actions>
            <button
              type="button"
              mjButton
              Variant="primary"
              Size="md"
              data-testid="po-metric-submit-btn"
              [disabled]="!metricDraftTitle.trim() || metricDraftTarget <= 0"
              (click)="submitNewMetric()"
            >
              Add metric
            </button>
            <button
              type="button"
              mjButton
              Variant="secondary"
              Size="md"
              (click)="closeAddMetricModal()"
            >
              Cancel
            </button>
          </mj-dialog-actions>
        </mj-dialog>
      }

      <!-- New Priority / OKR Modal -->
      @if (showNewPriorityModal) {
        <mj-dialog
          [Visible]="true"
          Title="New Priority / OKR"
          [Width]="520"
          [Closeable]="true"
          (Close)="closeNewPriorityModal()"
        >
          <div class="po-modal-body" data-testid="po-new-priority-modal">
            <div class="po-field">
              <label class="po-label" for="po-priority-title">Priority / Objective title *</label>
              <input
                id="po-priority-title"
                type="text"
                class="mj-input"
                [(ngModel)]="priorityDraftTitle"
                placeholder="e.g. Complete SOC 2 Readiness Package"
              />
            </div>

            <div class="po-field">
              <label class="po-label" for="po-priority-desc">Description</label>
              <textarea
                id="po-priority-desc"
                rows="2"
                class="mj-textarea"
                [(ngModel)]="priorityDraftDescription"
                placeholder="Outcome criteria or key context"
              ></textarea>
            </div>

            <div class="po-field-row">
              <div class="po-field">
                <label class="po-label" for="po-priority-group">Department / Group</label>
                <input
                  id="po-priority-group"
                  type="text"
                  class="mj-input"
                  [(ngModel)]="priorityDraftGroup"
                  placeholder="e.g. Compliance"
                />
              </div>
              <div class="po-field">
                <label class="po-label" for="po-priority-band">Visibility</label>
                <div class="po-band-toggle" id="po-priority-band" role="group" aria-label="Priority visibility">
                  <button
                    type="button"
                    class="po-band-option"
                    [class.active]="priorityDraftBand === 'Shared'"
                    (click)="priorityDraftBand = 'Shared'"
                  >
                    Shared
                  </button>
                  @if (canSeeTeam) {
                    <button
                      type="button"
                      class="po-band-option"
                      [class.active]="priorityDraftBand === 'Team'"
                      (click)="priorityDraftBand = 'Team'"
                    >
                      Team
                    </button>
                  }
                </div>
              </div>
            </div>

            <div class="po-field">
              <span class="po-label">Progress rollup</span>
              <div class="po-band-toggle" role="group" aria-label="Progress rollup mode">
                <button
                  type="button"
                  class="po-band-option"
                  data-testid="po-rollup-tasks-opt"
                  [class.active]="priorityDraftRollup === 'tasks'"
                  (click)="priorityDraftRollup = 'tasks'"
                >
                  Supporting tasks rollup
                </button>
                <button
                  type="button"
                  class="po-band-option"
                  data-testid="po-rollup-metric-opt"
                  [class.active]="priorityDraftRollup === 'metric'"
                  (click)="priorityDraftRollup = 'metric'"
                >
                  Numeric metric target
                </button>
              </div>
            </div>

            @if (priorityDraftRollup === 'metric') {
              <div class="po-field-row">
                <div class="po-field">
                  <label class="po-label" for="po-prio-m-cur">Current</label>
                  <input id="po-prio-m-cur" type="number" class="mj-input" [(ngModel)]="priorityDraftMetricCurrent" />
                </div>
                <div class="po-field">
                  <label class="po-label" for="po-prio-m-tgt">Target *</label>
                  <input id="po-prio-m-tgt" type="number" class="mj-input" [(ngModel)]="priorityDraftMetricTarget" />
                </div>
                <div class="po-field">
                  <label class="po-label" for="po-prio-m-pre">Prefix</label>
                  <input id="po-prio-m-pre" type="text" class="mj-input" [(ngModel)]="priorityDraftMetricPrefix" placeholder="$" />
                </div>
                <div class="po-field">
                  <label class="po-label" for="po-prio-m-suf">Suffix</label>
                  <input id="po-prio-m-suf" type="text" class="mj-input" [(ngModel)]="priorityDraftMetricSuffix" placeholder="%" />
                </div>
              </div>
            }

            <div class="po-field-row">
              <div class="po-field">
                <label class="po-label" for="po-priority-owner">Owner</label>
                <input id="po-priority-owner" type="text" class="mj-input" [(ngModel)]="priorityDraftOwner" />
              </div>
              <div class="po-field">
                <label class="po-label" for="po-priority-due">Target date</label>
                <input id="po-priority-due" type="date" class="mj-input" [(ngModel)]="priorityDraftDueDate" />
              </div>
            </div>
          </div>

          <mj-dialog-actions>
            <button
              type="button"
              mjButton
              Variant="primary"
              Size="md"
              data-testid="po-priority-submit-btn"
              [disabled]="!canSubmitPriorityDraft"
              (click)="submitNewPriority()"
            >
              Create priority
            </button>
            <button
              type="button"
              mjButton
              Variant="secondary"
              Size="md"
              (click)="closeNewPriorityModal()"
            >
              Cancel
            </button>
          </mj-dialog-actions>
        </mj-dialog>
      }
    </div>
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
      }

      .mjc-po-root {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-4);
      }

      .po-stat-strip {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
        gap: var(--mj-space-2-5);
      }

      .po-stat-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--mj-space-1);
        padding: var(--mj-space-3) var(--mj-space-3-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        cursor: pointer;
        text-align: left;
        transition: border-color var(--mj-transition-fast), background-color var(--mj-transition-fast);
      }

      .po-stat-card:hover {
        border-color: var(--mj-border-strong);
        background: var(--mj-bg-surface-hover);
      }

      .po-stat-card.active {
        border-color: var(--mj-brand-primary);
        background: color-mix(in srgb, var(--mj-brand-primary) 8%, var(--mj-bg-surface));
      }

      .po-stat-count {
        font-size: var(--mj-text-xl);
        font-weight: var(--mj-font-bold);
        line-height: var(--mj-leading-tight);
        font-variant-numeric: tabular-nums;
      }

      .po-stat-label {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-medium);
        color: var(--mj-text-secondary);
      }

      .po-tone-neutral { color: var(--mj-text-primary); }
      .po-tone-info { color: var(--mj-status-info-text); }
      .po-tone-warn, .po-tone-warning { color: var(--mj-status-warning-text); }
      .po-tone-error { color: var(--mj-status-error-text); }
      .po-tone-success { color: var(--mj-status-success-text); }

      .po-toolbar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-3);
      }

      .po-segmented {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-0-5);
        padding: var(--mj-space-0-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
      }

      .po-seg-btn {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5);
        padding: var(--mj-space-1-5) var(--mj-space-3);
        border-radius: var(--mj-radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        cursor: pointer;
        transition: background-color var(--mj-transition-fast), color var(--mj-transition-fast);
      }

      .po-seg-btn:hover {
        color: var(--mj-text-primary);
      }

      .po-seg-btn.active {
        background: var(--mj-bg-surface);
        border-color: var(--mj-border-subtle);
        color: var(--mj-text-primary);
        box-shadow: var(--mj-shadow-sm);
      }

      .po-toolbar-spacer {
        flex: 1 1 auto;
      }

      .po-toolbar-actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-2);
      }

      .po-time-cost-card {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
        padding: var(--mj-space-3) var(--mj-space-4);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mjc-team-border);
        background: var(--mj-bg-surface-sunken);
      }

      .po-time-cost-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
      }

      .po-time-cost-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
        gap: var(--mj-space-3);
      }

      .po-tc-item {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-0-5);
        padding: var(--mj-space-2) var(--mj-space-3);
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface);
      }

      .po-tc-label {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .po-tc-value {
        font-size: var(--mj-text-base);
        font-weight: var(--mj-font-bold);
        color: var(--mj-text-primary);
        font-variant-numeric: tabular-nums;
      }

      .po-kpi-section,
      .po-deliverables-section {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
        padding: var(--mj-space-4);
        border-radius: var(--mj-radius-lg);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
      }

      .po-section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
        flex-wrap: wrap;
      }

      .po-section-title-group {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-2);
      }

      .po-section-title {
        margin: 0;
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5);
      }

      .po-section-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 22px;
        height: 20px;
        padding: 0 var(--mj-space-1-5);
        border-radius: var(--mj-radius-pill);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
      }

      .po-kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: var(--mj-space-3);
      }

      .po-kpi-card {
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
        transition: border-color var(--mj-transition-fast);
      }

      .po-kpi-card.clickable:hover {
        border-color: var(--mj-brand-primary);
      }

      .po-kpi-card-btn {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
        padding: var(--mj-space-3);
        border: none;
        background: transparent;
        text-align: left;
        cursor: pointer;
        color: inherit;
      }

      .po-kpi-card-btn:disabled {
        cursor: default;
      }

      .po-kpi-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
        width: 100%;
      }

      .po-kpi-group,
      .po-group-pill {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-medium);
        color: var(--mj-text-secondary);
        background: var(--mj-bg-surface-sunken);
        border: 1px solid var(--mj-border-subtle);
        padding: 1px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
      }

      .po-kpi-title {
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
      }

      .po-kpi-desc {
        margin: 0;
        font-size: var(--mj-text-xs);
        color: var(--mj-text-secondary);
        line-height: 1.4;
      }

      .po-kpi-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-2);
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .po-kpi-values {
        display: flex;
        align-items: baseline;
        gap: var(--mj-space-1-5);
        font-variant-numeric: tabular-nums;
      }

      .po-kpi-current {
        font-size: var(--mj-text-lg);
        font-weight: var(--mj-font-bold);
        color: var(--mj-text-primary);
      }

      .po-kpi-target {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .po-kpi-pct {
        margin-left: auto;
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-bold);
      }

      .po-kpi-edit-box {
        padding: var(--mj-space-3);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .po-kpi-edit-title {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .po-kpi-edit-row {
        display: flex;
        align-items: center;
        gap: var(--mj-space-1-5);
      }

      .po-kpi-edit-input {
        width: 96px;
        flex: 1 1 auto;
      }

      .po-progress-track {
        width: 100%;
        height: 6px;
        border-radius: var(--mj-radius-pill);
        background: var(--mj-bg-surface-sunken);
        overflow: hidden;
      }

      .po-progress-fill {
        height: 100%;
        border-radius: var(--mj-radius-pill);
        transition: width var(--mj-transition-base);
      }

      .po-fill-success { background: var(--mj-status-success); }
      .po-fill-warning { background: var(--mj-status-warning); }
      .po-fill-error { background: var(--mj-status-error); }

      .po-group-bar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-1-5);
      }

      .po-deliverables-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .po-deliverable-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-3);
        flex-wrap: wrap;
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid color-mix(in srgb, var(--mjc-shared) 30%, var(--mj-border-default));
        background: color-mix(in srgb, var(--mjc-shared) 5%, var(--mj-bg-surface));
      }

      .po-deliverable-info {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
        min-width: 0;
        flex: 1 1 260px;
      }

      .po-deliverable-title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-2);
      }

      .po-deliv-icon {
        color: var(--mjc-shared);
      }

      .po-deliverable-title {
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
      }

      .po-deliv-status {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        padding: 1px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
        border: 1px solid var(--mj-border-subtle);
      }

      .po-deliv-pending {
        background: var(--mj-status-warning-bg);
        color: var(--mj-status-warning-text);
        border-color: var(--mj-status-warning-border);
      }

      .po-deliv-signedoff {
        background: var(--mj-status-success-bg);
        color: var(--mj-status-success-text);
        border-color: var(--mj-status-success-border);
      }

      .po-deliv-changesrequested {
        background: var(--mj-status-error-bg);
        color: var(--mj-status-error-text);
        border-color: var(--mj-status-error-border);
      }

      .po-deliverable-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-3);
        font-size: var(--mj-text-xs);
        color: var(--mj-text-secondary);
      }

      .po-deliverable-actions {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
      }

      .po-priorities-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
      }

      .po-priority-card {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
        padding: var(--mj-space-4);
        border-radius: var(--mj-radius-lg);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
      }

      .po-priority-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--mj-space-3);
        flex-wrap: wrap;
      }

      .po-priority-title-col {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
        flex: 1 1 280px;
      }

      .po-priority-badges {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-1-5);
      }

      .po-rollup-pill {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .po-priority-title {
        margin: 0;
        font-size: var(--mj-text-base);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
      }

      .po-priority-desc {
        margin: 0;
        font-size: var(--mj-text-xs);
        color: var(--mj-text-secondary);
      }

      .po-priority-right {
        display: flex;
        align-items: center;
        gap: var(--mj-space-3);
      }

      .po-priority-pct {
        font-size: var(--mj-text-lg);
        font-weight: var(--mj-font-bold);
        font-variant-numeric: tabular-nums;
      }

      .po-priority-progress-wrap {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
      }

      .po-priority-progress-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-3);
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .po-supporting-tasks,
      .po-list-view {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
      }

      .po-supporting-tasks {
        padding-top: var(--mj-space-2);
        border-top: 1px solid var(--mj-border-subtle);
      }

      .po-task-row {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2-5);
        padding: var(--mj-space-2) var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
      }

      .po-circle-check {
        width: 20px;
        height: 20px;
        border-radius: var(--mj-radius-full);
        border: 1.5px solid var(--mj-border-strong);
        background: var(--mj-bg-surface);
        color: var(--mj-status-on-success);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color var(--mj-transition-fast), border-color var(--mj-transition-fast);
      }

      .po-circle-check:hover:not(:disabled) {
        border-color: var(--mj-status-success);
      }

      .po-circle-check.completed {
        background: var(--mj-status-success);
        border-color: var(--mj-status-success);
      }

      .po-circle-check:disabled {
        opacity: 0.5;
        cursor: default;
      }

      .po-task-title-btn {
        border: none;
        background: transparent;
        padding: 0;
        text-align: left;
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-medium);
        color: var(--mj-text-primary);
        cursor: pointer;
        flex: 1 1 auto;
        min-width: 0;
      }

      .po-task-title-btn.is-done {
        text-decoration: line-through;
        color: var(--mj-text-muted);
      }

      .po-task-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-2);
        flex-shrink: 0;
      }

      .po-status-chip.is-blocked {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        padding: 1px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
        background: var(--mj-status-error-bg);
        color: var(--mj-status-error-text);
        border: 1px solid var(--mj-status-error-border);
      }

      .po-task-assignee,
      .po-task-due,
      .po-task-tc {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .po-notify-btn {
        width: 26px;
        height: 26px;
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface);
        color: var(--mj-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: var(--mj-text-xs);
      }

      .po-notify-btn.active {
        color: var(--mj-brand-primary);
        border-color: color-mix(in srgb, var(--mj-brand-primary) 40%, var(--mj-border-default));
        background: color-mix(in srgb, var(--mj-brand-primary) 8%, var(--mj-bg-surface));
      }

      .po-board-view {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: var(--mj-space-3);
      }

      .po-board-col {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
      }

      .po-board-col-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .po-board-col-title {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .po-board-cards {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .po-board-card {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
        padding: var(--mj-space-2-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface);
      }

      .po-board-card-top,
      .po-board-card-foot {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
      }

      .po-board-card-foot {
        justify-content: space-between;
      }

      .po-timeline-view {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .po-timeline-row {
        display: grid;
        grid-template-columns: 120px 1fr;
        align-items: center;
        gap: var(--mj-space-3);
      }

      .po-timeline-date {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .po-timeline-card {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2-5);
        padding: var(--mj-space-2-5) var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
      }

      .po-timeline-title {
        flex: 1 1 auto;
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-medium);
      }

      .po-empty-state,
      .po-empty-inline {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--mj-space-2);
        padding: var(--mj-space-6);
        border-radius: var(--mj-radius-md);
        border: 1px dashed var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-muted);
        font-size: var(--mj-text-sm);
      }

      .po-modal-body {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
      }

      .po-field {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
        flex: 1 1 0;
      }

      .po-field-row {
        display: flex;
        gap: var(--mj-space-3);
      }

      .po-label {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .po-band-toggle {
        display: inline-flex;
        gap: var(--mj-space-1);
        padding: var(--mj-space-0-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
      }

      .po-band-option {
        flex: 1 1 0;
        padding: var(--mj-space-1-5) var(--mj-space-2-5);
        border-radius: var(--mj-radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        cursor: pointer;
      }

      .po-band-option.active {
        background: var(--mj-bg-surface);
        border-color: var(--mj-border-subtle);
        color: var(--mj-text-primary);
      }
    `,
  ],
})
export class CollabSpacePrioritiesOkrsComponent {
  @Input() public Metrics: readonly CollabKpiMetricItem[] = [];
  @Input() public Priorities: readonly CollabPriorityOkrItem[] = [];
  @Input() public Tasks: readonly CollabPriorityTaskItem[] = [];
  @Input() public Deliverables: readonly CollabDeliverableSignOffItem[] = [];
  @Input() public CurrentUserId: string | null = null;
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  @Input() public CanCreate = true;
  @Input() public CanEdit = true;
  @Input() public ReadOnly = false;
  @Input() public ShowViewModeToolbar = true;
  @Input() public ActiveViewMode: CollabWorkViewMode = 'priorities';
  @Input() public ActiveStatFilter: CollabWorkStatFilter = 'all';

  @Output() public ViewModeChanged = new EventEmitter<CollabWorkViewMode>();
  @Output() public StatFilterChanged = new EventEmitter<CollabWorkStatFilter>();
  @Output() public KpiMetricCreated = new EventEmitter<CollabKpiCreateEvent>();
  @Output() public KpiMetricUpdated = new EventEmitter<CollabKpiUpdateEvent>();
  @Output() public PriorityCreated = new EventEmitter<CollabPriorityCreateEvent>();
  @Output() public AddTaskForPriority = new EventEmitter<CollabAddTaskForPriorityEvent>();
  @Output() public DeliverableSignOffAction = new EventEmitter<CollabDeliverableSignOffEvent>();
  @Output() public TaskCircleToggled = new EventEmitter<CollabPriorityTaskItem>();
  @Output() public TaskNotifyToggled = new EventEmitter<CollabTaskNotifyToggleEvent>();
  @Output() public TaskSelected = new EventEmitter<CollabPriorityTaskItem>();

  public readonly viewModes: readonly ViewModeOption[] = [
    { Id: 'list', Label: 'List', IconClass: 'fa-solid fa-list' },
    { Id: 'priorities', Label: 'Priorities & OKRs', IconClass: 'fa-solid fa-bullseye' },
    { Id: 'board', Label: 'Board', IconClass: 'fa-solid fa-table-columns' },
    { Id: 'timeline', Label: 'Timeline', IconClass: 'fa-solid fa-timeline' },
  ];

  public metricsCollapsed = false;
  public timeCostExpanded = false;
  public selectedGroup = 'all';

  public editingMetricId: string | null = null;
  public editingMetricValue = 0;

  public showAddMetricModal = false;
  public metricDraftTitle = '';
  public metricDraftDescription = '';
  public metricDraftGroup = 'General';
  public metricDraftCurrent = 0;
  public metricDraftTarget = 100;
  public metricDraftPrefix = '';
  public metricDraftSuffix = '';
  public metricDraftBand: SpaceBand = 'Shared';
  public metricDraftOwner = '';
  public metricDraftDueDate = '';

  public showNewPriorityModal = false;
  public priorityDraftTitle = '';
  public priorityDraftDescription = '';
  public priorityDraftGroup = 'General';
  public priorityDraftBand: SpaceBand = 'Shared';
  public priorityDraftRollup: CollabPriorityRollupMode = 'tasks';
  public priorityDraftMetricCurrent = 0;
  public priorityDraftMetricTarget = 100;
  public priorityDraftMetricPrefix = '';
  public priorityDraftMetricSuffix = '';
  public priorityDraftOwner = '';
  public priorityDraftDueDate = '';

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get canShowTimeAndCost(): boolean {
    return this.IsStaff && !this.IsClientPreview;
  }

  public get visibleMetrics(): CollabKpiMetricItem[] {
    return filterAudienceVisible(this.Metrics ?? [], this.canSeeTeam);
  }

  public get visiblePriorities(): CollabPriorityOkrItem[] {
    return filterAudienceVisible(this.Priorities ?? [], this.canSeeTeam);
  }

  public get visibleDeliverables(): CollabDeliverableSignOffItem[] {
    return filterAudienceVisible(this.Deliverables ?? [], this.canSeeTeam);
  }

  public get visibleTasks(): CollabPriorityTaskItem[] {
    const combined: CollabPriorityTaskItem[] = [];
    const seenIds: string[] = [];

    for (const task of filterAudienceVisible(this.Tasks ?? [], this.canSeeTeam)) {
      combined.push(task);
      seenIds.push(task.Id);
    }

    for (const priority of this.visiblePriorities) {
      for (const task of filterAudienceVisible(priority.Tasks ?? [], this.canSeeTeam)) {
        if (!seenIds.some((id) => UUIDsEqual(id, task.Id))) {
          combined.push({ ...task, PriorityId: task.PriorityId ?? priority.Id, Group: task.Group ?? priority.Group });
          seenIds.push(task.Id);
        }
      }
    }

    return combined;
  }

  public get availableGroups(): string[] {
    const groups = new Set<string>();
    for (const m of this.visibleMetrics) {
      if (m.Group.trim()) groups.add(m.Group.trim());
    }
    for (const p of this.visiblePriorities) {
      if (p.Group.trim()) groups.add(p.Group.trim());
    }
    for (const t of this.visibleTasks) {
      if (t.Group && t.Group.trim()) groups.add(t.Group.trim());
    }
    return Array.from(groups).sort((a, b) => a.localeCompare(b));
  }

  public get statOptions(): readonly StatFilterOption[] {
    const tasks = this.visibleTasks;
    return [
      { Id: 'all', Label: 'All tasks', Count: tasks.length, Tone: 'neutral' },
      { Id: 'mine', Label: 'Assigned to you', Count: tasks.filter((t) => this.isAssignedToMe(t)).length, Tone: 'info' },
      { Id: 'others', Label: 'Everyone else', Count: tasks.filter((t) => !this.isAssignedToMe(t)).length, Tone: 'neutral' },
      { Id: 'priorities', Label: 'Priorities & OKRs', Count: this.visiblePriorities.length, Tone: 'info' },
      { Id: 'blocked', Label: 'Blocked', Count: tasks.filter((t) => t.Status === 'Blocked').length, Tone: 'error' },
      { Id: 'done', Label: 'Done', Count: tasks.filter((t) => t.Status === 'Completed').length, Tone: 'success' },
    ];
  }

  public get filteredMetrics(): CollabKpiMetricItem[] {
    if (this.selectedGroup === 'all') {
      return this.visibleMetrics;
    }
    return this.visibleMetrics.filter((m) => m.Group.trim() === this.selectedGroup);
  }

  public get filteredPriorities(): CollabPriorityOkrItem[] {
    return this.visiblePriorities.filter((priority) => {
      if (this.selectedGroup !== 'all' && priority.Group.trim() !== this.selectedGroup) {
        return false;
      }
      if (this.ActiveStatFilter === 'all' || this.ActiveStatFilter === 'priorities') {
        return true;
      }
      const supporting = this.supportingTasksFor(priority);
      return supporting.some((task) => this.matchesStatFilter(task));
    });
  }

  public get filteredTasks(): CollabPriorityTaskItem[] {
    return this.visibleTasks.filter((task) => {
      if (this.selectedGroup !== 'all' && (task.Group ?? '').trim() !== this.selectedGroup) {
        return false;
      }
      return this.matchesStatFilter(task);
    });
  }

  public get boardColumns(): readonly BoardColumnModel[] {
    const tasks = this.filteredTasks;
    return [
      { Key: 'open', Label: 'Open', Tasks: tasks.filter((t) => t.Status === 'Open' || t.Status === 'Not Started') },
      { Key: 'in-progress', Label: 'In progress', Tasks: tasks.filter((t) => t.Status === 'InProgress' || t.Status === 'In Progress') },
      { Key: 'blocked', Label: 'Blocked', Tasks: tasks.filter((t) => t.Status === 'Blocked') },
      { Key: 'done', Label: 'Done', Tasks: tasks.filter((t) => t.Status === 'Completed') },
    ];
  }

  public get timelineItems(): CollabPriorityTaskItem[] {
    return [...this.filteredTasks].sort((a, b) => (a.DueDate ?? '9999-12-31').localeCompare(b.DueDate ?? '9999-12-31'));
  }

  public get totalLoggedHours(): number {
    return this.visibleTasks.reduce((sum, t) => sum + (t.TimeHours ?? 0), 0);
  }

  public get totalEstimatedCost(): number {
    return this.visibleTasks.reduce((sum, t) => sum + (t.CostAmount ?? 0), 0);
  }

  public get trackedTimeTaskCount(): number {
    return this.visibleTasks.filter((t) => t.TimeHours != null || t.CostAmount != null).length;
  }

  public get canSubmitPriorityDraft(): boolean {
    if (!this.priorityDraftTitle.trim()) {
      return false;
    }
    if (this.priorityDraftRollup === 'metric' && this.priorityDraftMetricTarget <= 0) {
      return false;
    }
    return true;
  }

  public idsEqual(a: string | null | undefined, b: string | null | undefined): boolean {
    return UUIDsEqual(a, b);
  }

  public selectStatFilter(filter: CollabWorkStatFilter): void {
    this.ActiveStatFilter = filter;
    if (filter === 'priorities') {
      this.ActiveViewMode = 'priorities';
      this.ViewModeChanged.emit('priorities');
    }
    this.StatFilterChanged.emit(filter);
  }

  public selectViewMode(mode: CollabWorkViewMode): void {
    this.ActiveViewMode = mode;
    this.ViewModeChanged.emit(mode);
  }

  public selectGroup(group: string): void {
    this.selectedGroup = group;
  }

  public toggleMetricsStrip(): void {
    this.metricsCollapsed = !this.metricsCollapsed;
  }

  public toggleTimeCost(): void {
    if (!this.canShowTimeAndCost) {
      return;
    }
    this.timeCostExpanded = !this.timeCostExpanded;
  }

  public supportingTasksFor(priority: CollabPriorityOkrItem): CollabPriorityTaskItem[] {
    const direct = filterAudienceVisible(priority.Tasks ?? [], this.canSeeTeam);
    const linked = filterAudienceVisible(this.Tasks ?? [], this.canSeeTeam).filter(
      (task) => task.PriorityId != null && UUIDsEqual(task.PriorityId, priority.Id),
    );
    const merged: CollabPriorityTaskItem[] = [...direct];
    for (const task of linked) {
      if (!merged.some((existing) => UUIDsEqual(existing.Id, task.Id))) {
        merged.push(task);
      }
    }
    return merged;
  }

  public completedSupportingTaskCount(priority: CollabPriorityOkrItem): number {
    return this.supportingTasksFor(priority).filter((t) => t.Status === 'Completed').length;
  }

  public priorityPercent(priority: CollabPriorityOkrItem): number {
    return computePriorityRollupPercent(priority, this.supportingTasksFor(priority));
  }

  public priorityTone(priority: CollabPriorityOkrItem): CollabProgressTone {
    return getProgressTone(this.priorityPercent(priority));
  }

  public metricPercent(metric: CollabKpiMetricItem): number {
    return computeProgressPercent(metric.Current, metric.Target);
  }

  public metricTone(metric: CollabKpiMetricItem): CollabProgressTone {
    return getProgressTone(this.metricPercent(metric));
  }

  public formatMetricValue(value: number, prefix?: string, suffix?: string): string {
    return `${prefix ?? ''}${value}${suffix ?? ''}`;
  }

  public formatCurrency(amount: number, symbol = '$'): string {
    return `${symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  }

  public deliverableStatusLabel(status: CollabDeliverableSignOffItem['Status']): string {
    switch (status) {
      case 'SignedOff':
        return 'Signed off';
      case 'ChangesRequested':
        return 'Changes requested';
      case 'Pending':
        return 'Awaiting sign-off';
    }
  }

  public startMetricUpdate(metric: CollabKpiMetricItem): void {
    if (!this.CanEdit || this.ReadOnly) {
      return;
    }
    this.editingMetricId = metric.Id;
    this.editingMetricValue = metric.Current;
  }

  public saveMetricUpdate(metric: CollabKpiMetricItem): void {
    const parsed = Number(this.editingMetricValue);
    if (!Number.isFinite(parsed)) {
      return;
    }
    this.KpiMetricUpdated.emit({ Id: metric.Id, Current: parsed });
    this.editingMetricId = null;
  }

  public cancelMetricUpdate(): void {
    this.editingMetricId = null;
  }

  public openAddMetricModal(): void {
    this.metricDraftTitle = '';
    this.metricDraftDescription = '';
    this.metricDraftGroup = this.selectedGroup !== 'all' ? this.selectedGroup : 'General';
    this.metricDraftCurrent = 0;
    this.metricDraftTarget = 100;
    this.metricDraftPrefix = '';
    this.metricDraftSuffix = '';
    this.metricDraftBand = 'Shared';
    this.metricDraftOwner = '';
    this.metricDraftDueDate = '';
    this.showAddMetricModal = true;
  }

  public closeAddMetricModal(): void {
    this.showAddMetricModal = false;
  }

  public submitNewMetric(): void {
    if (!this.metricDraftTitle.trim() || this.metricDraftTarget <= 0) {
      return;
    }
    const effectiveBand: SpaceBand = this.canSeeTeam ? this.metricDraftBand : 'Shared';
    this.KpiMetricCreated.emit({
      Title: this.metricDraftTitle.trim(),
      Description: this.metricDraftDescription.trim() || undefined,
      Group: this.metricDraftGroup.trim() || 'General',
      Current: Number(this.metricDraftCurrent) || 0,
      Target: Number(this.metricDraftTarget),
      Prefix: this.metricDraftPrefix.trim(),
      Suffix: this.metricDraftSuffix.trim(),
      Band: effectiveBand,
      OwnerName: this.metricDraftOwner.trim() || undefined,
      DueDate: this.metricDraftDueDate.trim() || null,
    });
    this.showAddMetricModal = false;
  }

  public openNewPriorityModal(): void {
    this.priorityDraftTitle = '';
    this.priorityDraftDescription = '';
    this.priorityDraftGroup = this.selectedGroup !== 'all' ? this.selectedGroup : 'General';
    this.priorityDraftBand = 'Shared';
    this.priorityDraftRollup = 'tasks';
    this.priorityDraftMetricCurrent = 0;
    this.priorityDraftMetricTarget = 100;
    this.priorityDraftMetricPrefix = '';
    this.priorityDraftMetricSuffix = '';
    this.priorityDraftOwner = '';
    this.priorityDraftDueDate = '';
    this.showNewPriorityModal = true;
  }

  public closeNewPriorityModal(): void {
    this.showNewPriorityModal = false;
  }

  public submitNewPriority(): void {
    if (!this.canSubmitPriorityDraft) {
      return;
    }
    const effectiveBand: SpaceBand = this.canSeeTeam ? this.priorityDraftBand : 'Shared';
    this.PriorityCreated.emit({
      Title: this.priorityDraftTitle.trim(),
      Description: this.priorityDraftDescription.trim(),
      Group: this.priorityDraftGroup.trim() || 'General',
      Band: effectiveBand,
      RollupMode: this.priorityDraftRollup,
      MetricCurrent: this.priorityDraftRollup === 'metric' ? Number(this.priorityDraftMetricCurrent) || 0 : null,
      MetricTarget: this.priorityDraftRollup === 'metric' ? Number(this.priorityDraftMetricTarget) : null,
      MetricPrefix: this.priorityDraftRollup === 'metric' ? this.priorityDraftMetricPrefix.trim() : '',
      MetricSuffix: this.priorityDraftRollup === 'metric' ? this.priorityDraftMetricSuffix.trim() : '',
      OwnerName: this.priorityDraftOwner.trim(),
      DueDate: this.priorityDraftDueDate.trim() || null,
    });
    this.showNewPriorityModal = false;
  }

  public emitAddTaskForPriority(priority: CollabPriorityOkrItem): void {
    if (this.ReadOnly || !this.CanCreate) {
      return;
    }
    const band: SpaceBand = this.canSeeTeam ? priority.Band : 'Shared';
    this.AddTaskForPriority.emit({
      PriorityId: priority.Id,
      PriorityTitle: priority.Title,
      Band: band,
    });
  }

  public emitDeliverableSignOff(
    deliverable: CollabDeliverableSignOffItem,
    action: 'sign-off' | 'request-changes',
  ): void {
    if (this.ReadOnly) {
      return;
    }
    this.DeliverableSignOffAction.emit({
      DeliverableId: deliverable.Id,
      Action: action,
      Deliverable: deliverable,
    });
  }

  public emitTaskCircleToggle(task: CollabPriorityTaskItem): void {
    if (this.ReadOnly) {
      return;
    }
    this.TaskCircleToggled.emit(task);
  }

  public emitTaskNotifyToggle(task: CollabPriorityTaskItem): void {
    this.TaskNotifyToggled.emit({
      TaskId: task.Id,
      NotifyEnabled: !task.NotifyEnabled,
      Task: task,
    });
  }

  private isAssignedToMe(task: CollabPriorityTaskItem): boolean {
    if (task.IsAssignedToCurrentUser === true) {
      return true;
    }
    if (this.CurrentUserId && task.AssigneeId) {
      return UUIDsEqual(this.CurrentUserId, task.AssigneeId);
    }
    return false;
  }

  private matchesStatFilter(task: CollabPriorityTaskItem): boolean {
    switch (this.ActiveStatFilter) {
      case 'all':
        return true;
      case 'mine':
        return this.isAssignedToMe(task);
      case 'others':
        return !this.isAssignedToMe(task);
      case 'priorities':
        return task.PriorityId != null && task.PriorityId.length > 0;
      case 'blocked':
        return task.Status === 'Blocked';
      case 'done':
        return task.Status === 'Completed';
    }
  }
}
