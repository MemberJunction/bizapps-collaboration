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
import { CollabBandChipComponent } from '@mj-biz-apps/collaboration-ng-widgets';
import {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    eventKindIcon,
    formatConciseTimestamp,
    parseTargetRecordId,
    resolveEntityNameById,
    resolveEnumSetting,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationSpaceActivityWidgetComponent}. */
export const COLLABORATION_SPACE_ACTIVITY_WIDGET_CLASS = 'CollaborationSpaceActivityWidget';

const DEFAULT_MAX_EVENTS = 8; // Keeps the activity feed concise on Home and Dashboard
const MAX_ALLOWED_EVENTS = 30; // Bounds feed rows rendered in one widget card
const EVENTS_QUERY_CAP = 40; // Caps recent notice events queried per refresh
const CHATS_QUERY_CAP = 15; // Caps active space chats sampled for summary count

const EVENT_KIND_FILTERS = [
    'all',
    'Approval',
    'Mention',
    'Reply',
    'Share',
    'Task',
    'StatusChanged',
    'Announcement',
] as const;

export type SpaceActivityEventFilter = (typeof EVENT_KIND_FILTERS)[number];

interface SpaceNoticeEventRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    ActorUser?: string | null;
    EventKind: string;
    Band: 'Shared' | 'Team';
    Title: string;
    Body?: string | null;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    EventTimestamp: Date | string;
}

interface ActiveChatRow {
    ID: string;
    SpaceID: string;
    Status?: string | null;
}

/** Projected activity row displayed in {@link CollaborationSpaceActivityWidgetComponent}. */
export interface SpaceActivityDisplayItem {
    id: string;
    title: string;
    actorLabel: string;
    spaceName: string;
    band: 'Shared' | 'Team';
    eventKind: string;
    iconClass: string;
    whenLabel: string;
    targetEntityName: string;
    targetRecordId: string;
}

/**
 * Compiled dashboard widget showing recent cross-space activity events
 * (`MJ_BizApps_Collaboration: Space Notice Events`) and active conversation counts.
 */
@RegisterClass(BaseDashboardPart, 'CollaborationSpaceActivityWidget')
@Component({
    standalone: true,
    selector: 'mjc-space-activity-widget',
    imports: [CommonModule, MJButtonDirective, CollabBandChipComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="Recent Space Activity">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-clock-rotate-left cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">Recent Space Activity</h3>
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-kpis">
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ TotalEvents }}</span>
                    <span class="cw-kpi-label">Recent events</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ ActiveSpaceChats }}</span>
                    <span class="cw-kpi-label">Active chats</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ SharedEventCount }}</span>
                    <span class="cw-kpi-label">Shared band</span>
                </div>
            </div>

            <div class="cw-body">
                @if (IsLoading) {
                    <div class="cw-state" role="status">Loading activity…</div>
                } @else if (ErrorMessage) {
                    <div class="cw-state cw-error" role="alert">
                        <span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton Variant="secondary" Size="sm" (click)="loadContent()">
                            Retry
                        </button>
                    </div>
                } @else if (Items.length === 0) {
                    <div class="cw-state" role="status">No recent activity recorded yet.</div>
                } @else {
                    @for (item of Items; track item.id) {
                        <button type="button" class="cw-row-btn" (click)="OnOpenItem(item)">
                            <span class="cw-row-icon"><i [class]="item.iconClass" aria-hidden="true"></i></span>
                            <span class="cw-row-main">
                                <span class="cw-row-title">{{ item.title }}</span>
                                <span class="cw-row-sub">
                                    {{ item.spaceName }} · {{ item.actorLabel }}
                                </span>
                            </span>
                            <span class="cw-meta-end">
                                <mjc-band-chip [Band]="item.band" Size="sm" [ShowIcon]="false" />
                                @if (item.whenLabel) {
                                    <span>{{ item.whenLabel }}</span>
                                }
                            </span>
                        </button>
                    }
                }
            </div>
        </section>
    `,
    styles: [COLLAB_WIDGET_BASE_CSS],
})
export class CollaborationSpaceActivityWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_SPACE_ACTIVITY_WIDGET_CLASS, {
            Title: 'Recent Space Activity',
            Description: 'Latest collaboration events across spaces including approvals, shares, mentions, and active chats.',
            Icon: 'fa-solid fa-clock-rotate-left',
            SupportedSurfaces: ['home', 'dashboard', 'desktop-widget'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Half-width card pairing cleanly on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits KPI strip plus up to 8 event rows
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
                    defaultValue: DEFAULT_MAX_EVENTS,
                    description: 'Maximum number of recent events displayed.',
                },
                {
                    name: 'eventKind',
                    type: 'string',
                    required: false,
                    defaultValue: 'all',
                    description: 'Optional event kind filter.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'Recent Space Activity Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum events shown',
                        default: DEFAULT_MAX_EVENTS,
                    },
                    eventKind: {
                        type: 'string',
                        title: 'Event kind',
                        enum: [...EVENT_KIND_FILTERS],
                        default: 'all',
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_EVENTS;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public TotalEvents = 0;
    public ActiveSpaceChats = 0;
    public SharedEventCount = 0;
    public Items: SpaceActivityDisplayItem[] = [];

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
            MAX_ALLOWED_EVENTS,
        );
    }

    public get EffectiveEventKind(): SpaceActivityEventFilter {
        return resolveEnumSetting(
            this.WidgetHostProps,
            this.Panel?.config,
            'eventKind',
            EVENT_KIND_FILTERS,
            'all',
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
        if (!provider.EntityByName('MJ_BizApps_Collaboration: Space Notice Events')) {
            this.resetState();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const hasChats = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Space Chats'));
            const eventKind = this.EffectiveEventKind;
            const queries = [
                {
                    EntityName: 'MJ_BizApps_Collaboration: Space Notice Events',
                    ...(eventKind !== 'all' ? { ExtraFilter: `EventKind = '${eventKind}'` } : {}),
                    Fields: [
                        'ID',
                        'SpaceID',
                        'Space',
                        'ActorUser',
                        'EventKind',
                        'Band',
                        'Title',
                        'Body',
                        'TargetEntityID',
                        'TargetRecordID',
                        'EventTimestamp',
                    ],
                    OrderBy: 'EventTimestamp DESC',
                    // row-cap-ok: caps recent space activity events rendered inside dashboard widget
                    MaxRows: EVENTS_QUERY_CAP,
                    ResultType: 'simple' as const,
                },
                ...(hasChats
                    ? [
                          {
                              EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                              ExtraFilter: "Status = 'Active'",
                              Fields: ['ID', 'SpaceID', 'Status'],
                              // row-cap-ok: lightweight sample of active space chats for widget KPI
                              MaxRows: CHATS_QUERY_CAP,
                              ResultType: 'simple' as const,
                          },
                      ]
                    : []),
            ];

            const results = await rv.RunViews(queries);
            const eventsRes = results[0] as RunViewResult<SpaceNoticeEventRow> | undefined;
            const chatsRes = hasChats
                ? (results[1] as RunViewResult<ActiveChatRow> | undefined)
                : undefined;

            if (!eventsRes?.Success) {
                throw new Error(eventsRes?.ErrorMessage ?? 'Unable to load space activity.');
            }

            const events = eventsRes.Results ?? [];
            const chats = chatsRes?.Success ? (chatsRes.Results ?? []) : [];

            this.TotalEvents = events.length;
            this.ActiveSpaceChats = chats.length;
            this.SharedEventCount = events.filter((e) => e.Band === 'Shared').length;
            this.Items = events
                .slice(0, this.EffectiveMaxItems)
                .map((e) => toSpaceActivityItem(e, (entityId) => resolveEntityNameById(provider, entityId)));
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load space activity.';
            this.resetState();
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }

    public OnOpenItem(item: SpaceActivityDisplayItem): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord(item.targetEntityName, item.targetRecordId, 'view');
            return;
        }
        if (this.WidgetHostProps?.onOpenRecord) {
            void this.WidgetHostProps.onOpenRecord({
                entityName: item.targetEntityName,
                primaryKey: [{ fieldName: 'ID', value: item.targetRecordId }],
                openMode: 'default',
            });
            return;
        }
        if (this.navigationService) {
            this.navigationService.OpenEntityRecord(
                item.targetEntityName,
                CompositeKey.FromID(item.targetRecordId),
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
        this.TotalEvents = 0;
        this.ActiveSpaceChats = 0;
        this.SharedEventCount = 0;
        this.Items = [];
        this.cdr.markForCheck();
    }
}

/** Converts a `Space Notice Events` row to a {@link SpaceActivityDisplayItem}. */
export function toSpaceActivityItem(
    row: SpaceNoticeEventRow,
    resolveEntity?: (entityId: string | null | undefined) => string | null,
): SpaceActivityDisplayItem {
    const resolvedEntity = resolveEntity?.(row.TargetEntityID) ?? null;
    const resolvedId = parseTargetRecordId(row.TargetRecordID);
    return {
        id: row.ID,
        title: row.Title,
        actorLabel: row.ActorUser?.trim() || 'System',
        spaceName: row.Space?.trim() || 'Space',
        band: row.Band === 'Team' ? 'Team' : 'Shared',
        eventKind: row.EventKind,
        iconClass: eventKindIcon(row.EventKind),
        whenLabel: formatConciseTimestamp(row.EventTimestamp),
        targetEntityName: resolvedEntity && resolvedId ? resolvedEntity : 'MJ_BizApps_Collaboration: Spaces',
        targetRecordId: resolvedEntity && resolvedId ? resolvedId : row.SpaceID,
    };
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationSpaceActivityWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationSpaceActivityWidget(): void {
    void CollaborationSpaceActivityWidgetComponent;
}
