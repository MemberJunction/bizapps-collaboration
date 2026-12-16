import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { UUIDMap, UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { CollabToastService } from './toast';
import { AvatarTintOf, FileBadgeOf, InitialsOf } from './ui-helpers';
import type { CollabDec11TaskStatus } from './dec11-tasks.component';

/** Where a deliverable's formal sign-off stands, and who signs it. */
export interface CollabTaskSignOff {
  State: 'requested' | 'approved' | 'changes';
  ByName: string;
}

/** The task the drawer shows. */
export interface CollabTaskDrawerTask {
  Id: string;
  Title: string;
  Kind?: string | null;
  Band?: 'Team' | 'Shared';
  Status: CollabDec11TaskStatus;
  /** Why the task is blocked; shown in a card while its status is Blocked. */
  BlockedReason?: string | null;
  Priority?: string | null;
  OwnerName: string;
  OwnerExternal?: boolean;
  AssignedByName?: string | null;
  DueLabel: string;
  LateLabel?: string | null;
  Description?: string | null;
  /** Set on a sub-task: a sub-task has no sub-tasks of its own. */
  ParentId?: string | null;
  SignOff?: CollabTaskSignOff | null;
}

/** One sub-task in the drawer's checklist. */
export interface CollabTaskDrawerSubTask {
  Id: string;
  Title: string;
  OwnerName: string;
  DueLabel: string;
  Done: boolean;
}

/** One comment on the task. */
export interface CollabTaskDrawerComment {
  AuthorName: string;
  TimeLabel: string;
  Text: string;
}

/** The file the task is about. Pass it only when the viewer can see the file. */
export interface CollabTaskDrawerFile {
  Id: string;
  Title: string;
  Folder?: string | null;
  /** The file name or its kind (`pdf`, `xlsx`), for the type badge. */
  FileName: string;
}

/** A person who can own a task or a sub-task. */
export interface CollabTaskPerson {
  Id?: string | null;
  Name: string;
  IsExternal?: boolean;
}

/** Staff-only time and cost figures, already worded ("4.5 h (3.6 h billable)"). */
export interface CollabTaskTimeCost {
  Logged: string;
  Estimate: string;
  AIRuns: string;
}

export interface CollabTaskStatusChangeEvent {
  TaskId: string;
  Status: CollabDec11TaskStatus;
}

export interface CollabTaskDescriptionSaveEvent {
  TaskId: string;
  Description: string;
}

export interface CollabTaskCommentEvent {
  TaskId: string;
  Text: string;
}

export interface CollabTaskSubTaskAddEvent {
  ParentTaskId: string;
  Title: string;
  /** The chosen owner; null when no owner list was given (the parent task's owner then owns it). */
  Owner: CollabTaskPerson | null;
  /** `yyyy-mm-dd`, or null to use the parent task's due date. */
  DueDate: string | null;
}

export interface CollabTaskSubTaskToggleEvent {
  TaskId: string;
  Done: boolean;
}

/** A sign-off decision and the comment the design records with it. */
export interface CollabTaskSignOffDecisionEvent {
  TaskId: string;
  Comment: string;
}

const STATUSES: readonly CollabDec11TaskStatus[] = ['Open', 'In progress', 'Blocked', 'Done'];
const SIGNED_OFF_COMMENT = 'Signed off and approved.';
const CHANGES_DEFAULT_COMMENT = 'Requested revisions before final sign-off.';

/**
 * A task's details as a right-hand drawer: kind, audience and state chips, the blocked reason, the sign-off card, status,
 * owner and due date, the description (edit in place), the linked file, sub-tasks (tick and add), staff-only time and
 * cost, and comments. Render it while the drawer is open; it reports every change through outputs and the host saves it.
 */
@Component({
  selector: 'mjc-task-drawer',
  standalone: true,
  imports: [CollabDialogComponent, CollabIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (Task; as t) {
      <mjc-dlg #dlg Mode="drawer" [Title]="t.Title" (Closed)="Closed.emit()">
        <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1-5)" data-testid="task-drawer-chips">
          @if (t.Kind) {<span class="chip brand">{{ t.Kind }}</span>}
          @if (IsStaff && IsMixedSpace) {
            @if (t.Band === 'Team') {<span class="chip team" data-testid="task-drawer-band"><mjc-icon Name="lock" /> Team only</span>} @else {<span class="chip shared" data-testid="task-drawer-band"><mjc-icon Name="eye" /> Shared with {{ ClientLabel }}</span>}
          }
          @if (State === 'Blocked') {<span class="chip err">Blocked</span>}
          @if (t.Priority === 'High') {<span class="chip warn">High priority</span>}
        </div>
        @if (State === 'Blocked' && t.BlockedReason) {
          <div class="card warn-card pad" style="padding:var(--mj-space-2-5) var(--mj-space-3);font-size:var(--mj-text-sm)" data-testid="task-drawer-blocked"><strong>Blocked:</strong> {{ t.BlockedReason }}</div>
        }
        @if (SignOff) {
          <div class="signoff-card" data-testid="task-drawer-signoff">
            <div class="fw7 t-sm">{{ SignOffHeading }}</div>
            @if (MineToSign) {
              <p class="t-sm muted">Signing off confirms this deliverable is accepted as presented.</p>
              <div class="row"><button type="button" class="btn primary sm" data-testid="task-drawer-signoff-btn" (click)="OnSignOff()"><mjc-icon Name="check" /><span>Sign off</span></button><button type="button" class="btn sm" data-testid="task-drawer-changes-btn" (click)="OnAskForChanges()">Ask for changes</button></div>
            }
          </div>
        }
        <dl class="facts">
          <dt>Status</dt><dd>@if (MayEdit) {<select class="select" aria-label="Status" data-testid="task-drawer-status" (change)="OnStatusChange($event)">@for (opt of Statuses; track opt) {<option [selected]="opt === State">{{ opt }}</option>}</select>} @else {<span class="chip" data-testid="task-drawer-status-chip">{{ State }}</span>}</dd>
          <dt>Owner</dt><dd><span [class]="OwnerAvatarClass" aria-hidden="true">{{ OwnerInitials }}</span><span class="fw6">{{ t.OwnerName }}</span>@if (t.AssignedByName && t.AssignedByName !== t.OwnerName) {<span class="t-sm muted">assigned by {{ t.AssignedByName }}</span>}</dd>
          <dt>Due</dt><dd>{{ t.DueLabel }}@if (t.LateLabel && State !== 'Done') {&ngsp;·&ngsp;<span class="late">{{ t.LateLabel }}</span>}</dd>
        </dl>
        <section class="col" style="gap:var(--mj-space-1-5)" data-testid="task-drawer-description">
          <div class="sec-head"><h3 class="sec-title"><mjc-icon Name="info" /><span>Description</span></h3>@if (!DescEditing && Description && MayEdit) {<button type="button" class="btn ghost sm" data-testid="task-drawer-desc-edit" (click)="OnEditDescription()"><mjc-icon Name="edit" /><span>Edit</span></button>}</div>
          @if (DescEditing) {
            <textarea #descArea class="textarea" id="task-desc" rows="3" style="width:100%" aria-label="Description" placeholder="What does done look like?" data-testid="task-drawer-desc-input" [value]="Description"></textarea>
            <div class="row"><button type="button" class="btn sm" data-testid="task-drawer-desc-save" (click)="OnSaveDescription(descArea.value)">Save description</button>@if (Description) {<button type="button" class="btn ghost sm" data-testid="task-drawer-desc-cancel" (click)="OnCancelDescription()">Cancel</button>}</div>
          } @else if (Description) {
            <p class="secondary" style="line-height:1.55">{{ Description }}</p>
          } @else {
            <p class="t-sm muted">No description yet.</p>
          }
        </section>
        @if (LinkedFile; as file) {
          <section class="col" data-testid="task-drawer-file"><h3 class="sec-title"><mjc-icon Name="file" /><span>Linked file</span></h3><button type="button" class="card pad row link-card" data-testid="task-drawer-file-open" (click)="FileOpened.emit(file.Id)"><span [class]="'ftype ' + FileBadge.Class + ' sm'">{{ FileBadge.Label }}</span><span class="grow" style="min-width:0"><span class="fw6 t-sm ellipsis" style="display:block">{{ file.Title }}</span><span class="t-xs muted">{{ file.Folder ? file.Folder + ' · ' : '' }}Open file</span></span></button></section>
        }
        @if (SubTasks.length || CanAddSubTask) {
          <section class="col" style="gap:var(--mj-space-1-5)" data-testid="task-drawer-subtasks">
            <h3 class="sec-title"><mjc-icon Name="tasks" /><span>Sub-tasks{{ SubTasks.length ? ' (' + SubTasksDone + ' of ' + SubTasks.length + ' done)' : '' }}</span></h3>
            @if (SubTasks.length) {
              <div class="check-list">
                @for (kid of SubTasks; track kid.Id) {
                  <label class="row t-sm" style="cursor:pointer"><input type="checkbox" [checked]="IsKidDone(kid)" [disabled]="!MayEdit" [attr.data-testid]="'task-drawer-sub-' + kid.Id" (change)="OnKidChecked(kid, $event)" /><span class="grow" [class.done-text]="IsKidDone(kid)">{{ kid.Title }}</span><span class="t-xs muted" style="white-space:nowrap">{{ FirstName(kid.OwnerName) }} · {{ kid.DueLabel }}</span></label>
                }
              </div>
            }
            @if (CanAddSubTask) {
              <div class="sub-new"><input #newSub class="input" id="new-sub" aria-label="New sub-task" placeholder="Add a sub-task…" data-testid="task-drawer-sub-title" (keydown)="OnNewSubKey($event, newSub, newSubOwner, newSubDue)" /><div class="row"><select #newSubOwner class="select grow" id="new-sub-w" aria-label="Sub-task owner" data-testid="task-drawer-sub-owner">@for (person of People; track $index) {<option [selected]="SameName(person.Name, t.OwnerName)">{{ person.Name }}</option>}</select><input #newSubDue class="input" type="date" id="new-sub-d" aria-label="Sub-task due date. Leave empty to use the parent task's date" title="Due date. Empty uses the parent task's date" data-testid="task-drawer-sub-due" /><button type="button" class="btn sm" data-testid="task-drawer-sub-add" (click)="OnAddSubTask(newSub, newSubOwner, newSubDue)">Add</button></div></div>
            }
          </section>
        }
        @if (IsStaff && TimeCost) {
          <details class="team-cost" data-testid="task-drawer-time-cost"><summary class="t-sm"><mjc-icon Name="lock" /><span>Time &amp; cost</span><span class="t-xs muted" style="font-weight:500">{{ TeamOnlyLabel }}, never sent to clients</span></summary>
            <dl class="facts"><dt>Logged</dt><dd class="t-sm">{{ TimeCost.Logged }}</dd><dt>Estimate</dt><dd class="t-sm">{{ TimeCost.Estimate }}</dd><dt>AI runs</dt><dd class="t-sm">{{ TimeCost.AIRuns }}</dd></dl>
          </details>
        }
        <section class="col" style="gap:var(--mj-space-2)" data-testid="task-drawer-comments">
          <h3 class="sec-title"><mjc-icon Name="chat" /><span>Comments ({{ AllComments.length }})</span></h3>
          @for (c of AllComments; track $index) {
            <div class="quote-box"><div class="t-xs"><strong>{{ c.AuthorName }}</strong>&ngsp;<span class="muted">{{ c.TimeLabel }}</span></div><div style="margin-top:var(--mj-space-0-5)">{{ c.Text }}</div></div>
          } @empty {
            <p class="t-sm muted">No comments yet.</p>
          }
          @if (CanWrite) {
            <div class="row"><input #cmt class="input grow" id="task-cmt" aria-label="New comment" placeholder="Write a comment…" data-testid="task-drawer-comment-input" (keydown)="OnCommentKey($event, cmt)" /><button type="button" class="btn sm" data-testid="task-drawer-comment-post" (click)="OnPostComment(cmt)">Post</button></div>
          }
        </section>
        <ng-container ngProjectAs="[dlgFoot]">@if (CanWrite) {<button type="button" class="btn sm" data-testid="task-drawer-discuss" (click)="DiscussRequested.emit(t.Id)"><mjc-icon Name="chat" /><span>Discuss in chat</span></button>}<button type="button" class="btn sm" style="margin-left:auto" data-testid="task-drawer-close" (click)="dlg.Close()">Close</button></ng-container>
      </mjc-dlg>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabTaskDrawerComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly toasts = inject(CollabToastService);

  private task: CollabTaskDrawerTask | null = null;
  private subTasks: ReadonlyArray<CollabTaskDrawerSubTask> = [];
  private comments: ReadonlyArray<CollabTaskDrawerComment> = [];

  // Changes made here show at once and stay until the data the host feeds back agrees with them.
  private statusOverride: CollabDec11TaskStatus | null = null;
  private descriptionOverride: string | null = null;
  private signOffOverride: CollabTaskSignOff['State'] | null = null;
  private readonly kidDoneOverrides = new UUIDMap<boolean>();
  private pendingComments: CollabTaskDrawerComment[] = [];
  private editingDescription = false;

  @ViewChild('descArea') private descArea?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('cmt') private commentInput?: ElementRef<HTMLInputElement>;

  /** The task to show. Null renders nothing. */
  @Input()
  public set Task(value: CollabTaskDrawerTask | null) {
    const sameTask = value != null && this.task != null && UUIDsEqual(value.Id, this.task.Id);
    this.task = value;
    if (!sameTask) {
      this.statusOverride = null;
      this.descriptionOverride = null;
      this.signOffOverride = null;
      this.kidDoneOverrides.Clear();
      this.pendingComments = [];
      this.editingDescription = false;
    } else if (value) {
      if (this.statusOverride === value.Status) this.statusOverride = null;
      if (this.descriptionOverride === (value.Description ?? '')) this.descriptionOverride = null;
      if (this.signOffOverride === value.SignOff?.State) this.signOffOverride = null;
    }
    this.cdr.markForCheck();
  }

  public get Task(): CollabTaskDrawerTask | null {
    return this.task;
  }

  @Input()
  public set SubTasks(value: ReadonlyArray<CollabTaskDrawerSubTask>) {
    this.subTasks = value ?? [];
    for (const kid of this.subTasks) {
      if (this.kidDoneOverrides.Get(kid.Id) === kid.Done) this.kidDoneOverrides.Delete(kid.Id);
    }
    this.cdr.markForCheck();
  }

  public get SubTasks(): ReadonlyArray<CollabTaskDrawerSubTask> {
    return this.subTasks;
  }

  @Input()
  public set Comments(value: ReadonlyArray<CollabTaskDrawerComment>) {
    this.comments = value ?? [];
    this.pendingComments = this.pendingComments.filter((p) => !this.comments.some((c) => c.Text === p.Text));
    this.cdr.markForCheck();
  }

  public get Comments(): ReadonlyArray<CollabTaskDrawerComment> {
    return this.comments;
  }

  @Input() public LinkedFile: CollabTaskDrawerFile | null = null;
  /** The people who can own a sub-task: the space's staff, then its outside members. */
  @Input() public People: ReadonlyArray<CollabTaskPerson> = [];
  /** Staff-only time and cost. Null hides the section. */
  @Input() public TimeCost: CollabTaskTimeCost | null = null;
  /** The viewer is firm staff (not a client, not a client preview). */
  @Input() public IsStaff = false;
  /** The viewer may post and change things in this space (false while closed or previewing as a client). */
  @Input() public CanWrite = false;
  @Input() public CurrentUserName = '';
  /** The space has people from outside the firm. */
  @Input() public IsMixedSpace = true;
  @Input() public ClientOrgName = '';
  @Input() public FirmName = '';

  @Output() public Closed = new EventEmitter<void>();
  @Output() public StatusChanged = new EventEmitter<CollabTaskStatusChangeEvent>();
  @Output() public DescriptionSaved = new EventEmitter<CollabTaskDescriptionSaveEvent>();
  @Output() public CommentPosted = new EventEmitter<CollabTaskCommentEvent>();
  @Output() public SubTaskAdded = new EventEmitter<CollabTaskSubTaskAddEvent>();
  @Output() public SubTaskToggled = new EventEmitter<CollabTaskSubTaskToggleEvent>();
  @Output() public SignedOff = new EventEmitter<CollabTaskSignOffDecisionEvent>();
  @Output() public ChangesRequested = new EventEmitter<CollabTaskSignOffDecisionEvent>();
  /** Discuss in chat: the host starts a conversation about this task. */
  @Output() public DiscussRequested = new EventEmitter<string>();
  /** The linked file was clicked. */
  @Output() public FileOpened = new EventEmitter<string>();

  public readonly Statuses = STATUSES;

  public get State(): CollabDec11TaskStatus {
    return this.statusOverride ?? this.task?.Status ?? 'Open';
  }

  public get Description(): string {
    return this.descriptionOverride ?? this.task?.Description ?? '';
  }

  public get SignOff(): CollabTaskSignOff | null {
    const signOff = this.task?.SignOff;
    if (!signOff) return null;
    return this.signOffOverride ? { ...signOff, State: this.signOffOverride } : signOff;
  }

  /** Staff change any task; anyone else only their own. */
  public get MayEdit(): boolean {
    return this.CanWrite && (this.IsStaff || this.isMine);
  }

  public get CanAddSubTask(): boolean {
    return this.MayEdit && this.IsStaff && !this.task?.ParentId;
  }

  public get MineToSign(): boolean {
    const signOff = this.SignOff;
    return signOff?.State === 'requested' && this.SameName(signOff.ByName, this.CurrentUserName) && this.CanWrite;
  }

  public get SignOffHeading(): string {
    const signOff = this.SignOff;
    if (!signOff || !this.task) return '';
    if (signOff.State === 'requested' && this.MineToSign) return `${this.task.OwnerName} requested your sign-off`;
    const you = this.SameName(signOff.ByName, this.CurrentUserName);
    if (signOff.State === 'approved') return `Signed off by ${you ? 'you' : signOff.ByName}`;
    if (signOff.State === 'changes') return `${you ? 'You' : signOff.ByName} asked for changes`;
    return you ? 'Needs your sign-off' : `Waiting for ${signOff.ByName} to sign off`;
  }

  public get DescEditing(): boolean {
    return this.MayEdit && (this.editingDescription || !this.Description);
  }

  public get OwnerInitials(): string {
    return InitialsOf(this.task?.OwnerName);
  }

  public get OwnerAvatarClass(): string {
    const ext = this.task?.OwnerExternal && this.IsStaff ? ' ext' : '';
    return `av ${AvatarTintOf(this.task?.OwnerName)} sm${ext}`;
  }

  public get FileBadge(): { Label: string; Class: string } {
    return FileBadgeOf(this.LinkedFile?.FileName);
  }

  public get SubTasksDone(): number {
    return this.subTasks.filter((k) => this.IsKidDone(k)).length;
  }

  public get AllComments(): CollabTaskDrawerComment[] {
    return [...this.comments, ...this.pendingComments];
  }

  public get ClientLabel(): string {
    return this.ClientOrgName || 'the client';
  }

  public get TeamOnlyLabel(): string {
    return this.FirmName ? `${this.FirmName} team only` : 'Team only';
  }

  public IsKidDone(kid: CollabTaskDrawerSubTask): boolean {
    return this.kidDoneOverrides.Get(kid.Id) ?? kid.Done;
  }

  public FirstName(name: string): string {
    return name.trim().split(/\s+/)[0] ?? '';
  }

  public SameName(a: string, b: string): boolean {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }

  // ---- Actions ----

  public OnStatusChange(event: Event): void {
    const task = this.task;
    const status = STATUSES.find((s) => s === (event.target as HTMLSelectElement).value);
    if (!task || !status) return;
    this.statusOverride = status;
    this.StatusChanged.emit({ TaskId: task.Id, Status: status });
    this.cdr.markForCheck();
  }

  public OnEditDescription(): void {
    this.editingDescription = true;
    this.cdr.detectChanges();
    this.descArea?.nativeElement.focus();
  }

  public OnSaveDescription(value: string): void {
    const task = this.task;
    if (!task) return;
    const description = value.trim();
    this.descriptionOverride = description;
    this.editingDescription = false;
    this.DescriptionSaved.emit({ TaskId: task.Id, Description: description });
    this.toasts.Show('Description saved');
    this.cdr.markForCheck();
  }

  public OnCancelDescription(): void {
    this.editingDescription = false;
    this.cdr.markForCheck();
  }

  public OnSignOff(): void {
    const task = this.task;
    if (!task) return;
    this.signOffOverride = 'approved';
    this.statusOverride = 'Done';
    this.addPendingComment(SIGNED_OFF_COMMENT);
    this.SignedOff.emit({ TaskId: task.Id, Comment: SIGNED_OFF_COMMENT });
    this.toasts.Show('Deliverable signed off');
    this.cdr.markForCheck();
  }

  /** Ask for changes: the comment box's text goes with it, or a standard line when it is empty. */
  public OnAskForChanges(): void {
    const task = this.task;
    if (!task) return;
    const input = this.commentInput?.nativeElement;
    const comment = input?.value.trim() || CHANGES_DEFAULT_COMMENT;
    if (input) input.value = '';
    this.signOffOverride = 'changes';
    this.addPendingComment(comment);
    this.ChangesRequested.emit({ TaskId: task.Id, Comment: comment });
    this.toasts.Show('Sent back for changes');
    this.cdr.markForCheck();
  }

  public OnPostComment(input: HTMLInputElement): void {
    const task = this.task;
    const text = input.value.trim();
    if (!task || !text) return;
    input.value = '';
    this.addPendingComment(text);
    this.CommentPosted.emit({ TaskId: task.Id, Text: text });
    this.cdr.markForCheck();
  }

  public OnCommentKey(event: KeyboardEvent, input: HTMLInputElement): void {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    this.OnPostComment(input);
    input.focus();
  }

  public OnAddSubTask(titleInput: HTMLInputElement, ownerSelect: HTMLSelectElement, dueInput: HTMLInputElement): void {
    const task = this.task;
    const title = titleInput.value.trim();
    if (!task || !title) return;
    const owner = this.People.find((p) => p.Name === ownerSelect.value) ?? null;
    const dueDate = dueInput.value || null;
    titleInput.value = '';
    dueInput.value = '';
    this.SubTaskAdded.emit({ ParentTaskId: task.Id, Title: title, Owner: owner, DueDate: dueDate });
    this.cdr.markForCheck();
  }

  public OnNewSubKey(event: KeyboardEvent, titleInput: HTMLInputElement, ownerSelect: HTMLSelectElement, dueInput: HTMLInputElement): void {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    this.OnAddSubTask(titleInput, ownerSelect, dueInput);
    titleInput.focus();
  }

  public OnKidChecked(kid: CollabTaskDrawerSubTask, event: Event): void {
    const done = (event.target as HTMLInputElement).checked;
    this.setKidDone(kid, done);
    this.toasts.Show(done ? 'Task completed' : 'Task reopened', () => {
      this.setKidDone(kid, !done);
      this.toasts.Show(done ? 'Task reopened' : 'Task completed');
    });
  }

  private setKidDone(kid: CollabTaskDrawerSubTask, done: boolean): void {
    this.kidDoneOverrides.Set(kid.Id, done);
    this.SubTaskToggled.emit({ TaskId: kid.Id, Done: done });
    this.cdr.markForCheck();
  }

  private get isMine(): boolean {
    return this.task != null && this.CurrentUserName.trim() !== '' && this.SameName(this.task.OwnerName, this.CurrentUserName);
  }

  private addPendingComment(text: string): void {
    this.pendingComments = [...this.pendingComments, { AuthorName: this.CurrentUserName, TimeLabel: 'Just now', Text: text }];
  }
}
