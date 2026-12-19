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
import { CollabNeedsYouCardComponent } from '@mj-biz-apps/collaboration-ng-widgets';
import {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    eventKindIcon,
    eventKindNeedsVariant,
    formatConciseTimestamp,
    getSafeCurrentUserId,
    parseTargetRecordId,
    resolveEntityNameById,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationNeedsYouWidgetComponent}. */
export const COLLABORATION_NEEDS_YOU_WIDGET_CLASS = 'CollaborationNeedsYouWidget';

const DEFAULT_MAX_ITEMS = 6; // Compact cross-space attention queue on Home and Dashboard
const MAX_ALLOWED_ITEMS = 20; // Bounds cards rendered in one widget placement
const INVITES_QUERY_CAP = 20; // Caps pending seat invites fetched per refresh
const EVENTS_QUERY_CAP = 25; // Caps recent actionable notice events fetched per refresh
const SHARES_QUERY_CAP = 20; // Caps share notices fetched per refresh

/** Ranked cross-space attention item rendered by {@link CollabNeedsYouCardComponent}. */
export interface CollaborationNeedsYouEntry {
    id: string;
    rank: number;
    variant: 'blue' | 'warn' | 'red';
    iconClass: string;
    title: string;
    subtitle: string;
    actionLabel: string;
    targetEntityName: string;
    targetRecordId: string;
}

interface PendingInviteRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    User?: string | null;
    Band?: string | null;
    __mj_CreatedAt?: Date | string | null;
}

interface ActionableNoticeRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    ActorUser?: string | null;
    EventKind: string;
    Title: string;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    EventTimestamp?: Date | string | null;
}

interface ShareNoticeRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    ItemID: string;
    __mj_CreatedAt?: Date | string | null;
}

/**
 * Compiled dashboard widget surfacing cross-space collaboration items needing attention
 * (pending seat invitations, approvals, mentions, replies, and share notices).
 * Reuses {@link CollabNeedsYouCardComponent} (`mjc-needs-you-card`).
 */
@RegisterClass(BaseDashboardPart, 'CollaborationNeedsYouWidget')
@Component({
    standalone: true,
    selector: 'mjc-needs-you-widget',
    imports: [CommonModule, MJButtonDirective, CollabNeedsYouCardComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="Needs You">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-bell-concierge cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">Needs You</h3>
                    @if (TotalCount > 0) {
                        <span class="cw-badge warning">{{ TotalCount }}</span>
                    }
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-body">
                @if (IsLoading) {
                    <div class="cw-state" role="status">Checking your spaces…</div>
                } @else if (ErrorMessage) {
                    <div class="cw-state cw-error" role="alert">
                        <span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton Variant="secondary" Size="sm" (click)="loadContent()">
                            Retry
                        </button>
                    </div>
                } @else if (Items.length === 0) {
                    <div class="cw-state" role="status">All caught up across your spaces.</div>
                } @else {
                    @for (item of Items; track item.id) {
                        <mjc-needs-you-card
                            [Variant]="item.variant"
                            [IconClass]="item.iconClass"
                            [Title]="item.title"
                            [Subtitle]="item.subtitle"
                            [ActionLabel]="item.actionLabel"
                            (ActionRequested)="OnOpenItem(item)"
                        />
                    }
                }
            </div>

            @if (TotalCount > Items.length) {
                <footer class="cw-foot">
                    <span>Showing {{ Items.length }} of {{ TotalCount }} items</span>
                </footer>
            }
        </section>
    `,
    styles: [COLLAB_WIDGET_BASE_CSS],
})
export class CollaborationNeedsYouWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_NEEDS_YOU_WIDGET_CLASS, {
            Title: 'Needs You',
            Description: 'Cross-space seat invitations, approvals, mentions, replies, and new shares awaiting your attention.',
            Icon: 'fa-solid fa-bell-concierge',
            SupportedSurfaces: ['home', 'dashboard', 'desktop-widget'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Pairs neatly with My Spaces on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits up to 6 attention cards cleanly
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
                    defaultValue: DEFAULT_MAX_ITEMS,
                    description: 'Maximum number of attention cards shown.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'Needs You Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum items shown',
                        default: DEFAULT_MAX_ITEMS,
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_ITEMS;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public Items: CollaborationNeedsYouEntry[] = [];
    public TotalCount = 0;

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
            MAX_ALLOWED_ITEMS,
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

        const hasMembers = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Space Members'));
        const hasNotices = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Space Notice Events'));
        const hasShares = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Share Notices'));
        if (!hasMembers && !hasNotices && !hasShares) {
            this.resetState();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const userId = getSafeCurrentUserId(provider);
            const queries: Array<{
                EntityName: string;
                ExtraFilter?: string;
                Fields: string[];
                OrderBy?: string;
                MaxRows: number;
                ResultType: 'simple';
            }> = [];

            let membersIdx = -1;
            let noticesIdx = -1;
            let sharesIdx = -1;

            if (hasMembers) {
                membersIdx = queries.length;
                queries.push({
                    EntityName: 'MJ_BizApps_Collaboration: Space Members',
                    ExtraFilter: "Status = 'Invited'",
                    Fields: ['ID', 'SpaceID', 'Space', 'User', 'Band', '__mj_CreatedAt'],
                    OrderBy: '__mj_CreatedAt DESC',
                    // row-cap-ok: caps pending seat invites surfaced inside widget attention queue
                    MaxRows: INVITES_QUERY_CAP,
                    ResultType: 'simple',
                });
            }
            if (hasNotices) {
                noticesIdx = queries.length;
                queries.push({
                    EntityName: 'MJ_BizApps_Collaboration: Space Notice Events',
                    ExtraFilter: "EventKind IN ('Approval', 'Mention', 'Reply')",
                    Fields: [
                        'ID',
                        'SpaceID',
                        'Space',
                        'ActorUser',
                        'EventKind',
                        'Title',
                        'TargetEntityID',
                        'TargetRecordID',
                        'EventTimestamp',
                    ],
                    OrderBy: 'EventTimestamp DESC',
                    // row-cap-ok: caps recent actionable notice events surfaced inside widget attention queue
                    MaxRows: EVENTS_QUERY_CAP,
                    ResultType: 'simple',
                });
            }
            if (hasShares && userId) {
                sharesIdx = queries.length;
                queries.push({
                    EntityName: 'MJ_BizApps_Collaboration: Share Notices',
                    ExtraFilter: `RecipientUserID = '${userId}'`,
                    Fields: ['ID', 'SpaceID', 'Space', 'ItemID', '__mj_CreatedAt'],
                    OrderBy: '__mj_CreatedAt DESC',
                    // row-cap-ok: caps recent share notices surfaced inside widget attention queue
                    MaxRows: SHARES_QUERY_CAP,
                    ResultType: 'simple',
                });
            }

            const results = queries.length > 0 ? await rv.RunViews(queries) : [];
            const membersRes = membersIdx >= 0
                ? (results[membersIdx] as RunViewResult<PendingInviteRow> | undefined)
                : undefined;
            const noticesRes = noticesIdx >= 0
                ? (results[noticesIdx] as RunViewResult<ActionableNoticeRow> | undefined)
                : undefined;
            const sharesRes = sharesIdx >= 0
                ? (results[sharesIdx] as RunViewResult<ShareNoticeRow> | undefined)
                : undefined;

            const ranked = rankCollaborationNeedsYou({
                invites: membersRes?.Success ? (membersRes.Results ?? []) : [],
                notices: noticesRes?.Success ? (noticesRes.Results ?? []) : [],
                shares: sharesRes?.Success ? (sharesRes.Results ?? []) : [],
                resolveEntity: (entityId) => resolveEntityNameById(provider, entityId),
            });

            this.TotalCount = ranked.length;
            this.Items = ranked.slice(0, this.EffectiveMaxItems);
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load collaboration attention items.';
            this.resetState();
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }

    public OnOpenItem(item: CollaborationNeedsYouEntry): void {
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
        this.Items = [];
        this.TotalCount = 0;
        this.cdr.markForCheck();
    }
}

/** Merges and urgency-ranks pending invites, actionable notice events, and share notices. */
export function rankCollaborationNeedsYou(input: {
    invites: readonly PendingInviteRow[];
    notices: readonly ActionableNoticeRow[];
    shares: readonly ShareNoticeRow[];
    resolveEntity?: (entityId: string | null | undefined) => string | null;
}): CollaborationNeedsYouEntry[] {
    const entries: CollaborationNeedsYouEntry[] = [];

    for (const inv of input.invites) {
        const who = inv.User?.trim() || 'Invited member';
        const space = inv.Space?.trim() || 'Space';
        const when = formatConciseTimestamp(inv.__mj_CreatedAt);
        entries.push({
            id: `invite:${inv.ID}`,
            rank: 0,
            variant: 'red',
            iconClass: 'fa-solid fa-user-clock',
            title: `${who} awaiting seat approval`,
            subtitle: [space, inv.Band ? `${inv.Band} seat` : '', when].filter(Boolean).join(' · '),
            actionLabel: 'Review',
            targetEntityName: 'MJ_BizApps_Collaboration: Spaces',
            targetRecordId: inv.SpaceID,
        });
    }

    for (const n of input.notices) {
        const resolvedEntity = input.resolveEntity?.(n.TargetEntityID) ?? null;
        const resolvedId = parseTargetRecordId(n.TargetRecordID);
        const space = n.Space?.trim() || 'Space';
        const when = formatConciseTimestamp(n.EventTimestamp);
        const rank = n.EventKind === 'Approval' ? 1 : n.EventKind === 'Mention' ? 2 : 3;
        entries.push({
            id: `notice:${n.ID}`,
            rank,
            variant: eventKindNeedsVariant(n.EventKind),
            iconClass: eventKindIcon(n.EventKind),
            title: n.Title,
            subtitle: [space, n.ActorUser?.trim() || '', when].filter(Boolean).join(' · '),
            actionLabel: n.EventKind === 'Approval' ? 'Approve' : n.EventKind === 'Reply' ? 'Reply' : 'Open',
            targetEntityName: resolvedEntity && resolvedId ? resolvedEntity : 'MJ_BizApps_Collaboration: Spaces',
            targetRecordId: resolvedEntity && resolvedId ? resolvedId : n.SpaceID,
        });
    }

    for (const s of input.shares) {
        const space = s.Space?.trim() || 'Space';
        const when = formatConciseTimestamp(s.__mj_CreatedAt);
        entries.push({
            id: `share:${s.ID}`,
            rank: 4,
            variant: 'blue',
            iconClass: 'fa-solid fa-share-nodes',
            title: 'New item shared with you',
            subtitle: [space, when].filter(Boolean).join(' · '),
            actionLabel: 'View',
            targetEntityName: 'MJ_BizApps_Collaboration: Spaces',
            targetRecordId: s.SpaceID,
        });
    }

    entries.sort((a, b) => a.rank - b.rank);
    return entries;
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationNeedsYouWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationNeedsYouWidget(): void {
    void CollaborationNeedsYouWidgetComponent;
}
