import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, OnInit, Output, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UUIDsEqual } from '@memberjunction/global';
import { MarkdownModule } from '@memberjunction/ng-markdown';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { CollabToastService } from './toast';
import { FileBadgeOf, TileTintOf } from './ui-helpers';
import type { SpaceBand } from './types';

export type CollabAssistantScopeMode = 'this-space' | 'sub-spaces';

export interface CollabAssistantSourceReceipt {
  Id: string;
  Title: string;
  Band: SpaceBand;
  SpaceName?: string;
  Excerpt?: string;
  FileId?: string | null;
}

export interface CollabAssistantPlanStep {
  Id: string;
  Title: string;
  Detail?: string;
}

export interface CollabAssistantMessage {
  Id: string;
  Role: 'user' | 'assistant';
  Text: string;
  Timestamp?: string;
  Sources?: readonly CollabAssistantSourceReceipt[];
  PlanSteps?: readonly CollabAssistantPlanStep[];
  PlanStatus?: 'pending' | 'approved' | 'adjusted';
}

export interface CollabAssistantSpaceOption {
  Id: string;
  Name: string;
  Subtitle?: string;
  SubSpaceCount?: number;
  ClientLabel?: string;
  IsMixedSpace?: boolean;
  ExcludedSubSpaceNames?: readonly string[];
  /** The space's type name: picks the tile's tint in the space picker. */
  TypeName?: string;
  /** The space's tile icon in the space picker. Default: layers. */
  Icon?: CollabIconName;
}

export interface CollabAssistantSendEvent {
  Text: string;
  SpaceId: string | null;
  ScopeMode: CollabAssistantScopeMode;
  ClientSafeMode: boolean;
  PlanFirst: boolean;
}

/** Fail-closed receipt filter: never lets Team receipts surface in client, preview, or Client-safe mode. */
export function filterAssistantReceiptsForViewer(
  receipts: readonly CollabAssistantSourceReceipt[],
  allowTeam: boolean,
): CollabAssistantSourceReceipt[] {
  if (allowTeam) {
    return [...receipts];
  }
  return receipts.filter((r) => r.Band !== 'Team');
}

/** Formats the explicit excluded sub-spaces notice text. */
export function formatExcludedSubSpacesNotice(names: readonly string[]): string {
  const cleaned = names.map((n) => n.trim()).filter((n) => n.length > 0);
  if (cleaned.length === 0) {
    return '';
  }
  if (cleaned.length === 1) {
    return `${cleaned[0]} is excluded by its space settings.`;
  }
  return `${cleaned.join(', ')} are excluded by their space settings.`;
}

/** Below this width of the `.mjc-ui` surface the panel is a full view instead of a side panel (the design's phone breakpoint). */
const NARROW_SURFACE_PX = 720;
/** The space picker offers at most this many spaces, as the design does. */
const SPACE_PICKS_MAX = 7;

/**
 * The private Space Assistant: a side panel on a wide surface, a full view on a phone. Answers stay grounded in one space at a
 * time, Team receipts never reach a client or Client-safe view, and Plan first is offered to staff only. Every answer and receipt
 * comes from the host (the space agent); the panel never makes one up.
 */
@Component({
  selector: 'mjc-space-assistant-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, CollabIconComponent, MarkdownModule],
  template: `
    @if (Open) {
      @if (isNarrow) {
        <main class="main-pane flush" data-testid="space-assistant-panel"><ng-container *ngTemplateOutlet="inner; context: { $implicit: true }" /></main>
      } @else {
        <aside class="assistant-panel" aria-label="Space Assistant, private to you" data-testid="space-assistant-panel"><ng-container *ngTemplateOutlet="inner; context: { $implicit: false }" /></aside>
      }
    }

    <ng-template #inner let-full>
      <div class="assistant-head" data-testid="ap-header">
        <span class="ai-av sm"><mjc-icon Name="spark" /></span>
        <span class="fw7 grow">Space Assistant</span>
        @if (clientSafe) {
          <span class="chip shared" data-testid="ap-client-safe-chip"><mjc-icon Name="eye" /> Client-safe</span>
        }
        <span class="only-you" data-testid="ap-only-you-badge">Only you</span>
        @if (!full) {
          <button type="button" class="icon-btn" data-act="assistant" aria-label="Close Space Assistant" data-testid="ap-close-btn" (click)="CloseRequested.emit()"><mjc-icon Name="x" /></button>
        }
      </div>

      @if (needsSpaceSelection) {
        <div class="assistant-body" data-testid="ap-home-space-picker">
          <div class="fw7">Which space should the Assistant look in?</div>
          <p class="t-sm muted">Answers stay grounded in one space at a time so two clients never mix.</p>
          <div class="col" style="gap:var(--mj-space-1)">@for (space of spacePicks; track space.Id) {<button type="button" class="rail-item" data-act="ai-pick-space" [attr.data-id]="space.Id" [attr.data-testid]="'ap-space-option-' + space.Id" [disabled]="isDisabled" (click)="selectSpace(space)"><span class="rail-l"><span class="tile {{ tintOf(space) }} sm" aria-hidden="true"><mjc-icon [Name]="space.Icon || 'layers'" /></span><span class="rail-lbl">{{ space.Name }}</span></span><span class="t-xs muted">{{ space.Subtitle }}</span></button>}</div>
        </div>
      } @else {
        @if (hasControls) {
          <button type="button" class="ai-sum" data-act="ai-settings" [attr.aria-expanded]="settingsOpen" aria-controls="ai-ctrl" data-testid="ap-summary" (click)="settingsOpen = !settingsOpen"><span class="ai-sum-k">Using</span><span class="ai-sum-v">{{ summaryText }}</span><span class="ai-sum-go">{{ settingsOpen ? 'Done' : 'Change' }}</span></button>
        } @else {
          <div class="ai-sum" data-testid="ap-summary"><span class="ai-sum-k">Using</span><span class="ai-sum-v">{{ summaryText }}</span></div>
        }
        <div class="assistant-ctrl" id="ai-ctrl" [hidden]="!(settingsOpen && hasControls)" data-testid="ap-scope-controls">
          <div class="row" style="justify-content:space-between">
            <span class="t-sm muted">Looking in</span>
            @if (effectiveSubSpaceCount) {
              <select class="select" id="ai-scope" style="height:28px;font-size:var(--mj-text-xs)" aria-label="Looking in" data-testid="ap-scope-select" (change)="onScopeChange($event)"><option value="this-space" [selected]="ScopeMode === 'this-space'">{{ activeSpaceName }} only</option><option value="sub-spaces" [selected]="ScopeMode === 'sub-spaces'">{{ activeSpaceName }} &amp; {{ effectiveSubSpaceCount }} sub-spaces</option></select>
            } @else {
              <strong class="t-sm">{{ activeSpaceName }}</strong>
            }
            @if (OpenedFromHome) {
              <button type="button" class="btn ghost sm" data-act="ai-change-space" data-testid="ap-change-space-btn" (click)="requestSpaceChange()">Change</button>
            }
          </div>
          @if (showSourceControls) {
            <div class="row" style="justify-content:space-between" data-testid="ap-sources-control">
              <span class="t-sm muted">Sources</span>
              <div class="seg" role="group" aria-label="Assistant sources">
                <button type="button" class="seg-btn" data-act="ai-src" data-id="all" data-testid="ap-sources-team-shared" [attr.aria-pressed]="!ClientSafeMode" (click)="setClientSafeMode(false)">Team + Shared</button>
                <button type="button" class="seg-btn" data-act="ai-src" data-id="shared" data-testid="ap-sources-client-only" [attr.aria-pressed]="ClientSafeMode" (click)="setClientSafeMode(true)">{{ effectiveClientLabel }} only</button>
              </div>
            </div>
          }
          @if (showStaffControls) {
            <label class="row t-sm" style="cursor:pointer" data-testid="ap-plan-first-control"><input type="checkbox" id="ai-plan" data-testid="ap-plan-first-checkbox" [checked]="PlanFirst" (change)="onPlanFirstToggle($event)">&ngsp;<span><strong>Plan first</strong>&ngsp;<span class="muted">(confirm steps before answering)</span></span></label>
          }
          @if (ScopeMode === 'sub-spaces' && excludedNoticeText) {
            <p class="t-xs muted" data-testid="ap-excluded-subspaces-notice"><mjc-icon Name="info" /> {{ excludedNoticeText }}</p>
          }
        </div>
        <div class="assistant-body" id="ai-log" data-testid="ap-messages">
          @if (isDisabled) {
            <p class="t-sm muted" role="status" data-testid="ap-disabled-banner">{{ DisabledReason }}</p>
          }
          @for (msg of Messages; track msg.Id) {
            <div class="ai-msg" [class.bot]="msg.Role === 'assistant'" [class.me]="msg.Role === 'user'" [attr.data-testid]="'ap-message-' + msg.Id">
              @if (msg.Role === 'assistant') {
                <div class="ai-msg-who"><span class="ai-av sm"><mjc-icon Name="spark" /></span><span class="fw7 t-sm">Space Assistant</span><span class="t-xs muted">{{ msg.Timestamp }}</span></div>
              } @else {
                <div class="ai-msg-who"><span class="sr-only">You</span><span class="t-xs muted">{{ msg.Timestamp }}</span></div>
              }
              <div class="ai-msg-text"><mj-markdown [data]="msg.Text" [enableCollapsibleHeadings]="false" [OpenLinksInNewTab]="true"></mj-markdown></div>
              @if (showStaffControls && msg.Role === 'assistant' && msg.PlanSteps?.length) {
                <ol style="margin:var(--mj-space-1-5) 0 var(--mj-space-2);padding-left:var(--mj-space-5);font-size:var(--mj-text-xs);line-height:1.5" [attr.data-testid]="'ap-plan-' + msg.Id">@for (step of msg.PlanSteps ?? []; track step.Id) {<li>{{ step.Title }}{{ step.Detail ? ': ' + step.Detail : '' }}</li>}</ol>
                @if (msg.PlanStatus === 'approved') {
                  <p class="t-xs muted">Approved</p>
                } @else if (msg.PlanStatus !== 'adjusted') {
                  <div class="row"><button type="button" class="btn primary sm" data-act="ai-plan-go" [attr.data-testid]="'ap-plan-approve-' + msg.Id" (click)="PlanApproved.emit(msg.Id)">Go ahead</button><button type="button" class="btn sm" data-act="ai-plan-edit" [attr.data-testid]="'ap-plan-adjust-' + msg.Id" (click)="adjustPlan(msg.Id)">Adjust</button></div>
                }
              }
              @if (msg.Role === 'assistant' && visibleReceiptsFor(msg).length) {
                <details class="receipt-box" [attr.data-testid]="'ap-receipts-' + msg.Id">
                  <summary [attr.data-testid]="'ap-receipts-summary-' + msg.Id"><mjc-icon Name="shield" /><span>Used <strong>{{ receiptCountLabel(msg) }}</strong></span><span style="margin-left:auto;color:var(--mj-text-link);font-weight:600">Inspect</span></summary>
                  <div class="receipt-list">@for (source of visibleReceiptsFor(msg); track source.Id) {<button type="button" class="receipt-item" data-act="doc" [attr.data-testid]="'ap-receipt-row-' + source.Id" (click)="SourceClicked.emit(source)"><span class="ftype sm {{ badgeOf(source).Class }}">{{ badgeOf(source).Label }}</span><span class="fw6 ellipsis">@if (showsLock(source)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="teamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ source.Title }}</span></button>}</div>
                </details>
              }
            </div>
          } @empty {
            <p class="t-sm muted">Ask privately about anything in {{ activeSpaceName }}. Answers show every file they cite.</p>
          }
        </div>
        <div class="ap-composer" style="padding:var(--mj-space-2-5) var(--mj-space-3-5) var(--mj-space-3);border-top:1px solid var(--mj-border-default);background:var(--mj-bg-surface)" data-testid="ap-composer">
          <form class="composer-card" data-form="assistant" (submit)="onSubmit($event)">
            <div class="composer-inner" style="flex-direction:row;align-items:center">
              <input id="ai-input" class="composer-ta" [placeholder]="'Ask privately about ' + activeSpaceName + '…'" style="min-height:28px" autocomplete="off" aria-label="Ask the Space Assistant privately" data-testid="ap-composer-input" [value]="draftText" [disabled]="isDisabled" (input)="onDraftInput($event)">
              <button type="submit" class="btn primary sm" aria-label="Send" data-testid="ap-send-btn" [disabled]="isDisabled || IsSending"><mjc-icon Name="send" /></button>
            </div>
          </form>
        </div>
      }
    </ng-template>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabSpaceAssistantPanelComponent implements OnInit {
  @Input()
  public set Open(value: boolean) {
    const opening = value && !this.open;
    this.open = value;
    if (opening) {
      this.measure();
      this.focusComposerSoon();
    }
  }
  public get Open(): boolean {
    return this.open;
  }
  private open = true;

  /** Kept for the host's binding. The side panel's overlay on a mid-width surface comes from the shared stylesheet. */
  @Input() public LayoutMode: 'push' | 'overlay' = 'push';
  @Input() public SpaceName = '';
  @Input() public SelectedSpaceId: string | null = null;
  @Input() public OpenedFromHome = false;
  @Input() public SpaceOptions: readonly CollabAssistantSpaceOption[] = [];
  @Input() public SubSpaceCount = 0;
  @Input() public ExcludedSubSpaceNames: readonly string[] = [];
  @Input() public IsStaff = true;
  @Input() public IsClientPreview = false;
  @Input() public IsMixedSpace = true;
  @Input() public ClientLabel = 'Client';
  @Input() public ScopeMode: CollabAssistantScopeMode = 'this-space';
  @Input() public ClientSafeMode = false;
  @Input() public PlanFirst = false;
  @Input() public DisabledReason: string | null = null;
  @Input() public IsSending = false;
  /** The staff organization's display name, as a Team receipt's lock names it ("{StaffOrgName} team only"). */
  @Input() public StaffOrgName = '';

  @Input()
  public set Messages(value: readonly CollabAssistantMessage[]) {
    const grew = value.length > this.messages.length;
    this.messages = value;
    if (grew) this.scrollLogSoon();
  }
  public get Messages(): readonly CollabAssistantMessage[] {
    return this.messages;
  }
  private messages: readonly CollabAssistantMessage[] = [];

  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public SpaceSelected = new EventEmitter<CollabAssistantSpaceOption>();
  @Output() public SpaceChangeRequested = new EventEmitter<void>();
  @Output() public ScopeModeChanged = new EventEmitter<CollabAssistantScopeMode>();
  @Output() public ClientSafeModeChanged = new EventEmitter<boolean>();
  @Output() public PlanFirstChanged = new EventEmitter<boolean>();
  @Output() public PlanApproved = new EventEmitter<string>();
  @Output() public PlanAdjusted = new EventEmitter<string>();
  @Output() public SourceClicked = new EventEmitter<CollabAssistantSourceReceipt>();
  @Output() public MessageSent = new EventEmitter<CollabAssistantSendEvent>();

  public draftText = '';
  /** The "Using … Change" row is open: the controls show. */
  public settingsOpen = false;
  /** The surface is phone-sized: the panel is a full view. */
  public isNarrow = false;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly toasts = inject(CollabToastService);

  public ngOnInit(): void {
    this.measure();
  }

  @HostListener('window:resize')
  public onWindowResize(): void {
    const was = this.isNarrow;
    this.measure();
    if (was !== this.isNarrow) this.cdr.markForCheck();
  }

  public get isDisabled(): boolean {
    return (this.DisabledReason ?? '').trim().length > 0;
  }

  public get needsSpaceSelection(): boolean {
    return this.OpenedFromHome && !this.SelectedSpaceId;
  }

  public get spacePicks(): readonly CollabAssistantSpaceOption[] {
    return this.SpaceOptions.slice(0, SPACE_PICKS_MAX);
  }

  public get selectedSpaceOption(): CollabAssistantSpaceOption | null {
    if (!this.SelectedSpaceId) {
      return null;
    }
    return this.SpaceOptions.find((s) => UUIDsEqual(s.Id, this.SelectedSpaceId)) ?? null;
  }

  public get activeSpaceName(): string {
    return this.selectedSpaceOption?.Name ?? this.SpaceName;
  }

  public get effectiveSubSpaceCount(): number {
    return this.selectedSpaceOption?.SubSpaceCount ?? this.SubSpaceCount;
  }

  public get effectiveExcludedNames(): readonly string[] {
    if (this.ExcludedSubSpaceNames.length > 0) {
      return this.ExcludedSubSpaceNames;
    }
    return this.selectedSpaceOption?.ExcludedSubSpaceNames ?? [];
  }

  public get excludedNoticeText(): string {
    return formatExcludedSubSpacesNotice(this.effectiveExcludedNames);
  }

  public get showStaffControls(): boolean {
    return this.IsStaff && !this.IsClientPreview;
  }

  public get effectiveIsMixedSpace(): boolean {
    return this.selectedSpaceOption?.IsMixedSpace ?? this.IsMixedSpace;
  }

  public get showSourceControls(): boolean {
    return this.showStaffControls && this.effectiveIsMixedSpace;
  }

  public get effectiveClientLabel(): string {
    const label = this.selectedSpaceOption?.ClientLabel ?? this.ClientLabel;
    return label.trim() || 'Client';
  }

  /** Staff answering only from what the client can see: the head says so. */
  public get clientSafe(): boolean {
    return this.showSourceControls && this.ClientSafeMode;
  }

  public get allowTeamReceipts(): boolean {
    return this.showStaffControls && !this.ClientSafeMode;
  }

  /** The "Using …" row offers controls when there are sub-spaces, staff options, or a space to change. */
  public get hasControls(): boolean {
    return this.effectiveSubSpaceCount > 0 || this.showStaffControls || this.OpenedFromHome;
  }

  public get summaryText(): string {
    const kids = this.effectiveSubSpaceCount;
    const where = this.ScopeMode === 'sub-spaces' && kids ? `${this.activeSpaceName} & ${kids} sub-spaces` : this.activeSpaceName;
    const sources = this.clientSafe
      ? `${this.effectiveClientLabel} only`
      : this.showSourceControls
        ? 'Team + Shared'
        : this.showStaffControls
          ? 'Your authorized files'
          : 'Files shared with you';
    return [where, sources, this.showStaffControls && this.PlanFirst ? 'Plan first' : ''].filter(Boolean).join(' · ');
  }

  public get teamOnlyTitle(): string {
    const org = this.StaffOrgName.trim();
    return org ? `${org} team only` : 'Team only';
  }

  public get canSend(): boolean {
    return !this.isDisabled && !this.IsSending && !this.needsSpaceSelection && this.draftText.trim().length > 0;
  }

  public tintOf(space: CollabAssistantSpaceOption): string {
    return TileTintOf(space.TypeName);
  }

  public badgeOf(source: CollabAssistantSourceReceipt): { Label: string; Class: string } {
    return FileBadgeOf(source.Title);
  }

  public showsLock(source: CollabAssistantSourceReceipt): boolean {
    return this.showStaffControls && source.Band === 'Team' && this.effectiveIsMixedSpace;
  }

  public selectSpace(option: CollabAssistantSpaceOption): void {
    if (this.isDisabled) {
      return;
    }
    this.SelectedSpaceId = option.Id;
    this.SpaceSelected.emit(option);
    this.focusComposerSoon();
  }

  public requestSpaceChange(): void {
    this.SelectedSpaceId = null;
    this.SpaceChangeRequested.emit();
  }

  public setScopeMode(mode: CollabAssistantScopeMode): void {
    this.ScopeMode = mode;
    this.ScopeModeChanged.emit(mode);
  }

  public onScopeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.setScopeMode(value === 'sub-spaces' ? 'sub-spaces' : 'this-space');
  }

  public setClientSafeMode(enabled: boolean): void {
    if (!this.showSourceControls) {
      return;
    }
    this.ClientSafeMode = enabled;
    this.ClientSafeModeChanged.emit(enabled);
  }

  public onPlanFirstToggle(event: Event): void {
    if (!this.showStaffControls) {
      return;
    }
    const checked = (event.target as HTMLInputElement).checked;
    this.PlanFirst = checked;
    this.PlanFirstChanged.emit(checked);
  }

  public adjustPlan(messageId: string): void {
    this.PlanAdjusted.emit(messageId);
    this.focusComposer();
    this.toasts.Show('Tell the assistant how to adjust the plan');
  }

  public visibleReceiptsFor(msg: CollabAssistantMessage): CollabAssistantSourceReceipt[] {
    return filterAssistantReceiptsForViewer(msg.Sources ?? [], this.allowTeamReceipts);
  }

  /** "2 Shared, 1 Team sources" for staff; a client sees only the count. */
  public receiptCountLabel(msg: CollabAssistantMessage): string {
    const visible = this.visibleReceiptsFor(msg);
    const team = visible.filter((r) => r.Band === 'Team').length;
    const label = this.showStaffControls ? `${visible.length - team} Shared${team ? `, ${team} Team` : ''}` : `${visible.length}`;
    return `${label} ${visible.length === 1 ? 'source' : 'sources'}`;
  }

  public onDraftInput(event: Event): void {
    this.draftText = (event.target as HTMLInputElement).value;
  }

  public onSubmit(event: Event): void {
    event.preventDefault();
    this.sendDraft();
    // The box empties now, even if no change detection has run since the last keystroke
    const input = this.composerInput();
    if (input) {
      input.value = this.draftText;
      input.focus();
    }
  }

  public sendDraft(): void {
    if (!this.canSend) {
      return;
    }
    const text = this.draftText.trim();
    this.MessageSent.emit({
      Text: text,
      SpaceId: this.SelectedSpaceId,
      ScopeMode: this.ScopeMode,
      ClientSafeMode: this.showStaffControls ? this.ClientSafeMode : true,
      PlanFirst: this.showStaffControls ? this.PlanFirst : false,
    });
    this.draftText = '';
  }

  /** Measures the closest `.mjc-ui`, as the design measures its device frame. Not laid out yet (zero width) counts as wide. */
  private measure(): void {
    const width = this.host.nativeElement.closest('.mjc-ui')?.clientWidth ?? 0;
    this.isNarrow = width > 0 && width < NARROW_SURFACE_PX;
  }

  private composerInput(): HTMLInputElement | null {
    return this.host.nativeElement.querySelector<HTMLInputElement>('#ai-input');
  }

  private focusComposer(): void {
    this.composerInput()?.focus();
  }

  /** Focuses the composer once the view that holds it has rendered. */
  private focusComposerSoon(): void {
    void Promise.resolve().then(() => this.focusComposer());
  }

  /** Keeps the newest message in sight once it has rendered. */
  private scrollLogSoon(): void {
    void Promise.resolve().then(() => {
      const log = this.host.nativeElement.querySelector<HTMLElement>('#ai-log');
      if (log) log.scrollTop = log.scrollHeight;
    });
  }
}
