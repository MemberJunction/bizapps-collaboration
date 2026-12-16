import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';

/** How many client names the warning lists before it says "and N more". */
const NAMES_SHOWN = 3;

/**
 * The second look before a file goes to the client: who can open it as soon as it lands. Keep Team only is the primary
 * choice. Emits `KeepTeamChosen`, `ShareConfirmed` or `Cancelled`; the owner acts and stops rendering it.
 */
@Component({
  selector: 'mjc-file-confirm-external-dialog',
  standalone: true,
  imports: [CollabDialogComponent, CollabIconComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" [Title]="dialogTitle" (Closed)="Cancelled.emit()" (Submitted)="ShareConfirmed.emit()" data-testid="file-confirm-external-dialog">
      <ng-container ngProjectAs="[dlgMark]"><mjc-icon Name="warn" /></ng-container>
      <p>You are posting <strong>{{ ItemName }}</strong> to an external audience.</p>
      <ul style="list-style:disc;padding-left:var(--mj-space-5);line-height:1.65" class="secondary">
        <li><strong>{{ ClientPeopleNames.length }} {{ ClientOrgName }} people</strong> can open it as soon as it uploads{{ namesText }}.</li>
        <li>Space Assistant can quote it in answers to {{ ClientOrgName }}.</li>
      </ul>
      <p class="t-sm muted">Not sure? Keep it Team only. You can share it later, and the Share check will look for anything sensitive first.</p>
      <ng-container ngProjectAs="[dlgFoot]">
        <button type="button" class="btn primary sm" data-act="ext-team" autofocus (click)="KeepTeamChosen.emit()" data-testid="file-confirm-external-team"><mjc-icon Name="lock" /><span>Keep Team only</span></button>
        <button type="submit" class="btn shared-cta sm" data-testid="file-confirm-external-share"><mjc-icon Name="eye" /><span>Share with {{ ClientOrgName }}</span></button>
        <button type="button" class="btn sm" style="margin-left:auto" data-act="dlg-close" (click)="dlg.Close()">Cancel</button>
      </ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabFileConfirmExternalDialogComponent {
  @Input() public ItemName = '';
  @Input() public ClientOrgName = '';
  /** The firm's name, as the design asks "Share outside Meridian?". */
  @Input() public TeamOrgName = '';
  /** The client's people who could open the file. */
  @Input() public ClientPeopleNames: readonly string[] = [];

  @Output() public KeepTeamChosen = new EventEmitter<void>();
  @Output() public ShareConfirmed = new EventEmitter<void>();
  @Output() public Cancelled = new EventEmitter<void>();

  public get dialogTitle(): string {
    const team = this.TeamOrgName.trim();
    return team ? `Share outside ${team}?` : 'Share outside the team?';
  }

  /** ": Ana, Bo, Cy, and 2 more", or nothing when no names are known. */
  public get namesText(): string {
    const names = this.ClientPeopleNames;
    if (names.length === 0) return '';
    const more = names.length > NAMES_SHOWN ? `, and ${names.length - NAMES_SHOWN} more` : '';
    return `: ${names.slice(0, NAMES_SHOWN).join(', ')}${more}`;
  }
}
