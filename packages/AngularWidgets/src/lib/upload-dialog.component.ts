import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { mimeTypeForFileName } from '@mj-biz-apps/collaboration-core';
import { CollabDialogComponent } from './dialog.component';
import { CollabFileConfirmExternalDialogComponent } from './file-confirm-external-dialog.component';
import { CollabIconComponent } from './icon.component';
import type { FileKind, SpaceBand } from './types';

export interface CollabUploadSubmitPayload {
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

/** Where a file lands when the space has no folders yet. */
const DEFAULT_FOLDER = 'General';

/**
 * Adding a file to a space: the file, its name, its folder and, for a seat that may choose, who can see it. Sharing it with
 * the client straight away asks once more first. Emits `SubmitRequested` with the file; the owner uploads it and stops
 * rendering the dialog.
 */
@Component({
  selector: 'mjc-upload-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent, CollabFileConfirmExternalDialogComponent, CollabIconComponent],
  template: `
    @if (!confirmingExternal) {
      <mjc-dlg #dlg Mode="modal" [Title]="'Add file to ' + SpaceName" [Locked]="IsSubmitting" (Closed)="onCancel()" (Submitted)="onSubmit()" data-testid="upload-dialog">
        <div class="form-field">
          <label for="up-file">File</label>
          <input class="input" id="up-file" type="file" [required]="!selectedFile" autofocus (change)="onFileSelected($event)" data-testid="upload-file-input">
          <span class="t-xs muted">PDF, DOCX, XLSX, PPTX, PNG, or JPG up to {{ formatBytes(MaxBytes) }}.</span>
          @if (fileError) {
            <div class="aud-note ext" role="alert" data-testid="upload-file-error"><mjc-icon Name="warn" /><span>{{ fileError }}</span></div>
          }
        </div>
        <div class="form-field"><label for="up-t">File name</label><input class="input" id="up-t" required [value]="docTitle" (input)="onTitleInput($event)" data-testid="upload-title-input"></div>
        <div class="form-field"><label for="up-f">Folder</label><select class="select" id="up-f" (change)="onFolderChange($event)" data-testid="upload-folder-select">@for (f of folderOptions; track f) {<option [value]="f" [selected]="f === docFolder">{{ f }}</option>}</select></div>
        @if (showBandChoice) {
          <div class="col" style="gap:var(--mj-space-1-5)" data-testid="upload-band-choice"><span class="fw6 t-sm">Who can see this?</span>
            <label class="row t-sm" style="cursor:pointer"><input type="radio" name="up-b" value="Team" [checked]="selectedBand === 'Team'" (change)="selectedBand = 'Team'"> {{ teamOnlyLabel }}. You can share it later.</label>
            <label class="row t-sm" style="cursor:pointer"><input type="radio" name="up-b" value="Shared" [checked]="selectedBand === 'Shared'" (change)="selectedBand = 'Shared'"> Everyone in {{ SpaceName }}, including {{ ClientOrgName }}</label></div>
        } @else {
          <p class="t-sm muted" data-testid="upload-band-note">Everyone in {{ SpaceName }} will be able to open this file.</p>
        }
        <p class="t-xs muted row" data-testid="upload-assistant-note"><mjc-icon Name="spark" /><span>{{ assistantNote }}</span></p>
        <ng-container ngProjectAs="[dlgFoot]">
          <button type="submit" class="btn primary sm" [disabled]="IsSubmitting" [attr.aria-busy]="IsSubmitting" data-testid="upload-submit">Upload</button>
          <button type="button" class="btn sm" data-act="dlg-close" [disabled]="IsSubmitting" (click)="dlg.Close()">Cancel</button>
        </ng-container>
      </mjc-dlg>
    } @else {
      <mjc-file-confirm-external-dialog
        [ItemName]="docTitle"
        [ClientOrgName]="ClientOrgName"
        [TeamOrgName]="TeamOrgName"
        [ClientPeopleNames]="ClientPeopleNames"
        (KeepTeamChosen)="emitUpload('Team')"
        (ShareConfirmed)="emitUpload('Shared')"
        (Cancelled)="onCancel()"
      />
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabUploadDialogComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() SpaceName = '';
  @Input() SpaceId = '';
  @Input() ClientOrgName = '';
  @Input() IsSubmitting = false;
  /** Kept for hosts that set it; the dialog adds files only. */
  @Input() AllowLinks = false;
  /** The largest file the server takes. A bigger one is refused here, before it is read. */
  @Input() MaxBytes = 10 * 1024 * 1024;
  /** The space's own folders, offered in the Folder list. */
  @Input() FolderSuggestions: readonly string[] = [];
  /** Whether the space lets the Assistant use its files: `ExcludedEntirely` means it does not. */
  @Input() AgentRetrieval = 'Included';
  /** Kept for hosts that set it; the dialog states the Assistant's use in one line. */
  @Input() DisclosureDefaultExpanded = false;
  /** The firm's name, as the design says "Meridian team only". */
  @Input() TeamOrgName = '';
  /** The client's people, named in the second look before a file is shared with them. */
  @Input() ClientPeopleNames: readonly string[] = [];
  /** The folder the person is looking at; the dialog starts on it. */
  @Input() set StartFolder(folder: string) {
    this.docFolder = folder.trim() || DEFAULT_FOLDER;
  }
  public fileError = '';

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

  public activeMode: 'upload' | 'link' = 'upload';
  public selectedFile: File | null = null;
  public docTitle = '';
  public docFolder = DEFAULT_FOLDER;
  public selectedBand: SpaceBand | null = null;
  public detectedKind: FileKind = 'doc';
  /** True while the second look before sharing with the client is open. */
  public confirmingExternal = false;

  /** A seat that may post to either band, in a space with a client, chooses; anyone else posts where everyone can see. */
  public get showBandChoice(): boolean {
    return this.IsBandAllowed('Shared') && this.IsBandAllowed('Team') && this.ClientOrgName.trim() !== '';
  }

  public get teamOnlyLabel(): string {
    const team = this.TeamOrgName.trim();
    return team ? `${team} team only` : 'Team only';
  }

  public get assistantNote(): string {
    return this.AgentRetrieval === 'ExcludedEntirely'
      ? 'Assistant is off in this space.'
      : 'The Space Assistant uses this file only in answers to people who can see it.';
  }

  public get folderOptions(): string[] {
    return [...new Set([...this.FolderSuggestions, this.docFolder])].sort((a, b) => a.localeCompare(b));
  }

  /** The dialog closes on its own (Escape, the close button, Cancel); the owner is told. An upload already sent carries on. */
  public onCancel(): void {
    if (this.IsSubmitting) return;
    this.confirmingExternal = false;
    this.CancelRequested.emit();
  }

  public onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.handleFile(file);
  }

  public onTitleInput(event: Event): void {
    this.docTitle = (event.target as HTMLInputElement).value;
  }

  public onFolderChange(event: Event): void {
    this.docFolder = (event.target as HTMLSelectElement).value;
  }

  public clearFile(): void {
    this.selectedFile = null;
    this.detectedKind = 'doc';
    this.fileError = '';
    this.cdr.markForCheck();
  }

  private handleFile(file: File): void {
    if (file.size > this.MaxBytes) {
      this.selectedFile = null;
      this.fileError = `That file is ${this.formatBytes(file.size)}. Files can be up to ${this.formatBytes(this.MaxBytes)}.`;
      this.cdr.markForCheck();
      return;
    }
    this.fileError = '';
    this.selectedFile = file;
    if (!this.docTitle) this.docTitle = file.name;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (['doc', 'docx'].includes(ext)) this.detectedKind = 'doc';
    else if (['xls', 'xlsx', 'csv'].includes(ext)) this.detectedKind = 'xls';
    else if (['ppt', 'pptx'].includes(ext)) this.detectedKind = 'ppt';
    else if (['pdf'].includes(ext)) this.detectedKind = 'pdf';
    else if (['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp'].includes(ext)) this.detectedKind = 'img';
    else if (['zip', 'tar', 'gz'].includes(ext)) this.detectedKind = 'zip';
    else this.detectedKind = 'doc';
    this.cdr.markForCheck();
  }

  public get canSubmit(): boolean {
    return !!this.docTitle.trim() && !!this.selectedFile;
  }

  /** Upload: straight away, or, when the file would go to the client, after the second look. */
  public onSubmit(): void {
    if (!this.canSubmit || this.IsSubmitting) return;
    if (this.showBandChoice && this.selectedBand === 'Shared') {
      this.confirmingExternal = true;
      this.cdr.markForCheck();
      return;
    }
    this.emitUpload(this.selectedBand);
  }

  public emitUpload(band: SpaceBand | null): void {
    if (!this.selectedFile || this.IsSubmitting) return;
    this.confirmingExternal = false;
    this.selectedBand = band;
    this.SubmitRequested.emit({
      mode: 'upload',
      title: this.docTitle.trim(),
      band,
      folder: this.docFolder.trim() || DEFAULT_FOLDER,
      kind: this.detectedKind,
      fileName: this.fileNameFromTitle(this.selectedFile.name),
      fileSize: this.selectedFile.size,
      // The browser leaves `type` empty for a kind it doesn't know (a .docx with no Office installed); the extension then decides
      fileType: mimeTypeForFileName(this.selectedFile.name, this.selectedFile.type),
      file: this.selectedFile,
    });
    this.cdr.markForCheck();
  }

  /** The stored file takes the name typed here, keeping the original's extension. */
  private fileNameFromTitle(original: string): string {
    const extension = /\.[^/.]+$/.exec(original)?.[0] ?? '';
    const title = this.docTitle.trim();
    return title.toLowerCase().endsWith(extension.toLowerCase()) ? title : `${title}${extension}`;
  }

  public formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
