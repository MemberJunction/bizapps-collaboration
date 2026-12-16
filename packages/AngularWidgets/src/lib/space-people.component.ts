import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LogError } from '@memberjunction/core';
import { UUIDsEqual } from '@memberjunction/global';
import type { SpaceMemberModel } from './types';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { CollabToastService } from './toast';
import { AvatarTintOf, InitialsOf } from './ui-helpers';
import { CollabPeopleEmailDialogComponent } from './people-email-dialog.component';
import { CollabPeopleGroupDialogComponent } from './people-group-dialog.component';

const DEFAULT_ROLE_FILTER_NAMES: readonly string[] = ['Owner', 'Admin', 'Contributor', 'Viewer'];

/** What the People tab knows about a person beyond their seat: their job title and the key roles they hold in this space. */
export interface CollabPeoplePersonDetail {
  userId: string;
  /** Job title, shown under the name ("Engagement lead"). */
  title?: string;
  /** Key roles in this space ("Account Director"), shown as chips beside the name. */
  keyRoles?: readonly string[];
}

/** A sub-team: a named mailing group of people in the space. It does not change what anyone can see. */
export interface CollabPeopleSubTeam {
  id: string;
  name: string;
  memberUserIds: readonly string[];
}

/** A sub-team to create (`id` null) or update. */
export interface CollabPeopleSubTeamSave {
  id: string | null;
  name: string;
  memberUserIds: string[];
}

/** An existing MJ user that staff can seat directly in the space without sending a magic link. */
export interface CollabDirectoryUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  personId?: string;
}

/** One section of the left column: a team list, or the sealed-space card. */
interface PeopleBlock {
  key: 'staff' | 'out';
  sealed: boolean;
  title: string;
  sub: string;
  members: SpaceMemberModel[];
  ext: boolean;
  canEdit: boolean;
  testId: string;
}

/** The avatar tint for a person: the host's own when it has one, otherwise a stable one from their id. */
export function PeopleTintOf(m: SpaceMemberModel): string {
  return m.colorClass || AvatarTintOf(m.userId || m.id);
}

/** The avatar initials for a person. */
export function PeopleInitialsOf(m: SpaceMemberModel): string {
  return m.initials || InitialsOf(m.name);
}

/** The person's job title, when the host knows it. */
export function PeopleTitleOf(details: ReadonlyArray<CollabPeoplePersonDetail>, m: SpaceMemberModel): string {
  return details.find((d) => !!d.userId && UUIDsEqual(d.userId, m.userId))?.title?.trim() ?? '';
}

/** Contact privacy: an email shows only when the person shares it. */
export function PeopleSharesEmail(m: SpaceMemberModel): boolean {
  return !m.hideContactEmail && !!m.email?.trim();
}

/** Contact privacy: a phone number shows only when the person shares it. */
export function PeopleSharesPhone(m: SpaceMemberModel): boolean {
  return !m.hideContactPhone && !!m.phone?.trim();
}

@Component({
  selector: 'mjc-space-people',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CollabDialogComponent, CollabIconComponent, CollabPeopleEmailDialogComponent, CollabPeopleGroupDialogComponent],
  template: `
    <main class="main-pane" data-testid="space-people-pane"><div class="container">
      <div class="toolbar"><div class="toolbar-l">
        <input class="input" id="people-q" style="min-width:220px" placeholder="Search by name or title…" aria-label="Search by name or title" data-testid="people-search-input" [(ngModel)]="SearchQuery">
        <select class="select" id="people-role" aria-label="Role" data-testid="people-role-filter" [(ngModel)]="roleFilter"><option value="">Any role</option>@for (role of RoleFilterOptions; track role) {<option [value]="role">{{ role }}</option>}</select>
        </div><div class="toolbar-r">@if (CanSeeTeamSide && !IsPreview && !IsReadOnly) {<button type="button" class="btn sm" data-testid="people-email-team" (click)="OpenEmail('all')"><mjc-icon Name="mail" /><span>Email team</span></button>}<div class="counts" role="group" aria-label="People in this space" data-testid="people-counts-pill"><span><strong>{{ TotalMembers }}</strong> {{ TotalMembers === 1 ? 'person' : 'people' }}</span>@if (OutsideCount > 0) {<span><strong>{{ TeamCount }}</strong> {{ FirmLabel }}</span><span><strong>{{ OutsideCount }}</strong> {{ ClientLabel }}</span>}</div>
      </div></div>

      <div class="cols">
        <div data-testid="people-lists-col">
          @for (b of Blocks; track b.key) {
            @if (b.sealed) {
              <section class="card pad" data-testid="people-sealed-card"><p class="fw6">Sealed space</p><p class="t-sm muted" style="margin-top:var(--mj-space-1)">Nobody from {{ ClientOrgName || 'outside' }} has a seat here.</p></section>
            } @else {
              <section [attr.data-testid]="b.testId"><div class="sec-head"><h2 class="sec-title">{{ b.title }} ({{ b.members.length }})</h2>@if (b.sub) {<span class="t-sm muted">{{ b.sub }}</span>}</div>
                @if (b.members.length) {
                  <ul class="card list">
                    @for (m of b.members; track m.id) {
                      <li [attr.data-testid]="'member-row-' + m.id">
                        <span class="row-main"><span class="av {{ TintOf(m) }} md" [class.ext]="b.ext && CanSeeTeamSide" aria-hidden="true">{{ InitialsFor(m) }}</span><span class="grow"><span class="row-title" style="display:block">{{ m.name }}@for (label of KeyRolesOf(m); track label) {&ngsp;<span class="chip brand" style="vertical-align:2px">{{ label }}</span>}</span><span class="t-sm muted" style="display:block">{{ SubLineOf(m) }}</span><span class="t-sm contact">@if (SharesEmail(m)) {<a [href]="'mailto:' + m.email" [attr.aria-label]="'Email ' + m.name + ' at ' + m.email" [attr.data-testid]="'member-email-' + m.id" (click)="OnContactClick(m, 'email', m.email)"><mjc-icon Name="mail" /><span class="c-full">{{ m.email }}</span><span class="c-short" aria-hidden="true">Email</span></a>}@if (SharesPhone(m)) {<a [href]="'tel:' + m.phone" [attr.aria-label]="'Call ' + m.name + ' at ' + m.phone" [attr.data-testid]="'member-phone-' + m.id" (click)="OnContactClick(m, 'phone', m.phone || '')"><mjc-icon Name="phone" /><span class="c-full">{{ m.phone }}</span><span class="c-short" aria-hidden="true">Call</span></a>}@if (!SharesEmail(m) && !SharesPhone(m)) {<span class="muted" [attr.data-testid]="'member-contact-hidden-' + m.id">Contact details not shared</span>}@if (!IsMe(m) && CanMessage && !IsReadOnly && !IsPreview) {<button type="button" class="link-btn" [attr.data-testid]="'member-message-' + m.id" (click)="MessageRequested.emit(m)">Message</button>}@if (IsMe(m) && !IsPreview && ShowUserProfileLink) {<button type="button" class="link-btn" data-testid="people-edit-details" (click)="ProfileRequested.emit()">Edit your details</button>}</span></span>@if (!ShowsRoleSelect(b, m)) {<span class="chip">{{ m.roleName || 'Member' }}</span>}</span>
                        @if (CanEditRow(b, m)) {<span class="row-side">
                          @if (ShowsRoleSelect(b, m)) {<select class="select" data-role style="height:30px;font-size:var(--mj-text-xs)" [attr.aria-label]="'Role for ' + m.name" [attr.data-testid]="'member-role-' + m.id" [ngModel]="m.roleCode" (ngModelChange)="OnRoleChosen(m, $event)">@for (choice of RoleChoicesFor(m); track choice.code) {<option [value]="choice.code">{{ choice.label }}</option>}</select>}
                          @if (m.canRemove) {<button type="button" class="btn sm hide-narrow" [attr.data-testid]="'member-remove-' + m.id" [disabled]="IsBusy" (click)="Ask(m, 'remove')">Remove</button>}
                        </span>}
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="t-sm muted">Nobody matches.</p>
                }
              </section>
            }
          }
        </div>
        <div data-testid="people-actions-col">
          @if (Edit && PendingApprovalTargets.length > 0) {<section data-testid="people-waiting-section"><div class="sec-head"><h2 class="sec-title">Waiting for a seat ({{ PendingApprovalTargets.length }})</h2></div>
            @for (p of PendingApprovalTargets; track p.id) {<div class="card action-card pad col" style="gap:var(--mj-space-2-5)" [attr.data-testid]="'pending-approval-' + p.id">
              <div class="row"><span class="av {{ TintOf(p) }} md" [class.ext]="p.band === 'Shared' && CanSeeTeamSide" aria-hidden="true">{{ InitialsFor(p) }}</span><div class="grow"><div class="fw7">{{ p.name }} is waiting for a seat</div><div class="t-sm muted">{{ p.roleName }}</div></div></div>
              <div class="row"><button type="button" class="btn primary sm" [attr.data-testid]="'approve-' + p.id" [disabled]="IsBusy" (click)="OnApprove(p)">{{ p.band === 'Shared' ? 'Approve (Shared only)' : 'Approve' }}</button>@if (p.canRemove) {<button type="button" class="btn sm" [attr.data-testid]="'withdraw-' + p.id" [disabled]="IsBusy" (click)="OnUninvite(p)">Withdraw</button>}</div>
            </div>}
          </section>}

          @if (ShowAddExistingCard) {<section data-testid="people-add-existing-card"><div class="sec-head"><h2 class="sec-title">Add someone in MJ</h2></div><div class="card pad col" style="gap:var(--mj-space-2-5)">
            @if (SelectedExistingUser; as picked) {
              <div class="mjc-dir-picked" data-testid="add-existing-selected">
                <span class="av {{ DirectoryTintOf(picked) }} sm" aria-hidden="true">{{ DirectoryInitialsOf(picked) }}</span>
                <span class="grow" style="min-width:0"><span class="fw6 t-sm ellipsis" style="display:block">{{ picked.name }}</span>@if (picked.email) {<span class="t-xs muted ellipsis" style="display:block">{{ picked.email }}</span>}</span>
                <button type="button" class="link-btn t-xs" data-testid="add-existing-clear" (click)="ClearSelectedExistingUser()">Change</button>
              </div>
            } @else {
              <div class="col" style="gap:var(--mj-space-1-5)">
                <input #addExistingSearch class="input" id="add-existing-q" type="text" placeholder="Search MJ users by name or email…" aria-label="Search existing MJ users" data-testid="add-existing-search" [(ngModel)]="ExistingUserQuery" (focus)="ExistingPickerOpen = true">
                @if (ExistingPickerOpen || ExistingUserQuery.trim().length > 0) {
                  @if (FilteredDirectoryUsers.length > 0) {
                    <ul class="mjc-dir-list" role="listbox" aria-label="Existing MJ users" data-testid="add-existing-list">
                      @for (u of FilteredDirectoryUsers; track u.id) {
                        <li><button type="button" class="mjc-dir-opt" [attr.data-testid]="'add-existing-option-' + u.id" (click)="SelectExistingUser(u)">
                          <span class="av {{ DirectoryTintOf(u) }} xs" aria-hidden="true">{{ DirectoryInitialsOf(u) }}</span>
                          <span class="grow" style="min-width:0"><span class="fw6 t-sm ellipsis" style="display:block">{{ u.name }}</span>@if (u.email) {<span class="t-xs muted ellipsis" style="display:block">{{ u.email }}</span>}</span>
                          @if (IsPreviouslyRemovedUser(u.id)) {<span class="chip">Removed</span>}
                        </button></li>
                      }
                    </ul>
                  } @else {
                    <p class="t-xs muted" data-testid="add-existing-empty">{{ ExistingUsers.length === 0 ? 'Everyone in MJ is already in this space.' : (IsSealed ? 'No matching MJ users found.' : 'No matching MJ users. Send a magic link invite below.') }}</p>
                  }
                }
              </div>
            }
            <div class="row">
              <select class="select grow" id="add-existing-role" aria-label="Role for existing user" data-testid="add-existing-role-select" [(ngModel)]="addExistingRole">@for (opt of RoleOptions; track opt.code) {<option [value]="opt.code">{{ opt.label }}</option>}</select>
              <button type="button" class="btn primary sm" data-testid="add-existing-btn" [disabled]="IsAddingExisting || !SelectedExistingUser" [attr.aria-busy]="IsAddingExisting" (click)="AddExistingMember()">{{ IsAddingExisting ? 'Adding…' : 'Add person' }}</button>
            </div>
            <p class="t-xs muted">Seats someone who already has an MJ account right away — no magic link sent.</p>
            @if (AddExistingOutcome && !AddExistingOutcome.ok) {<div class="aud-note ext" role="alert" data-testid="add-existing-outcome-error"><span class="grow">{{ AddExistingOutcome.message }}</span><button type="button" class="link-btn" (click)="DismissAddExistingOutcome()">Dismiss</button></div>}
          </div></section>}

          @if (CanInvite && !IsSealed && !IsPreview && !IsReadOnly) {<section data-testid="people-invite-card"><div class="sec-head"><h2 class="sec-title">Invite with magic link</h2></div><div class="card pad col" style="gap:var(--mj-space-2-5)">
            <input #invEmail class="input" id="inv-email" type="email" placeholder="name@example.com" aria-label="Email address" data-testid="invite-email-input" [(ngModel)]="inviteEmail">
            <div class="row">
              <select class="select grow" id="inv-role" aria-label="Role" data-testid="invite-role-select" [(ngModel)]="inviteRole">@for (opt of RoleOptions; track opt.code) {<option [value]="opt.code">{{ opt.label }}</option>}</select>
              <button type="button" class="btn sm" [class.primary]="!ShowAddExistingCard" data-testid="send-invite-btn" [disabled]="IsSendingInvite" [attr.aria-busy]="IsSendingInvite" (click)="SendInvite()">{{ IsSendingInvite ? 'Sending…' : 'Send magic link' }}</button>
            </div>
            <p class="t-xs muted">For someone who isn't in MJ yet. People from {{ ClientOrgName || 'outside' }} see Shared material only, regardless of role.</p>
            @if (InviteOutcome && !InviteOutcome.ok) {<div class="aud-note ext" role="alert" data-testid="invite-outcome-error"><span class="grow">{{ InviteOutcome.message }}</span><button type="button" class="link-btn" (click)="DismissInviteOutcome()">Dismiss</button></div>}
            @if (InviteOutcome?.ok && RedemptionUrl) {<div class="col" style="gap:var(--mj-space-2)" role="status" data-testid="invite-outcome-banner">
              <div class="row"><span class="t-sm grow">{{ InviteOutcome?.message }}</span><button type="button" class="link-btn" (click)="DismissInviteOutcome()">Dismiss</button></div>
              <div class="row"><input class="input grow" readonly [value]="RedemptionUrl" aria-label="Sign-in link"><button type="button" class="btn sm" data-testid="copy-link-btn" (click)="CopyLink()">{{ LinkStatus() === 'copied' ? 'Copied' : 'Copy link' }}</button></div>
              @if (LinkStatus() === 'failed') {<p class="t-xs" role="alert">Couldn't copy the link. Select it and copy it.</p>}
            </div>}
          </div></section>}

          @if (ShowSubTeams && CanSeeTeamSide && !IsPreview) {<section data-testid="people-subteams-section">
            <div class="sec-head"><h2 class="sec-title">Sub-teams ({{ SubTeams.length }})</h2>@if (Edit) {<button type="button" class="btn ghost sm" data-testid="people-new-subteam" (click)="OpenGroup(null)"><mjc-icon Name="plus" /><span>New sub-team</span></button>}</div>
            @if (SubTeams.length) {<ul class="card list">@for (g of SubTeams; track g.id) {<li>
              <button type="button" class="row-main" [disabled]="!Edit" [title]="Edit ? 'Edit ' + g.name : g.name" [attr.data-testid]="'subteam-' + g.id" (click)="OpenGroup(g)"><span class="grow"><span class="row-title" style="display:block">{{ g.name }}</span><span class="t-sm muted">{{ GroupSummary(g) }}</span></span><span class="av-stack hide-narrow">@for (p of GroupPeople(g).slice(0, 4); track p.id) {<span class="av {{ TintOf(p) }} xs" [class.ext]="p.band === 'Shared'" aria-hidden="true">{{ InitialsFor(p) }}</span>}</span></button>
              <span class="row-side"><button type="button" class="btn sm" [attr.data-testid]="'subteam-email-' + g.id" (click)="OpenEmail('g:' + g.id)"><mjc-icon Name="mail" /><span>Email</span></button></span>
            </li>}</ul>} @else {<div class="card pad"><p class="t-sm muted">No sub-teams yet. Group people you email together often, such as Power Users or IT Admin.</p></div>}
          </section>}

          @if ((CanManageSeats || CanInvite) && !IsPreview && !IsReadOnly && PendingInvitedOnlyMembers.length > 0) {<section data-testid="people-invited-section"><div class="sec-head"><h2 class="sec-title">Invited ({{ PendingInvitedOnlyMembers.length }})</h2></div><ul class="card list">@for (x of PendingInvitedOnlyMembers; track x.id) {<li><span class="row-main"><span class="grow"><span class="row-title" style="display:block">{{ SharesEmail(x) ? x.email : x.name }}</span><span class="t-sm muted">{{ x.roleName }} · pending</span></span></span>@if (CanManageSeats && x.canRemove) {<span class="row-side"><button type="button" class="btn sm" [attr.data-testid]="'uninvite-' + x.id" [disabled]="IsBusy" (click)="OnUninvite(x)">Cancel</button></span>}</li>}</ul></section>}

          @if (CanSeeTeamSide && !IsSealed && RemovedMembers.length > 0) {<section data-testid="people-removed-section"><div class="sec-head"><h2 class="sec-title">No longer in this space ({{ RemovedMembers.length }})</h2></div><ul class="card quiet list">
            @for (p of RemovedMembers; track p.id) {<li><span class="row-main"><span class="av {{ TintOf(p) }} sm" [class.ext]="p.band === 'Shared'" aria-hidden="true">{{ InitialsFor(p) }}</span><span class="grow"><span class="row-title" style="display:block">{{ p.name }}</span><span class="t-sm muted">{{ p.roleName }} · removed</span></span></span></li>}
          </ul></section>}
        </div>
      </div>
    </div>

    @if (RemoveTarget; as target) {
      <mjc-dlg Mode="modal" [Title]="'Remove ' + target.name + '?'" (Closed)="Pending = null" (Submitted)="OnRemoveConfirmed()">
        <p>{{ target.name }} loses access to {{ SpaceName }} immediately. Past messages and files stay.</p>
        <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn danger sm" data-testid="confirm-remove-btn">Remove</button><button type="button" class="btn sm" autofocus (click)="Pending = null">Cancel</button></ng-container>
      </mjc-dlg>
    }
    @if (GroupDialog; as dialog) {
      <mjc-people-group-dialog [Group]="dialog.group" [Members]="Members" [PersonDetails]="PersonDetails" [FirmName]="FirmLabel" [ClientOrgName]="ClientOrgName" (Saved)="OnGroupSaved($event)" (Deleted)="OnGroupDeleted($event)" (Closed)="GroupDialog = null" />
    }
    @if (EmailTarget !== null) {
      <mjc-people-email-dialog [Target]="EmailTarget" [Members]="Members" [SpaceName]="SpaceName" [SubTeams]="SubTeams" [FirmName]="FirmLabel" [ClientOrgName]="ClientLabel" [Clipboard]="Clipboard" (Closed)="EmailTarget = null" />
    }
    </main>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabSpacePeopleComponent {
  private readonly toasts = inject(CollabToastService);

  @Input() Members: SpaceMemberModel[] = [];
  @Input() SpaceName = '';
  /** Whether the seat may invite. Without it the invite card isn't offered. */
  @Input() CanInvite = true;
  /** False for a seat that can't see the Team band. */
  @Input() CanSeeTeamSide = true;
  /** When true, marks the space as sealed from outside participants. */
  @Input() IsSealed = false;
  /** The firm's side in the counts when `FirmName` is not set. */
  @Input() TeamLabel = 'Team';
  /** The outside side in the counts when `ClientOrgName` is not set. */
  @Input() OutsideLabel = 'Outside';
  /** Offers "Edit your details" on the viewer's own row. */
  @Input() ShowUserProfileLink = true;
  /** The roles the seat may hand out, highest first: what the invite form offers and what a role change picks from. */
  @Input() set RoleOptions(options: ReadonlyArray<{ code: string; label: string }>) {
    this._roleOptions = options;
    if (!options.some((o) => o.code === this.inviteRole)) {
      this.inviteRole = options.find((o) => o.code === 'client-member')?.code ?? options[0]?.code ?? '';
    }
    if (!options.some((o) => o.code === this.addExistingRole)) {
      this.addExistingRole = options.find((o) => o.code === 'member')?.code ?? options[0]?.code ?? '';
    }
  }
  get RoleOptions(): ReadonlyArray<{ code: string; label: string }> {
    return this._roleOptions;
  }
  private _roleOptions: ReadonlyArray<{ code: string; label: string }> = [
    { code: 'member', label: 'Member' },
    { code: 'admin', label: 'Admin' },
    { code: 'client-member', label: 'Outside member' },
    { code: 'client-admin', label: 'Outside admin' },
    { code: 'guest', label: 'Guest' },
  ];
  /** Shows the Approve / Remove / Change role controls. Each row still shows its buttons only when the seat may change it. */
  @Input() CanManageSeats = false;
  /** The sign-in link the server returned when the host has no email channel: shown with a Copy button. */
  @Input() set RedemptionUrl(url: string | null) {
    this._redemptionUrl = url;
    this.LinkStatus.set('idle');
  }
  get RedemptionUrl(): string | null {
    return this._redemptionUrl;
  }
  private _redemptionUrl: string | null = null;

  /** The signed-in person's user id: their row offers "Edit your details" instead of "Message". */
  @Input() CurrentUserId = '';
  /** The firm's short name ("Meridian"): section titles, the counts and the email audience note. */
  @Input() FirmName = '';
  /** The outside organisation's name ("Northwind"): section titles, the counts and the invite note. */
  @Input() ClientOrgName = '';
  /** True while a staff member previews the space as a client seat: no management, messaging or personal links. */
  @Input() IsPreview = false;
  /** True when the space is paused or closed: no invites, seat changes, email or messages. */
  @Input() IsReadOnly = false;
  /** Whether the viewer may start a direct message (they can post here). */
  @Input() CanMessage = false;
  /** Job titles and key roles of the people in the space. */
  @Input() PersonDetails: ReadonlyArray<CollabPeoplePersonDetail> = [];
  /** The space's sub-teams (mailing groups). */
  @Input() SubTeams: ReadonlyArray<CollabPeopleSubTeam> = [];
  /** Show the Sub-teams section. Off until the host stores sub-teams, so a save never claims success with nowhere to go. */
  @Input() ShowSubTeams = false;
  /** Whether internal staff can directly add existing MJ users without a magic link. */
  @Input() CanAddExisting = false;
  /** Existing MJ users available to seat directly in this space. */
  @Input() ExistingUsers: ReadonlyArray<CollabDirectoryUser> = [];
  /** True while adding an existing MJ user is in flight. */
  @Input() IsAddingExisting = false;
  /** Outcome of the last direct add-existing-user action. */
  @Input() set AddExistingOutcome(outcome: { ok: boolean; message: string } | null) {
    this.addExistingOutcomeValue = outcome;
    if (outcome?.ok) {
      this.SelectedExistingUser = null;
      this.ExistingUserQuery = '';
      this.ExistingPickerOpen = false;
      if (this.awaitingAddExisting) this.toasts.Show(outcome.message);
    }
    if (outcome) this.awaitingAddExisting = false;
  }
  get AddExistingOutcome(): { ok: boolean; message: string } | null {
    return this.addExistingOutcomeValue;
  }
  private addExistingOutcomeValue: { ok: boolean; message: string } | null = null;
  private awaitingAddExisting = false;

  /** Staff picked an existing MJ user to seat directly in the space (no magic link). */
  @Output() AddExistingMemberRequested = new EventEmitter<{ userId: string; name: string; email: string; personId?: string; role: string }>();
  @Output() AddExistingOutcomeDismissed = new EventEmitter<void>();

  /** The person's email and the role they are invited to. Which band the seat lands in follows from the role, on the server. */
  @Output() InviteMemberRequested = new EventEmitter<{ email: string; role: string }>();
  /** The person dismissed the last invite's message. */
  @Output() InviteOutcomeDismissed = new EventEmitter<void>();
  @Output() ApproveMemberRequested = new EventEmitter<SpaceMemberModel>();
  @Output() RemoveMemberRequested = new EventEmitter<SpaceMemberModel>();
  @Output() ChangeRoleRequested = new EventEmitter<{ member: SpaceMemberModel; roleCode: string }>();
  /** "Edit your details" on the viewer's own row: open Your settings. */
  @Output() ProfileRequested = new EventEmitter<void>();
  /** An email or phone link was followed (the link itself opens the mail or phone app). */
  @Output() ContactActionRequested = new EventEmitter<{ member: SpaceMemberModel; channel: 'email' | 'phone'; value: string }>();
  /** Message on a person's row: open (or start) a direct message with them. */
  @Output() MessageRequested = new EventEmitter<SpaceMemberModel>();
  /** A sub-team was created (`id` null) or edited, or a deleted one restored with Undo. */
  @Output() SubTeamSaveRequested = new EventEmitter<CollabPeopleSubTeamSave>();
  /** A sub-team was deleted. */
  @Output() SubTeamDeleteRequested = new EventEmitter<CollabPeopleSubTeam>();

  /** True while the invite is with the server: the form stays as it is. */
  @Input() IsSendingInvite = false;

  /** What the server said. The email clears only when it succeeded; a refusal leaves it with the message. */
  @Input() set InviteOutcome(outcome: { ok: boolean; message: string } | null) {
    this.outcome = outcome;
    if (outcome?.ok) {
      this.inviteEmail = '';
      if (this.awaitingInvite) this.toasts.Show(outcome.message);
    }
    if (outcome) this.awaitingInvite = false;
  }
  get InviteOutcome(): { ok: boolean; message: string } | null {
    return this.outcome;
  }
  private outcome: { ok: boolean; message: string } | null = null;
  private awaitingInvite = false;

  /** True while a confirmed change is with the server: its buttons can't be pressed twice. */
  @Input() IsBusy = false;
  /** Where Copy writes. The browser's clipboard when there is one (there isn't on a plain-HTTP host). */
  @Input() Clipboard: Pick<Clipboard, 'writeText'> | null = typeof navigator !== 'undefined' ? navigator.clipboard ?? null : null;

  @ViewChild('addExistingSearch') private addExistingSearchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('invEmail') private inviteEmailInput?: ElementRef<HTMLInputElement>;

  public SearchQuery = '';
  public roleFilter = '';
  public ExistingUserQuery = '';
  public ExistingPickerOpen = false;
  public SelectedExistingUser: CollabDirectoryUser | null = null;
  public addExistingRole = 'member';
  public inviteEmail = '';
  public inviteRole = 'member';

  /** The removal waiting for its confirmation in the Remove modal. */
  public Pending: { id: string; kind: 'approve' | 'remove' | 'role'; roleCode?: string } | null = null;
  /** The sub-team dialog while open: the group being edited, or null for a new one. */
  public GroupDialog: { group: CollabPeopleSubTeam | null } | null = null;
  /** The email dialog's starting audience while it is open (`all`, `g:<id>`), or null when closed. */
  public EmailTarget: string | null = null;
  /** How the last Copy went. A signal, so the OnPush view repaints when the clipboard answers. */
  public LinkStatus = signal<'idle' | 'copied' | 'failed'>('idle');

  public get FirmLabel(): string {
    return this.FirmName.trim() || this.TeamLabel;
  }

  public get ClientLabel(): string {
    return this.ClientOrgName.trim() || this.OutsideLabel;
  }

  /** Owners and admins edit seats (on both Your team and Outside) while acting as themselves on a non-read-only space. */
  public get Edit(): boolean {
    return this.CanManageSeats && !this.IsPreview && !this.IsReadOnly;
  }

  /** Shows the "Add someone in MJ" card for staff who can manage/invite seats (works on sealed spaces too). */
  public get ShowAddExistingCard(): boolean {
    return this.CanAddExisting && this.CanSeeTeamSide && !this.IsPreview && !this.IsReadOnly;
  }

  /** Existing MJ users matching the search query, excluding anyone already Active or Invited in this space. */
  public get FilteredDirectoryUsers(): CollabDirectoryUser[] {
    const seatedIds = new Set(
      this.Members
        .filter((m) => m.status === 'Active' || m.status === 'Invited')
        .map((m) => m.userId.toLowerCase()),
    );
    const q = this.ExistingUserQuery.trim().toLowerCase();
    const matches: CollabDirectoryUser[] = [];
    for (const u of this.ExistingUsers) {
      if (!u.id || seatedIds.has(u.id.toLowerCase())) continue;
      if (q) {
        const hay = `${u.name} ${u.email}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      matches.push(u);
      if (matches.length >= 8) break;
    }
    return matches;
  }

  public IsPreviouslyRemovedUser(userId: string): boolean {
    return this.Members.some((m) => m.status === 'Removed' && UUIDsEqual(m.userId, userId));
  }

  public DirectoryTintOf(u: CollabDirectoryUser): string {
    return AvatarTintOf(u.id || u.name);
  }

  public DirectoryInitialsOf(u: CollabDirectoryUser): string {
    return InitialsOf(u.name || u.email);
  }

  public SelectExistingUser(u: CollabDirectoryUser): void {
    this.SelectedExistingUser = u;
    this.ExistingPickerOpen = false;
    this.ExistingUserQuery = '';
  }

  public ClearSelectedExistingUser(): void {
    this.SelectedExistingUser = null;
    this.ExistingPickerOpen = true;
  }

  public DismissAddExistingOutcome(): void {
    this.addExistingOutcomeValue = null;
    this.AddExistingOutcomeDismissed.emit();
  }

  public AddExistingMember(): void {
    const picked = this.SelectedExistingUser;
    if (!picked) {
      this.toasts.Show('Choose a person from MJ first');
      return;
    }
    this.awaitingAddExisting = true;
    this.AddExistingMemberRequested.emit({
      userId: picked.id,
      name: picked.name,
      email: picked.email,
      personId: picked.personId,
      role: this.addExistingRole,
    });
  }

  /** The left column: the firm's team and the outside team, the viewer's own side first. */
  public get Blocks(): PeopleBlock[] {
    const firm = this.FirmName.trim();
    const client = this.ClientOrgName.trim();
    const staff: PeopleBlock = {
      key: 'staff',
      sealed: false,
      title: this.CanSeeTeamSide ? (firm ? `Your team · ${firm}` : 'Your team') : this.FirmLabel,
      sub: this.CanSeeTeamSide && this.OutsideCount > 0 ? 'Sees Team and Shared' : '',
      members: this.FilteredTeamMembers,
      ext: false,
      canEdit: this.Edit,
      testId: 'people-team-section',
    };
    const hasOutsideSide = this.IsSealed || !!client || this.OutsideCount > 0;
    const outside: PeopleBlock = {
      key: 'out',
      // A sealed space can still seat outside people of its own: the sealed card stands in only when it has none.
      sealed: this.IsSealed && this.OutsideCount === 0,
      title: (this.CanSeeTeamSide ? 'Outside' : 'Your team') + (client ? ` · ${client}` : ''),
      sub: this.CanSeeTeamSide ? 'Sees Shared only' : '',
      members: this.FilteredOutsideMembers,
      ext: true,
      canEdit: this.Edit,
      testId: 'people-outside-section',
    };
    const blocks = this.CanSeeTeamSide ? [staff, outside] : [outside, staff];
    return blocks.filter((b) => b.key === 'staff' || hasOutsideSide);
  }

  public get RoleFilterOptions(): string[] {
    const seen = new Set<string>();
    const options: string[] = [];
    const add = (label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      options.push(trimmed);
    };
    for (const def of DEFAULT_ROLE_FILTER_NAMES) add(def);
    for (const m of this.Members) add(m.roleName);
    for (const opt of this.RoleOptions) add(opt.label);
    return options;
  }

  private isActiveMember(m: SpaceMemberModel): boolean {
    return m.status !== 'Invited' && m.status !== 'Removed';
  }

  public get FilteredTeamMembers(): SpaceMemberModel[] {
    return this.FilteredMembers.filter((m) => this.isActiveMember(m) && m.band === 'Team');
  }

  public get FilteredOutsideMembers(): SpaceMemberModel[] {
    return this.FilteredMembers.filter((m) => this.isActiveMember(m) && m.band === 'Shared');
  }

  public get PendingApprovalTargets(): SpaceMemberModel[] {
    const targets: SpaceMemberModel[] = [];
    for (const m of this.Members) {
      if (m.status === 'Invited' && m.canApprove && !m.inherited) {
        targets.push(m);
      } else if (m.ownSeat?.status === 'Invited' && m.ownSeat.canApprove) {
        targets.push(this.OwnSeatOf(m));
      }
    }
    return targets;
  }

  public get PendingInvitedOnlyMembers(): SpaceMemberModel[] {
    const approvalIds = this.PendingApprovalTargets.map((t) => t.id);
    return this.Members.filter((m) => m.status === 'Invited' && !approvalIds.some((id) => UUIDsEqual(id, m.id)));
  }

  public get RemovedMembers(): SpaceMemberModel[] {
    return this.Members.filter((m) => m.status === 'Removed');
  }

  /** The member the Remove modal asks about. */
  public get RemoveTarget(): SpaceMemberModel | null {
    const pending = this.Pending;
    if (pending?.kind !== 'remove') return null;
    return this.Members.find((m) => UUIDsEqual(m.id, pending.id)) ?? null;
  }

  // The list shows every seat, invited and removed ones too; these counts, like the header's, count only Active ones.
  public get TotalMembers(): number {
    return this.Members.filter((m) => m.status === 'Active').length;
  }

  public get TeamCount(): number {
    return this.Members.filter((m) => m.status === 'Active' && m.band === 'Team').length;
  }

  public get OutsideCount(): number {
    return this.Members.filter((m) => m.status === 'Active' && m.band === 'Shared').length;
  }

  public get FilteredMembers(): SpaceMemberModel[] {
    const q = this.SearchQuery.trim().toLowerCase();
    const roleQ = this.roleFilter.trim().toLowerCase();
    return this.Members.filter((m) => {
      if (q) {
        const matchesName = m.name.toLowerCase().includes(q);
        const matchesRole = (m.roleName ?? '').toLowerCase().includes(q);
        const matchesTitle = this.TitleOf(m).toLowerCase().includes(q);
        // Contact privacy: a hidden email or phone is never searchable either.
        const matchesEmail = PeopleSharesEmail(m) && m.email.toLowerCase().includes(q);
        const matchesPhone = PeopleSharesPhone(m) && (m.phone ?? '').toLowerCase().includes(q);
        if (!matchesName && !matchesRole && !matchesTitle && !matchesEmail && !matchesPhone) return false;
      }
      if (roleQ) {
        const nameMatch = (m.roleName ?? '').trim().toLowerCase() === roleQ;
        const codeMatch = (m.roleCode ?? '').trim().toLowerCase() === roleQ;
        if (!nameMatch && !codeMatch) return false;
      }
      return true;
    });
  }

  public TintOf(m: SpaceMemberModel): string {
    return PeopleTintOf(m);
  }

  public InitialsFor(m: SpaceMemberModel): string {
    return PeopleInitialsOf(m);
  }

  public TitleOf(m: SpaceMemberModel): string {
    return PeopleTitleOf(this.PersonDetails, m);
  }

  public KeyRolesOf(m: SpaceMemberModel): readonly string[] {
    return this.PersonDetails.find((d) => !!d.userId && UUIDsEqual(d.userId, m.userId))?.keyRoles ?? [];
  }

  /** The line under a name: job title, and where an inherited seat comes from. */
  public SubLineOf(m: SpaceMemberModel): string {
    const inherited = this.CanSeeTeamSide && m.inherited && m.source ? `inherited from ${m.source}` : '';
    return [this.TitleOf(m), inherited].filter(Boolean).join(' · ');
  }

  public SharesEmail(m: SpaceMemberModel): boolean {
    return PeopleSharesEmail(m);
  }

  public SharesPhone(m: SpaceMemberModel): boolean {
    return PeopleSharesPhone(m);
  }

  public IsMe(m: SpaceMemberModel): boolean {
    return !!this.CurrentUserId && UUIDsEqual(m.userId, this.CurrentUserId);
  }

  public CanEditRow(block: PeopleBlock, m: SpaceMemberModel): boolean {
    return block.canEdit && !m.inherited && (!!m.canChangeRole || !!m.canRemove);
  }

  public ShowsRoleSelect(block: PeopleBlock, m: SpaceMemberModel): boolean {
    return this.CanEditRow(block, m) && !!m.canChangeRole && this.RoleOptions.length > 0;
  }

  /** The role picker's options for one seat: the roles the viewer may hand out, and the seat's own role so it reads as chosen. */
  public RoleChoicesFor(member: SpaceMemberModel): ReadonlyArray<{ code: string; label: string }> {
    return this.RoleOptions.some((o) => o.code === member.roleCode)
      ? this.RoleOptions
      : [{ code: member.roleCode, label: member.roleName }, ...this.RoleOptions];
  }

  /** The active people a sub-team names. */
  public GroupPeople(g: CollabPeopleSubTeam): SpaceMemberModel[] {
    return this.Members.filter((m) => m.status === 'Active' && g.memberUserIds.some((id) => UUIDsEqual(id, m.userId)));
  }

  public GroupSummary(g: CollabPeopleSubTeam): string {
    const people = this.GroupPeople(g);
    const outside = people.filter((p) => p.band === 'Shared').length;
    const count = `${people.length} ${people.length === 1 ? 'person' : 'people'}`;
    return outside ? `${count} · ${outside} at ${this.ClientLabel}` : `${count} · ${this.FirmLabel} only`;
  }

  public OnContactClick(member: SpaceMemberModel, channel: 'email' | 'phone', value: string): void {
    this.ContactActionRequested.emit({ member, channel, value });
  }

  public Ask(member: SpaceMemberModel, kind: 'approve' | 'remove'): void {
    this.Pending = { id: member.id, kind };
  }

  /** The person's own seat on this space, as a member row, so it can be approved or withdrawn like any seat. */
  public OwnSeatOf(member: SpaceMemberModel): SpaceMemberModel {
    const seat = member.ownSeat!;
    return {
      ...member,
      id: seat.id,
      status: seat.status,
      roleName: seat.roleName,
      roleCode: seat.roleCode,
      canApprove: seat.canApprove,
      canRemove: seat.canRemove,
      inherited: false,
      ownSeat: undefined,
    };
  }

  public ConfirmPending(): void {
    const pending = this.Pending;
    this.Pending = null;
    const listed = this.Members.find((m) => UUIDsEqual(m.id, pending?.id));
    const member = listed ?? this.Members.filter((m) => m.ownSeat).map((m) => this.OwnSeatOf(m)).find((m) => UUIDsEqual(m.id, pending?.id));
    if (!pending || !member) return;
    if (pending.kind === 'approve') this.ApproveMemberRequested.emit(member);
    else if (pending.kind === 'remove') this.RemoveMemberRequested.emit(member);
    else if (pending.roleCode) this.ChangeRoleRequested.emit({ member, roleCode: pending.roleCode });
  }

  public OnRemoveConfirmed(): void {
    const target = this.RemoveTarget;
    this.ConfirmPending();
    if (target) this.toasts.Show(`Removed ${target.name}`);
  }

  public OnApprove(member: SpaceMemberModel): void {
    this.ApproveMemberRequested.emit(member);
    this.toasts.Show(member.band === 'Shared' ? `Approved ${member.name} (Shared access only)` : `Approved ${member.name}`);
  }

  /** Cancel on an invited seat (or Withdraw on one waiting for approval). */
  public OnUninvite(member: SpaceMemberModel): void {
    this.RemoveMemberRequested.emit(member);
    this.toasts.Show('Invite cancelled');
  }

  public OnRoleChosen(member: SpaceMemberModel, roleCode: string): void {
    if (roleCode === member.roleCode) return;
    this.ChangeRoleRequested.emit({ member, roleCode });
    this.toasts.Show('Role updated');
  }

  public OpenEmail(target: string): void {
    this.EmailTarget = target;
  }

  public OpenGroup(group: CollabPeopleSubTeam | null): void {
    if (!this.Edit) return;
    this.GroupDialog = { group };
  }

  public OnGroupSaved(save: CollabPeopleSubTeamSave): void {
    if (!this.Edit) return;
    this.SubTeamSaveRequested.emit(save);
    this.toasts.Show(save.id ? 'Sub-team updated' : 'Sub-team created');
  }

  public OnGroupDeleted(group: CollabPeopleSubTeam): void {
    if (!this.Edit) return;
    this.SubTeamDeleteRequested.emit(group);
    this.toasts.Show(`Deleted ${group.name}`, () => this.SubTeamSaveRequested.emit({ id: null, name: group.name, memberUserIds: [...group.memberUserIds] }));
  }

  /** Puts the cursor in the add-person or invite field (the top-bar CTA on the People tab). */
  public FocusInvite(): void {
    if (this.addExistingSearchInput?.nativeElement) {
      this.ExistingPickerOpen = true;
      this.addExistingSearchInput.nativeElement.focus();
      return;
    }
    this.inviteEmailInput?.nativeElement.focus();
  }

  public async CopyLink(): Promise<void> {
    if (!this.RedemptionUrl) return;
    if (!this.Clipboard) {
      LogError('Copy link: this page has no clipboard access (it needs a secure connection).');
      this.LinkStatus.set('failed');
      return;
    }
    try {
      await this.Clipboard.writeText(this.RedemptionUrl);
      this.LinkStatus.set('copied');
    } catch (error: unknown) {
      LogError(`Copy link failed: ${error instanceof Error ? error.message : String(error)}`);
      this.LinkStatus.set('failed');
    }
  }

  /** Forgets the message here and tells the screen to forget it too: People is built again on each visit. */
  public DismissInviteOutcome(): void {
    this.outcome = null;
    this.InviteOutcomeDismissed.emit();
  }

  /** Send invite: checks the address, then hands it to the host. */
  public SendInvite(): void {
    const email = this.inviteEmail.trim();
    if (!email || !email.includes('@')) {
      this.toasts.Show('Enter a valid email address');
      return;
    }
    this.awaitingInvite = true;
    this.submitInvite();
  }

  public submitInvite(): void {
    if (!this.inviteEmail.trim()) return;
    this.InviteMemberRequested.emit({
      email: this.inviteEmail.trim(),
      role: this.inviteRole,
    });
  }
}
