import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import type { AvatarItem, LibraryRowModel, SpaceBand } from './types';
import { UUIDsEqual } from '@memberjunction/global';
import { MJClickableDirective, MJEmptyStateComponent, MJTabNavComponent, type TabConfig } from '@memberjunction/ng-ui-components';
import { SPACE_UPLOAD_MAX_BYTES } from '@mj-biz-apps/collaboration-core';
import { filterLibraryRows } from './library-filter';
import { CollabAvatarStackComponent } from './avatar-stack.component';
import { CollabBandChipComponent } from './band-chip.component';
import { CollabFileIconComponent } from './file-icon.component';
import { CollabItemPreviewComponent } from './item-preview.component';
import { CollabUploadIngestDisclosureComponent } from './upload-ingest-disclosure.component';
import { COLLAB_TOKENS_CSS } from './tokens';

export interface LibraryCollection {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
  id: string;
  name: string;
  band: SpaceBand;
  count: number;
}

export interface LibrarySmartView {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
  id: string;
  name: string;
  iconClass: string;
  count: number;
}

@Component({
  selector: 'mjc-space-library',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CollabAvatarStackComponent,
    CollabBandChipComponent,
    CollabFileIconComponent,
    CollabItemPreviewComponent,
    CollabUploadIngestDisclosureComponent,
    MJEmptyStateComponent,
    MJTabNavComponent,
    MJClickableDirective,
  ],
  template: `
    <div class="lib" [class.has-rail]="ShowFolderRail" [class.has-drawer]="ShowDrawer">
      <!-- Left sidebar: Collections and Smart Views (shown when >1 collection exists) -->
      @if (ShowFolderRail) {
        <nav class="folders" aria-label="File collections">
          <div
            class="fold"
            [mjClickable]="'All material'"
            [class.on]="ActiveFolderId === 'all'"
            [attr.aria-current]="ActiveFolderId === 'all' ? 'true' : null"
            (click)="onSelectFolder('all')"
          >
            <i class="fa-solid fa-layer-group"></i>
            <span>All material</span>
            <span class="n">{{ TotalCount }}</span>
          </div>

          <div class="fold-h">Collections</div>
          @for (col of Collections; track col.id) {
            <div
              class="fold"
              [mjClickable]="col.name"
              [class.on]="ActiveFolderId === col.id"
              [attr.aria-current]="ActiveFolderId === col.id ? 'true' : null"
              (click)="onSelectFolder(col.id)"
            >
              <i class="fa-solid fa-folder"></i>
              <span>{{ col.name }}</span>
              <span class="dotc" [class.shared]="col.band === 'Shared'" [class.team]="col.band === 'Team'"></span>
              <span class="n">{{ col.count }}</span>
            </div>
          }

          <div class="fold-h">Smart views</div>
          @for (view of SmartViews; track view.id) {
            <div
              class="fold"
              [mjClickable]="view.name"
              [class.on]="ActiveFolderId === view.id"
              [attr.aria-current]="ActiveFolderId === view.id ? 'true' : null"
              (click)="onSelectFolder(view.id)"
            >
              <i [class]="view.iconClass"></i>
              <span>{{ view.name }}</span>
              <span class="n">{{ view.count }}</span>
            </div>
          }

          <div class="legend">
            <div class="row gap8">
              <mjc-band-chip Band="Shared" Label="Shared" />
              <span class="fs12 muted">Shared band</span>
            </div>
            @if (CanSeeTeamSide) {
              <div class="row gap8">
                <mjc-band-chip Band="Team" Label="Team" />
                <span class="fs12 muted">{{ TeamBandLegend || 'Team only' }}</span>
              </div>
            }
          </div>
        </nav>
      }

      <!-- Center section: Files table and tools -->
      <section class="files">
        <div class="lib-tools">
          <div class="input search-input">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" class="mj-input" placeholder="Search files" aria-label="Search files" [value]="SearchText" (input)="onSearchInput($event)" />
          </div>
          @if (CanSeeTeamSide) {
            <mj-tab-nav
              class="seg"
              [Tabs]="bandNavTabs"
              [ActiveKey]="ActiveBandFilter"
              (TabChange)="onFilterBand($event)"
            />
          }
          @if (!ShowFolderRail && SmartViews.length > 0) {
            <div class="smart-pills" role="group" aria-label="Quick filters">
              <button
                type="button"
                class="smart-pill"
                [class.active]="ActiveFolderId === 'all'"
                (click)="onSelectFolder('all')"
              >
                All <span class="pill-n">{{ TotalCount }}</span>
              </button>
              @for (view of SmartViews; track view.id) {
                <button
                  type="button"
                  class="smart-pill"
                  [class.active]="ActiveFolderId === view.id"
                  (click)="onSelectFolder(view.id)"
                >
                  <i [class]="view.iconClass" aria-hidden="true"></i>
                  <span>{{ view.name }}</span>
                  <span class="pill-n">{{ view.count }}</span>
                </button>
              }
            </div>
          }
          @if (ShowArtifactToggle) {
            <div class="type-pills" role="group" aria-label="Item scope">
              <button
                type="button"
                class="smart-pill"
                [class.active]="!ShowWorkspaceDocs"
                (click)="setShowWorkspaceDocs(false)"
              >
                Files <span class="pill-n">{{ FileOnlyCount }}</span>
              </button>
              <button
                type="button"
                class="smart-pill"
                [class.active]="ShowWorkspaceDocs"
                (click)="setShowWorkspaceDocs(true)"
              >
                Show Workspace Docs <span class="pill-n">{{ Rows.length }}</span>
              </button>
            </div>
          }
          @if (ShowUploadDisclosure) {
            <button
              type="button"
              class="info-toggle-btn"
              data-testid="lib-upload-info-toggle"
              [class.active]="disclosureExpanded"
              [attr.aria-expanded]="disclosureExpanded"
              title="Upload limits and AI indexing details"
              (click)="disclosureExpanded = !disclosureExpanded"
            >
              <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
              <span>Upload info</span>
            </button>
          }
        </div>

        @if (ShowUploadDisclosure && disclosureExpanded) {
          <div class="lib-disclosure-wrap">
            <mjc-upload-ingest-disclosure
              [Compact]="true"
              [SpaceName]="SpaceName"
              [SelectedBand]="DefaultUploadBand"
              [CanSeeTeamBand]="CanSeeTeamSide"
              [MaxBytes]="UploadMaxBytes"
              [AgentRetrieval]="AgentRetrieval"
            />
          </div>
        }

        <div class="card table-card">
          <table class="table">
            <thead>
              <tr>
                <th style="padding-top:12px">Name</th>
                <th style="padding-top:12px;width:150px">Who can see it</th>
                @if (ShowUsedBy) {
                  <th style="padding-top:12px;width:130px">Used by</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of FilteredRows; track row.id) {
                <tr [class.sel]="IsSelected(row.id)" (click)="onSelectRow(row)">
                  <td>
                    <div class="row gap10" [mjClickable]="row.name" [attr.aria-current]="IsSelected(row.id) ? 'true' : null">
                      <mjc-file-icon [Kind]="row.kind" Size="sm" />
                      <div class="grow">
                        <div class="fw6 fs13 ellipsis title">{{ row.name }}</div>
                        <div class="fs12 muted ellipsis sub">
                          <span>{{ row.folder }}</span>
                          <span class="dotsep"></span>
                          <span>{{ row.who }}, {{ row.when }}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="row gap6">
                      <mjc-band-chip [Band]="row.band" [Label]="row.band" />
                      @if (row.flagCount) {
                        <span class="chip warn">
                          <i class="fa-solid fa-triangle-exclamation"></i>
                          <span>{{ row.flagCount }}</span>
                        </span>
                      }
                    </div>
                  </td>
                  @if (ShowUsedBy) {
                  <td>
                    <div class="row gap8">
                      @if (row.openers && row.openers.length > 0) {
                        <mjc-avatar-stack [Avatars]="row.openers" [Max]="3" Size="xs" />
                      }
                      @if (row.aiSeenCount) {
                        <span class="ai-chip">
                          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
                            <path d="M12 2.5c.4 3.9 1.5 6.2 3.1 7.6 1.4 1.3 3.5 2 6.4 2.4-2.9.4-5 1.1-6.4 2.4-1.6 1.4-2.7 3.7-3.1 7.6-.4-3.9-1.5-6.2-3.1-7.6-1.4-1.3-3.5-2-6.4-2.4 2.9-.4 5-1.1 6.4-2.4 1.6-1.4 2.7-3.7 3.1-7.6z"/>
                            <path d="M19 1.8c.15 1.3.5 2 1.05 2.5.5.45 1.2.7 2.2.85-1 .15-1.7.4-2.2.85-.55.5-.9 1.2-1.05 2.5-.15-1.3-.5-2-1.05-2.5-.5-.45-1.2-.7-2.2-.85 1-.15 1.7-.4 2.2-.85.55-.5.9-1.2 1.05-2.5z" opacity=".8"/>
                          </svg>
                          <span>{{ row.aiSeenCount }}</span>
                        </span>
                      }
                    </div>
                  </td>
                  }
                </tr>
              }
            </tbody>
          </table>
          @if (FilteredRows.length === 0) {
            <mj-empty-state
              Icon="fa-solid fa-folder-open"
              [Title]="Rows.length === 0 ? 'No files yet' : 'Nothing matches'"
              [Message]="Rows.length === 0 ? 'Files added to this space appear here.' : 'Try another search, collection or view.'"
            ></mj-empty-state>
          }
        </div>
      </section>

      <!-- Right drawer: Document preview and recent use -->
      @if (ShowDrawer) {
        <mjc-item-preview
          [Kind]="SelectedRow?.kind || 'doc'"
          [Title]="SelectedRow?.name || ''"
          [Meta]="PreviewMeta"
          [Paragraphs]="PreviewParagraphs"
          [Band]="SelectedRow?.band || 'Team'"
          [BandLabel]="PreviewBandLabel"
          [AudienceSubtitle]="PreviewAudienceSub"
          [StaffAvatars]="PreviewStaffAvatars"
          [FlagCount]="SelectedRow?.flagCount || 0"
          [FlagTitle]="PreviewFlagTitle"
          [FlagDescription]="PreviewFlagDescription"
          [ShareButtonLabel]="PreviewShareButtonLabel || 'Share'"
          [CanShare]="CanShareItems && SelectedRow?.band === 'Team'"
          [RecentUses]="PreviewRecentUses"
          [FileId]="SelectedRow?.fileId || ''"
          [IsOpeningFile]="IsOpeningFile"
          [OpeningLabel]="OpeningLabel"
          (CloseRequested)="onCloseDrawer()"
          (ShareRequested)="onShareFromPreview()"
          (OpenFileRequested)="onOpenFile($event)"
        />
      }
    </div>
  `,
  styles: [COLLAB_TOKENS_CSS, `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      color: var(--mj-text-primary);
      font-family: var(--mj-font-family, Inter, sans-serif);
      font-size: 14px;
      line-height: var(--mjc-line-height);
    }

    .lib {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      min-height: 0;
      flex: 1;
    }

    .lib.has-rail {
      grid-template-columns: 206px minmax(0, 1fr);
    }

    .lib.has-drawer {
      grid-template-columns: minmax(0, 1fr) 318px;
    }

    .lib.has-rail.has-drawer {
      grid-template-columns: 206px minmax(0, 1fr) 318px;
    }

    .folders {
      padding: 16px 10px 16px 14px;
      border-right: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .fold {
      display: flex;
      align-items: center;
      gap: 9px;
      height: 32px;
      padding: 0 9px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      color: var(--mj-text-secondary);
      cursor: pointer;

      i {
        color: var(--mj-text-muted);
        width: 14px;
        font-size: 13px;
      }

      &.on {
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-primary);
        font-weight: 600;
      }

      .n {
        margin-left: auto;
        font-size: 11.5px;
        color: var(--mj-text-muted);
        font-weight: 600;
      }
    }

    .fold-h {
      font-size: 11px;
      font-weight: 650;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--mj-text-muted);
      margin: 14px 9px 4px;
    }

    .dotc {
      width: 7px;
      height: 7px;
      border-radius: 9px;
      margin-left: 2px;

      &.shared { background: var(--mjc-shared-strong); }
      &.team { background: var(--mj-text-disabled); }
    }

    .legend {
      margin-top: auto;
      padding: 12px 8px 4px;
      border-top: 1px solid var(--mj-border-default);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .files {
      padding: 16px 18px;
      min-width: 0;
    }

    .lib-tools {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 12px;
    }

    .smart-pills,
    .type-pills {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .smart-pill,
    .info-toggle-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 30px;
      padding: 0 10px;
      border-radius: 99px;
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      color: var(--mj-text-secondary);
      font: inherit;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.12s ease;

      &:hover {
        border-color: var(--mj-border-strong);
        color: var(--mj-text-primary);
      }

      &.active {
        border-color: var(--mj-brand-primary);
        background: color-mix(in srgb, var(--mj-brand-primary) 10%, var(--mj-bg-surface));
        color: var(--mj-brand-primary);
        font-weight: 600;
      }

      .pill-n {
        font-size: 11px;
        opacity: 0.78;
      }
    }

    .info-toggle-btn {
      margin-left: auto;
    }

    .lib-disclosure-wrap {
      margin-bottom: 12px;
    }

    .search-input {
      width: 220px;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 38px;
      padding: 0 12px;
      border-radius: var(--mj-radius-sm);
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      color: var(--mj-text-disabled);
      font-size: 13px;
      box-sizing: border-box;

      i { font-size: 12px; }
    }

    .seg {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
      border-radius: var(--mj-radius-lg);
      background: var(--mj-bg-surface-card);
      border: 1px solid var(--mj-border-default);

      span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 12px;
        border-radius: 99px;
        font-size: 12.5px;
        font-weight: 500;
        color: var(--mj-text-secondary);
        cursor: pointer;

        &.on {
          background: var(--mj-bg-surface);
          color: var(--mj-text-primary);
          font-weight: 600;
          box-shadow: var(--mj-shadow-sm);
        }

        .n {
          font-size: 11px;
          color: var(--mj-text-muted);
        }
      }
    }

    .filter-btn {
      margin-left: auto;
      height: 32px;
      padding: 0 12px;
      border-radius: var(--mj-radius-sm);
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      color: var(--mj-text-primary);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;

      &:hover {
        background: var(--mj-bg-surface-hover);
      }
    }

    .table-card {
      overflow-x: auto;
      overflow-y: hidden;
      border-radius: 12px;
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      box-shadow: var(--mj-shadow-sm);
    }

    .table {
      width: 100%;
      border-collapse: collapse;

      th {
        text-align: left;
        font-size: 11.5px;
        font-weight: 600;
        color: var(--mj-text-muted);
        padding: 0 14px 8px;
        letter-spacing: 0.02em;
      }

      td {
        padding: 9px 14px;
        border-top: 1px solid var(--mj-border-subtle);
        vertical-align: middle;
        font-size: 13px;
      }

      tr {
        cursor: pointer;

        &.sel td {
          background: color-mix(in srgb, var(--mj-brand-primary) 6%, var(--mj-bg-surface));
        }

        &.sel td:first-child {
          box-shadow: inset 3px 0 0 var(--mj-brand-primary);
        }
      }
    }

    .ai-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 700;
      color: var(--mj-brand-primary);
      background: color-mix(in srgb, var(--mj-brand-primary) 9%, var(--mj-bg-surface));
      border-radius: 6px;
      padding: 2px 6px;

      svg {
        width: 11px;
        height: 11px;
      }
    }

    .chip.warn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 99px;
      background: var(--mj-status-warning-bg);
      color: var(--mj-status-warning-text);
      border: 1px solid color-mix(in srgb, var(--mj-status-warning) 30%, transparent);

      i { font-size: 10px; }
    }

    .dotsep::before {
      content: '·';
      margin: 0 2px;
    }

    .grow { flex: 1; min-width: 0; }
    .row { display: flex; align-items: center; }
    .gap6 { gap: 6px; }
    .gap8 { gap: 8px; }
    .gap10 { gap: 10px; }

    .ellipsis {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .fw6 { font-weight: 600; }
    .fs12 { font-size: 12px; }
    .fs13 { font-size: 13px; }
    .muted { color: var(--mj-text-muted); }

    @media (max-width: 1024px) {
      .lib.has-rail.has-drawer {
        grid-template-columns: 190px minmax(0, 1fr);
      }
      .lib.has-drawer:not(.has-rail) {
        grid-template-columns: minmax(0, 1fr);
      }
      mjc-item-preview {
        grid-column: 1 / -1;
      }
    }

    @media (max-width: 768px) {
      .lib,
      .lib.has-rail,
      .lib.has-drawer,
      .lib.has-rail.has-drawer {
        grid-template-columns: minmax(0, 1fr);
      }
      .folders {
        border-right: 0;
        border-bottom: 1px solid var(--mj-border-default);
        padding: 12px 14px;
      }
      .files {
        padding: 12px 14px;
      }
      .lib-tools {
        flex-wrap: wrap;
      }
      .search-input {
        width: 100%;
        flex: 1 1 100%;
      }
      .seg {
        max-width: 100%;
        overflow-x: auto;
      }
    }
  `],
})
export class CollabSpaceLibraryComponent {
  @Input() public TotalCount = 0;
  @Input() public SharedCount = 0;
  @Input() public TeamCount = 0;

  @Input() public ActiveFolderId = 'all';
  @Input() public ActiveBandFilter: 'All' | 'Shared' | 'Team' = 'All';

  @Input() public Collections: LibraryCollection[] = [];

  @Input() public SmartViews: LibrarySmartView[] = [];

  @Input() public Rows: LibraryRowModel[] = [];
  @Input() public SelectedRowId = '';
  @Input() public ShowDrawer = true;

  @Input() public PreviewMeta = '';
  @Input() public PreviewParagraphs: string[] = [];
  @Input() public PreviewBandLabel = '';
  @Input() public PreviewAudienceSub = '';
  @Input() public PreviewStaffAvatars: AvatarItem[] = [];
  @Input() public PreviewFlagTitle = '';
  @Input() public PreviewFlagDescription = '';
  @Input() public PreviewShareButtonLabel = '';
  @Input() public PreviewRecentUses: Array<{ id: string; isSpark?: boolean; avatar?: AvatarItem; text: string; timestamp: string }> = [];
  @Input() public TeamBandLegend = '';
  /** The typed search text; the list narrows as it changes. */
  @Input() public SearchText = '';
  /** False for a seat that can't see the Team band: no Team tab, legend or smart view. */
  @Input() public CanSeeTeamSide = true;
  /** Whether the seat may share a Team item to the Shared band. */
  @Input() public CanShareItems = true;
  @Input() public IsOpeningFile = false;
  @Input() public OpeningLabel = 'Opening...';
  @Input() public ShowUploadDisclosure = false;
  @Input() public SpaceName = '';
  @Input() public DefaultUploadBand: SpaceBand | null = null;
  @Input() public UploadMaxBytes: number = SPACE_UPLOAD_MAX_BYTES;
  @Input() public AgentRetrieval = 'Included';
  /** True when the hosting space already provides a dedicated contributed Docs Studio / deliverables tab. */
  @Input() public HasCustomDocsTab = false;
  /** When true and HasCustomDocsTab is true, defaults to showing raw files only unless the user toggles Show Workspace Docs. */
  @Input() public ExcludeArtifactsWhenCustomDocsTab = true;

  public disclosureExpanded = false;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public ShowWorkspaceDocs = false;

  @Output() public FolderSelectRequested = new EventEmitter<string>();
  @Output() public BandFilterChangeRequested = new EventEmitter<'All' | 'Shared' | 'Team'>();
  @Output() public RowSelectRequested = new EventEmitter<LibraryRowModel>();
  @Output() public ShareRequested = new EventEmitter<LibraryRowModel>();
  @Output() public CloseDrawerRequested = new EventEmitter<void>();
  @Output() public OpenFileRequested = new EventEmitter<string>();

  public get ShowFolderRail(): boolean {
    return this.Collections.length > 1;
  }

  private isArtifactRow(row: LibraryRowModel): boolean {
    return Boolean(row.artifactId) || (row.entityName ?? '').trim().toLowerCase() === 'mj: artifacts';
  }

  public get HasArtifactRows(): boolean {
    return this.Rows.some((row) => this.isArtifactRow(row));
  }

  public get ShowArtifactToggle(): boolean {
    return this.HasCustomDocsTab && this.ExcludeArtifactsWhenCustomDocsTab && this.HasArtifactRows;
  }

  public get FileOnlyCount(): number {
    return this.Rows.filter((row) => !this.isArtifactRow(row)).length;
  }

  public setShowWorkspaceDocs(show: boolean): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.ShowWorkspaceDocs = show;
  }

  public onOpenFile(fileId: string): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.OpenFileRequested.emit(fileId);
  }

  public get FilteredRows(): LibraryRowModel[] {
    const baseRows =
      this.ShowArtifactToggle && !this.ShowWorkspaceDocs
        ? this.Rows.filter((row) => !this.isArtifactRow(row))
        : this.Rows;
    return filterLibraryRows(baseRows, {
      band: this.ActiveBandFilter,
      search: this.SearchText,
      folderId: this.ActiveFolderId,
      collections: this.Collections,
    });
  }

  /** Whether the row is the selected one. Ids are compared as UUIDs: the URL keeps the casing it was given, the rows the database's. */
  public IsSelected(rowId: string): boolean {
    return !!this.SelectedRowId && UUIDsEqual(rowId, this.SelectedRowId);
  }

  /** The "Used by" column shows once any row has who opened it or what the assistant saw. */
  public get ShowUsedBy(): boolean {
    return this.Rows.some((r) => (r.openers?.length ?? 0) > 0 || !!r.aiSeenCount);
  }

  public onSearchInput(event: Event): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.SearchText = (event.target as HTMLInputElement).value;
  }

  public get bandNavTabs(): TabConfig[] {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return [
      { key: 'All', label: 'All', badge: this.TotalCount },
      { key: 'Shared', label: 'Shared', icon: 'fa-solid fa-eye', badge: this.SharedCount },
      { key: 'Team', label: 'Team', icon: 'fa-solid fa-lock', badge: this.TeamCount },
    ];
  }

  public get SelectedRow(): LibraryRowModel | undefined {
    return this.Rows.find((r) => this.IsSelected(r.id));
  }

  public onSelectFolder(id: string): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.ActiveFolderId = id;
    this.FolderSelectRequested.emit(id);
  }

  public onFilterBand(band: 'All' | 'Shared' | 'Team' | string): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const validBand = (band === 'Shared' || band === 'Team') ? band : 'All';
    this.ActiveBandFilter = validBand;
    this.BandFilterChangeRequested.emit(validBand);
  }

  public onSelectRow(row: LibraryRowModel): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.SelectedRowId = row.id;
    this.ShowDrawer = true;
    this.RowSelectRequested.emit(row);
  }

  public onCloseDrawer(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.ShowDrawer = false;
    this.CloseDrawerRequested.emit();
  }

  public onShareFromPreview(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (this.SelectedRow) {
      this.ShareRequested.emit(this.SelectedRow);
    }
  }
}
