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
    formatConciseTimestamp,
    parseTargetRecordId,
    resolveEntityNameById,
    resolveEnumSetting,
    resolvePositiveIntSetting,
} from './widget-helpers';

/** Registered ClassFactory key for {@link CollaborationSpaceItemsWidgetComponent}. */
export const COLLABORATION_SPACE_ITEMS_WIDGET_CLASS = 'CollaborationSpaceItemsWidget';

const DEFAULT_MAX_ITEMS = 8; // Keeps the Shared Space Library card scannable
const MAX_ALLOWED_ITEMS = 25; // Bounds rows rendered inside one widget placement
const ITEMS_QUERY_CAP = 40; // Caps recent space items fetched per refresh
const NOTES_QUERY_CAP = 20; // Caps recent space notes fetched per refresh

type LibraryBandFilter = 'all' | 'Shared' | 'Team';

interface SpaceItemRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    EntityID: string;
    Entity?: string | null;
    RecordID: string;
    Band: 'Shared' | 'Team';
    Folder?: string | null;
    PromotedAt?: Date | string | null;
    __mj_UpdatedAt?: Date | string | null;
}

interface SpaceNoteRow {
    ID: string;
    SpaceID: string;
    Space?: string | null;
    Title: string;
    Band: 'Shared' | 'Team';
    Visibility?: 'Private' | 'Space' | null;
    AuthorUser?: string | null;
    __mj_UpdatedAt?: Date | string | null;
}

/** Unified display row for a space library item or space note. */
export interface SpaceLibraryDisplayItem {
    id: string;
    title: string;
    subtitle: string;
    band: 'Shared' | 'Team';
    iconClass: string;
    whenLabel: string;
    targetEntityName: string;
    targetRecordId: string;
    sortMs: number;
}

/**
 * Compiled dashboard widget highlighting recently updated shared library items and notes
 * across collaboration spaces (`MJ_BizApps_Collaboration: Space Items` & `Space Notes`).
 */
@RegisterClass(BaseDashboardPart, 'CollaborationSpaceItemsWidget')
@Component({
    standalone: true,
    selector: 'mjc-space-items-widget',
    imports: [CommonModule, MJButtonDirective, CollabBandChipComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="cw-shell" aria-label="Shared Space Library">
            <header class="cw-head">
                <div class="cw-title-row">
                    <i class="fa-solid fa-folder-open cw-title-icon" aria-hidden="true"></i>
                    <h3 class="cw-title">Shared Space Library</h3>
                </div>
                <button type="button" mjButton Variant="flat" Size="sm" (click)="OnOpenApp()">
                    Open Spaces
                </button>
            </header>

            <div class="cw-kpis">
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ SharedCount }}</span>
                    <span class="cw-kpi-label">Shared</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ TeamCount }}</span>
                    <span class="cw-kpi-label">Team</span>
                </div>
                <div class="cw-kpi">
                    <span class="cw-kpi-value">{{ NotesCount }}</span>
                    <span class="cw-kpi-label">Notes</span>
                </div>
            </div>

            <div class="cw-body">
                @if (IsLoading) {
                    <div class="cw-state" role="status">Loading library items…</div>
                } @else if (ErrorMessage) {
                    <div class="cw-state cw-error" role="alert">
                        <span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton Variant="secondary" Size="sm" (click)="loadContent()">
                            Retry
                        </button>
                    </div>
                } @else if (Items.length === 0) {
                    <div class="cw-state" role="status">No space library items or notes yet.</div>
                } @else {
                    @for (item of Items; track item.id) {
                        <button type="button" class="cw-row-btn" (click)="OnOpenItem(item)">
                            <span class="cw-row-icon"><i [class]="item.iconClass" aria-hidden="true"></i></span>
                            <span class="cw-row-main">
                                <span class="cw-row-title">{{ item.title }}</span>
                                <span class="cw-row-sub">{{ item.subtitle }}</span>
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
export class CollaborationSpaceItemsWidgetComponent extends BaseDashboardPart {
    public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
        BuildWidgetDiscoveryFromCompiledClass(COLLABORATION_SPACE_ITEMS_WIDGET_CLASS, {
            Title: 'Shared Space Library',
            Description: 'Recently updated files, linked records, and notes across collaboration spaces by Shared or Team band.',
            Icon: 'fa-solid fa-folder-open',
            SupportedSurfaces: ['home', 'dashboard'],
            DefaultSizeClass: 'md',
            DefaultColSpan: 6, // Half-width card pairing cleanly on Home and Dashboard grids
            DefaultRowSpan: 3, // Fits band KPI counts plus up to 8 recent items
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
                    description: 'Maximum number of library items displayed.',
                },
                {
                    name: 'bandFilter',
                    type: 'string',
                    required: false,
                    defaultValue: 'all',
                    description: 'Restrict display to Shared, Team, or all items.',
                },
            ],
            SettingsSchema: {
                type: 'object',
                title: 'Shared Space Library Settings',
                properties: {
                    maxItems: {
                        type: 'number',
                        title: 'Maximum items shown',
                        default: DEFAULT_MAX_ITEMS,
                    },
                    bandFilter: {
                        type: 'string',
                        title: 'Band filter',
                        enum: ['all', 'Shared', 'Team'],
                        default: 'all',
                    },
                },
                additionalProperties: false,
            },
        });

    @Input() public WidgetHostProps: WidgetHostProps | null = null;
    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_MAX_ITEMS;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    public SharedCount = 0;
    public TeamCount = 0;
    public NotesCount = 0;
    public Items: SpaceLibraryDisplayItem[] = [];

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

    public get EffectiveBandFilter(): LibraryBandFilter {
        return resolveEnumSetting(
            this.WidgetHostProps,
            this.Panel?.config,
            'bandFilter',
            ['all', 'Shared', 'Team'] as const,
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
        const hasItems = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Space Items'));
        const hasNotes = Boolean(provider.EntityByName('MJ_BizApps_Collaboration: Space Notes'));
        if (!hasItems && !hasNotes) {
            this.resetState();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const bandFilter = this.EffectiveBandFilter;
            const queries: Array<{
                EntityName: string;
                ExtraFilter?: string;
                Fields: string[];
                OrderBy: string;
                MaxRows: number;
                ResultType: 'simple';
            }> = [];

            let itemsIdx = -1;
            let notesIdx = -1;

            if (hasItems) {
                itemsIdx = queries.length;
                queries.push({
                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                    ...(bandFilter !== 'all' ? { ExtraFilter: `Band = '${bandFilter}'` } : {}),
                    Fields: [
                        'ID',
                        'SpaceID',
                        'Space',
                        'EntityID',
                        'Entity',
                        'RecordID',
                        'Band',
                        'Folder',
                        'PromotedAt',
                        '__mj_UpdatedAt',
                    ],
                    OrderBy: '__mj_UpdatedAt DESC',
                    // row-cap-ok: caps recent space items displayed in the library widget
                    MaxRows: ITEMS_QUERY_CAP,
                    ResultType: 'simple',
                });
            }
            if (hasNotes) {
                notesIdx = queries.length;
                const clauses = ["Visibility = 'Space'"];
                if (bandFilter !== 'all') {
                    clauses.push(`Band = '${bandFilter}'`);
                }
                queries.push({
                    EntityName: 'MJ_BizApps_Collaboration: Space Notes',
                    ExtraFilter: clauses.join(' AND '),
                    Fields: ['ID', 'SpaceID', 'Space', 'Title', 'Band', 'Visibility', 'AuthorUser', '__mj_UpdatedAt'],
                    OrderBy: '__mj_UpdatedAt DESC',
                    // row-cap-ok: caps recent space notes displayed in the library widget
                    MaxRows: NOTES_QUERY_CAP,
                    ResultType: 'simple',
                });
            }

            const results = await rv.RunViews(queries);
            const itemsRes = itemsIdx >= 0
                ? (results[itemsIdx] as RunViewResult<SpaceItemRow> | undefined)
                : undefined;
            const notesRes = notesIdx >= 0
                ? (results[notesIdx] as RunViewResult<SpaceNoteRow> | undefined)
                : undefined;

            const spaceItems = itemsRes?.Success ? (itemsRes.Results ?? []) : [];
            const spaceNotes = notesRes?.Success ? (notesRes.Results ?? []) : [];

            this.SharedCount = spaceItems.filter((i) => i.Band === 'Shared').length;
            this.TeamCount = spaceItems.filter((i) => i.Band === 'Team').length;
            this.NotesCount = spaceNotes.length;

            const merged = mergeSpaceLibraryItems(
                spaceItems,
                spaceNotes,
                (entityId) => resolveEntityNameById(provider, entityId),
            );
            this.Items = merged.slice(0, this.EffectiveMaxItems);
        } catch (err) {
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load space library items.';
            this.resetState();
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }

    public OnOpenItem(item: SpaceLibraryDisplayItem): void {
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
        this.SharedCount = 0;
        this.TeamCount = 0;
        this.NotesCount = 0;
        this.Items = [];
        this.cdr.markForCheck();
    }
}

/** Merges recent space items and space notes sorted newest first. */
export function mergeSpaceLibraryItems(
    items: readonly SpaceItemRow[],
    notes: readonly SpaceNoteRow[],
    resolveEntity?: (entityId: string | null | undefined) => string | null,
): SpaceLibraryDisplayItem[] {
    const merged: SpaceLibraryDisplayItem[] = [];

    for (const item of items) {
        const resolvedEntity = resolveEntity?.(item.EntityID) ?? null;
        const entityName = item.Entity?.trim() || resolvedEntity || 'Item';
        const recordId = parseTargetRecordId(item.RecordID);
        const space = item.Space?.trim() || 'Space';
        const folder = item.Folder?.trim() || 'Unfiled';
        const ts = item.__mj_UpdatedAt ?? item.PromotedAt;
        const ms = ts ? new Date(ts).getTime() : 0;
        merged.push({
            id: `item:${item.ID}`,
            title: `${entityName} · ${folder}`,
            subtitle: space,
            band: item.Band === 'Team' ? 'Team' : 'Shared',
            iconClass: 'fa-solid fa-file-lines',
            whenLabel: formatConciseTimestamp(ts),
            targetEntityName:
                resolvedEntity && recordId ? resolvedEntity : 'MJ_BizApps_Collaboration: Spaces',
            targetRecordId: resolvedEntity && recordId ? recordId : item.SpaceID,
            sortMs: Number.isFinite(ms) ? ms : 0,
        });
    }

    for (const note of notes) {
        if (note.Visibility === 'Private') continue;
        const space = note.Space?.trim() || 'Space';
        const ms = note.__mj_UpdatedAt ? new Date(note.__mj_UpdatedAt).getTime() : 0;
        merged.push({
            id: `note:${note.ID}`,
            title: note.Title,
            subtitle: [space, note.AuthorUser?.trim() || ''].filter(Boolean).join(' · '),
            band: note.Band === 'Team' ? 'Team' : 'Shared',
            iconClass: 'fa-solid fa-note-sticky',
            whenLabel: formatConciseTimestamp(note.__mj_UpdatedAt),
            targetEntityName: 'MJ_BizApps_Collaboration: Spaces',
            targetRecordId: note.SpaceID,
            sortMs: Number.isFinite(ms) ? ms : 0,
        });
    }

    merged.sort((a, b) => b.sortMs - a.sortMs);
    return merged;
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'CollaborationSpaceItemsWidget')`
 * remains active in production bundles.
 */
export function LoadCollaborationSpaceItemsWidget(): void {
    void CollaborationSpaceItemsWidgetComponent;
}
