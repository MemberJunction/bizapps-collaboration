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
    CollabHomeListComponent,
    type HomeListRow,
} from '@mj-biz-apps/collaboration-ng-widgets';
import {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    formatConciseTimestamp,
    getSafeCurrentUserId,
    resolveEnumSetting,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationMySpacesWidgetComponent}. */
export const COLLABORATION_MY_SPACES_WIDGET_CLASS = 'CollaborationMySpacesWidget';

const DEFAULT_MAX_SPACES = 8; // Keeps the My Spaces Home card scannable without crowding adjacent tiles
const MAX_ALLOWED_SPACES = 25; // Bounds display rows rendered inside a dashboard widget card
const SPACES_QUERY_CAP = 50; // Caps lightweight overview query to the 50 most recently updated spaces

interface SpaceSummaryRow {
    ID: string;
    Name: string;
    Description?: string | null;
    SpaceType?: string | null;
    Status?: string | null;
    PriorityLevel?: string | null;
    IconClass?: string | null;
    Color?: string | null;
    ImageURL?: string | null;
    ParentID?: string | null;
    ClosedAt?: Date | string | null;
    __mj_UpdatedAt?: Date | string | null;
}

interface SpaceMemberBandRow {
    SpaceID: string;
    Band?: 'Shared' | 'Team' | null;
    Status?: 'Active' | 'Invited' | 'Removed' | null;
}

/**
 * Compiled dashboard widget listing the viewer's reachable collaboration spaces,
 * reusing {@link CollabHomeListComponent} (`mjc-home-list`) for consistent list UX.
 */
@RegisterClass(BaseDashboardPart, 'CollaborationMySpacesWidget')
@Component({
    standalone: true,
    selector: 'mjc-my-spaces-widget',
    imports: [CommonModule, MJButtonDirective, CollabHomeListComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="My Spaces">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-people-group cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">My Spaces</h3>
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-kpis">
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ TotalSpaces }}</span>
                    <span class="cw-kpi-label">Total</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ ActiveSpaces }}</span>
                    <span class="cw-kpi-label">Active</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ HighPrioritySpaces }}</span>
                    <span class="cw-kpi-label">High / Critical</span>
                </div>
            </div>

            <div class="cw-body">
                <mjc-home-list
                    Id="collab-my-spaces-widget"
                    Title="Recent spaces"
                    [Rows]="Rows"
                    [TotalCount]="FilteredCount"
                    [IsLoading]="IsLoading"
                    [ErrorMessage]="ErrorMessage ?? ''"
                    EmptyMessage="No collaboration spaces are visible yet."
                    (RowSelected)="OnOpenSpace($event)"
                    (RetryRequested)="loadContent()"
                    (CloseRequested)="OnOpenApp()"
                />
            </div>
        </section>
    `,
    styles: [COLLAB_WIDGET_BASE_CSS],
})
export class CollaborationMySpacesWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_MY_SPACES_WIDGET_CLASS, {
            Title: 'My Spaces',
            Description: 'Your active collaboration spaces with quick access, status, and priority counts.',
            Icon: 'fa-solid fa-people-group',
            SupportedSurfaces: ['home', 'dashboard', 'desktop-widget'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Half-width card pairing cleanly on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits KPI tiles plus up to 8 space rows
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
                    description: 'Maximum number of spaces displayed.',
                },
                {
                    name: 'statusFilter',
                    type: 'string',
                    required: false,
                    defaultValue: 'all',
                    description: 'Filter to all spaces or only open (non-closed) spaces.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'My Spaces Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum spaces shown',
                        default: DEFAULT_MAX_SPACES,
                    },
                    statusFilter: {
                        type: 'string',
                        title: 'Status filter',
                        enum: ['all', 'active'],
                        default: 'all',
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_SPACES;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public TotalSpaces = 0;
    public ActiveSpaces = 0;
    public HighPrioritySpaces = 0;
    public FilteredCount = 0;
    public Rows: HomeListRow[] = [];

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

    public get EffectiveStatusFilter(): 'all' | 'active' {
        return resolveEnumSetting(
            this.WidgetHostProps,
            this.Panel?.config,
            'statusFilter',
            ['all', 'active'] as const,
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
        if (!provider.EntityByName('MJ_BizApps_Collaboration: Spaces')) {
            this.resetState();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const userId = getSafeCurrentUserId(provider);
            const hasMembers = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Space Members'));
            const queries = [
                {
                    EntityName: 'MJ_BizApps_Collaboration: Spaces',
                    Fields: [
                        'ID',
                        'Name',
                        'Description',
                        'SpaceType',
                        'Status',
                        'PriorityLevel',
                        'IconClass',
                        'Color',
                        'ImageURL',
                        'ParentID',
                        'ClosedAt',
                        '__mj_UpdatedAt',
                    ],
                    OrderBy: '__mj_UpdatedAt DESC',
                    // row-cap-ok: dashboard widget displays the most recently updated reachable spaces
                    MaxRows: SPACES_QUERY_CAP,
                    ResultType: 'simple' as const,
                },
                ...(userId && hasMembers
                    ? [
                          {
                              EntityName: 'MJ_BizApps_Collaboration: Space Members',
                              ExtraFilter: `UserID = '${userId}' AND Status = 'Active'`,
                              Fields: ['SpaceID', 'Band', 'Status'],
                              // row-cap-ok: matches the viewer's seats for band badges on displayed spaces
                              MaxRows: SPACES_QUERY_CAP,
                              ResultType: 'simple' as const,
                          },
                      ]
                    : []),
            ];

            const results = await rv.RunViews(queries);
            const spacesRes = results[0] as RunViewResult<SpaceSummaryRow> | undefined;
            const membersRes = queries.length > 1
                ? (results[1] as RunViewResult<SpaceMemberBandRow> | undefined)
                : undefined;

            if (!spacesRes?.Success) {
                throw new Error(spacesRes?.ErrorMessage ?? 'Unable to load collaboration spaces.');
            }

            const spaces = spacesRes.Results ?? [];
            const bandBySpaceId = new Map<string, string>();
            if (membersRes?.Success && membersRes.Results) {
                for (const m of membersRes.Results) {
                    if (m.SpaceID && m.Band) {
                        bandBySpaceId.set(m.SpaceID.toLowerCase(), m.Band);
                    }
                }
            }

            this.TotalSpaces = spaces.length;
            this.ActiveSpaces = spaces.filter((s) => !s.ClosedAt).length;
            this.HighPrioritySpaces = spaces.filter(
                (s) => s.PriorityLevel === 'High' || s.PriorityLevel === 'Critical',
            ).length;

            const filtered = this.EffectiveStatusFilter === 'active'
                ? spaces.filter((s) => !s.ClosedAt)
                : spaces;
            this.FilteredCount = filtered.length;
            this.Rows = filtered.slice(0, this.EffectiveMaxItems).map((space) =>
                toSpaceHomeListRow(space, bandBySpaceId.get(space.ID.toLowerCase())),
            );
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load collaboration spaces.';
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
        this.TotalSpaces = 0;
        this.ActiveSpaces = 0;
        this.HighPrioritySpaces = 0;
        this.FilteredCount = 0;
        this.Rows = [];
        this.cdr.markForCheck();
    }
}

/** Converts a projected `Spaces` row into a {@link HomeListRow}. */
export function toSpaceHomeListRow(space: SpaceSummaryRow, band?: string): HomeListRow {
    const parts: string[] = [];
    if (space.SpaceType) parts.push(space.SpaceType);
    if (space.Status) parts.push(space.Status);
    if (space.PriorityLevel && space.PriorityLevel !== 'Normal') parts.push(space.PriorityLevel);
    const updated = formatConciseTimestamp(space.__mj_UpdatedAt);
    if (updated) parts.push(`Updated ${updated}`);
    return {
        key: space.ID,
        title: space.Name,
        detail: parts.join(' · ') || 'Collaboration space',
        spaceName: band ? `${band} seat` : '',
        iconClass: space.IconClass?.trim() || 'fa-solid fa-people-group',
        color: space.Color?.trim() || undefined,
        imageUrl: space.ImageURL ?? null,
        actionLabel: 'Open',
    };
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationMySpacesWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationMySpacesWidget(): void {
    void CollaborationMySpacesWidgetComponent;
}
