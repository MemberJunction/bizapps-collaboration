import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { UUIDsEqual } from '@memberjunction/global';
import type { SpaceBand, SpaceMemberModel } from './types';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { PeopleInitialsOf, PeopleTintOf, PeopleTitleOf, type CollabPeoplePersonDetail } from './space-people.component';

/**
 * The people drawer behind the people pill: everyone with access to the space, or, on a Team conversation in a space
 * with outside people, only the firm's staff who can read it.
 */
@Component({
  selector: 'mjc-people-who-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent, CollabIconComponent],
  template: `
    <mjc-dlg #dlg Mode="drawer" [Title]="Title" (Closed)="Closed.emit()">
      <p class="t-sm muted" data-testid="who-scope">@if (TeamThread) { {{ FirmName }} staff only. {{ ClientOrgName }} cannot read this conversation.} @else {Everyone with access to {{ SpaceName }}.}</p>
      <ul class="card list" style="box-shadow:none" data-testid="who-list">
        @if (ShowAssistant) {<li data-testid="who-assistant"><span class="row-main"><span class="ai-av sm"><mjc-icon Name="spark" /></span><span class="grow"><span class="fw6 t-sm" style="display:block">Space Assistant</span><span class="t-xs muted">Answers when mentioned (&#64;Assistant), respecting band boundaries.</span></span></span></li>}
        @for (p of People; track p.id) {<li [attr.data-testid]="'who-' + p.id"><span class="row-main"><span class="av {{ TintOf(p) }} sm" [class.ext]="p.band === 'Shared' && CanSeeTeamSide" aria-hidden="true">{{ InitialsFor(p) }}</span><span class="grow"><span class="fw6 t-sm" style="display:block">{{ p.name }}</span><span class="t-xs muted">{{ RoleLineOf(p) }}</span></span></span>@if (!IsMe(p) && CanMessage && p.canContribute !== false) {<button type="button" class="btn ghost sm" [attr.aria-label]="'Message ' + p.name" [attr.data-testid]="'who-message-' + p.id" (click)="MessageRequested.emit(p)"><mjc-icon Name="chat" /><span>Message</span></button>}</li>}
      </ul>
      <ng-container ngProjectAs="[dlgFoot]"><button type="button" class="btn primary sm" data-testid="who-open-people" (click)="OnOpenPeople()">Open full People tab</button><button type="button" class="btn sm" style="margin-left:auto" (click)="dlg.Close()">Close</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabPeopleWhoDrawerComponent {
  @Input() Members: ReadonlyArray<SpaceMemberModel> = [];
  @Input() SpaceName = '';
  /** The viewer is firm staff (sees the Team band). */
  @Input() CanSeeTeamSide = false;
  /** The conversation open in Chat, when the pill was pressed there. */
  @Input() ConversationTitle = '';
  /** That conversation's band: a Team conversation narrows the list to staff. */
  @Input() ConversationBand: SpaceBand | '' = '';
  /** The space has its Assistant. */
  @Input() ShowAssistant = false;
  /** The viewer may start a direct message. */
  @Input() CanMessage = false;
  @Input() CurrentUserId = '';
  @Input() FirmName = '';
  @Input() ClientOrgName = '';
  @Input() PersonDetails: ReadonlyArray<CollabPeoplePersonDetail> = [];

  @Output() Closed = new EventEmitter<void>();
  /** Message on a row: open (or start) a direct message with that person. */
  @Output() MessageRequested = new EventEmitter<SpaceMemberModel>();
  /** Open full People tab. The drawer closes itself. */
  @Output() OpenPeopleRequested = new EventEmitter<void>();

  @ViewChild(CollabDialogComponent) private dialog?: CollabDialogComponent;

  private get active(): SpaceMemberModel[] {
    return this.Members.filter((m) => m.status === 'Active');
  }

  /** Staff only, on a Team conversation in a space that has outside people. */
  public get TeamThread(): boolean {
    return this.CanSeeTeamSide && this.ConversationBand === 'Team' && this.active.some((m) => m.band === 'Shared');
  }

  public get People(): SpaceMemberModel[] {
    const staff = this.active.filter((m) => m.band === 'Team');
    return this.TeamThread ? staff : [...staff, ...this.active.filter((m) => m.band === 'Shared')];
  }

  public get Title(): string {
    const n = this.People.length;
    return this.TeamThread ? `Who is in ${this.ConversationTitle} (${n})` : `People in ${this.SpaceName} (${n})`;
  }

  public TintOf(m: SpaceMemberModel): string {
    return PeopleTintOf(m);
  }

  public InitialsFor(m: SpaceMemberModel): string {
    return PeopleInitialsOf(m);
  }

  /** "Job title · Role", or the role alone. */
  public RoleLineOf(m: SpaceMemberModel): string {
    return [PeopleTitleOf(this.PersonDetails, m), m.roleName].filter(Boolean).join(' · ');
  }

  public IsMe(m: SpaceMemberModel): boolean {
    return !!this.CurrentUserId && UUIDsEqual(m.userId, this.CurrentUserId);
  }

  public OnOpenPeople(): void {
    this.OpenPeopleRequested.emit();
    this.dialog?.Close();
  }
}
