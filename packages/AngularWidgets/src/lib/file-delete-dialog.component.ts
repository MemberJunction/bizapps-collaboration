import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CollabDialogComponent } from './dialog.component';
import type { SpaceBand } from './types';

/**
 * The decision to delete a file, with what it takes away. Render it while the decision is open; it emits `Confirmed` from
 * Delete file and `Cancelled` when dismissed. The owner deletes, stops rendering it, and offers Undo.
 */
@Component({
  selector: 'mjc-file-delete-dialog',
  standalone: true,
  imports: [CollabDialogComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" Title="Delete this file?" (Closed)="Cancelled.emit()" (Submitted)="Confirmed.emit()" data-testid="file-delete-dialog">
      <p><strong>{{ ItemName }}</strong>{{ VersionCount > 1 ? ' and all ' + VersionCount + ' of its versions' : '' }} will be removed from {{ SpaceName }}.</p>
      <ul style="list-style:disc;padding-left:var(--mj-space-5);line-height:1.65" class="secondary">
        <li data-testid="file-delete-access">{{ accessLine }}</li>
        <li>Space Assistant stops citing it.</li>
        <li>Tasks and conversations that link to it will show the link as removed.</li>
      </ul>
      <ng-container ngProjectAs="[dlgFoot]">
        <button type="submit" class="btn danger sm" data-testid="file-delete-confirm">Delete file</button>
        <button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="dlg.Close()">Cancel</button>
      </ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabFileDeleteDialogComponent {
  @Input() public ItemName = '';
  @Input() public SpaceName = '';
  /** How many versions go with it. */
  @Input() public VersionCount = 1;
  @Input() public Band: SpaceBand = 'Team';
  /** The firm's people in the space. */
  @Input() public TeamCount = 0;
  /** The client's people in the space. */
  @Input() public ClientCount = 0;
  @Input() public ClientOrgName = '';
  /** The firm's name, as the design says "Meridian people". */
  @Input() public TeamOrgName = '';

  @Output() public Confirmed = new EventEmitter<void>();
  @Output() public Cancelled = new EventEmitter<void>();

  public get accessLine(): string {
    const outside = this.Band === 'Shared' ? this.ClientCount : 0;
    if (outside) return `${this.TeamCount + outside} people lose access, including ${outside} at ${this.ClientOrgName}.`;
    const team = this.TeamOrgName.trim();
    return `${this.TeamCount} ${team ? team + ' ' : ''}people lose access.`;
  }
}
