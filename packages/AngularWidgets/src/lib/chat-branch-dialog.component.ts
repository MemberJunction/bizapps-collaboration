import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CollabDialogComponent } from './dialog.component';
import type { SpaceBand } from './types';

export interface CollabChatBranchSubmitEvent {
  SourceMessageId: string;
  SourceThreadTitle: string;
  SourceBand: SpaceBand;
  Title: string;
  TargetBand: SpaceBand;
  /** The opening message the person wrote for the follow-up, to post as its first message. */
  OpeningMessage?: string;
}

/**
 * Computes the allowed target audience bands when branching a message.
 * Strictly prohibits Team -> Shared widening; allows Shared -> Team narrowing only for staff with Team visibility.
 */
export function resolveAllowedBranchBands(
  sourceBand: SpaceBand,
  canSeeTeam: boolean,
): readonly SpaceBand[] {
  if (sourceBand === 'Team') {
    return ['Team'];
  }
  return canSeeTeam ? ['Shared', 'Team'] : ['Shared'];
}

/**
 * Enforces the branch audience invariant fail-closed even against programmatic tampering.
 */
export function resolveEffectiveBranchBand(
  sourceBand: SpaceBand,
  requestedBand: SpaceBand,
  canSeeTeam: boolean,
): SpaceBand {
  if (sourceBand === 'Team') {
    return 'Team';
  }
  const allowed = resolveAllowedBranchBands(sourceBand, canSeeTeam);
  return allowed.includes(requestedBand) ? requestedBand : 'Shared';
}

/**
 * The "Start a follow-up conversation" dialog: quotes the message it starts from, takes a topic and an opening message,
 * and asks who can read it. A Team message never widens to Shared; a Shared one narrows to Team only for staff.
 */
@Component({
  selector: 'mjc-chat-branch-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent],
  template: `
    @if (Visible) {
      <mjc-dlg Mode="modal" Title="Start a follow-up conversation" (Closed)="onCancel()" (Submitted)="onSubmit()">
        <div class="quote-box" data-testid="bd-quote-card"><strong data-testid="bd-quote-from">{{ SourceAuthorName }}</strong> in {{ threadTitle }}<div style="margin-top:var(--mj-space-1)" data-testid="bd-quote-body">"{{ SourceMessageText }}"</div></div>
        <div class="form-field"><label for="fk-t">Topic</label><input class="input" id="fk-t" required autofocus data-testid="bd-title-input" [value]="titleDraft" [disabled]="IsSubmitting" (input)="onTitleInput($event)"></div>
        <div class="form-field"><label for="fk-m">Your opening message</label><textarea class="textarea" id="fk-m" required placeholder="Continue the discussion here…" data-testid="bd-message-input" [value]="messageDraft" [disabled]="IsSubmitting" (input)="onMessageInput($event)"></textarea></div>
        <div class="col" style="gap:var(--mj-space-1-5)" data-testid="bd-band-options"><span class="fw6 t-sm">Who can read it?</span>
          @if (isLockedToTeam) {
            <label class="row t-sm" style="cursor:pointer" data-testid="bd-team-locked"><input type="radio" name="fk-b" value="Team" checked> {{ HasOutsideMembers ? teamOnlyLabel + ' (cannot widen a Team message to clients)' : 'Everyone in this space' }}</label>
          } @else {
            <label class="row t-sm" style="cursor:pointer"><input type="radio" name="fk-b" value="Shared" data-testid="bd-option-shared" [checked]="effectiveTargetBand === 'Shared'" (change)="selectBand('Shared')"> Everyone in this space (same as now)</label>
            @if (canNarrowToTeam && HasOutsideMembers) {
              <label class="row t-sm" style="cursor:pointer"><input type="radio" name="fk-b" value="Team" data-testid="bd-option-team" [checked]="effectiveTargetBand === 'Team'" (change)="selectBand('Team')"> {{ teamOnlyLabel }} (narrow audience)</label>
            }
          }
        </div>
        <p class="t-xs muted">A clickable link to this follow-up conversation will appear on the original message in {{ threadTitle }}.</p>
        <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="bd-submit-btn" [disabled]="IsSubmitting">Start follow-up</button><button type="button" class="btn sm" data-testid="bd-cancel-btn" (click)="onCancel()">Cancel</button></ng-container>
      </mjc-dlg>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabChatBranchDialogComponent {
  @Input() public Visible = true;
  @Input() public SourceMessageId = '';
  @Input() public SourceThreadTitle = '';
  @Input() public SourceAuthorName = '';
  @Input() public SourceMessageText = '';
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  @Input() public IsSubmitting = false;
  /** The staff organization's name, for "<name> team only". */
  @Input() public StaffOrgName = '';
  /** Whether the space has people outside the staff organization. Without them a Team audience is everyone, so it isn't offered. */
  @Input() public HasOutsideMembers = true;

  @Input()
  public set SourceBand(val: SpaceBand) {
    this._sourceBand = val === 'Team' ? 'Team' : 'Shared';
    this.selectedBand = this._sourceBand;
  }
  public get SourceBand(): SpaceBand {
    return this._sourceBand;
  }
  private _sourceBand: SpaceBand = 'Shared';

  /** The topic to start with; empty means "Follow-up: <conversation>". */
  @Input()
  public set InitialTitle(val: string) {
    this._initialTitle = val ?? '';
    this._titleDraft = this._initialTitle;
    this.titleEdited = this._initialTitle.length > 0;
  }
  public get InitialTitle(): string {
    return this._initialTitle;
  }
  private _initialTitle = '';
  private titleEdited = false;

  @Output() public BranchSubmitted = new EventEmitter<CollabChatBranchSubmitEvent>();
  @Output() public Cancelled = new EventEmitter<void>();

  public selectedBand: SpaceBand = 'Shared';
  public messageDraft = '';
  private _titleDraft = '';

  /** The topic as typed, or "Follow-up: <conversation>" until the person or the host sets one. */
  public get titleDraft(): string {
    return this.titleEdited ? this._titleDraft : `Follow-up: ${this.threadTitle}`;
  }

  public get threadTitle(): string {
    return this.SourceThreadTitle.trim() || 'General';
  }

  public get teamOnlyLabel(): string {
    const org = this.StaffOrgName.trim();
    return org ? `${org} team only` : 'Team only';
  }

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get isLockedToTeam(): boolean {
    return this._sourceBand === 'Team';
  }

  public get canNarrowToTeam(): boolean {
    return this._sourceBand === 'Shared' && this.canSeeTeam;
  }

  public get effectiveTargetBand(): SpaceBand {
    return resolveEffectiveBranchBand(this._sourceBand, this.selectedBand, this.canSeeTeam);
  }

  public get canSubmit(): boolean {
    return !this.IsSubmitting && this.titleDraft.trim().length > 0 && this.messageDraft.trim().length > 0;
  }

  public onTitleInput(event: Event): void {
    this._titleDraft = (event.target as HTMLInputElement).value;
    this.titleEdited = true;
  }

  public onMessageInput(event: Event): void {
    this.messageDraft = (event.target as HTMLTextAreaElement).value;
  }

  public selectBand(band: SpaceBand): void {
    this.selectedBand = resolveEffectiveBranchBand(this._sourceBand, band, this.canSeeTeam);
  }

  public onSubmit(): void {
    if (!this.canSubmit) {
      return;
    }
    const targetBand = resolveEffectiveBranchBand(this._sourceBand, this.selectedBand, this.canSeeTeam);
    this.BranchSubmitted.emit({
      SourceMessageId: this.SourceMessageId,
      SourceThreadTitle: this.SourceThreadTitle,
      SourceBand: this._sourceBand,
      Title: this.titleDraft.trim(),
      TargetBand: targetBand,
      OpeningMessage: this.messageDraft.trim(),
    });
  }

  public onCancel(): void {
    if (this.IsSubmitting) {
      return;
    }
    this.Cancelled.emit();
  }
}
