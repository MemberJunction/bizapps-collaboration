import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  inject,
} from '@angular/core';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { CollabToastService } from './toast';
import { FileBadgeOf } from './ui-helpers';

export type CollabDec11FileKind = 'pdf' | 'doc' | 'xls' | 'ppt' | 'img' | 'other';

export type CollabDec11FileSortField = 'recent' | 'name' | 'type' | 'folder' | 'size';

export type CollabDec11SortDirection = 'asc' | 'desc';

export type CollabDec11FileViewMode = 'table' | 'grid';

/** One version of a file, as listed under the file's row. */
export interface CollabDec11FileVersion {
  /** Version number; 1 is the first upload. */
  number: number;
  by: string;
  addedLabel: string;
  sizeLabel: string;
  note?: string | null;
}

export interface CollabDec11FileItem {
  id: string;
  title: string;
  kind: CollabDec11FileKind;
  isMjDoc: boolean;
  versionLabel?: string | null;
  folder: string;
  band: 'Team' | 'Shared';
  addedBy: string;
  addedLabel: string;
  addedSortMs: number;
  sizeLabel: string;
  sizeBytes: number;
  isPinned: boolean;
  flagCount?: number;
  /** Every version of the file, latest first. Absent or a single entry means there is no history to show. */
  versions?: ReadonlyArray<CollabDec11FileVersion>;
  /** The version everyone opens when someone picked an older one. Absent or null means the latest. */
  activeVersion?: number | null;
  /** The viewer added this file. A non-staff viewer may move or delete only their own files. */
  addedByMe?: boolean;
}

export interface CollabDec11BulkMoveEvent {
  ids: string[];
  folder: string;
}

export interface CollabDec11FolderRenameEvent {
  from: string;
  to: string;
}

export interface CollabDec11FileVersionEvent {
  file: CollabDec11FileItem;
  version: number;
}

type CollabDec11BulkDialogKind = 'move' | 'delete' | 'share';

interface CollabDec11BulkDialog {
  Kind: CollabDec11BulkDialogKind;
  Files: CollabDec11FileItem[];
}

const PINNED_FOLDER_KEY = '__pins';
const NEW_FOLDER_OPTION = '__new';
/** Below this width of the `.mjc-ui` surface the design's phone layout applies (same breakpoint as its container rules). */
const PHONE_SURFACE_PX = 720;

@Component({
  selector: 'mjc-dec11-files',
  standalone: true,
  imports: [CollabIconComponent, CollabDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="ctx-rail narrow" aria-label="File folders" data-testid="files-rail">
      <div>
        <div class="rail-head">
          <span>Folders</span>
          @if (MayFolders) {
            <button type="button" class="icon-btn" style="width:24px;height:24px" aria-label="New folder" title="New folder" data-testid="files-rail-new-folder-btn" (click)="OpenFolderDialog('')"><mjc-icon Name="plus" /></button>
          }
        </div>
        <button type="button" class="rail-item" data-testid="files-folder-all" [attr.aria-current]="ActiveFolder === '' ? 'page' : null" (click)="SelectFolder('')">
          <span class="rail-l"><mjc-icon Name="layers" /><span class="rail-lbl">All files</span></span><span class="tab-cnt">{{ VisibleFiles.length }}</span>
        </button>
        @if (PinnedCount > 0) {
          <button type="button" class="rail-item" data-testid="files-folder-pins" [attr.aria-current]="ActiveFolder === PinnedFolderKey ? 'page' : null" (click)="SelectFolder(PinnedFolderKey)">
            <span class="rail-l"><mjc-icon Name="pin" /><span class="rail-lbl">Pinned by you</span></span><span class="tab-cnt">{{ PinnedCount }}</span>
          </button>
        }
        @for (folder of AllFolders; track folder) {
          <button type="button" class="rail-item" [attr.data-testid]="'files-folder-' + folder" [attr.aria-current]="ActiveFolder === folder ? 'page' : null" (click)="SelectFolder(folder)">
            <span class="rail-l"><mjc-icon Name="folder" /><span class="rail-lbl">{{ folder }}</span></span><span class="tab-cnt">{{ CountInFolder(folder) }}</span>
          </button>
        }
      </div>
      @if (EffectiveShowBands) {
        <div data-testid="files-band-rail">
          <div class="rail-head"><span>Who can see</span></div>
          <button type="button" class="rail-item" data-testid="files-band-all" [attr.aria-current]="ActiveBand === '' ? 'page' : null" (click)="SelectBand('')">
            <span class="rail-l"><mjc-icon Name="layers" /><span>All files</span></span><span class="tab-cnt">{{ VisibleFiles.length }}</span>
          </button>
          <button type="button" class="rail-item" data-testid="files-band-shared" [attr.aria-current]="ActiveBand === 'Shared' ? 'page' : null" (click)="SelectBand('Shared')">
            <span class="rail-l"><mjc-icon Name="eye" /><span>Shared ({{ ExternalOrgLabel }})</span></span><span class="tab-cnt">{{ SharedCount }}</span>
          </button>
          <button type="button" class="rail-item" data-testid="files-band-team" [attr.aria-current]="ActiveBand === 'Team' ? 'page' : null" (click)="SelectBand('Team')">
            <span class="rail-l"><mjc-icon Name="lock" /><span>Team only</span></span><span class="tab-cnt">{{ TeamCount }}</span>
          </button>
        </div>
      }
    </aside>

    <main class="main-pane" data-testid="files-main"><div class="container wide">
      <div class="toolbar files-bar">
        <div class="toolbar-l">
          <input class="input" id="file-q" style="min-width:210px" [placeholder]="IsPhone ? 'Search files…' : 'Filter files, folders, or authors…'" aria-label="Filter files, folders, or authors" data-testid="files-search-input" [value]="SearchQuery" (input)="OnSearchInput($event)" />
          <select class="select show-narrow" id="file-folder-m" aria-label="Folder" data-testid="files-folder-select-narrow" (change)="OnNarrowFolderChange($event)">
            <option value="" [selected]="ActiveFolder === ''">All folders ({{ VisibleFiles.length }})</option>
            @if (PinnedCount > 0) {
              <option [value]="PinnedFolderKey" [selected]="ActiveFolder === PinnedFolderKey">Pinned by you ({{ PinnedCount }})</option>
            }
            @for (folder of AllFolders; track folder) {
              <option [value]="folder" [selected]="ActiveFolder === folder">{{ folder }}</option>
            }
          </select>
          @if (EffectiveShowBands) {
            <div class="seg show-narrow" role="group" aria-label="Who can see">
              <button type="button" class="seg-btn" [attr.aria-pressed]="ActiveBand === ''" (click)="SelectBand('')">All</button>
              <button type="button" class="seg-btn" [attr.aria-pressed]="ActiveBand === 'Shared'" (click)="SelectBand('Shared')">Shared</button>
              <button type="button" class="seg-btn" [attr.aria-pressed]="ActiveBand === 'Team'" (click)="SelectBand('Team')">Team only</button>
            </div>
          }
          <select class="select" id="file-sort" aria-label="Sort files" data-testid="files-sort-select" (change)="OnSortSelectChange($event)">
            <option value="recent" [selected]="SortField === 'recent'">Newest first</option>
            <option value="name" [selected]="SortField === 'name'">Name</option>
            <option value="type" [selected]="SortField === 'type'">Type</option>
            <option value="folder" [selected]="SortField === 'folder'">Folder</option>
            <option value="size" [selected]="SortField === 'size'">Size</option>
          </select>
          <span class="t-sm muted file-count" data-testid="files-count">{{ FilteredFiles.length }} of {{ VisibleFiles.length }} files</span>
        </div>
        <div class="toolbar-r">
          @if (MayFolders) {
            <button type="button" class="btn sm show-narrow" data-act="folder-new" data-testid="files-new-folder-btn" (click)="OpenFolderDialog('')"><mjc-icon Name="folder" /><span>New folder</span></button>
          }
          @if (EffectiveCanWrite) {
            <details class="new-menu" #newMenu data-testid="files-new-menu">
              <summary class="btn sm"><mjc-icon Name="plus" /><span>New</span><mjc-icon Name="down" /></summary>
              <div class="new-pop pop-pad" role="menu">
                <button type="button" class="pop-item" role="menuitem" data-testid="files-new-doc-btn" (click)="ChooseNewDocument(newMenu)"><mjc-icon Name="brief" /><span><span class="fw6" style="display:block">Blank document</span><span class="t-xs muted">Write it here</span></span></button>
                <button type="button" class="pop-item" role="menuitem" data-testid="files-upload-btn" (click)="ChooseUpload(newMenu)"><mjc-icon Name="upload" /><span><span class="fw6" style="display:block">Upload a file</span><span class="t-xs muted">PDF, Word, Excel, PowerPoint or image</span></span></button>
                @if (MayFolders) {
                  <button type="button" class="pop-item show-narrow" role="menuitem" data-testid="files-new-folder-menu-btn" (click)="ChooseNewFolder(newMenu)"><mjc-icon Name="folder" /><span><span class="fw6" style="display:block">New folder</span><span class="t-xs muted">Group files together</span></span></button>
                }
              </div>
            </details>
          }
          <div class="seg" role="group" aria-label="Layout">
            <button type="button" class="seg-btn" data-testid="files-view-table" [attr.aria-pressed]="ViewMode === 'table'" (click)="SetViewMode('table')">Table</button>
            <button type="button" class="seg-btn" data-testid="files-view-grid" [attr.aria-pressed]="ViewMode === 'grid'" (click)="SetViewMode('grid')">Grid</button>
          </div>
        </div>
      </div>

      @if (PickedFiles.length > 0) {
        <div class="bulk-bar" role="region" aria-label="Selected files" data-testid="files-bulk-bar">
          <span class="fw6" role="status" data-testid="files-bulk-count">{{ PickedFiles.length }} selected</span>
          <button type="button" class="btn sm" data-testid="files-bulk-move" (click)="OpenBulkDialog('move')"><mjc-icon Name="folder" /><span>Move…</span></button>
          @if (EffectiveCanShare && PickedTeamCount > 0) {
            <button type="button" class="btn sm" data-testid="files-bulk-share" (click)="OpenBulkDialog('share')"><mjc-icon Name="eye" /><span>Share {{ PickedTeamCount }} with {{ ExternalOrgLabel }}…</span></button>
          }
          <button type="button" class="btn sm" style="color:var(--mj-status-error-text)" data-testid="files-bulk-delete" (click)="OpenBulkDialog('delete')"><mjc-icon Name="trash" /><span>Delete…</span></button>
          <button type="button" class="btn ghost sm" style="margin-left:auto" data-testid="files-bulk-cancel" (click)="ClearSelection()">Clear selection</button>
        </div>
      }
      @if (ShowFolderHeader) {
        <div class="row t-sm" style="flex-wrap:wrap;gap:var(--mj-space-1) var(--mj-space-2-5)" data-testid="files-folder-header">
          <mjc-icon Name="folder" /><span class="fw6">{{ ActiveFolder }}</span><span class="muted">{{ ActiveFolderCount }} {{ ActiveFolderCount === 1 ? 'file' : 'files' }}</span>
          <button type="button" class="btn ghost sm" data-testid="files-folder-rename" (click)="OpenFolderDialog(ActiveFolder)">Rename</button>
          @if (ActiveFolderCount > 0) {
            <span class="muted">To delete this folder, move its files out first.</span>
          } @else {
            <button type="button" class="btn ghost sm" data-testid="files-folder-delete" (click)="DeleteActiveFolder()">Delete folder</button>
          }
        </div>
      }
      @if (FilteredFiles.length === 0 && IsEmptyFolderView) {
        <div class="card pad" data-testid="files-empty-folder">
          <p class="fw6">This folder is empty.</p>
          <p class="t-sm muted" style="margin-top:var(--mj-space-1)">Add a file here, or open any file and choose Move.</p>
          @if (EffectiveCanWrite) {
            <button type="button" class="btn sm" style="margin-top:var(--mj-space-2)" data-testid="files-empty-folder-upload" (click)="UploadFileRequested.emit()"><mjc-icon Name="upload" /><span>Add file</span></button>
          }
        </div>
      } @else if (FilteredFiles.length === 0) {
        <div class="card pad" data-testid="files-empty">
          <p class="fw6">No files match.</p>
          <button type="button" class="btn sm" style="margin-top:var(--mj-space-2)" data-testid="files-clear-filters-btn" (click)="ClearFilters()">Clear filters</button>
        </div>
      } @else if (ViewMode === 'table' && !IsPhone) {
        <div class="card" style="overflow-x:auto" data-testid="files-table-view">
          <table class="mjc-table">
            <thead><tr>
              @if (CanSelect) {
                <th scope="col" class="sel"><input type="checkbox" data-testid="files-select-all" [attr.aria-label]="'Select all ' + SelectableFiles.length + ' files shown'" [checked]="AllSelectableSelected" [disabled]="SelectableFiles.length === 0" (change)="ToggleSelectAll($event)" /></th>
              }
              <th scope="col" [attr.aria-sort]="AriaSortFor('name')"><button type="button" class="th-sort" title="Sort by file" data-testid="files-sort-name" (click)="SortByColumn('name')">File@if (SortField === 'name') {@if (SortDir === 'asc') {<mjc-icon Name="up" />} @else {<mjc-icon Name="down" />}}</button></th>
              <th scope="col" class="hide-narrow" [attr.aria-sort]="AriaSortFor('folder')"><button type="button" class="th-sort" title="Sort by folder" data-testid="files-sort-folder" (click)="SortByColumn('folder')">Folder@if (SortField === 'folder') {@if (SortDir === 'asc') {<mjc-icon Name="up" />} @else {<mjc-icon Name="down" />}}</button></th>
              @if (EffectiveShowBands) {
                <th scope="col" class="hide-narrow">Who can see</th>
              }
              <th scope="col" class="hide-narrow" [attr.aria-sort]="AriaSortFor('recent')"><button type="button" class="th-sort" title="Sort by added" data-testid="files-sort-recent" (click)="SortByColumn('recent')">Added@if (SortField === 'recent') {@if (SortDir === 'asc') {<mjc-icon Name="up" />} @else {<mjc-icon Name="down" />}}</button></th>
              <th scope="col" class="hide-narrow" [attr.aria-sort]="AriaSortFor('size')"><button type="button" class="th-sort" title="Sort by size" data-testid="files-sort-size" (click)="SortByColumn('size')">Size@if (SortField === 'size') {@if (SortDir === 'asc') {<mjc-icon Name="up" />} @else {<mjc-icon Name="down" />}}</button></th>
              <th scope="col" style="text-align:right">Actions</th>
            </tr></thead>
            <tbody>
              @for (file of FilteredFiles; track file.id) {
                <tr class="f-row" [class.is-sel]="CanSelect && IsSelected(file.id)" [attr.data-testid]="'file-row-' + file.id" (click)="OnRowClick($event, file)">
                  @if (CanSelect) {
                    <td class="sel">
                      @if (MayChange(file)) {
                        <input type="checkbox" [attr.aria-label]="'Select ' + file.title" [attr.data-testid]="'file-select-' + file.id" [checked]="IsSelected(file.id)" (change)="ToggleSelectOne(file.id, $event)" />
                      }
                    </td>
                  }
                  <th scope="row"><div class="f-cell"><button type="button" class="f-open" [attr.data-testid]="'file-open-' + file.id" (click)="OpenDoc(file)">
                    <span class="ftype" [class]="BadgeClassOf(file)">{{ BadgeLabelOf(file) }}</span>
                    <span class="grow" style="min-width:0">
                      <span class="row-title" style="display:block" [title]="file.title">@if (file.isPinned) {<span style="color:var(--mj-brand-primary);margin-right:var(--mj-space-1)" title="Pinned by you"><mjc-icon Name="pin" /></span>}{{ file.title }}</span>
                      <span class="t-xs muted show-narrow">{{ file.folder }} · {{ file.addedBy }} · {{ file.addedLabel }}</span>
                    </span>
                  </button>@if (VersionCount(file) > 1) {<button type="button" class="ver-toggle" [attr.data-testid]="'file-versions-' + file.id" [attr.aria-expanded]="IsVersionsOpen(file.id)" [title]="VersionCount(file) + ' versions. Show earlier versions'" [attr.aria-label]="VersionToggleLabel(file)" (click)="ToggleVersions(file.id)"><mjc-icon Name="history" /><span>@if (PinnedBack(file)) {<span class="ver-word">Using </span><ng-container>v{{ ActiveVersionOf(file) }} of {{ VersionCount(file) }}</ng-container>} @else {<ng-container>{{ VersionCount(file) }}</ng-container><span class="ver-word"> versions</span>}</span>@if (IsVersionsOpen(file.id)) {<mjc-icon Name="up" />} @else {<mjc-icon Name="down" />}</button>}@if (EffectiveIsStaff && FlagsOf(file) > 0) {<span class="chip warn" [attr.data-testid]="'file-flags-' + file.id" [title]="FlagTitle(file)">{{ FlagsOf(file) }}<span class="ver-word"> {{ FlagsOf(file) === 1 ? 'flag' : 'flags' }}</span></span>}</div></th>
                  <td class="hide-narrow"><span class="chip">{{ file.folder }}</span></td>
                  @if (EffectiveShowBands) {
                    <td class="hide-narrow">
                      @if (file.band === 'Team') {
                        <span class="chip team" [attr.data-testid]="'file-band-' + file.id"><mjc-icon Name="lock" /> Team only</span>
                      } @else {
                        <span class="chip shared" [attr.data-testid]="'file-band-' + file.id"><mjc-icon Name="eye" /> Shared with {{ ExternalOrgLabel }}</span>
                      }
                    </td>
                  }
                  <td class="hide-narrow t-sm muted">{{ file.addedBy }} · {{ file.addedLabel }}</td>
                  <td class="hide-narrow t-sm muted">{{ file.sizeLabel }}</td>
                  <td style="text-align:right;white-space:nowrap">
                    @if (EffectiveCanShare && file.band === 'Team') {
                      <button type="button" class="btn sm" [attr.data-testid]="'file-share-' + file.id" (click)="ShareFile.emit(file)">Share…</button>
                    } @else if (EffectiveCanShare) {
                      <button type="button" class="btn sm" [attr.data-testid]="'file-unshare-' + file.id" (click)="UnshareFile.emit(file)">Unshare…</button>
                    }
                    @if (MayChange(file)) {
                      <button type="button" class="icon-btn row-del" title="Delete" [attr.aria-label]="'Delete ' + file.title" [attr.data-testid]="'file-delete-' + file.id" (click)="DeleteFile.emit(file)"><mjc-icon Name="trash" /></button>
                    }
                  </td>
                </tr>
                @if (IsVersionsOpen(file.id)) {
                  <tr class="ver-row" [attr.data-testid]="'file-version-row-' + file.id">
                    <td [attr.colspan]="VersionRowSpan">
                      <ul class="ver-list" [attr.aria-label]="'Earlier versions of ' + file.title">
                        @for (version of EarlierVersions(file); track version.number) {
                          <li>
                            <span class="ver-n">v{{ version.number }}</span>
                            <span class="grow t-sm">{{ VersionLine(version) }}</span>
                            <span class="t-sm muted hide-narrow">{{ version.sizeLabel }}</span>
                            <button type="button" class="btn ghost sm" [attr.data-testid]="'file-version-open-' + file.id + '-' + version.number" (click)="OpenVersion(file, version.number)">Open</button>
                            @if (version.number === ActiveVersionOf(file)) {
                              <span class="chip ok">In use</span>
                            } @else if (MayChange(file)) {
                              <button type="button" class="btn ghost sm" [attr.data-testid]="'file-version-use-' + file.id + '-' + version.number" (click)="UseVersion(file, version.number)">Use this version</button>
                            }
                          </li>
                        }
                      </ul>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="grid-cards f-grid" data-testid="files-grid-view">
          @for (file of FilteredFiles; track file.id) {
            <button type="button" class="card pad card-btn" [attr.data-testid]="'file-card-' + file.id" (click)="OpenDoc(file)">
              <span class="row f-grid-top"><span class="ftype" [class]="BadgeClassOf(file)">{{ BadgeLabelOf(file) }}</span><span class="row" style="margin-left:auto;gap:var(--mj-space-1-5)">
                @if (file.isPinned) {
                  <span style="color:var(--mj-brand-primary);display:inline-flex" title="Pinned by you"><mjc-icon Name="pin" /><span class="sr">Pinned. </span></span>
                }
                @if (VersionCount(file) > 1) {
                  <span class="row t-xs muted" style="gap:var(--mj-space-1)" [title]="VersionCount(file) + ' versions'"><mjc-icon Name="history" /><span>{{ PinnedBack(file) ? 'v' + ActiveVersionOf(file) + ' of ' + VersionCount(file) : VersionCount(file) }}</span><span class="sr"> versions</span></span>
                }
                @if (EffectiveIsStaff && FlagsOf(file) > 0) {
                  <span class="chip warn" [title]="FlagTitle(file)">{{ FlagsPhrase(file) }}</span>
                }
                @if (EffectiveShowBands && file.band === 'Team') {
                  <span class="chip team"><mjc-icon Name="lock" /> Team</span>
                }
              </span></span>
              <span class="fw6 f-grid-line" [title]="file.title">{{ file.title }}</span>
              <span class="t-sm muted f-grid-line">{{ file.folder }} · {{ file.addedBy }} · {{ file.addedLabel }}</span>
            </button>
          }
        </div>
      }
    </div></main>

    @if (FolderDialogOld !== null) {
      <mjc-dlg Mode="modal" [Title]="FolderDialogOld ? 'Rename folder' : 'New folder'" data-testid="files-folder-dialog" (Closed)="CloseDialogs()" (Submitted)="SubmitFolder(folderName.value)">
        <div class="form-field"><label for="fo-n">Folder name</label><input class="input" id="fo-n" #folderName required maxlength="60" placeholder="e.g., Contracts" autofocus data-testid="files-folder-name" [value]="FolderDialogOld" (focus)="folderName.select()" /></div>
        <p class="t-xs muted row"><mjc-icon Name="info" /><span>{{ FolderDialogNote }}</span></p>
        <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="files-folder-submit">{{ FolderDialogOld ? 'Rename' : 'Create folder' }}</button><button type="button" class="btn sm" data-act="dlg-close" (click)="CloseDialogs()">Cancel</button></ng-container>
      </mjc-dlg>
    }
    @if (MoveDialogFile; as moving) {
      <mjc-dlg Mode="modal" [Title]="'Move ' + moving.title" data-testid="files-move-dialog" (Closed)="CloseDialogs()" (Submitted)="SubmitMove(moving, moveTo.value, moveNew.value)">
        <p class="t-sm secondary">Now in <strong>{{ moving.folder }}</strong>.</p>
        <div class="form-field"><label for="mv-f">Move to</label><select class="select" id="mv-f" #moveTo data-testid="files-move-select" (change)="OnMoveTargetChange(moveTo.value)">@for (folder of MoveOptions(moving); track folder) {<option>{{ folder }}</option>}@if (MayFolders) {<option [value]="NewFolderOption">New folder…</option>}</select></div>
        <div class="form-field" id="mv-new" [hidden]="!MoveNewSelected"><label for="mv-n">New folder name</label><input class="input" id="mv-n" #moveNew maxlength="60" placeholder="e.g., Contracts" data-testid="files-move-new-name" [required]="MoveNewSelected" /></div>
        <p class="t-xs muted row">@if (moving.band === 'Team') {<mjc-icon Name="lock" />} @else {<mjc-icon Name="eye" />}<span>Moving does not change who can see it: {{ MoveAudience(moving) }}.</span></p>
        <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="files-move-submit">Move</button><button type="button" class="btn sm" data-act="dlg-close" (click)="CloseDialogs()">Cancel</button></ng-container>
      </mjc-dlg>
    }
    @if (BulkDialog; as bulk) {
      @if (bulk.Kind === 'move') {
        <mjc-dlg Mode="modal" [Title]="'Move ' + FilesPhrase(bulk.Files.length)" data-testid="files-bulk-move-dialog" (Closed)="CloseDialogs()" (Submitted)="SubmitBulkMove(bulk.Files, bulkTo.value)">
          <div class="form-field"><label for="bm-f">Move to</label><select class="select" id="bm-f" #bulkTo data-testid="files-bulk-move-select">@for (folder of AllFolders; track folder) {<option>{{ folder }}</option>}</select></div>
          <p class="t-xs muted row"><mjc-icon Name="info" /><span>Moving does not change who can see a file.</span></p>
          <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="files-bulk-move-submit">Move</button><button type="button" class="btn sm" data-act="dlg-close" (click)="CloseDialogs()">Cancel</button></ng-container>
        </mjc-dlg>
      } @else if (bulk.Kind === 'delete') {
        <mjc-dlg Mode="modal" [Title]="'Delete ' + FilesPhrase(bulk.Files.length) + '?'" data-testid="files-bulk-delete-dialog" (Closed)="CloseDialogs()" (Submitted)="SubmitBulkDelete(bulk.Files)">
          <ul class="ver-list in-drawer" style="max-height:200px;overflow:auto">
            @for (file of bulk.Files; track file.id) {
              <li class="t-sm"><span class="ftype sm" [class]="BadgeClassOf(file)">{{ BadgeLabelOf(file) }}</span><span class="grow">{{ file.title }}</span></li>
            }
          </ul>
          <p class="secondary">{{ BulkDeleteNote(bulk.Files) }}</p>
          <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn danger sm" data-testid="files-bulk-delete-submit">Delete {{ FilesPhrase(bulk.Files.length) }}</button><button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="CloseDialogs()">Cancel</button></ng-container>
        </mjc-dlg>
      } @else {
        <mjc-dlg Mode="modal" [Title]="'Share ' + FilesPhrase(bulk.Files.length) + ' outside ' + FirmLabel + '?'" data-testid="files-bulk-share-dialog" (Closed)="CloseDialogs()" (Submitted)="SubmitBulkShare(bulk.Files)">
          <div class="aud-note ext"><mjc-icon Name="eye" /><span>{{ BulkShareAudience(bulk.Files.length) }}</span></div>
          <ul class="ver-list in-drawer" style="max-height:200px;overflow:auto">
            @for (file of bulk.Files; track file.id) {
              <li class="t-sm"><span class="ftype sm" [class]="BadgeClassOf(file)">{{ BadgeLabelOf(file) }}</span><span class="grow">{{ file.title }}</span>@if (FlagsOf(file) > 0) {<span class="chip warn">{{ FlagsPhrase(file) }}</span>}</li>
            }
          </ul>
          @if (AnyFlagged(bulk.Files)) {
            <p class="t-sm secondary">Flagged files have open review notes. Check them one at a time before sharing.</p>
          }
          <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn shared-cta sm" data-testid="files-bulk-share-submit"><mjc-icon Name="eye" /><span>Share with {{ ExternalOrgLabel }}</span></button><button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="CloseDialogs()">Keep Team only</button></ng-container>
        </mjc-dlg>
      }
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabDec11FilesComponent implements AfterViewInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly toasts = inject(CollabToastService);

  private filesList: ReadonlyArray<CollabDec11FileItem> = [];
  private customFoldersList: ReadonlyArray<string> = [];
  private showBandsFlag = false;
  private canWriteFlag = false;
  private canShareFlag = false;
  private isClientPreviewFlag = false;
  private isStaffFlag = false;
  private selectedIds: string[] = [];
  private openVersionIds: string[] = [];
  private resizeObserver: ResizeObserver | null = null;

  public readonly PinnedFolderKey = PINNED_FOLDER_KEY;
  public readonly NewFolderOption = NEW_FOLDER_OPTION;

  @Input()
  public set Files(value: ReadonlyArray<CollabDec11FileItem>) {
    this.filesList = value ?? [];
    this.pruneSelection();
    this.cdr.markForCheck();
  }
  public get Files(): ReadonlyArray<CollabDec11FileItem> {
    return this.filesList;
  }

  /** Folders with no files yet. Shown to staff only, so an empty folder's name cannot tell a client about hidden work. */
  @Input()
  public set CustomFolders(value: ReadonlyArray<string>) {
    this.customFoldersList = value ?? [];
    this.cdr.markForCheck();
  }
  public get CustomFolders(): ReadonlyArray<string> {
    return this.customFoldersList;
  }

  @Input()
  public set ShowBands(value: boolean) {
    this.showBandsFlag = Boolean(value);
    if (!this.EffectiveShowBands) {
      this.ActiveBand = '';
    }
    this.cdr.markForCheck();
  }
  public get ShowBands(): boolean {
    return this.showBandsFlag;
  }

  @Input() public ExternalOrgLabel: string = 'Clients';

  @Input()
  public set CanWrite(value: boolean) {
    this.canWriteFlag = Boolean(value);
    this.onAccessChanged();
  }
  public get CanWrite(): boolean {
    return this.canWriteFlag;
  }

  @Input()
  public set CanShare(value: boolean) {
    this.canShareFlag = Boolean(value);
    this.onAccessChanged();
  }
  public get CanShare(): boolean {
    return this.canShareFlag;
  }

  @Input()
  public set IsClientPreview(value: boolean) {
    this.isClientPreviewFlag = Boolean(value);
    if (this.isClientPreviewFlag) {
      this.ActiveBand = '';
    }
    this.onAccessChanged();
  }
  public get IsClientPreview(): boolean {
    return this.isClientPreviewFlag;
  }

  /** The viewer is on the staff side. Staff manage folders, see empty folders and see review flags. */
  @Input()
  public set IsStaff(value: boolean) {
    this.isStaffFlag = Boolean(value);
    this.onAccessChanged();
  }
  public get IsStaff(): boolean {
    return this.isStaffFlag;
  }

  /** The staff organization's name, for "Share 2 files outside {FirmName}?". */
  @Input() public FirmName: string = '';

  /** The space's name, for "everyone in {SpaceName}" in the move dialog. */
  @Input() public SpaceName: string = '';

  /** How many people outside the staff organization are in the space, for the bulk share dialog. */
  @Input() public OutsideCount: number = 0;

  @Output() public OpenFile = new EventEmitter<CollabDec11FileItem>();
  @Output() public OpenMjDoc = new EventEmitter<CollabDec11FileItem>();
  @Output() public ShareFile = new EventEmitter<CollabDec11FileItem>();
  @Output() public UnshareFile = new EventEmitter<CollabDec11FileItem>();
  @Output() public DeleteFile = new EventEmitter<CollabDec11FileItem>();
  @Output() public NewDocRequested = new EventEmitter<void>();
  @Output() public NewFolderRequested = new EventEmitter<string>();
  @Output() public UploadFileRequested = new EventEmitter<void>();
  @Output() public BulkShare = new EventEmitter<string[]>();
  @Output() public BulkUnshare = new EventEmitter<string[]>();
  @Output() public BulkDelete = new EventEmitter<string[]>();
  @Output() public BulkMove = new EventEmitter<CollabDec11BulkMoveEvent>();
  /** A folder was renamed: every file in `from` moves to `to`. */
  @Output() public FolderRenamed = new EventEmitter<CollabDec11FolderRenameEvent>();
  /** An empty folder was deleted. */
  @Output() public FolderDeleted = new EventEmitter<string>();
  /** Open an earlier version of a file, read-only. */
  @Output() public OpenFileVersion = new EventEmitter<CollabDec11FileVersionEvent>();
  /** Make this version the one everyone opens. The latest version's number means "back to the latest". */
  @Output() public UseFileVersion = new EventEmitter<CollabDec11FileVersionEvent>();

  public ActiveFolder = '';
  public ActiveBand: '' | 'Shared' | 'Team' = '';
  public SearchQuery = '';
  public SortField: CollabDec11FileSortField = 'recent';
  public SortDir: CollabDec11SortDirection = 'desc';
  public ViewMode: CollabDec11FileViewMode = 'table';
  /** The surface is phone-sized: files show as cards and cannot be multi-selected. */
  public IsPhone = false;

  /** Open folder dialog: '' for a new folder, the folder's name to rename it, null when closed. */
  public FolderDialogOld: string | null = null;
  public MoveDialogFile: CollabDec11FileItem | null = null;
  public MoveNewSelected = false;
  public BulkDialog: CollabDec11BulkDialog | null = null;

  public ngAfterViewInit(): void {
    const surface = this.host.nativeElement.closest('.mjc-ui');
    if (!surface || typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver(() => this.syncPhone(surface));
    this.resizeObserver.observe(surface);
    this.syncPhone(surface);
  }

  public ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  public get EffectiveShowBands(): boolean {
    return this.showBandsFlag && !this.isClientPreviewFlag;
  }

  public get EffectiveCanWrite(): boolean {
    return this.canWriteFlag && !this.isClientPreviewFlag;
  }

  public get EffectiveCanShare(): boolean {
    return this.canShareFlag && this.EffectiveShowBands && !this.isClientPreviewFlag;
  }

  public get EffectiveIsStaff(): boolean {
    return this.isStaffFlag && !this.isClientPreviewFlag;
  }

  public get MayFolders(): boolean {
    return this.EffectiveIsStaff && this.EffectiveCanWrite;
  }

  /** Rows can be ticked: the viewer can write, and the table (not cards) is showing. */
  public get CanSelect(): boolean {
    return this.EffectiveCanWrite && this.ViewMode === 'table' && !this.IsPhone;
  }

  public get VisibleFiles(): ReadonlyArray<CollabDec11FileItem> {
    if (!this.EffectiveIsStaff) {
      return this.filesList.filter((f) => f.band !== 'Team');
    }
    return this.filesList;
  }

  public get AllFolders(): ReadonlyArray<string> {
    const unique = new Set<string>();
    for (const file of this.VisibleFiles) {
      const trimmed = file.folder.trim();
      if (trimmed) unique.add(trimmed);
    }
    if (this.EffectiveIsStaff) {
      for (const folder of this.customFoldersList) {
        const trimmed = folder.trim();
        if (trimmed) unique.add(trimmed);
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }

  public get PinnedCount(): number {
    return this.VisibleFiles.filter((f) => f.isPinned).length;
  }

  public get SharedCount(): number {
    return this.VisibleFiles.filter((f) => f.band === 'Shared').length;
  }

  public get TeamCount(): number {
    return this.VisibleFiles.filter((f) => f.band === 'Team').length;
  }

  public get FilteredFiles(): ReadonlyArray<CollabDec11FileItem> {
    const query = this.SearchQuery.trim().toLowerCase();
    const filtered = this.VisibleFiles.filter((file) => {
      if (this.ActiveFolder === PINNED_FOLDER_KEY) {
        if (!file.isPinned) return false;
      } else if (this.ActiveFolder && file.folder !== this.ActiveFolder) {
        return false;
      }
      if (this.EffectiveShowBands && this.ActiveBand && file.band !== this.ActiveBand) {
        return false;
      }
      if (query) {
        return (
          file.title.toLowerCase().includes(query) ||
          file.folder.toLowerCase().includes(query) ||
          file.addedBy.toLowerCase().includes(query)
        );
      }
      return true;
    });
    const dir = this.SortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => dir * this.compareFiles(a, b));
  }

  /** Files on screen the viewer may tick. */
  public get SelectableFiles(): ReadonlyArray<CollabDec11FileItem> {
    return this.FilteredFiles.filter((f) => this.MayChange(f));
  }

  public get AllSelectableSelected(): boolean {
    const rows = this.SelectableFiles;
    return rows.length > 0 && rows.every((f) => this.IsSelected(f.id));
  }

  /** Ticked files the viewer may still change; empty when rows cannot be ticked. */
  public get PickedFiles(): CollabDec11FileItem[] {
    if (!this.CanSelect) return [];
    return this.VisibleFiles.filter((f) => this.IsSelected(f.id) && this.MayChange(f));
  }

  public get PickedTeamCount(): number {
    return this.PickedFiles.filter((f) => f.band === 'Team').length;
  }

  public get SelectedIdsList(): string[] {
    return this.selectedIds;
  }

  public get ShowFolderHeader(): boolean {
    return (
      this.ActiveFolder !== '' &&
      this.ActiveFolder !== PINNED_FOLDER_KEY &&
      this.MayFolders &&
      this.AllFolders.includes(this.ActiveFolder)
    );
  }

  public get ActiveFolderCount(): number {
    return this.CountInFolder(this.ActiveFolder);
  }

  public get IsEmptyFolderView(): boolean {
    return (
      this.ActiveFolder !== '' &&
      this.ActiveFolder !== PINNED_FOLDER_KEY &&
      !this.SearchQuery.trim() &&
      this.CountInFolder(this.ActiveFolder) === 0
    );
  }

  public get VersionRowSpan(): number {
    return (this.EffectiveShowBands ? 6 : 5) + (this.CanSelect ? 1 : 0);
  }

  public get FirmLabel(): string {
    return this.FirmName.trim() || 'your team';
  }

  public get FolderDialogNote(): string {
    const old = this.FolderDialogOld;
    const lead = old ? `All ${this.CountInFolder(old)} files in it move with the new name.` : 'A folder is only a way to group files.';
    return `${lead} It does not change who can see a file.`;
  }

  public CountInFolder(folder: string): number {
    return this.VisibleFiles.filter((f) => f.folder === folder).length;
  }

  /** The viewer may move, delete or re-version this file: staff can change any file, others only their own. */
  public MayChange(file: CollabDec11FileItem): boolean {
    return this.EffectiveCanWrite && (this.EffectiveIsStaff || file.addedByMe === true);
  }

  public SelectFolder(folder: string): void {
    this.ActiveFolder = folder;
  }

  public SelectBand(band: '' | 'Shared' | 'Team'): void {
    this.ActiveBand = band;
  }

  public SetViewMode(mode: CollabDec11FileViewMode): void {
    this.ViewMode = mode;
  }

  public OnSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.SearchQuery = event.target.value;
    }
  }

  public OnNarrowFolderChange(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.ActiveFolder = event.target.value;
    }
  }

  public OnSortSelectChange(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      const nextField = this.parseSortField(event.target.value);
      this.SortField = nextField;
      this.SortDir = this.defaultDirectionFor(nextField);
    }
  }

  public SortByColumn(column: CollabDec11FileSortField): void {
    if (this.SortField === column) {
      this.SortDir = this.SortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.SortField = column;
      this.SortDir = this.defaultDirectionFor(column);
    }
  }

  public AriaSortFor(column: CollabDec11FileSortField): 'ascending' | 'descending' | 'none' {
    if (this.SortField !== column) return 'none';
    return this.SortDir === 'asc' ? 'ascending' : 'descending';
  }

  public ClearFilters(): void {
    this.ActiveFolder = '';
    this.ActiveBand = '';
    this.SearchQuery = '';
  }

  public ChooseNewDocument(menu: HTMLDetailsElement): void {
    menu.open = false;
    this.NewDocRequested.emit();
  }

  public ChooseUpload(menu: HTMLDetailsElement): void {
    menu.open = false;
    this.UploadFileRequested.emit();
  }

  public ChooseNewFolder(menu: HTMLDetailsElement): void {
    menu.open = false;
    this.OpenFolderDialog('');
  }

  /** Opens a file: the host shows its drawer. */
  public OpenDoc(file: CollabDec11FileItem): void {
    this.OpenFile.emit(file);
  }

  /** A click anywhere on a row that is not one of its controls opens the file. */
  public OnRowClick(event: MouseEvent, file: CollabDec11FileItem): void {
    const target = event.target;
    if (target instanceof Element && target.closest('button, input, label, a, select')) return;
    this.OpenDoc(file);
  }

  // Selection

  public IsSelected(fileId: string): boolean {
    return this.selectedIds.some((id) => UUIDsEqual(id, fileId));
  }

  public ToggleSelectOne(fileId: string, event: Event): void {
    if (!this.CanSelect) return;
    const checked = event.target instanceof HTMLInputElement ? event.target.checked : !this.IsSelected(fileId);
    if (checked && !this.IsSelected(fileId)) {
      this.selectedIds = [...this.selectedIds, fileId];
    } else if (!checked) {
      this.selectedIds = this.selectedIds.filter((id) => !UUIDsEqual(id, fileId));
    }
  }

  public ToggleSelectAll(event: Event): void {
    if (!this.CanSelect) return;
    const checked = event.target instanceof HTMLInputElement ? event.target.checked : !this.AllSelectableSelected;
    const rows = this.SelectableFiles;
    if (checked) {
      const next = [...this.selectedIds];
      for (const file of rows) {
        if (!next.some((id) => UUIDsEqual(id, file.id))) next.push(file.id);
      }
      this.selectedIds = next;
    } else {
      this.selectedIds = this.selectedIds.filter((id) => !rows.some((f) => UUIDsEqual(f.id, id)));
    }
  }

  public ClearSelection(): void {
    this.selectedIds = [];
  }

  // Versions

  public VersionCount(file: CollabDec11FileItem): number {
    return file.versions?.length ?? 0;
  }

  /** The version everyone opens: the picked one when it exists, else the latest. */
  public ActiveVersionOf(file: CollabDec11FileItem): number {
    const versions = file.versions ?? [];
    if (versions.length === 0) return 1;
    const active = file.activeVersion;
    return active != null && versions.some((v) => v.number === active) ? active : versions[0].number;
  }

  /** Someone picked an older version than the latest. */
  public PinnedBack(file: CollabDec11FileItem): boolean {
    const versions = file.versions ?? [];
    return versions.length > 0 && this.ActiveVersionOf(file) !== versions[0].number;
  }

  public EarlierVersions(file: CollabDec11FileItem): ReadonlyArray<CollabDec11FileVersion> {
    return (file.versions ?? []).slice(1);
  }

  public IsVersionsOpen(fileId: string): boolean {
    return this.openVersionIds.some((id) => UUIDsEqual(id, fileId));
  }

  public ToggleVersions(fileId: string): void {
    this.openVersionIds = this.IsVersionsOpen(fileId)
      ? this.openVersionIds.filter((id) => !UUIDsEqual(id, fileId))
      : [...this.openVersionIds, fileId];
  }

  public VersionToggleLabel(file: CollabDec11FileItem): string {
    const count = this.VersionCount(file);
    return `${count} versions${this.PinnedBack(file) ? `, version ${this.ActiveVersionOf(file)} in use` : ''}`;
  }

  public VersionLine(version: CollabDec11FileVersion): string {
    return `${version.by} · ${version.addedLabel}${version.note ? ` · ${version.note}` : ''}`;
  }

  public OpenVersion(file: CollabDec11FileItem, version: number): void {
    this.OpenFileVersion.emit({ file, version });
  }

  public UseVersion(file: CollabDec11FileItem, version: number): void {
    if (!this.MayChange(file)) return;
    const previous = this.ActiveVersionOf(file);
    const latest = file.versions?.[0]?.number ?? version;
    this.UseFileVersion.emit({ file, version });
    this.toasts.Show(version === latest ? `Back to the latest, version ${version}` : `Everyone now opens version ${version}`, () =>
      this.UseFileVersion.emit({ file, version: previous }),
    );
  }

  // Badges and flags

  /** The design's file badge: PDF, DOC, XLS, PPT, IMG, and FILE (on the document colour) for anything else. */
  public BadgeClassOf(file: CollabDec11FileItem): string {
    return this.FileBadgeClass(file.kind);
  }

  public BadgeLabelOf(file: CollabDec11FileItem): string {
    return this.FileBadgeLabel(file.kind);
  }

  public FileBadgeClass(kind: CollabDec11FileKind): string {
    return kind === 'other' ? 'ft-doc' : FileBadgeOf(kind).Class;
  }

  public FileBadgeLabel(kind: CollabDec11FileKind): string {
    return kind === 'other' ? 'FILE' : FileBadgeOf(kind).Label;
  }

  public FlagsOf(file: CollabDec11FileItem): number {
    return file.flagCount ?? 0;
  }

  public FlagsPhrase(file: CollabDec11FileItem): string {
    const count = this.FlagsOf(file);
    return `${count} ${count === 1 ? 'flag' : 'flags'}`;
  }

  public FlagTitle(file: CollabDec11FileItem): string {
    const count = this.FlagsOf(file);
    return `${count} open review ${count === 1 ? 'note' : 'notes'} on this file`;
  }

  public AnyFlagged(files: ReadonlyArray<CollabDec11FileItem>): boolean {
    return files.some((f) => this.FlagsOf(f) > 0);
  }

  public FilesPhrase(count: number): string {
    return `${count} ${count === 1 ? 'file' : 'files'}`;
  }

  // Folder dialogs

  public OpenFolderDialog(old: string): void {
    if (!this.MayFolders) return;
    this.CloseDialogs();
    this.FolderDialogOld = old;
  }

  public SubmitFolder(rawName: string): void {
    const old = this.FolderDialogOld ?? '';
    this.CloseDialogs();
    const name = rawName.trim();
    if (!this.MayFolders || !name || name === old) return;
    const existing = this.AllFolders.find((f) => f.toLowerCase() === name.toLowerCase());
    if (existing) {
      this.ActiveFolder = existing;
      this.toasts.Show(`"${existing}" already exists`);
      return;
    }
    if (old) {
      this.FolderRenamed.emit({ from: old, to: name });
    } else {
      this.NewFolderRequested.emit(name);
    }
    this.ActiveFolder = name;
    this.toasts.Show(old ? `Renamed to "${name}"` : `Folder "${name}" created`);
  }

  public DeleteActiveFolder(): void {
    const folder = this.ActiveFolder;
    if (!this.MayFolders || !folder || this.CountInFolder(folder) > 0) return;
    this.FolderDeleted.emit(folder);
    this.ActiveFolder = '';
    this.toasts.Show(`Folder "${folder}" deleted`, () => {
      this.NewFolderRequested.emit(folder);
      this.ActiveFolder = folder;
      this.cdr.markForCheck();
    });
  }

  /** Opens the move dialog for one file. The host calls this when someone chooses Move on a file. */
  public OpenMoveDialog(fileId: string): void {
    const file = this.VisibleFiles.find((f) => UUIDsEqual(f.id, fileId));
    if (!file || !this.MayChange(file)) return;
    this.CloseDialogs();
    this.MoveDialogFile = file;
    this.MoveNewSelected = this.MoveOptions(file).length === 0 && this.MayFolders;
    this.cdr.markForCheck();
  }

  public MoveOptions(file: CollabDec11FileItem): ReadonlyArray<string> {
    return this.AllFolders.filter((f) => f !== file.folder);
  }

  public OnMoveTargetChange(value: string): void {
    this.MoveNewSelected = value === NEW_FOLDER_OPTION;
  }

  public MoveAudience(file: CollabDec11FileItem): string {
    if (file.band === 'Team' && this.EffectiveShowBands) {
      return this.FirmName.trim() ? `${this.FirmName.trim()} team only` : 'the team only';
    }
    return `everyone in ${this.SpaceName.trim() || 'this space'}`;
  }

  public SubmitMove(file: CollabDec11FileItem, selected: string, newName: string): void {
    this.CloseDialogs();
    const to = selected === NEW_FOLDER_OPTION ? newName.trim() : selected;
    if (!to || !this.MayChange(file)) return;
    const previous = file.folder;
    this.BulkMove.emit({ ids: [file.id], folder: to });
    this.toasts.Show(`Moved to "${to}"`, () => this.BulkMove.emit({ ids: [file.id], folder: previous }));
  }

  // Bulk dialogs

  public OpenBulkDialog(kind: CollabDec11BulkDialogKind): void {
    const files = kind === 'share' ? this.PickedFiles.filter((f) => f.band === 'Team') : this.PickedFiles;
    if (files.length === 0) return;
    this.CloseDialogs();
    this.BulkDialog = { Kind: kind, Files: files };
  }

  public SubmitBulkMove(files: ReadonlyArray<CollabDec11FileItem>, to: string): void {
    this.CloseDialogs();
    if (!to || files.length === 0) return;
    const previous = new Map<string, string[]>();
    for (const file of files) previous.set(file.folder, [...(previous.get(file.folder) ?? []), file.id]);
    this.BulkMove.emit({ ids: files.map((f) => f.id), folder: to });
    this.ClearSelection();
    this.toasts.Show(`Moved ${this.FilesPhrase(files.length)} to "${to}"`, () => {
      for (const [folder, ids] of previous) this.BulkMove.emit({ ids, folder });
    });
  }

  public BulkDeleteNote(files: ReadonlyArray<CollabDec11FileItem>): string {
    const shared = files.filter((f) => f.band === 'Shared').length;
    const lead = 'Every version of each file goes too.';
    if (!shared || !this.EffectiveShowBands) return lead;
    return `${lead} ${shared} of these ${shared === 1 ? 'is' : 'are'} shared with ${this.ExternalOrgLabel}, who will lose access.`;
  }

  public SubmitBulkDelete(files: ReadonlyArray<CollabDec11FileItem>): void {
    this.CloseDialogs();
    if (files.length === 0) return;
    this.BulkDelete.emit(files.map((f) => f.id));
    this.ClearSelection();
    this.toasts.Show(`Deleted ${this.FilesPhrase(files.length)}`);
  }

  public BulkShareAudience(count: number): string {
    const what = count === 1 ? 'this file' : 'these files';
    const who = this.OutsideCount > 0 ? `${this.OutsideCount} ${this.OutsideCount === 1 ? 'person' : 'people'}` : 'People';
    return `${who} at ${this.ExternalOrgLabel} will be able to open ${what}.`;
  }

  public SubmitBulkShare(files: ReadonlyArray<CollabDec11FileItem>): void {
    this.CloseDialogs();
    const ids = files.filter((f) => f.band === 'Team').map((f) => f.id);
    if (!this.EffectiveCanShare || ids.length === 0) return;
    this.BulkShare.emit(ids);
    this.ClearSelection();
    this.toasts.Show(`Shared ${this.FilesPhrase(ids.length)} with ${this.ExternalOrgLabel}`, () => this.BulkUnshare.emit(ids));
  }

  public CloseDialogs(): void {
    this.FolderDialogOld = null;
    this.MoveDialogFile = null;
    this.MoveNewSelected = false;
    this.BulkDialog = null;
  }

  private onAccessChanged(): void {
    if (!this.EffectiveCanWrite) this.CloseDialogs();
    this.pruneSelection();
    this.cdr.markForCheck();
  }

  private pruneSelection(): void {
    const visible = this.VisibleFiles;
    this.selectedIds = this.selectedIds.filter((id) => visible.some((f) => UUIDsEqual(id, f.id) && this.MayChange(f)));
  }

  private syncPhone(surface: Element): void {
    const phone = surface.clientWidth > 0 && surface.clientWidth < PHONE_SURFACE_PX;
    if (phone === this.IsPhone) return;
    this.IsPhone = phone;
    this.cdr.markForCheck();
  }

  private defaultDirectionFor(field: CollabDec11FileSortField): CollabDec11SortDirection {
    return field === 'recent' || field === 'size' ? 'desc' : 'asc';
  }

  private parseSortField(raw: string): CollabDec11FileSortField {
    switch (raw) {
      case 'name':
      case 'type':
      case 'folder':
      case 'size':
      case 'recent':
        return raw;
      default:
        return 'recent';
    }
  }

  private compareFiles(a: CollabDec11FileItem, b: CollabDec11FileItem): number {
    switch (this.SortField) {
      case 'name':
        return a.title.localeCompare(b.title);
      case 'type':
        return a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title);
      case 'folder':
        return a.folder.localeCompare(b.folder) || a.title.localeCompare(b.title);
      case 'size':
        return a.sizeBytes - b.sizeBytes || a.title.localeCompare(b.title);
      case 'recent':
        return a.addedSortMs - b.addedSortMs || a.title.localeCompare(b.title);
    }
  }
}
