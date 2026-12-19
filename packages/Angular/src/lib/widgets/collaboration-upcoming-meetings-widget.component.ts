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
    SpaceComingUpCardComponent,
    type SpaceMeetingCardItem,
} from '@mj-biz-apps/collaboration-ng-widgets';
import {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationUpcomingMeetingsWidgetComponent}. */
export const COLLABORATION_UPCOMING_MEETINGS_WIDGET_CLASS = 'CollaborationUpcomingMeetingsWidget';

const DEFAULT_MAX_MEETINGS = 5; // Keeps the Upcoming Meetings card compact on Home and Dashboard
const MAX_ALLOWED_MEETINGS = 20; // Bounds upcoming meetings rendered in one widget card
const MEETINGS_QUERY_CAP = 30; // Caps lightweight upcoming-meetings query

interface ProjectedMeetingRow {
    ID: string;
    Name: string;
    StartsAt: Date | string;
    EndsAt: Date | string;
    TimeZone?: string | null;
    Status?: string | null;
    LocationType?: string | null;
    Location?: string | null;
    VideoJoinURL?: string | null;
    Visibility?: string | null;
    OrganizerPerson?: string | null;
    Type?: string | null;
}

/**
 * Compiled dashboard widget showing upcoming collaboration meetings across spaces.
 * Reuses {@link SpaceComingUpCardComponent} (`mjc-space-coming-up-card`) and fails closed
 * on `Private` meetings.
 */
@RegisterClass(BaseDashboardPart, 'CollaborationUpcomingMeetingsWidget')
@Component({
    standalone: true,
    selector: 'mjc-upcoming-meetings-widget',
    imports: [CommonModule, MJButtonDirective, SpaceComingUpCardComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="Upcoming Meetings">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-calendar-check cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">Upcoming Meetings</h3>
                    @if (Meetings.length > 0) {
                        <span class="cw-badge info">{{ TotalUpcoming }}</span>
                    }
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-body">
                @if (IsLoading) {
                    <div class="cw-state" role="status">Loading upcoming meetings…</div>
                } @else if (ErrorMessage) {
                    <div class="cw-state cw-error" role="alert">
                        <span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton Variant="secondary" Size="sm" (click)="loadContent()">
                            Retry
                        </button>
                    </div>
                } @else {
                    <mjc-space-coming-up-card
                        Title="Coming up"
                        [UpcomingMeetings]="Meetings"
                        [CanSeeTeamSide]="false"
                        [IsClientPreview]="false"
                        (OpenMeetingRequested)="OnOpenMeeting($event)"
                        (ViewAllRequested)="OnOpenApp()"
                    />
                }
            </div>
        </section>
    `,
    styles: [COLLAB_WIDGET_BASE_CSS],
})
export class CollaborationUpcomingMeetingsWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_UPCOMING_MEETINGS_WIDGET_CLASS, {
            Title: 'Upcoming Meetings',
            Description: 'Your next scheduled meetings across collaboration spaces with one-click join links.',
            Icon: 'fa-solid fa-calendar-check',
            SupportedSurfaces: ['home', 'dashboard', 'desktop-widget'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Pairs cleanly on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits up to 5 upcoming meeting rows cleanly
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
                    defaultValue: DEFAULT_MAX_MEETINGS,
                    description: 'Maximum number of upcoming meetings displayed.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'Upcoming Meetings Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum meetings shown',
                        default: DEFAULT_MAX_MEETINGS,
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_MEETINGS;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public Meetings: SpaceMeetingCardItem[] = [];
    public TotalUpcoming = 0;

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
            MAX_ALLOWED_MEETINGS,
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
        if (!provider.EntityByName('MJ_BizApps_Tasks: Meetings')) {
            this.resetState();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const nowIso = new Date().toISOString();
            const res = (await rv.RunView<ProjectedMeetingRow>({
                EntityName: 'MJ_BizApps_Tasks: Meetings',
                ExtraFilter: `Status NOT IN ('Completed', 'Cancelled') AND EndsAt >= '${nowIso}' AND (Visibility IS NULL OR Visibility <> 'Private')`,
                Fields: [
                    'ID',
                    'Name',
                    'StartsAt',
                    'EndsAt',
                    'TimeZone',
                    'Status',
                    'LocationType',
                    'Location',
                    'VideoJoinURL',
                    'Visibility',
                    'OrganizerPerson',
                    'Type',
                ],
                OrderBy: 'StartsAt ASC',
                // row-cap-ok: caps upcoming meetings displayed in the Home/Dashboard widget
                MaxRows: MEETINGS_QUERY_CAP,
                ResultType: 'simple',
            })) as RunViewResult<ProjectedMeetingRow>;

            if (!res?.Success) {
                throw new Error(res?.ErrorMessage ?? 'Unable to load upcoming meetings.');
            }

            const mapped = filterAndMapUpcomingMeetings(res.Results ?? [], Date.now());
            this.TotalUpcoming = mapped.length;
            this.Meetings = mapped.slice(0, this.EffectiveMaxItems);
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load upcoming meetings.';
            this.resetState();
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }

    public OnOpenMeeting(meeting: SpaceMeetingCardItem): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord('MJ_BizApps_Tasks: Meetings', meeting.ID, 'view');
            return;
        }
        if (this.WidgetHostProps?.onOpenRecord) {
            void this.WidgetHostProps.onOpenRecord({
                entityName: 'MJ_BizApps_Tasks: Meetings',
                primaryKey: [{ fieldName: 'ID', value: meeting.ID }],
                openMode: 'default',
            });
            return;
        }
        if (this.navigationService) {
            this.navigationService.OpenEntityRecord(
                'MJ_BizApps_Tasks: Meetings',
                CompositeKey.FromID(meeting.ID),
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
        this.Meetings = [];
        this.TotalUpcoming = 0;
        this.cdr.markForCheck();
    }
}

/** Filters out private, completed, cancelled, and ended meetings and maps rows for `SpaceComingUpCardComponent`. */
export function filterAndMapUpcomingMeetings(
    rows: readonly ProjectedMeetingRow[],
    nowMs: number,
): SpaceMeetingCardItem[] {
    const items: SpaceMeetingCardItem[] = [];
    for (const row of rows) {
        if (row.Visibility === 'Private') continue;
        const status = row.Status ?? 'Scheduled';
        if (status === 'Completed' || status === 'Cancelled') continue;
        const endsMs = new Date(row.EndsAt).getTime();
        if (Number.isFinite(endsMs) && endsMs < nowMs) continue;
        items.push({
            ID: row.ID,
            Name: row.Name,
            StartsAt: row.StartsAt instanceof Date ? row.StartsAt.toISOString() : String(row.StartsAt),
            EndsAt: row.EndsAt instanceof Date ? row.EndsAt.toISOString() : String(row.EndsAt),
            TimeZone: row.TimeZone ?? undefined,
            Status: status,
            LocationType: row.LocationType ?? undefined,
            Location: row.Location ?? null,
            VideoJoinURL: row.VideoJoinURL ?? null,
            Visibility: 'Standard',
            OrganizerName: row.OrganizerPerson ?? null,
            TypeName: row.Type ?? null,
        });
    }
    return items;
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationUpcomingMeetingsWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationUpcomingMeetingsWidget(): void {
    void CollaborationUpcomingMeetingsWidgetComponent;
}
