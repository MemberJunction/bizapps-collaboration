import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MJButtonDirective, MJDialogActionsComponent, MJDialogComponent, MJTabNavComponent, type TabConfig } from '@memberjunction/ng-ui-components';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import { mimeTypeForFileName } from '@mj-biz-apps/collaboration-core';
import { CollabBandChipComponent } from './band-chip.component';
import { CollabFileIconComponent } from './file-icon.component';
import { CollabUploadIngestDisclosureComponent } from './upload-ingest-disclosure.component';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { FileKind, SpaceBand } from './types';

export interface CollabUploadSubmitPayload {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
  mode: 'upload' | 'link';
  title: string;
  /** The band the person has on screen, or null when they made no choice and the space type's default applies. */
  band: SpaceBand | null;
  folder: string;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  file?: File;
  url?: string;
  kind: FileKind;
}

@Component({
  selector: 'mjc-upload-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MJButtonDirective,
    MJDialogComponent,
    MJTabNavComponent,
    SharedGenericModule,
    MJDialogActionsComponent,
    CollabBandChipComponent,
    CollabFileIconComponent,
    CollabUploadIngestDisclosureComponent,
  ],
  template: `
    <mj-dialog [Visible]="true" [Title]="'Add document to ' + (SpaceName || 'Space')" [Width]="540" [Closeable]="!IsSubmitting" (Close)="onCancel()">
      <div class="dialog">
        <p class="d-sub">{{ AllowLinks ? 'Upload a local file or link a cloud document.' : 'Upload a file from your computer.' }}</p>

        <!-- Segmented Tab switcher -->
        @if (AllowLinks) {
          <mj-tab-nav class="mode-tabs" [Tabs]="modeTabs" [ActiveKey]="activeMode" (TabChange)="setMode($event === 'link' ? 'link' : 'upload')" />
        }

        <div class="d-body">
          @if (activeMode === 'upload') {
            <!-- File upload pane -->
            <div class="form-group">
              <label class="f-label">File</label>
              @if (!selectedFile) {
                <input
                  #fileInput
                  type="file"
                  class="hidden-file-input"
                  aria-label="Choose a file to upload"
                  (change)="onFileSelected($event)"
                />
                <div
                  class="dropzone"
                  [class.dragover]="isDragging"
                  (dragover)="onDragOver($event)"
                  (dragleave)="onDragLeave($event)"
                  (drop)="onFileDrop($event)"
                  role="button"
                  tabindex="0"
                  data-autofocus
                  aria-label="Choose a file to upload"
                  (click)="fileInput.click()"
                  (keydown.enter)="fileInput.click()"
                  (keydown.space)="fileInput.click(); $event.preventDefault()"
                >
                  <div class="drop-icon"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i></div>
                  <div class="drop-text"><b>Click to upload</b> or drag and drop</div>
                  <div class="drop-sub">PDF, DOCX, XLSX, PPTX, PNG, JPG (up to {{ formatBytes(MaxBytes) }})</div>
                  @if (fileError) {
                    <div class="file-error" role="alert">{{ fileError }}</div>
                  }
                </div>
              } @else {
                <div class="file-chosen-bar">
                  <mjc-file-icon [Kind]="detectedKind" Size="md" />
                  <div class="file-details">
                    <span class="file-name ellipsis">{{ selectedFile.name }}</span>
                    <span class="file-size">{{ formatBytes(selectedFile.size) }}</span>
                  </div>
                  <button type="button" mjButton Variant="icon" Size="sm" (click)="clearFile()" title="Remove file" AriaLabel="Remove file">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                  </button>
                </div>
              }
            </div>
          } @else {
            <!-- Link document pane -->
            <div class="form-group">
              <label for="doc-url-input" class="f-label">Document URL</label>
              <div class="url-input-wrap">
                <i class="fa-solid fa-globe url-icon"></i>
                <input
                  id="doc-url-input"
                  type="url"
                  class="mj-input url-field"
                  placeholder="https://docs.google.com/... or https://tenant.sharepoint.com/..."
                  [(ngModel)]="linkUrl"
                  (ngModelChange)="onUrlChange($event)"
                />
              </div>
              <div class="url-hint">
                @if (detectedService) {
                  <span class="service-tag">
                    <i [class]="detectedService.icon"></i> {{ detectedService.label }} detected
                  </span>
                } @else {
                  <span>Supports Google Docs, Sheets, Slides, Microsoft 365, SharePoint, or web links.</span>
                }
              </div>
            </div>
          }

          <!-- Common fields: Title, Folder, Band -->
          <div class="form-group">
            <label for="doc-title-input" class="f-label">Name</label>
            <input
              id="doc-title-input"
              type="text"
              class="mj-input"
              placeholder="e.g. Project Kickoff Brief"
              [(ngModel)]="docTitle"
            />
          </div>

          <div class="form-row">
            <div class="form-group half">
              <label for="doc-folder-input" class="f-label">Folder / Collection</label>
              <input
                id="doc-folder-input"
                type="text"
                class="mj-input"
                placeholder="e.g. Contracts, Photos"
                list="folder-suggestions"
                [(ngModel)]="docFolder"
              />
              <datalist id="folder-suggestions">
                @for (name of FolderSuggestions; track name) {
                  <option [value]="name"></option>
                }
              </datalist>
            </div>

            <div class="form-group half">
              <div class="f-label" id="band-choice-label">Who can see this?</div>
              <div class="band-options" role="radiogroup" aria-labelledby="band-choice-label">
                @if (IsBandAllowed('Shared')) {
                <label class="band-option" [class.selected]="selectedBand === 'Shared'">
                  <input
                    type="radio"
                    name="band-choice"
                    value="Shared"
                    [checked]="selectedBand === 'Shared'"
                    (change)="selectedBand = 'Shared'"
                  />
                  <div class="b-opt-content">
                    <div class="b-opt-title">
                      <mjc-band-chip Band="Shared" Label="Shared" />
                    </div>
                    <div class="b-opt-sub">Visible to all participants</div>
                  </div>
                </label>
                }

                @if (IsBandAllowed('Team')) {
                <label class="band-option" [class.selected]="selectedBand === 'Team'">
                  <input
                    type="radio"
                    name="band-choice"
                    value="Team"
                    [checked]="selectedBand === 'Team'"
                    (change)="selectedBand = 'Team'"
                  />
                  <div class="b-opt-content">
                    <div class="b-opt-title">
                      <mjc-band-chip Band="Team" Label="Team" />
                    </div>
                    <div class="b-opt-sub">Only the team can see it</div>
                  </div>
                </label>
                }
                @if (selectedBand === null) {
                  <div class="b-opt-note">No choice made: this space type's default applies.</div>
                }
              </div>
            </div>
          </div>

          <mjc-upload-ingest-disclosure
            [SpaceName]="SpaceName"
            [Mode]="activeMode"
            [SelectedBand]="selectedBand"
            [CanSeeTeamBand]="IsBandAllowed('Team')"
            [MaxBytes]="MaxBytes"
            [AgentRetrieval]="AgentRetrieval"
            [DefaultExpanded]="DisclosureDefaultExpanded"
          />
        </div>


      </div>
        <mj-dialog-actions>
          <button
            mjButton
            Variant="primary"
            Size="md"
            (click)="onSubmit()"
            [disabled]="!canSubmit || IsSubmitting"
          >
            @if (IsSubmitting) {
              <mj-loading Size="small" [ShowText]="false"></mj-loading> Saving...
            } @else {
              <i [class]="activeMode === 'upload' ? 'fa-solid fa-arrow-up-from-bracket' : 'fa-solid fa-link'"></i>
              {{ activeMode === 'upload' ? 'Upload file' : 'Link document' }}
            }
          </button>
          <button mjButton Variant="secondary" Size="md" (click)="onCancel()" [disabled]="IsSubmitting">
            Cancel
          </button>
        </mj-dialog-actions>
    </mj-dialog>
  `,
  styles: [COLLAB_TOKENS_CSS, `
    :host {
      display: contents;
    }
    .dialog {
      font-family: var(--mj-font-family);
      color: var(--mj-text-primary);
    }
    .d-sub {
      margin: 4px 0 0;
      font-size: 12.5px;
      color: var(--mj-text-muted);
      line-height: 1.4;
    }
    .d-body {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .form-row {
      display: flex;
      gap: 14px;
    }
    .form-group.half {
      flex: 1;
    }
    .f-label {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--mj-text-primary);
    }
    .mj-input {
      height: 36px;
      padding: 0 10px;
      border-radius: var(--mj-radius-md);
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      font-size: 13px;
      color: var(--mj-text-primary);
      box-sizing: border-box;
      outline: none;
    }
    .mj-input:focus {
      border-color: var(--mj-brand-primary);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--mj-brand-primary) 20%, transparent);
    }
    .url-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .url-icon {
      position: absolute;
      left: 10px;
      color: var(--mj-text-muted);
      font-size: 13px;
      pointer-events: none;
    }
    .url-field {
      padding-left: 32px;
      width: 100%;
    }
    .url-hint {
      font-size: 11.5px;
      color: var(--mj-text-muted);
    }
    .service-tag {
      color: var(--mj-brand-primary);
      font-weight: 600;
    }
    .dropzone {
      border: 2px dashed var(--mj-border-default);
      border-radius: var(--mj-radius-md);
      padding: 24px 16px;
      text-align: center;
      background: var(--mj-bg-surface-sunken);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      transition: border-color 0.15s, background-color 0.15s;
    }
    .dropzone:hover, .dropzone.dragover {
      border-color: var(--mj-brand-primary);
      background: color-mix(in srgb, var(--mj-brand-primary) 5%, transparent);
    }
    .file-error { color: var(--mj-status-error); font-size: 12px; margin-top: 6px; }
    .hidden-file-input {
      display: none;
    }
    .drop-icon {
      font-size: 28px;
      color: var(--mj-brand-primary);
      margin-bottom: 4px;
    }
    .drop-text {
      font-size: 13px;
      color: var(--mj-text-primary);
    }
    .drop-sub {
      font-size: 11.5px;
      color: var(--mj-text-muted);
    }
    .file-chosen-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      background: var(--mj-bg-surface-sunken);
      border: 1px solid var(--mj-border-default);
      border-radius: var(--mj-radius-md);
    }
    .file-details {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .file-name {
      font-size: 13px;
      font-weight: 600;
      color: var(--mj-text-primary);
    }
    .file-size {
      font-size: 11.5px;
      color: var(--mj-text-muted);
    }
    .band-options {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .band-option {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 6px;
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      cursor: pointer;
    }
    .band-option.selected {
      border-color: var(--mj-brand-primary);
      background: color-mix(in srgb, var(--mj-brand-primary) 5%, transparent);
    }
    .b-opt-content {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .b-opt-note {
      font-size: var(--mj-text-xs);
      color: var(--mj-text-muted);
    }
    .b-opt-sub {
      font-size: 11px;
      color: var(--mj-text-muted);
    }
    .ellipsis {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (max-width: 640px) {
      .form-row {
        flex-direction: column;
      }
      .form-group.half {
        width: 100%;
      }
    }
  `],
})
export class CollabUploadDialogComponent {
  @Input() SpaceName = '';
  @Input() SpaceId = '';
  @Input() ClientOrgName = '';
  @Input() IsSubmitting = false;
  @Input() AllowLinks = false;
  /** The largest file the server takes. A bigger one is refused here, before it is read. */
  @Input() MaxBytes = 10 * 1024 * 1024;
  /** The space's own folders, offered as suggestions. */
  @Input() FolderSuggestions: readonly string[] = [];
  /** Controls whether the space permits assistant retrieval for uploaded material. */
  @Input() AgentRetrieval = 'Included';
  /** Allows hosts/tests to start with the ingest disclosure panel expanded. */
  @Input() DisclosureDefaultExpanded = false;
  public fileError = '';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility

  /** The bands this seat may choose. The server refuses any other, so the dialog offers only these. */
  @Input() AllowedBands: readonly SpaceBand[] = ['Shared', 'Team'];

  /**
   * The band the dialog starts on: the space type's default for this seat. When it's null the seat wasn't resolved, nothing
   * is selected, and an upload with no choice made takes the space type's default on the server.
   */
  @Input() set StartBand(band: SpaceBand | null) {
    this.selectedBand = band;
  }

  public IsBandAllowed(band: SpaceBand): boolean {
    return this.AllowedBands.includes(band);
  }

  @Output() CancelRequested = new EventEmitter<void>();
  @Output() SubmitRequested = new EventEmitter<CollabUploadSubmitPayload>();

  public activeMode: 'upload' | 'link' = 'upload';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  /** The two ways to add a document, as the dialog's tabs. */
  public readonly modeTabs: TabConfig[] = [  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    { key: 'upload', label: 'Upload file', icon: 'fa-solid fa-arrow-up-from-bracket' },
    { key: 'link', label: 'Link cloud doc', icon: 'fa-solid fa-link' },
  ];
  public selectedFile: File | null = null;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public linkUrl = '';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public docTitle = '';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public docFolder = 'General';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public selectedBand: SpaceBand | null = null;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public detectedKind: FileKind = 'doc';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public detectedService: { label: string; icon: string } | null = null;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public isDragging = false;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility

  public setMode(mode: 'upload' | 'link'): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.activeMode = mode;
    this.updateDetection();
  }

  /** Closing is refused while the upload is saving, from the close button and the backdrop as well as Escape. */
  public onCancel(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (this.IsSubmitting) return;
    this.CancelRequested.emit();
  }

  public onDragOver(event: DragEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event.preventDefault();
    this.isDragging = true;
  }

  public onDragLeave(event: DragEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event.preventDefault();
    this.isDragging = false;
  }

  public onFileDrop(event: DragEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event.preventDefault();
    this.isDragging = false;
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.handleFile(event.dataTransfer.files[0]);
    }
  }

  public onFileSelected(event: Event): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleFile(input.files[0]);
    }
  }

  public clearFile(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.selectedFile = null;
    this.detectedKind = 'doc';
  }

  private handleFile(file: File): void {
    if (file.size > this.MaxBytes) {
      this.fileError = `That file is ${this.formatBytes(file.size)}. Files can be up to ${this.formatBytes(this.MaxBytes)}.`;
      return;
    }
    this.fileError = '';
    this.selectedFile = file;
    if (!this.docTitle) {
      // Strip extension for title
      this.docTitle = file.name.replace(/\.[^/.]+$/, '');
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (['doc', 'docx'].includes(ext)) this.detectedKind = 'doc';
    else if (['xls', 'xlsx', 'csv'].includes(ext)) this.detectedKind = 'xls';
    else if (['ppt', 'pptx'].includes(ext)) this.detectedKind = 'ppt';
    else if (['pdf'].includes(ext)) this.detectedKind = 'pdf';
    else if (['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp'].includes(ext)) this.detectedKind = 'img';
    else if (['zip', 'tar', 'gz'].includes(ext)) this.detectedKind = 'zip';
    else this.detectedKind = 'doc';
  }

  public onUrlChange(url: string): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.updateDetection();
    if (!this.docTitle && url) {
      try {
        const parsed = new URL(url);
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts.length > 0) {
          const last = decodeURIComponent(parts[parts.length - 1]).replace(/[-_]/g, ' ');
          if (last.length > 2 && last.length < 50) {
            this.docTitle = last.charAt(0).toUpperCase() + last.slice(1);
          }
        }
      } catch {
        // Not yet a valid URL, ignore
      }
    }
  }

  private updateDetection(): void {
    const url = this.linkUrl.toLowerCase();
    if (!url) {
      this.detectedService = null;
      this.detectedKind = 'doc';
      return;
    }
    if (url.includes('docs.google.com/document')) {
      this.detectedService = { label: 'Google Docs', icon: 'fa-solid fa-file-lines' };
      this.detectedKind = 'doc';
    } else if (url.includes('docs.google.com/spreadsheets')) {
      this.detectedService = { label: 'Google Sheets', icon: 'fa-solid fa-file-excel' };
      this.detectedKind = 'xls';
    } else if (url.includes('docs.google.com/presentation')) {
      this.detectedService = { label: 'Google Slides', icon: 'fa-solid fa-file-powerpoint' };
      this.detectedKind = 'ppt';
    } else if (url.includes('sharepoint.com') || url.includes('onedrive') || url.includes('office.com')) {
      this.detectedService = { label: 'Microsoft 365', icon: 'fa-brands fa-microsoft' };
      if (url.includes('.xlsx') || url.includes('sourcedoc=') && url.includes('excel')) {
        this.detectedKind = 'xls';
      } else if (url.includes('.pptx') || url.includes('powerpoint')) {
        this.detectedKind = 'ppt';
      } else {
        this.detectedKind = 'doc';
      }
    } else {
      this.detectedService = { label: 'Web Link', icon: 'fa-solid fa-link' };
      this.detectedKind = 'doc';
    }
  }

  public get canSubmit(): boolean {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (!this.docTitle.trim()) return false;
    if (this.activeMode === 'upload') {
      return !!this.selectedFile;
    } else {
      return !!this.linkUrl.trim() && this.linkUrl.startsWith('http');
    }
  }

  public onSubmit(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (!this.canSubmit || this.IsSubmitting) return;

    const payload: CollabUploadSubmitPayload = {
      mode: this.activeMode,
      title: this.docTitle.trim(),
      band: this.selectedBand,
      folder: this.docFolder.trim() || 'General',
      kind: this.detectedKind,
      fileName: this.selectedFile ? this.fileNameFromTitle(this.selectedFile.name) : undefined,
      fileSize: this.selectedFile?.size,
      // The browser leaves `type` empty for a kind it doesn't know (a .docx with no Office installed); the extension then decides
      fileType: this.selectedFile ? mimeTypeForFileName(this.selectedFile.name, this.selectedFile.type) : undefined,
      file: this.selectedFile || undefined,
      url: this.activeMode === 'link' ? this.linkUrl.trim() : undefined,
    };

    this.SubmitRequested.emit(payload);
  }

  /** The stored file takes the name typed here, keeping the original's extension. */
  private fileNameFromTitle(original: string): string {
    const extension = /\.[^/.]+$/.exec(original)?.[0] ?? '';
    const title = this.docTitle.trim();
    return title.toLowerCase().endsWith(extension.toLowerCase()) ? title : `${title}${extension}`;
  }

  public formatBytes(bytes: number): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
