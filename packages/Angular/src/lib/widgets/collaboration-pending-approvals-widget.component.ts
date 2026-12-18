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
    CollabGovernedApprovalCardComponent,
    CollabNeedsYouCardComponent,
    type GovernedApprovalCardModel,
} from '@mj-biz-apps/collaboration-ng-widgets';
import {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    formatConciseTimestamp,
    parseGovernedApprovalPayload,
    parseTargetRecordId,
    resolveEntityNameById,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationPendingApprovalsWidgetComponent}. */
export const COLLABORATION_PENDING_APPROVALS_WIDGET_CLASS = 'CollaborationPendingApprovalsWidget';

const DEFAULT_MAX_APPROVALS = 4; // Keeps governed review cards compact inside dashboard placements
const MAX_ALLOWED_APPROVALS = 15; // Bounds approval cards rendered in one widget
const APPROVALS_QUERY_CAP = 20; // Caps recent approval notice events fetched per refresh

interface ApprovalNoticeRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    ActorUser?: string | null;
    Band: 'Shared' | 'Team';
    Title: string;
    Body?: string | null;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    MetadataJSON?: string | null;
    EventTimestamp: Date | string;
}

/** Approval entry rendered either as a governed approval card or a compact review card. */
export interface PendingApprovalDisplayItem {
    id: string;
    title: string;
    subtitle: string;
    governed: GovernedApprovalCardModel | null;
    targetEntityName: string;
    targetRecordId: string;
}

/**
 * Compiled dashboard widget surfacing collaboration approval notices.
 * Renders rich {@link CollabGovernedApprovalCardComponent} (`mjc-governed-approval-card`)
 * cards when structured governed metadata is present, failing closed (`CanApprove: false`)
 * so decisions execute inside the governed server workflow on drilldown.
 */
@RegisterClass(BaseDashboardPart, 'CollaborationPendingApprovalsWidget')
@Component({
    standalone: true,
    selector: 'mjc-pending-approvals-widget',
    imports: [
        CommonModule,
        MJButtonDirective,
        CollabGovernedApprovalCardComponent,
        CollabNeedsYouCardComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="Pending Approvals">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-file-signature cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">Pending Approvals</h3>
                    @if (TotalCount > 0) {
                        <span class="cw-badge error">{{ TotalCount }}</span>
                    }
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-body">
                @if (IsLoading) {
                    <div class="cw-state" role="status">Loading approvals…</div>
                } @else if (ErrorMessage) {
                    <div class="cw-state cw-error" role="alert">
                        <span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton Variant="secondary" Size="sm" (click)="loadContent()">
                            Retry
                        </button>
                    </div>
                } @else if (Items.length === 0) {
                    <div class="cw-state" role="status">No pending approvals in your spaces.</div>
                } @else {
                    @for (item of Items; track item.id) {
                        @if (item.governed) {
                            <div class="cw-approval-wrap">
                                <mjc-governed-approval-card
                                    [Item]="item.governed"
                                    [CanApprove]="false"
                                    [Busy]="false"
                                />
                                <button
                                    type="button"
                                    mjButton
                                    Variant="secondary"
                                    Size="sm"
                                    (click)="OnOpenItem(item)"
                                >
                                    Review in space
                                </button>
                            </div>
                        } @else {
                            <mjc-needs-you-card
                                Variant="red"
                                IconClass="fa-solid fa-file-signature"
                                [Title]="item.title"
                                [Subtitle]="item.subtitle"
                                ActionLabel="Review"
                                (ActionRequested)="OnOpenItem(item)"
                            />
                        }
                    }
                }
            </div>
        </section>
    `,
    styles: [
        COLLAB_WIDGET_BASE_CSS,
        `
            .cw-approval-wrap {
                display: flex;
                flex-direction: column;
                gap: 6px;
                align-items: flex-end;
            }
            .cw-approval-wrap mjc-governed-approval-card {
                width: 100%;
            }
        `,
    ],
})
export class CollaborationPendingApprovalsWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_PENDING_APPROVALS_WIDGET_CLASS, {
            Title: 'Pending Approvals',
            Description: 'Governed operational flow approvals and space sign-off requests with risk and impact summaries.',
            Icon: 'fa-solid fa-file-signature',
            SupportedSurfaces: ['home', 'dashboard'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Half-width card pairing cleanly on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits governed approval cards cleanly without clipping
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
                    defaultValue: DEFAULT_MAX_APPROVALS,
                    description: 'Maximum number of approval cards shown.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'Pending Approvals Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum approvals shown',
                        default: DEFAULT_MAX_APPROVALS,
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_APPROVALS;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public TotalCount = 0;
    public Items: PendingApprovalDisplayItem[] = [];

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
            MAX_ALLOWED_APPROVALS,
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
            const res = (await rv.RunView<ApprovalNoticeRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Notice Events',
                ExtraFilter: "EventKind = 'Approval'",
                Fields: [
                    'ID',
                    'SpaceID',
                    'Space',
                    'ActorUser',
                    'Band',
                    'Title',
                    'Body',
                    'TargetEntityID',
                    'TargetRecordID',
                    'MetadataJSON',
                    'EventTimestamp',
                ],
                OrderBy: 'EventTimestamp DESC',
                // row-cap-ok: caps recent approval notices displayed inside the approvals widget
                MaxRows: APPROVALS_QUERY_CAP,
                ResultType: 'simple',
            })) as RunViewResult<ApprovalNoticeRow>;

            if (!res?.Success) {
                throw new Error(res?.ErrorMessage ?? 'Unable to load pending approvals.');
            }

            const mapped = (res.Results ?? []).map((row) =>
                toPendingApprovalItem(row, (entityId) => resolveEntityNameById(provider, entityId)),
            );
            this.TotalCount = mapped.length;
            this.Items = mapped.slice(0, this.EffectiveMaxItems);
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load pending approvals.';
            this.resetState();
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }

    public OnOpenItem(item: PendingApprovalDisplayItem): void {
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
        this.TotalCount = 0;
        this.Items = [];
        this.cdr.markForCheck();
    }
}

/** Maps an `Approval` notice row to a {@link PendingApprovalDisplayItem}. */
export function toPendingApprovalItem(
    row: ApprovalNoticeRow,
    resolveEntity?: (entityId: string | null | undefined) => string | null,
): PendingApprovalDisplayItem {
    const band = row.Band === 'Team' ? 'Team' : 'Shared';
    const governed = parseGovernedApprovalPayload(
        row.MetadataJSON,
        row.ID,
        row.Title,
        band,
        row.ActorUser,
    );
    const resolvedEntity = resolveEntity?.(row.TargetEntityID) ?? null;
    const resolvedId = parseTargetRecordId(row.TargetRecordID);
    const when = formatConciseTimestamp(row.EventTimestamp);
    return {
        id: row.ID,
        title: row.Title,
        subtitle: [row.Space?.trim() || 'Space', row.ActorUser?.trim() || '', when]
            .filter(Boolean)
            .join(' · '),
        governed,
        targetEntityName: resolvedEntity && resolvedId ? resolvedEntity : 'MJ_BizApps_Collaboration: Spaces',
        targetRecordId: resolvedEntity && resolvedId ? resolvedId : row.SpaceID,
    };
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationPendingApprovalsWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationPendingApprovalsWidget(): void {
    void CollaborationPendingApprovalsWidgetComponent;
}
