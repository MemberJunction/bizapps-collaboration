import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';

export interface WorkstreamLinkTaskOption {
  id: string;
  name: string;
  status?: string;
  priority?: string;
}

export interface WorkstreamLinkFileOption {
  id: string;
  title: string;
  kind?: string;
}

export interface WorkstreamActionLinkPayload {
  mode: 'task' | 'new-task' | 'file';
  targetId?: string;
  targetTitle?: string;
  newTaskTitle?: string;
  newTaskPriority?: 'Low' | 'Normal' | 'High';
}

export interface NewConversationSubmitPayload {
  name: string;
  kind: 'General' | 'Topic' | 'Private' | 'Assistant';
  linkedAction?: WorkstreamActionLinkPayload;
  /** The first message the person wrote, to post as the conversation's opening message. */
  firstMessage?: string;
  /** Who can read it, as the person chose: everyone in the space, or the staff team only. */
  audience?: 'Shared' | 'Team';
}

/** A person the "One person only" choice can message. */
export interface NewConversationPerson {
  id: string;
  name: string;
  /** The person's organization, shown to staff for people outside it. */
  orgName?: string;
  /** True for someone outside the staff organization. */
  isOutside?: boolean;
  /** True when the viewer already has a direct message with this person; the new message adds to it. */
  hasDirectMessage?: boolean;
}

/** A direct message to one person, as the "One person only" choice submits it. */
export interface NewDirectMessageSubmitPayload {
  toId: string;
  toName: string;
  message: string;
}

/** The task or file a "Discuss" conversation is about; its band decides who can read the conversation. */
export interface NewConversationAbout {
  kind: 'task' | 'file';
  id: string;
  title: string;
  band: 'Shared' | 'Team';
}


/**
 * The "New conversation" dialog: a topic, a first message, and who can read it (everyone, the staff team, or one person
 * as a direct message). Opened from a task or file, it becomes "Discuss <item>" and takes the item's audience.
 */
@Component({
  selector: 'mjc-new-conversation-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent, CollabIconComponent],
  template: `
    <mjc-dlg Mode="modal" [Title]="dialogTitle" (Closed)="onCancel()" (Submitted)="onSubmit()">
      <div class="form-field" id="nt-t-wrap" [hidden]="isDirectMessage" data-testid="nt-topic-field"><label for="nt-t">Topic</label><input #nameInput class="input" id="nt-t" [required]="!isDirectMessage" placeholder="e.g., Phase 2 timeline" autofocus data-testid="nt-topic-input" [value]="name" [disabled]="IsSubmitting" (input)="onNameInput($event)"></div>
      <div class="form-field"><label for="nt-m">First message</label><textarea class="textarea" id="nt-m" required data-testid="nt-message-input" [placeholder]="isDirectMessage ? 'Write a message…' : 'Start the thread…'" [value]="firstMessage" [disabled]="IsSubmitting" (input)="onMessageInput($event)"></textarea></div>
      @if (!About) {
        <div class="col" style="gap:var(--mj-space-1-5)" role="radiogroup" aria-labelledby="nt-b-l" data-testid="nt-audience"><span class="fw6 t-sm" id="nt-b-l">Who can read it?</span>
          <label class="row t-sm" style="cursor:pointer"><input type="radio" name="nt-b" value="Shared" data-testid="nt-audience-shared" [checked]="audience === 'Shared'" (change)="setAudience('Shared')"> Everyone in {{ spaceLabel }}{{ showsTeamChoice && ClientOrgName ? ', including ' + ClientOrgName : '' }}</label>
          @if (showsTeamChoice) {
            <label class="row t-sm" style="cursor:pointer"><input type="radio" name="nt-b" value="Team" data-testid="nt-audience-team" [checked]="audience === 'Team'" (change)="setAudience('Team')"> {{ teamOnlyLabel }}</label>
          }
          @if (showsDirectMessageChoice) {
            <label class="row t-sm" style="cursor:pointer"><input type="radio" name="nt-b" value="DM" data-testid="nt-audience-dm" [checked]="audience === 'DM'" (change)="setAudience('DM')"> One person only <span class="muted">(direct message)</span></label>
          }
        </div>
        @if (showsDirectMessageChoice) {
          <div class="form-field" id="nt-to-wrap" [hidden]="!isDirectMessage"><label for="nt-to">To</label><select class="select" id="nt-to" data-testid="nt-to-select" [value]="toId" (change)="onToChange($event)">@for (p of People; track p.id) {<option [value]="p.id" [selected]="p.id === toId">{{ p.name }}{{ IsStaff && p.isOutside && p.orgName ? ' (' + p.orgName + ')' : '' }}</option>}</select></div>
          <div [class]="'aud-note' + (toIsOutside ? ' ext' : '')" id="nt-aud" role="status" data-testid="nt-aud-note" [hidden]="!isDirectMessage"><mjc-icon [Name]="toIsOutside ? 'eye' : 'lock'" /><span>{{ directMessageNote }}</span></div>
        }
      } @else if (showsTeamChoice && About.band !== 'Team') {
        <div class="col" style="gap:var(--mj-space-1-5)" data-testid="nt-audience"><span class="fw6 t-sm">Who can read it?</span>
          <label class="row t-sm" style="cursor:pointer"><input type="radio" name="nt-b" value="Shared" data-testid="nt-audience-shared" [checked]="audience === 'Shared'" (change)="setAudience('Shared')"> Everyone in {{ spaceLabel }}{{ ClientOrgName ? ', including ' + ClientOrgName : '' }}</label>
          <label class="row t-sm" style="cursor:pointer"><input type="radio" name="nt-b" value="Team" data-testid="nt-audience-team" [checked]="audience === 'Team'" (change)="setAudience('Team')"> {{ teamOnlyLabel }}</label>
        </div>
      } @else {
        <p class="t-sm muted" data-testid="nt-audience-fixed">{{ About.band === 'Team' ? teamOnlyLabel + ' (inherits from this Team item).' : 'Everyone in ' + spaceLabel + ' can read this conversation.' }}</p>
      }
      <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="nt-submit-btn" [disabled]="IsSubmitting">{{ isDirectMessage ? 'Send message' : 'Start conversation' }}</button><button type="button" class="btn sm" data-testid="nt-cancel-btn" (click)="onCancel()">Cancel</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabNewConversationDialogComponent implements OnDestroy {
  @Input() public SpaceName = '';
  @Input() public AllowedKinds: readonly ('General' | 'Topic' | 'Private' | 'Assistant')[] = ['General', 'Topic', 'Assistant'];
  /** Kept for callers; the design's dialog has no link picker. A "Discuss" conversation takes its item from `About`. */
  @Input() public Tasks: readonly WorkstreamLinkTaskOption[] = [];
  /** Kept for callers; the design's dialog has no link picker. A "Discuss" conversation takes its item from `About`. */
  @Input() public Files: readonly WorkstreamLinkFileOption[] = [];
  /** Staff see the "<org> team only" choice (when the space has outside members) and the organization of people outside it. */
  @Input() public IsStaff = false;
  /** Whether the space has people outside the staff organization. Without them a Team audience is everyone, so it isn't offered. */
  @Input() public HasOutsideMembers = false;
  /** The client organization's name, for "Everyone in <space>, including <client>". */
  @Input() public ClientOrgName = '';
  /** The staff organization's name, for "<org> team only" and "outside <org>". */
  @Input() public StaffOrgName = '';
  /** People the viewer can message directly. "One person only" is offered only when there are any. */
  @Input() public People: readonly NewConversationPerson[] = [];
  /** Optional starting audience mode ('DM' opens straight in "New direct message" mode). */
  @Input()
  public set InitialAudience(value: 'Shared' | 'Team' | 'DM' | null | undefined) {
    if (value === 'Shared' || value === 'Team' || value === 'DM') {
      this.audience = value;
    }
  }
  /** The task or file this conversation discusses: the dialog becomes "Discuss <title>" and takes the item's audience. */
  @Input() public About: NewConversationAbout | null = null;

  @Input()
  public set InitialToId(value: string | null) {
    this._toId = (value ?? '').trim();
  }

  @Input()
  public set IsSubmitting(value: boolean) {
    const ended = this._isSubmitting && !value;
    this._isSubmitting = value;
    if (ended) this.scheduleRefocus();
  }
  public get IsSubmitting(): boolean {
    return this._isSubmitting;
  }
  private _isSubmitting = false;

  @Output() public CancelRequested = new EventEmitter<void>();
  @Output() public SubmitRequested = new EventEmitter<NewConversationSubmitPayload>();
  /** The person chose "One person only" and sent a direct message. */
  @Output() public DirectMessageSubmitted = new EventEmitter<NewDirectMessageSubmitPayload>();

  @ViewChild('nameInput') private nameInputElement?: ElementRef<HTMLInputElement>;
  private refocusTimer: ReturnType<typeof setTimeout> | undefined;

  private _name = '';
  private nameEdited = false;
  public firstMessage = '';
  public audience: 'Shared' | 'Team' | 'DM' = 'Shared';
  private _toId = '';

  /** The topic as typed; a "Discuss" conversation starts with the item's title. */
  public get name(): string {
    return this.nameEdited ? this._name : (this.About?.title ?? '');
  }
  public set name(value: string) {
    this._name = value;
    this.nameEdited = true;
  }

  public get dialogTitle(): string {
    if (this.About) return `Discuss ${this.About.title}`;
    return this.isDirectMessage ? 'New direct message' : 'New conversation';
  }

  public get spaceLabel(): string {
    return this.SpaceName.trim() || 'this space';
  }

  public get teamOnlyLabel(): string {
    const org = this.StaffOrgName.trim();
    return org ? `${org} team only` : 'Team only';
  }

  public get showsTeamChoice(): boolean {
    return this.IsStaff && this.HasOutsideMembers && this.AllowedKinds.includes('Private');
  }

  public get showsDirectMessageChoice(): boolean {
    return this.People.length > 0;
  }

  public get isDirectMessage(): boolean {
    return !this.About && this.audience === 'DM' && this.showsDirectMessageChoice;
  }

  public get toId(): string {
    return this._toId || this.People[0]?.id || '';
  }

  public get toPerson(): NewConversationPerson | undefined {
    return this.People.find((p) => UUIDsEqual(p.id, this.toId));
  }

  public get toIsOutside(): boolean {
    return this.IsStaff && this.toPerson?.isOutside === true;
  }

  /** The design's live note under "To": who can read it, and whether it adds to an existing direct message. */
  public get directMessageNote(): string {
    const person = this.toPerson;
    if (!person) return 'Only the two of you can read this.';
    const outside = this.toIsOutside
      ? `${person.name} is ${person.orgName ? `at ${person.orgName}, ` : ''}outside ${this.StaffOrgName.trim() || 'your organization'}. `
      : '';
    return `${outside}Only the two of you can read this.${person.hasDirectMessage ? ' This adds to the conversation you already have.' : ''}`;
  }

  public get trimmedName(): string {
    return this.name.trim();
  }

  /** Kept for callers: whether a Team conversation can be started. */
  public get canShowPrivate(): boolean {
    return this.AllowedKinds.includes('Private');
  }

  /** Kept for callers; the design's dialog offers no Assistant conversation kind. */
  public get canShowAssistant(): boolean {
    return false;
  }

  public onNameInput(event: Event): void {
    this.name = (event.target as HTMLInputElement).value;
  }

  public onMessageInput(event: Event): void {
    this.firstMessage = (event.target as HTMLTextAreaElement).value;
  }

  public onToChange(event: Event): void {
    this._toId = (event.target as HTMLSelectElement).value;
  }

  public setAudience(audience: 'Shared' | 'Team' | 'DM'): void {
    this.audience = audience;
  }

  public ngOnDestroy(): void {
    if (this.refocusTimer !== undefined) clearTimeout(this.refocusTimer);
  }

  /** When a submit ends the controls come back on, and the topic field takes the focus again so a refusal is ready to fix. */
  private scheduleRefocus(): void {
    if (this.refocusTimer !== undefined) clearTimeout(this.refocusTimer);
    this.refocusTimer = setTimeout(() => {
      this.refocusTimer = undefined;
      if (!this.isDirectMessage) {
        this.nameInputElement?.nativeElement.focus();
      }
    }, 0);
  }

  public onCancel(): void {
    if (!this.IsSubmitting) {
      this.CancelRequested.emit();
    }
  }

  public onSubmit(): void {
    if (this.IsSubmitting) return;
    const message = this.firstMessage.trim();
    if (this.isDirectMessage) {
      const to = this.toPerson;
      if (!to || !message) return;
      this.DirectMessageSubmitted.emit({ toId: to.id, toName: to.name, message });
      return;
    }
    const clean = this.trimmedName;
    if (!clean || !message) return;
    const band = this.resolveBand();
    const payload: NewConversationSubmitPayload = {
      name: clean,
      kind: band === 'Team' ? 'Private' : this.sharedKind(),
      firstMessage: message,
      audience: band,
    };
    if (this.About) {
      payload.linkedAction = { mode: this.About.kind, targetId: this.About.id, targetTitle: this.About.title };
    }
    this.SubmitRequested.emit(payload);
  }

  /** A Team item keeps its conversation Team; otherwise Team only when the person could choose it and did. */
  private resolveBand(): 'Shared' | 'Team' {
    if (this.About?.band === 'Team') return 'Team';
    return this.audience === 'Team' && this.showsTeamChoice ? 'Team' : 'Shared';
  }

  /** A shared conversation is a topic where the space allows topics, and the general room's kind otherwise. */
  private sharedKind(): 'General' | 'Topic' {
    return this.AllowedKinds.includes('Topic') || this.About ? 'Topic' : 'General';
  }
}
