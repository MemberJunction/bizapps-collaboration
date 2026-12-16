import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CollabDialogComponent } from './dialog.component';

/**
 * The decision to stop sharing a file: it moves from Shared back to Team only. Render it while the decision is open; it emits
 * `Confirmed` from Unshare and `Cancelled` when dismissed. The owner does the unshare and stops rendering it.
 */
@Component({
  selector: 'mjc-file-unshare-dialog',
  standalone: true,
  imports: [CollabDialogComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" [Title]="dialogTitle" (Closed)="Cancelled.emit()" (Submitted)="Confirmed.emit()" data-testid="file-unshare-dialog">
      <p><strong>{{ ItemName }}</strong> moves from Shared back to Team only.</p>
      <ul style="list-style:disc;padding-left:var(--mj-space-5);line-height:1.65" class="secondary">
        <li><strong>{{ ClientCount }} {{ ClientOrgName }} people</strong> lose access right away.</li>
        <li>Anyone who already opened or downloaded it may still have a copy.</li>
        <li>Space Assistant stops citing it in shared conversations, and its earlier citations of this file are removed.</li>
      </ul>
      <ng-container ngProjectAs="[dlgFoot]">
        <button type="submit" class="btn primary sm" data-testid="file-unshare-confirm">Unshare</button>
        <button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="dlg.Close()">Cancel</button>
      </ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabFileUnshareDialogComponent {
  @Input() public ItemName = '';
  /** The client organisation the file is shared with. */
  @Input() public ClientOrgName = '';
  /** How many of the client's people lose access. */
  @Input() public ClientCount = 0;

  @Output() public Confirmed = new EventEmitter<void>();
  @Output() public Cancelled = new EventEmitter<void>();

  public get dialogTitle(): string {
    const client = this.ClientOrgName.trim();
    return client ? `Stop sharing with ${client}?` : 'Stop sharing?';
  }
}
