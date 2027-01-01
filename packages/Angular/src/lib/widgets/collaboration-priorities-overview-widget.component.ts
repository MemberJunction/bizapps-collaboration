import { CommonModule } from '@angular/common';
import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    Output,
    inject,
} from '@angular/core';
import { CompositeKey, RunView, type RunViewResult } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import type { JsonObject, WidgetHostProps } from '@memberjunction/interactive-component-types';
import {
    BaseDashboardPart,
    BuildWidgetDiscoveryFromCompiledClass,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import {
    computeProgressPercent,
    getProgressTone,
    type CollabProgressTone,
} from '@mj-biz-apps/collaboration-ng-widgets';
import {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    priorityLevelTone,
    resolveBooleanSetting,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationPrioritiesOverviewWidgetComponent}. */
export const COLLABORATION_PRIORITIES_OVERVIEW_WIDGET_CLASS = 'CollaborationPrioritiesOverviewWidget';

const DEFAULT_MAX_SPACES = 6; // Compact strategic priorities card on Home and Dashboard
const MAX_ALLOWED_SPACES = 20; // Bounds cards rendered in one placement
const SPACES_QUERY_CAP = 40; // Caps spaces loaded for priorities overview
const TASKS_QUERY_CAP = 50; // Caps tasks sampled for completion rollup bar

interface PrioritySpaceRow {
    ID: string;
    Name: string;
    SpaceType?: string | null;
    Status?: string | null;
    PriorityLevel?: 'Critical' | 'High' | 'Normal' | 'Low' | null;
    ObjectiveSummary?: string | null;
    KpiTargetSummary?: string | null;
    PlannedCloseAt?: Date | string | null;
    ClosedAt?: Date | string | null;
    Owner?: string | null;
}

interface RollupTaskRow {
    ID: string;
    Status?: string | null;
    PercentComplete?: number | null;
}

/** Display model for one space priority / OKR entry. */
export interface SpacePriorityDisplayItem {
    id: string;
    name: string;
    priorityLevel: 'Critical' | 'High' | 'Normal' | 'Low';
    priorityTone: 'error' | 'warning' | 'info' | 'neutral';
    summary: string;
    owner: string;
}

/**
 * Compiled dashboard widget summarizing strategic space priorities, OKR/KPI summaries,
 * and cross-space task completion rollup using {@link computeProgressPercent} and
 * {@link getProgressTone} from `@mj-biz-apps/collaboration-ng-widgets`.
 */
@RegisterClass(BaseDashboardPart, 'CollaborationPrioritiesOverviewWidget')
@Component({
    standalone: true,
    selector: 'mjc-priorities-overview-widget',
    imports: [CommonModule, MJButtonDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="Space Priorities and OKRs">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-bullseye cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">Space Priorities &amp; OKRs</h3>
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-kpis">
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ CriticalCount }}</span>
                    <span class="cw-kpi-label">Critical</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ HighCount }}</span>
                    <span class="cw-kpi-label">High priority</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ TaskCompletionPercent }}%</span>
                    <span class="cw-kpi-label">Task progress</span>
                </div>
            </div>

            @if (SampledTaskCount > 0) {
                <div class="cw-progress-track" aria-label="Task completion progress">
                    <div
                        class="cw-progress-fill"
                        [class]="TaskProgressTone"
                        [style.width.%]="TaskCompletionPercent"
                    ></div>
                </div>
            }

            <div class="cw-body">
                @if (IsLoading) {
                    <div class="cw-state" role="status">Loading priorities…</div>
                } @else if (ErrorMessage) {
                    <div class="cw-state cw-error" role="alert">
                        <span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton Variant="secondary" Size="sm" (click)="loadContent()">
                            Retry
                        </button>
                    </div>
                } @else if (Items.length === 0) {
                    <div class="cw-state" role="status">No active space priorities match the filter.</div>
                } @else {
                    @for (item of Items; track item.id) {
                        <button type="button" class="cw-row-btn" (click)="OnOpenSpace(item.id)">
                            <span class="cw-row-icon"><i class="fa-solid fa-bullseye" aria-hidden="true"></i></span>
                            <span class="cw-row-main">
                                <span class="cw-row-title">{{ item.name }}</span>
                                <span class="cw-row-sub">{{ item.summary }}</span>
                            </span>
                            <span class="cw-meta-end">
                                <span class="cw-badge" [class]="item.priorityTone">{{ item.priorityLevel }}</span>
                            </span>
                        </button>
                    }
                }
            </div>
        </section>
    `,
    styles: [COLLAB_WIDGET_BASE_CSS],
})
export class CollaborationPrioritiesOverviewWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_PRIORITIES_OVERVIEW_WIDGET_CLASS, {
            Title: 'Space Priorities & OKRs',
            Description: 'Critical and high-priority spaces with objective/KPI summaries and task completion progress.',
            Icon: 'fa-solid fa-bullseye',
            SupportedSurfaces: ['home', 'dashboard'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Half-width card pairing cleanly on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits priority KPIs, progress bar, and up to 6 spaces
            SelfHeaded: true,
            Category: 'Collaboration',
            ApplicationID: COLLABORATION_APP_ID,
            ApplicationName: COLLABORATION_APP_NAME,
            ApplicationIcon: COLLABORATION_APP_ICON,
            ApplicationColor: COLLABORATION_APP_COLOR,
            Properties: [
                {
                    name: 'maxItems',
                    type: 'number',
                    required: false,
                    defaultValue: DEFAULT_MAX_SPACES,
                    description: 'Maximum number of priority spaces shown.',
                },
                {
                    name: 'onlyWithObjectives',
                    type: 'boolean',
                    required: false,
                    defaultValue: false,
                    description: 'Show only spaces that have an Objective or KPI summary defined.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'Space Priorities & OKRs Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum spaces shown',
                        default: DEFAULT_MAX_SPACES,
                    },
                    onlyWithObjectives: {
                        type: 'boolean',
                        title: 'Only spaces with objectives',
                        default: false,
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_SPACES;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public CriticalCount = 0;
    public HighCount = 0;
    public TaskCompletionPercent = 0;
    public TaskProgressTone: CollabProgressTone = 'error';
    public SampledTaskCount = 0;
    public Items: SpacePriorityDisplayItem[] = [];

    private readonly navigationService = inject(NavigationService, { optional: true });

    constructor(cdr: ChangeDetectorRef) {
        super(cdr);
    }

    public get EffectiveMaxItems(): number {
        return resolvePositiveIntSetting(
            this.WidgetHostProps,
            this.Panel?.config,
            'maxItems',
            this.MaxItems,
            MAX_ALLOWED_SPACES,
        );
    }

    public get EffectiveOnlyWithObjectives(): boolean {
        return resolveBooleanSetting(
            this.WidgetHostProps,
            this.Panel?.config,
            'onlyWithObjectives',
            false,
        );
    }

    protected override initialize(): void {
        queueMicrotask(() => {
            void this.loadContent();
        });
    }

    public async loadContent(): Promise<void> {
        this.ErrorMessage = null;
        const provider = this.ProviderToUse;
        if (!provider || typeof provider.EntityByName !== 'function') {
            this.resetState();
            return;
        }
        if (!provider.EntityByName('MJ_BizApps_Collaboration: Spaces')) {
            this.resetState();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const hasTasks = Boolean(provider.EntityByName('MJ_BizApps_Tasks: Tasks'));
            const queries = [
                {
                    EntityName: 'MJ_BizApps_Collaboration: Spaces',
                    ExtraFilter: 'ClosedAt IS NULL',
                    Fields: [
                        'ID',
                        'Name',
                        'SpaceType',
                        'Status',
                        'PriorityLevel',
                        'ObjectiveSummary',
                        'KpiTargetSummary',
                        'PlannedCloseAt',
                        'ClosedAt',
                        'Owner',
                    ],
                    OrderBy: '__mj_UpdatedAt DESC',
                    // row-cap-ok: caps open spaces loaded for strategic priorities overview
                    MaxRows: SPACES_QUERY_CAP,
                    ResultType: 'simple' as const,
                },
                ...(hasTasks
                    ? [
                          {
                              EntityName: 'MJ_BizApps_Tasks: Tasks',
                              ExtraFilter: "Status <> 'Cancelled'",
                              Fields: ['ID', 'Status', 'PercentComplete'],
                              // row-cap-ok: samples up to 50 tasks to compute summary rollup percentage
                              MaxRows: TASKS_QUERY_CAP,
                              ResultType: 'simple' as const,
                          },
                      ]
                    : []),
            ];

            const results = await rv.RunViews(queries);
            const spacesRes = results[0] as RunViewResult<PrioritySpaceRow> | undefined;
            const tasksRes = hasTasks
                ? (results[1] as RunViewResult<RollupTaskRow> | undefined)
                : undefined;

            if (!spacesRes?.Success) {
                throw new Error(spacesRes?.ErrorMessage ?? 'Unable to load space priorities.');
            }

            const spaces = spacesRes.Results ?? [];
            const tasks = tasksRes?.Success ? (tasksRes.Results ?? []) : [];

            this.CriticalCount = spaces.filter((s) => s.PriorityLevel === 'Critical').length;
            this.HighCount = spaces.filter((s) => s.PriorityLevel === 'High').length;
            this.SampledTaskCount = tasks.length;
            const completed = tasks.filter((t) => t.Status === 'Completed').length;
            this.TaskCompletionPercent = computeProgressPercent(completed, tasks.length);
            this.TaskProgressTone = getProgressTone(this.TaskCompletionPercent);

            this.Items = rankPrioritySpaces(spaces, this.EffectiveOnlyWithObjectives).slice(
                0,
                this.EffectiveMaxItems,
            );
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load space priorities.';
            this.resetState();
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }

    public OnOpenSpace(spaceId: string): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord('MJ_BizApps_Collaboration: Spaces', spaceId, 'view');
            return;
        }
        if (this.WidgetHostProps?.onOpenRecord) {
            void this.WidgetHostProps.onOpenRecord({
                entityName: 'MJ_BizApps_Collaboration: Spaces',
                primaryKey: [{ fieldName: 'ID', value: spaceId }],
                openMode: 'default',
            });
            return;
        }
        if (this.navigationService) {
            this.navigationService.OpenEntityRecord(
                'MJ_BizApps_Collaboration: Spaces',
                CompositeKey.FromID(spaceId),
            );
        }
    }

    public OnOpenApp(): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenNavItem('Spaces', COLLABORATION_APP_NAME);
            return;
        }
        if (this.navigationService) {
            void this.navigationService.SwitchToApp(COLLABORATION_APP_NAME);
        }
    }

    private resetState(): void {
        this.CriticalCount = 0;
        this.HighCount = 0;
        this.TaskCompletionPercent = 0;
        this.TaskProgressTone = 'error';
        this.SampledTaskCount = 0;
        this.Items = [];
        this.cdr.markForCheck();
    }
}

const PRIORITY_RANK: Record<string, number> = {
    Critical: 0,
    High: 1,
    Normal: 2,
    Low: 3,
};

/** Sorts open spaces by priority tier and maps them to {@link SpacePriorityDisplayItem}. */
export function rankPrioritySpaces(
    spaces: readonly PrioritySpaceRow[],
    onlyWithObjectives: boolean,
): SpacePriorityDisplayItem[] {
    const filtered = onlyWithObjectives
        ? spaces.filter((s) => Boolean(s.ObjectiveSummary?.trim() || s.KpiTargetSummary?.trim()))
        : [...spaces];

    filtered.sort(
        (a, b) =>
            (PRIORITY_RANK[a.PriorityLevel ?? 'Normal'] ?? 2) -
            (PRIORITY_RANK[b.PriorityLevel ?? 'Normal'] ?? 2),
    );

    return filtered.map((s) => {
        const level = s.PriorityLevel ?? 'Normal';
        const summary =
            s.ObjectiveSummary?.trim() ||
            s.KpiTargetSummary?.trim() ||
            [s.SpaceType, s.Status].filter(Boolean).join(' · ') ||
            'No objective summary set';
        return {
            id: s.ID,
            name: s.Name,
            priorityLevel: level,
            priorityTone: priorityLevelTone(level),
            summary,
            owner: s.Owner?.trim() || '',
        };
    });
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationPrioritiesOverviewWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationPrioritiesOverviewWidget(): void {
    void CollaborationPrioritiesOverviewWidgetComponent;
}
