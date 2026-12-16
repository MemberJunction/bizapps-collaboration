import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import type { SpaceBand } from './types';

/** A new version chosen for a file: the file itself and the optional note for its history. */
export interface CollabFileNewVersionSubmit {
  File: File;
  Note: string;
}

/**
 * Uploading a new version of a file: it stays one row in Files and keeps its audience. Render it while open; it emits
 * `Submitted` with the chosen file and note, and `Cancelled` when dismissed. The owner uploads and stops rendering it.
 */
@Component({
  selector: 'mjc-file-new-version-dialog',
  standalone: true,
  imports: [CollabDialogComponent, CollabIconComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" [Locked]="IsSubmitting" [Title]="'Upload version ' + NextVersion" (Closed)="Cancelled.emit()" (Submitted)="onSubmit()" data-testid="file-new-version-dialog">
      <p class="t-sm secondary"><strong>{{ ItemName }}</strong> stays one row in Files. Version {{ NextVersion }} becomes the current one, and the earlier {{ NextVersion - 1 === 1 ? 'version stays' : (NextVersion - 1) + ' versions stay' }} in its history.</p>
      <div class="form-field"><label for="nv-f">File</label><input class="input" id="nv-f" type="file" required (change)="onFileChosen($event)" data-testid="file-new-version-file"></div>
      <div class="form-field"><label for="nv-n">What changed (optional)</label><input class="input" id="nv-n" placeholder="e.g., Updated slide 9 with the July holding rate" [value]="note" (input)="onNoteInput($event)" data-testid="file-new-version-note"></div>
      <p class="t-xs muted row">@if (Band === 'Team') {<mjc-icon Name="lock" />} @else {<mjc-icon Name="eye" />}<span>Keeps the same audience: {{ audienceLabel }}.</span></p>
      <ng-container ngProjectAs="[dlgFoot]">
        <button type="submit" class="btn primary sm" [disabled]="IsSubmitting" data-testid="file-new-version-submit">Upload version {{ NextVersion }}</button>
        <button type="button" class="btn sm" data-act="dlg-close" [disabled]="IsSubmitting" (click)="dlg.Close()">Cancel</button>
      </ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabFileNewVersionDialogComponent {
  @Input() public ItemName = '';
  /** The number the new version takes: the latest plus one. */
  @Input() public NextVersion = 2;
  @Input() public Band: SpaceBand = 'Team';
  @Input() public SpaceName = '';
  /** The firm's name, as the design says "Meridian team only". */
  @Input() public TeamOrgName = '';
  @Input() public IsSubmitting = false;

  @Output() public Submitted = new EventEmitter<CollabFileNewVersionSubmit>();
  @Output() public Cancelled = new EventEmitter<void>();

  public note = '';
  private file: File | null = null;

  public get audienceLabel(): string {
    if (this.Band === 'Team') {
      const team = this.TeamOrgName.trim();
      return team ? `${team} team only` : 'team only';
    }
    return `everyone in ${this.SpaceName}`;
  }

  public onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.file = input.files?.[0] ?? null;
  }

  public onNoteInput(event: Event): void {
    this.note = (event.target as HTMLInputElement).value;
  }

  public onSubmit(): void {
    if (!this.file || this.IsSubmitting) return;
    this.Submitted.emit({ File: this.file, Note: this.note.trim() });
  }
}
