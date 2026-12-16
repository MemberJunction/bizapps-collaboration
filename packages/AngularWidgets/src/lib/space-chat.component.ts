import {
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  Optional,
  Output,
  ViewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { AIEngineBase } from '@memberjunction/ai-engine-base';
import { CompositeKey, LogError, type UserInfo } from '@memberjunction/core';
import { UUIDsEqual } from '@memberjunction/global';
import {
  ConversationsModule,
  ConversationStreamingService,
  type AfterAgentTurnEventArgs,
  type AgentReplyMode,
  type AgentTurnHandler,
  type AgentTurnRequest,
  type AgentTurnRoute,
  type BeforeAgentTurnEventArgs,
  type BeforeArtifactPanelOpenEventArgs,
} from '@memberjunction/ng-conversations';
import type { SpaceArtifactOpenRequest } from './artifact-slideover.component';
import { type MentionPerson } from '@memberjunction/conversations-runtime';
import { MarkdownModule } from '@memberjunction/ng-markdown';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import type { SpaceBand, SpaceChatAnswerSourceReceipt, SpaceConversationItem, SpaceMemberModel } from './types';
import {
  CollabAnswerSourceReceiptsComponent,
  canDisplaySourceReceiptInAudience,
  sortAnswerSourceReceipts,
  stripCitationMarkdown,
} from './answer-source-receipts.component';
import {
  ChatReadonlyText,
  CollabChatFilesScopePanelComponent,
  CollabChatReadonlyBarComponent,
  filterScopedFilesForThread,
  type CollabChatReadonlyState,
  type CollabScopedFileItem,
} from './chat-files-scope-panel.component';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { AvatarTintOf, InitialsOf } from './ui-helpers';

export interface WorkstreamLinkedItem {
  kind: 'task' | 'file';
  id: string;
  title: string;
  status?: string;
}

/**
 * A record link in a message: `@{"_mode":"mention","type":"record","entityName":...,"ID":...}`. `keys` are its key values as MJ
 * reads them (`ConversationUtility.RecordLinkKeyMap`); the host matches them to the entity's primary key.
 */
export interface ChatRecordLink {
  entityName: string;
  keys: Record<string, string | number>;
}

/** Token fields that are not key values, as MJ's `ConversationUtility.RECORD_LINK_RESERVED_KEYS`. */
const RECORD_LINK_RESERVED_KEYS = new Set(['_mode', 'type', 'name', 'entityName', 'configurationId', 'configurationName', 'configId', 'config', 'keys', 'id']);

type ChatTokenValue = string | number | boolean | object | null | undefined;
type ChatTokenContent = Record<string, ChatTokenValue>;

interface ChatMessageInputLike extends Record<string, ChatTokenValue> {
  ConversationId?: string;
  conversationId?: string;
  ParentMessageId?: string | null;
  parentMessageId?: string | null;
  dataCache?: { getConversationDetail?: (id: string, user: UserInfo | null) => Promise<ChatTokenValue> };
  MessageSent?: {
    emit?: (detail: ChatTokenValue) => void;
    subscribe?: (fn: (msg: ChatThreadMessageLike) => void) => { unsubscribe: () => void };
  };
  IntentCheckStarted?: { subscribe?: (fn: () => void) => { unsubscribe: () => void } };
  IntentCheckCompleted?: { subscribe?: (fn: () => void) => { unsubscribe: () => void } };
}

interface ChatAreaRefLike {
  slotTemplate?: object;
  DisplayMessages?: ChatThreadMessageLike[];
  messages?: ChatThreadMessageLike[];
  OnJumpToMessage?: (id: string) => void;
  OnMessageSent?: (detail: ChatTokenValue) => void;
  messageInputComponents?: { toArray?: () => Array<ChatMessageInputLike> };
  conversationLoadEnded$?: { subscribe?: (fn: () => void) => { unsubscribe: () => void } };
  isProcessing?: boolean;
  StatusText?: string | null;
  StatusElapsed?: string | null;
}

/**
 * The `@{...}` tokens in a message, found as MJ's `ConversationUtility.ParseSpecialContent` finds them: by brace depth, so a
 * name holding `{v2}` or a nested `keys` object stays inside its token. `content` is null when the token is not a JSON object.
 * A copy because `@memberjunction/ai-core-plus` is not a dependency here; MJ's is the reference.
 */
function parseMessageTokens(text: string): Array<{ start: number; end: number; content: ChatTokenContent | null }> {
  const tokens: Array<{ start: number; end: number; content: ChatTokenContent | null }> = [];
  let index = 0;
  while (index < text.length) {
    const at = text.indexOf('@{', index);
    if (at === -1) break;
    let depth = 0;
    let close = -1;
    for (let i = at + 2; i < text.length && close === -1; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') {
        if (depth === 0) close = i;
        else depth--;
      }
    }
    if (close === -1) break;
    // As MJ's parseToken: the text inside `@{ }` is the object's body, unless it is itself an object (`@{{...}}`)
    const inner = text.slice(at + 2, close);
    let content: ChatTokenContent | null = null;
    try {
      const parsed = JSON.parse(inner.trim().startsWith('{') ? inner : `{${inner}}`) as ChatTokenValue;
      content = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as ChatTokenContent) : null;
    } catch {
      content = null;
    }
    tokens.push({ start: at, end: close + 1, content });
    index = close + 1;
  }
  return tokens;
}

/** A record link's key values, as MJ's `ConversationUtility.RecordLinkKeyMap`: nested `keys`, sibling fields, and `id` for `ID`. */
function recordLinkKeys(content: ChatTokenContent): Record<string, string | number> {
  const keys: Record<string, string | number> = {};
  const nested = content['keys'];
  if (nested && typeof nested === 'object') {
    for (const [k, v] of Object.entries(nested as ChatTokenContent)) {
      if ((typeof v === 'string' || typeof v === 'number') && v !== '') keys[k] = v;
    }
  }
  for (const [k, v] of Object.entries(content)) {
    if (!RECORD_LINK_RESERVED_KEYS.has(k) && (typeof v === 'string' || typeof v === 'number')) keys[k] = v;
  }
  const id = content['id'];
  if (keys['ID'] == null && (typeof id === 'string' || typeof id === 'number') && id !== '') keys['ID'] = id;
  return keys;
}

/** A structured `@agent` or `@user` mention parsed from a saved message body. */
export interface ChatMessageMention {
  type: 'agent' | 'user';
  id: string;
  name: string;
  iconClass?: string;
  imageUrl?: string;
}

/** One run of a message body: plain text, a mention pill, or a record link labelled `text` ('' when the link carries no name). */
export interface ChatMessagePart {
  text: string;
  record?: ChatRecordLink;
  mention?: ChatMessageMention;
}

export interface ChatThreadMessageLike {
  ID: string;
  ParentID?: string | null;
  Role?: string | null;
  Message?: string | null;
  UserID?: string | null;
  AgentID?: string | null;
  User?: string | null;
  Agent?: string | null;
  Status?: string | null;
  __mj_CreatedAt?: Date | string | null;
  __mj_UpdatedAt?: Date | string | null;
}

export interface PendingAgentPromptState {
  messageId: string;
  messageText: string;
  reasonLabel: string;
  suggestedAgentName: string;
  suggestedAgentId: string | null;
}

export interface CachedAiAgentMetadata {
  ID: string;
  Name: string;
  LogoURL: string | null;
  IconClass: string | null;
  Description: string | null;
}

export interface ChatParticipantListItem {
  id: string;
  name: string;
  initials: string;
  imageUrl: string | null;
  iconClass: string;
  colorClass: string;
  role: string;
  subtitle: string;
  isAi: boolean;
  isOutside: boolean;
}

/** Candidate item in retrieval scope for the turn (sources-in-scope chip). */
export interface SpaceChatCitationModel {
  SpaceItemID: string;
  SpaceID: string;
  EntityID: string;
  RecordID: string;
  Name: string;
  Band: SpaceBand;
}

/** Event payload emitted when a participant triggers branching from a specific chat message. */
export interface SpaceChatBranchRequest {
  conversationId: string;
  messageId: string;
  authorName: string;
  excerpt: string;
}


/** The one other person in a direct message, as the rail, the chat bar and the audience bar show them. */
export interface SpaceChatDirectPerson {
  name: string;
  initials?: string;
  /** True for someone outside the staff organization; staff see their organization. */
  isOutside?: boolean;
  orgName?: string;
}

/**
 * A conversation in the rail. Everything past `SpaceConversationItem` is optional and drawn only when the host supplies it:
 * the people who posted (for the "With anyone" filter), the last poster (for "Name: message"), the other person of a direct
 * message, and the conversation a follow-up started from.
 */
export interface SpaceChatConversationItem extends SpaceConversationItem {
  participantNames?: readonly string[];
  lastAuthorName?: string;
  directWith?: SpaceChatDirectPerson | null;
  from?: { id: string; title: string } | null;
}

/** A follow-up conversation started from one message: a link to it shows under that message. */
export interface SpaceChatMessageFollowUp {
  messageId: string;
  conversationId: string;
  title: string;
}

/** A person the Mention menu offers. */
export interface SpaceChatMentionItem {
  id: string;
  name: string;
  initials: string;
  role: string;
  isOutside: boolean;
}

/**
 * The retrieval scope and the sources in scope, as two rows of design pills. Kept for callers; the space's chat no longer
 * draws it (the design asks the scope in the composer, and lists the files in its "Files in scope" panel).
 */
@Component({
  selector: 'mjc-chat-scope-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabIconComponent],
  template: `
    <div class="seg" role="group" aria-label="Retrieval scope" data-testid="space-chat-scope-bar">
      <button type="button" class="seg-btn" data-testid="scope-pill-this-space" [attr.aria-pressed]="RetrievalScope === 'ThisSpace'" (click)="onScopeChange('ThisSpace')">This space only</button>
      <button type="button" class="seg-btn" data-testid="scope-pill-subtree" [attr.aria-pressed]="RetrievalScope === 'Subtree'" (click)="onScopeChange('Subtree')">Include sub-spaces</button>
      @if (AllowEverythingScope) {
        <button type="button" class="seg-btn" data-testid="scope-pill-everything" [attr.aria-pressed]="RetrievalScope === 'Everything'" (click)="onScopeChange('Everything')">All my spaces</button>
      }
    </div>
    @if (Citations.length > 0) {
      <div class="row" style="flex-wrap:wrap" role="region" aria-label="Sources in scope for the assistant's reply" data-testid="sources-in-scope-bar">
        <span class="t-xs muted">Sources in scope ({{ Citations.length }}):</span>
        @for (citation of Citations; track citation.SpaceItemID) {
          <button type="button" [class]="'chip ' + (citation.Band === 'Team' ? 'team' : 'shared')" data-testid="source-in-scope-chip" [title]="citation.Name" (click)="onCitationClick(citation)"><mjc-icon [Name]="citation.Band === 'Team' ? 'lock' : 'file'" /> {{ citation.Name }}</button>
        }
      </div>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabChatScopeBarComponent {
  @Input() public RetrievalScope: 'ThisSpace' | 'Subtree' | 'Everything' = 'Subtree';
  @Input() public AllowEverythingScope = false;
  @Input() public Citations: readonly SpaceChatCitationModel[] = [];
  @Output() public RetrievalScopeChanged = new EventEmitter<'ThisSpace' | 'Subtree' | 'Everything'>();
  @Output() public CitationClicked = new EventEmitter<SpaceChatCitationModel>();

  public onScopeChange(scope: 'ThisSpace' | 'Subtree' | 'Everything'): void {
    this.RetrievalScope = scope;
    this.RetrievalScopeChanged.emit(scope);
  }

  public onCitationClick(citation: SpaceChatCitationModel): void {
    this.CitationClicked.emit(citation);
  }
}

/** Below this width of the `.mjc-ui` surface the Mention menu opens as a sheet (the design's phone breakpoint). */
const NARROW_SURFACE_PX = 720;
/** The Mention menu's width on a wide screen, as the design draws it. */
const MENTION_POP_WIDTH_PX = 280;
/** Space kept between the Mention menu and its button, and between the menu and the window edge. */
const POP_GAP_PX = 6;
const POP_VIEWPORT_MARGIN_PX = 8;
/** The Mention menu lists at most this many people, as the design does. */
const MENTION_PEOPLE_MAX = 7;

/**
 * The conversation view of a space, as the design draws it: the Conversations rail, then the chat with its bar, its
 * audience bars, its "Files in scope" panel and its composer. MemberJunction's chat area draws the messages and the
 * composer and runs the conversation; this component holds it to the space's audience and rules, puts receipts,
 * follow-ups, replies and message actions under each message (`messageExtra`), the audience, reply and scope bars above
 * the composer (`composerExtra`), and the live Assistant indicator in `agentPresence`.
 */
@Component({
  selector: 'mjc-space-chat',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CollabAnswerSourceReceiptsComponent,
    CollabChatFilesScopePanelComponent,
    CollabChatReadonlyBarComponent,
    CollabDialogComponent,
    CollabIconComponent,
    ConversationsModule,
    MarkdownModule,
    NgTemplateOutlet,
    SharedGenericModule,
  ],
  template: `
    @if (ShowConversationsRail) {
      <aside class="ctx-rail chat-rail" aria-label="Conversations" data-testid="space-chat-conversation-strip">
        <div class="chat-rail-head">
          <div class="row" style="justify-content:space-between">
            <span class="fw7 t-sm">Conversations ({{ topicCount }})</span>
            @if (canStartConversationNow) {<button type="button" class="btn sm" data-testid="chat-new-conversation-btn" (click)="onNewConversation()"><mjc-icon Name="plus" /><span>New</span></button>}
          </div>
          <input class="input" id="chat-q" placeholder="Search titles & messages…" aria-label="Search conversations" data-testid="chat-rail-search" [value]="ConversationSearchQuery" (input)="onConversationSearchInput($event)">
          <select class="select" id="chat-who" aria-label="Filter by participant" data-testid="chat-rail-who" (change)="onWhoFilterChange($event)">
            <option value="" [selected]="!ConversationWhoFilter">With anyone</option>
            @for (n of participantFilterNames; track n) {<option [value]="n" [selected]="n === ConversationWhoFilter">{{ n }}</option>}
          </select>
        </div>
        <div class="chat-rail-list">
          @if (railPinned.length) {
            <div class="rail-head" data-testid="chat-rail-pinned-heading"><span>Pinned for everyone</span></div>
            @for (c of railPinned; track c.id) {
              <button type="button" class="chat-item is-pin" data-testid="chat-conversation-chip" [attr.aria-current]="IsActiveConversation(c.id) ? 'true' : null" title="Pinned for everyone" (click)="onSelectConversation(c.id)">
                <span class="pin-ic" aria-hidden="true"><mjc-icon Name="pin" /></span>
                <span class="fw6 ellipsis grow" style="min-width:0">@if (showsLockMark(c)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="teamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ conversationTitle(c) }}<span class="sr"> (pinned)</span></span>
                @if (isUnread(c)) {<span class="unread-dot" title="Unread"></span><span class="sr">Unread</span>}
                <span class="t-xs muted" style="flex:none">{{ conversationTime(c) }}</span>
              </button>
            }
          }
          @if (showDmFold) {
            <div class="rail-head" style="margin-top:var(--mj-space-1-5)"><button type="button" class="rail-fold" data-testid="chat-dm-fold" [attr.aria-expanded]="railDmOpen" (click)="onToggleDmFold()"><mjc-icon [Name]="railDmOpen ? 'up' : 'down'" /><span>Direct messages{{ railDms.length ? ' (' + railDms.length + ')' : '' }}</span></button>@if (CanStartDirectMessage && canWrite) {<button type="button" class="icon-btn" style="width:24px;height:24px" aria-label="New direct message" title="New direct message" data-testid="chat-new-dm-btn" (click)="NewDirectMessageRequested.emit()"><mjc-icon Name="plus" /></button>}</div>
            @for (c of railDmShown; track c.id) {
              <ng-container [ngTemplateOutlet]="railRow" [ngTemplateOutletContext]="{ $implicit: c }" />
            } @empty {
              @if (railDmOpen) {<p class="t-sm muted" style="padding:var(--mj-space-1) var(--mj-space-2-5)">None yet. Message one person privately.</p>}
            }
          }
          @if (railRecent.length) {
            <div class="rail-head" style="margin-top:var(--mj-space-1-5)" data-testid="chat-rail-recent-heading"><span>Recent</span></div>
            @for (c of railRecent; track c.id) {
              <ng-container [ngTemplateOutlet]="railRow" [ngTemplateOutletContext]="{ $implicit: c }" />
            }
          }
          @if (!railMatches.length) {<p class="t-sm muted" style="padding:var(--mj-space-2-5)" data-testid="chat-rail-empty">No matching conversations.</p>}
        </div>
      </aside>
    }

    <ng-template #railRow let-c>
      <button type="button" class="chat-item" data-testid="chat-conversation-chip" [attr.aria-current]="IsActiveConversation(c.id) ? 'true' : null" (click)="onSelectConversation(c.id)">
        <span style="padding-top:var(--mj-space-1-5);width:8px;flex:none">@if (isUnread(c)) {<span class="unread-dot" style="display:block"></span>}</span>
        <span class="grow" style="min-width:0">
          <span class="row" style="justify-content:space-between;gap:var(--mj-space-1-5)">
            <span class="fw6 ellipsis">@if (!isDirectMessage(c) && showsLockMark(c)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="teamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ conversationTitle(c) }}</span>
            <span class="t-xs muted" style="flex:none">{{ conversationTime(c) }}</span>
          </span>
          <span class="t-sm muted ellipsis" style="display:block;margin-top:var(--mj-space-0-5)">{{ conversationPreview(c) }}</span>
        </span>
      </button>
    </ng-template>

    @if (ConversationId && CurrentUser && !IsPending) {
      <main class="main-pane flush" data-testid="space-chat">
        <div class="chat-wrap">
          <div class="chat-col">
            <div [class]="'phone-chat-filters show-narrow' + (phoneFiltersOpen ? ' open' : '')" data-testid="chat-phone-filters">
              <input #phoneQuery class="input grow" id="chat-q-m" style="min-width:120px;height:30px;font-size:var(--mj-text-xs)" placeholder="Search chat…" aria-label="Search chat" [value]="ConversationSearchQuery" (input)="onConversationSearchInput($event)">
              <select class="select" id="chat-who-m" style="height:30px;font-size:var(--mj-text-xs)" aria-label="Filter by person" (change)="onWhoFilterChange($event)">
                <option value="" [selected]="!ConversationWhoFilter">Anyone</option>
                @for (n of participantFilterNames; track n) {<option [value]="n" [selected]="n === ConversationWhoFilter">{{ n }}</option>}
              </select>
            </div>
            <div class="chat-bar" data-testid="chat-bar">
              <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-2)">
                <select class="select show-narrow" id="chat-pick-m" aria-label="Conversation" data-testid="chat-phone-select" [disabled]="!railMatches.length" (change)="onPhoneConversationSelect($event)">
                  @for (c of railMatches; track c.id) {<option [value]="c.id" [selected]="IsActiveConversation(c.id)">{{ conversationTitle(c) }}</option>} @empty {<option value="">No matching conversations</option>}
                </select>
                <span class="fw7 hide-narrow row" style="font-size:var(--mj-text-base);gap:var(--mj-space-1-5)" data-testid="chat-title">@if (activeDirectWith; as other) {<span [class]="avatarClass(other.name, 'sm', other.isOutside === true)" aria-hidden="true">{{ other.initials || initialsOf(other.name) }}</span>} @else {<mjc-icon [Name]="AudienceBand === 'Team' ? 'lock' : 'hash'" />}<span>{{ chatTitle }}</span></span>
                @if (activeDirectWith) {
                  <span class="chip private">Direct message</span>
                } @else if (IsStaff && hasOutsideMembers) {
                  @if (AudienceBand === 'Team') {<span class="chip team" data-testid="chat-band-chip"><mjc-icon Name="lock" /> Team only</span>} @else {<span class="chip shared" data-testid="chat-band-chip"><mjc-icon Name="eye" /> Shared</span>}
                }
                @if (activeConversation?.from; as from) {<button type="button" class="fork-pill" style="margin:0" data-testid="chat-from-pill" (click)="onSelectConversation(from.id)"><mjc-icon Name="branch" /><span>From <strong>{{ from.title }}</strong></span></button>}
                @if (LinkedWorkstreamItem) {<button type="button" class="fork-pill" style="margin:0" data-testid="linked-workstream-pill" (click)="onOpenLinkedItem()"><mjc-icon [Name]="LinkedWorkstreamItem.kind === 'task' ? 'tasks' : 'file'" /><span>About: <strong>{{ LinkedWorkstreamItem.title }}</strong></span></button>}
              </div>
              <div class="row">
                @if (canPin) {<button type="button" class="btn ghost sm hide-narrow" data-testid="chat-pin-btn" (click)="onTogglePinConversation()"><mjc-icon Name="pin" /><span>{{ isActivePinned ? 'Unpin' : 'Pin' }}</span></button>}
                <button type="button" class="icon-btn show-narrow" aria-label="Search this chat" data-testid="chat-find-btn" [attr.aria-expanded]="phoneFiltersOpen" (click)="onToggleChatFind(phoneQuery)"><mjc-icon Name="search" /></button>
                @if (!activeDirectWith) {<button type="button" [class]="'btn sm' + (filesOpen ? ' primary' : '')" data-testid="chat-files-scope-btn" [attr.aria-label]="'Files in scope (' + scopedFiles.length + ')'" (click)="onToggleFilesInScope()"><mjc-icon Name="file" /><span class="hide-narrow">Files in scope ({{ scopedFiles.length }})</span><span class="show-narrow" aria-hidden="true">{{ scopedFiles.length }}</span></button>}
                @if (canStartConversationNow) {<button type="button" class="icon-btn show-narrow" aria-label="New conversation" data-testid="chat-phone-new-btn" (click)="onNewConversation()"><mjc-icon Name="plus" /></button>}
              </div>
            </div>
            <div class="chat-col" (input)="onComposerInput($event)">
              <mj-conversation-chat-area
                #chatAreaRef
                [EnvironmentId]="EnvironmentId"
                [CurrentUser]="CurrentUser"
                [ConversationId]="ConversationId"
                [ApplicationScope]="'Application'"
                [ApplicationId]="ApplicationId"
                [LinkedEntityId]="SpaceEntityId"
                [LinkedRecordId]="SpaceId"
                [DefaultAgentId]="DefaultAgentId"
                [ReadOnly]="IsReadOnly"
                [ReadOnlyMessage]="effectiveReadOnlyNote"
                [AllowMentions]="AllowMentions"
                [AllowEntityMentions]="false"
                [AllowSkillCommands]="false"
                [AllowAttachments]="AllowAttachments"
                [AllowRealtime]="false"
                [AllowPlanMode]="false"
                [ShowAgentPicker]="false"
                [ShowAgentModePicker]="false"
                [CollapseThreadReplies]="true"
                [ShowAgentCharacter]="isRoutingCheck || isAgentWorking"
                [AgentReplyMode]="AgentReplyMode"
                [AllowedAgentIDs]="AllowedAgentIDs"
                [EnableDecisionRouting]="EnableDecisionRouting"
                [MentionPeople]="MentionPeople"
                [AgentHistoryFrom]="AgentHistoryFrom"
                [AgentTurnHandler]="effectiveAgentTurnHandler"
                [AutoNameConversation]="AutoNameConversation"
                [ComposerDraft]="ComposerDraft"
                [PendingMessage]="PendingMessage"
                [PendingMessageConversationId]="PendingMessageConversationId"
                (BeforeAgentTurn)="onBeforeAgentTurn($event)"
                (AfterAgentTurn)="onAfterAgentTurn($event)"
                (OpenEntityRecord)="onChatAreaOpenEntityRecord($event)"
                (BeforeArtifactPanelOpen)="onChatAreaBeforeArtifactPanelOpen($event)"
                (ComposerDraftConsumed)="onComposerDraftConsumed()"
                (PendingMessageConsumed)="onPendingMessageConsumed()">

                <!-- The chat bar above replaces MJ's header. -->
                <ng-template mjChatSlot="header"></ng-template>

                <ng-template mjChatSlot="agentPresence">
                  @if (isRoutingCheck || isAgentWorking) {
                    <div class="row t-sm" role="status" aria-live="polite" data-testid="agent-working-progress-bar"><span class="ai-av sm"><mjc-icon Name="spark" /></span>@if (isRoutingCheck && !isAgentWorking) {<span>Deciding whether {{ activeAgentName || DefaultAgentName || 'the Assistant' }} should answer…</span>} @else {<span>{{ activeAgentName || DefaultAgentName || 'Assistant' }} is answering{{ activeAgentElapsed ? ' · ' + activeAgentElapsed : '' }}</span>@if (formatRouteBadge(activeAgentRoute); as routeReason) {<span class="chip private" data-testid="agent-route-badge">{{ routeReason }}</span>}@if (activeAgentStatusText) {<span class="t-xs muted">{{ activeAgentStatusText }}</span>}}</div>
                  }
                </ng-template>

                <!-- Root element MUST be an HTMLElement (not @if / Comment node): MJ's MessageListComponent.nodeForKey reads entry.ref.rootNodes[0].getBoundingClientRect() on every update after initial paint. -->
                <ng-template mjChatSlot="messageRenderer" let-message="message"><div class="mjc-msg-slot">
                  @if (message) {
                    @if (messageDayDivider(message); as dayLabel) {
                      <div class="day-div" data-testid="chat-day-divider">{{ dayLabel }}</div>
                    }
                    <article
                      class="msg-row"
                      [class.ai-row]="isAiMessage(message)"
                      [class.mine]="!isAiMessage(message) && isOwnMessage(message)"
                      [attr.data-message-id]="message.ID"
                      data-testid="chat-msg-row">
                      @if (isAiMessage(message)) {
                        <span class="ai-av md"><mjc-icon Name="spark" /></span>
                      } @else if (!isOwnMessage(message)) {
                        <span [class]="avatarClass(getSpeakerName(message), 'md', isOutsideSpeaker(message))" aria-hidden="true">{{ getSpeakerInitials(message) }}</span>
                      }
                      <div class="msg-main">
                        <div class="row msg-meta" style="gap:var(--mj-space-2)">
                          @if (!isAiMessage(message) && isOwnMessage(message)) {
                            <span class="sr">You</span>
                          } @else {
                            <span class="fw7">{{ getSpeakerName(message) }}</span>
                            @if (IsStaff && !isAiMessage(message) && isOutsideSpeaker(message) && ClientOrgName) {
                              <span class="t-sm fw6" style="color:var(--mjc-shared)">{{ ClientOrgName }}</span>
                            }
                          }
                          @if (isAiMessage(message)) {
                            <span class="chip private">Assistant</span>
                          }
                          <span class="t-xs muted msg-when">{{ formatMessageTime(message) }}@if (isMessageEdited(message)) { · edited}</span>
                        </div>
                        @if (editingMessageId === message.ID) {
                          <div class="col" style="gap:var(--mj-space-2);margin-top:var(--mj-space-1)" data-testid="message-edit-box">
                            <textarea
                              class="textarea"
                              rows="3"
                              aria-label="Edit message"
                              data-testid="message-edit-input"
                              [value]="editingMessageDraft"
                              (input)="onEditMessageInput($event)"
                              (keydown)="onEditMessageKeydown($event, message)"
                            ></textarea>
                            <div class="row" style="gap:var(--mj-space-1-5)">
                              <button type="button" class="btn primary sm" data-testid="message-edit-save" [disabled]="!editingMessageDraft.trim()" (click)="saveEditMessage(message)">Save</button>
                              <button type="button" class="btn ghost sm" data-testid="message-edit-cancel" (click)="cancelEditMessage()">Cancel</button>
                            </div>
                          </div>
                        } @else {
                          <div class="msg-body">@for (part of getMessageParts(message); track $index) {@if (part.record; as record) {<button type="button" class="link-btn" data-testid="message-record-link" [title]="'Open ' + (part.text || record.entityName)" [attr.aria-label]="'Open ' + (part.text || record.entityName)" (click)="RecordLinkOpenRequested.emit(record)">@if (part.text) {{{ part.text }}} @else {<mjc-icon Name="record" />}</button>} @else if (part.mention; as mention) {<span [class]="'mjc-mention-pill ' + mention.type" [attr.data-mention-type]="mention.type" data-testid="message-mention-pill">@if (mention.imageUrl) {<img [src]="mention.imageUrl" alt="" class="mjc-mention-pill-img" />} @else if (mention.iconClass) {<i [class]="mention.iconClass" aria-hidden="true"></i>} @else {<mjc-icon [Name]="mention.type === 'agent' ? 'spark' : 'at'" />}<span>{{ mention.name }}</span></span>} @else {<mj-markdown [class.mjc-inline-md]="isInlineMarkdownSegment(part.text)" [data]="part.text" [IsStreaming]="isStreamingMessage(message)" [enableCollapsibleHeadings]="false" [OpenLinksInNewTab]="true"></mj-markdown>}}</div>
                        }
                        @if (isAiMessage(message) && getReceiptsForMessage(message.ID).length > 0) {
                          <mjc-answer-source-receipts [MessageId]="message.ID" [AudienceBand]="AudienceBand" [IsStaff]="IsStaff" [StaffOrgName]="StaffOrgName" [Receipts]="getReceiptsForMessage(message.ID)" (ReceiptOpenRequested)="onSourceReceiptOpen($event)" />
                        }
                        @for (fork of followUpsFor(message.ID); track fork.conversationId) {
                          <div><button type="button" class="fork-pill" data-testid="chat-fork-pill" (click)="onSelectConversation(fork.conversationId)"><mjc-icon Name="branch" /><span>Follow-up: <strong>{{ fork.title }}</strong></span></button></div>
                        }
                        @if (message.ID && (canWrite || getRepliesFor(message.ID).length > 0)) {
                          <div class="msg-acts" [attr.data-message-id]="message.ID">
                            @if (canWrite) {
                              <button type="button" class="msg-act" data-testid="message-reply-btn" (click)="startReplyTo(message)"><mjc-icon Name="reply" /><span>Reply</span></button>
                              @if (isOwnMessage(message) && !isAiMessage(message) && editingMessageId !== message.ID) {<button type="button" class="msg-act" data-testid="message-edit-btn" (click)="startEditMessage(message)"><mjc-icon Name="edit" /><span>Edit</span></button>}
                              @if (CanBranch && !activeDirectWith) {<button type="button" class="msg-act" data-testid="message-branch-btn" (click)="onBranchFromMessage(message)"><mjc-icon Name="branch" /><span>Follow up</span></button>}
                            }
                            @if (getRepliesFor(message.ID).length; as rn) {<button type="button" class="msg-act" style="color:var(--mj-brand-primary)" data-testid="message-thread-replies" [attr.aria-expanded]="isThreadExpanded(message.ID)" (click)="toggleThreadExpanded(message.ID)">{{ rn }} {{ rn === 1 ? 'reply' : 'replies' }} · {{ isThreadExpanded(message.ID) ? 'Hide' : 'Show' }}</button>}
                          </div>
                        }
                        @if (isThreadExpanded(message.ID) && getRepliesFor(message.ID).length > 0) {
                          <div class="replies-box" data-testid="message-thread-drawer" role="region" aria-label="Thread replies">
                            @for (reply of getRepliesFor(message.ID); track reply.ID) {
                              <div class="row" style="align-items:flex-start;gap:var(--mj-space-2-5)" [attr.data-message-id]="reply.ID">
                                @if (isAiMessage(reply)) {<span class="ai-av sm"><mjc-icon Name="spark" /></span>} @else {<span [class]="avatarClass(getSpeakerName(reply), 'xs', isOutsideSpeaker(reply))" aria-hidden="true">{{ getSpeakerInitials(reply) }}</span>}
                                <div class="grow">
                                  <div class="t-sm row" style="gap:var(--mj-space-1-5);flex-wrap:wrap"><strong>{{ getSpeakerName(reply) }}</strong>@if (isOwnMessage(reply)) {<span class="t-sm muted">(you)</span>}@if (IsStaff && isOutsideSpeaker(reply) && ClientOrgName) {<span class="t-sm fw6" style="color:var(--mjc-shared)">{{ ClientOrgName }}</span>}@if (isAiMessage(reply)) {<span class="chip private" data-testid="thread-reply-assistant-mark">Assistant</span>}<span class="t-xs muted">{{ formatMessageTime(reply) }}</span>@if (getThreadReplyTarget(reply, message.ID); as replyTarget) {<span class="t-xs muted" data-testid="thread-reply-target" [title]="getFormattedMessageBody(replyTarget)">· replying to {{ getSpeakerName(replyTarget) }}</span>}</div>
                                  <div class="t-sm reply-body" style="margin-top:var(--mj-space-0-5);line-height:1.5">@for (part of getMessageParts(reply); track $index) {@if (part.record; as record) {<button type="button" class="link-btn" data-testid="thread-record-link" [title]="'Open ' + (part.text || record.entityName)" [attr.aria-label]="'Open ' + (part.text || record.entityName)" (click)="RecordLinkOpenRequested.emit(record)">@if (part.text) {{{ part.text }}} @else {<mjc-icon Name="record" />}</button>} @else if (part.mention; as mention) {<span [class]="'mjc-mention-pill ' + mention.type" [attr.data-mention-type]="mention.type" data-testid="thread-mention-pill">@if (mention.imageUrl) {<img [src]="mention.imageUrl" alt="" class="mjc-mention-pill-img" />} @else if (mention.iconClass) {<i [class]="mention.iconClass" aria-hidden="true"></i>} @else {<mjc-icon [Name]="mention.type === 'agent' ? 'spark' : 'at'" />}<span>{{ mention.name }}</span></span>} @else {<mj-markdown [class.mjc-inline-md]="isInlineMarkdownSegment(part.text)" [data]="part.text" [IsStreaming]="isStreamingMessage(reply)" [enableCollapsibleHeadings]="false" [OpenLinksInNewTab]="true"></mj-markdown>}}</div>
                                  @if (isAiMessage(reply) && getReceiptsForMessage(reply.ID).length > 0) {
                                    <mjc-answer-source-receipts [MessageId]="reply.ID" [AudienceBand]="AudienceBand" [IsStaff]="IsStaff" [StaffOrgName]="StaffOrgName" [Receipts]="getReceiptsForMessage(reply.ID)" (ReceiptOpenRequested)="onSourceReceiptOpen($event)" />
                                  }
                                </div>
                              </div>
                            }
                          </div>
                        }
                      </div>
                    </article>
                  }
                </div></ng-template>

                <ng-template mjChatSlot="messageExtra" let-message="message">
                  @if (message) {
                    @if (isAiMessage(message) && getReceiptsForMessage(message.ID).length > 0) {
                      <mjc-answer-source-receipts [MessageId]="message.ID" [AudienceBand]="AudienceBand" [IsStaff]="IsStaff" [StaffOrgName]="StaffOrgName" [Receipts]="getReceiptsForMessage(message.ID)" (ReceiptOpenRequested)="onSourceReceiptOpen($event)" />
                    }
                    @for (fork of followUpsFor(message.ID); track fork.conversationId) {
                      <div><button type="button" class="fork-pill" data-testid="chat-fork-pill" (click)="onSelectConversation(fork.conversationId)"><mjc-icon Name="branch" /><span>Follow-up: <strong>{{ fork.title }}</strong></span></button></div>
                    }
                    @if (message.ID && (canWrite || getRepliesFor(message.ID).length > 0)) {
                      <div class="msg-acts" [attr.data-message-id]="message.ID">
                        @if (canWrite) {
                          <button type="button" class="msg-act" data-testid="message-reply-btn" (click)="startReplyTo(message)"><mjc-icon Name="reply" /><span>Reply</span></button>
                          @if (CanBranch && !activeDirectWith) {<button type="button" class="msg-act" data-testid="message-branch-btn" (click)="onBranchFromMessage(message)"><mjc-icon Name="branch" /><span>Follow up</span></button>}
                        }
                        @if (getRepliesFor(message.ID).length; as rn) {<button type="button" class="msg-act" style="color:var(--mj-brand-primary)" data-testid="message-thread-replies" [attr.aria-expanded]="isThreadExpanded(message.ID)" (click)="toggleThreadExpanded(message.ID)">{{ rn }} {{ rn === 1 ? 'reply' : 'replies' }} · {{ isThreadExpanded(message.ID) ? 'Hide' : 'Show' }}</button>}
                      </div>
                    }
                    @if (isThreadExpanded(message.ID) && getRepliesFor(message.ID).length > 0) {
                      <div class="replies-box" data-testid="message-thread-drawer" role="region" aria-label="Thread replies">
                        @for (reply of getRepliesFor(message.ID); track reply.ID) {
                          <div class="row" style="align-items:flex-start;gap:var(--mj-space-2-5)" [attr.data-message-id]="reply.ID">
                            @if (isAiMessage(reply)) {<span class="ai-av sm"><mjc-icon Name="spark" /></span>} @else {<span [class]="avatarClass(getSpeakerName(reply), 'xs', isOutsideSpeaker(reply))" aria-hidden="true">{{ getSpeakerInitials(reply) }}</span>}
                            <div class="grow">
                              <div class="t-sm row" style="gap:var(--mj-space-1-5);flex-wrap:wrap"><strong>{{ getSpeakerName(reply) }}</strong>@if (isOwnMessage(reply)) {<span class="t-sm muted">(you)</span>}@if (IsStaff && isOutsideSpeaker(reply) && ClientOrgName) {<span class="t-sm fw6" style="color:var(--mjc-shared)">{{ ClientOrgName }}</span>}@if (isAiMessage(reply)) {<span class="chip private" data-testid="thread-reply-assistant-mark">Assistant</span>}<span class="t-xs muted">{{ formatMessageTime(reply) }}</span>@if (getThreadReplyTarget(reply, message.ID); as replyTarget) {<span class="t-xs muted" data-testid="thread-reply-target" [title]="getFormattedMessageBody(replyTarget)">· replying to {{ getSpeakerName(replyTarget) }}</span>}</div>
                              <div class="t-sm reply-body" style="margin-top:var(--mj-space-0-5);line-height:1.5">@for (part of getMessageParts(reply); track $index) {@if (part.record; as record) {<button type="button" class="link-btn" data-testid="thread-record-link" [title]="'Open ' + (part.text || record.entityName)" [attr.aria-label]="'Open ' + (part.text || record.entityName)" (click)="RecordLinkOpenRequested.emit(record)">@if (part.text) {{{ part.text }}} @else {<mjc-icon Name="record" />}</button>} @else if (part.mention; as mention) {<span [class]="'mjc-mention-pill ' + mention.type" [attr.data-mention-type]="mention.type" data-testid="thread-mention-pill">@if (mention.imageUrl) {<img [src]="mention.imageUrl" alt="" class="mjc-mention-pill-img" />} @else if (mention.iconClass) {<i [class]="mention.iconClass" aria-hidden="true"></i>} @else {<mjc-icon [Name]="mention.type === 'agent' ? 'spark' : 'at'" />}<span>{{ mention.name }}</span></span>} @else {<mj-markdown [class.mjc-inline-md]="isInlineMarkdownSegment(part.text)" [data]="part.text" [IsStreaming]="isStreamingMessage(reply)" [enableCollapsibleHeadings]="false" [OpenLinksInNewTab]="true"></mj-markdown>}}</div>
                              @if (isAiMessage(reply) && getReceiptsForMessage(reply.ID).length > 0) {
                                <mjc-answer-source-receipts [MessageId]="reply.ID" [AudienceBand]="AudienceBand" [IsStaff]="IsStaff" [StaffOrgName]="StaffOrgName" [Receipts]="getReceiptsForMessage(reply.ID)" (ReceiptOpenRequested)="onSourceReceiptOpen($event)" />
                              }
                            </div>
                          </div>
                        }
                      </div>
                    }
                  }
                </ng-template>

                <ng-template mjChatSlot="composerExtra">
                  @if (activeDirectWith; as other) {
                    <div [class]="'aud-bar' + (IsStaff && other.isOutside ? ' shared' : '')" data-testid="chat-aud-bar"><mjc-icon [Name]="IsStaff && other.isOutside ? 'eye' : 'lock'" /><span class="grow"><strong>Only you and {{ other.name }} can read this.</strong>@if (IsStaff && other.isOutside) { {{ firstNameOf(other.name) }} is {{ other.orgName ? 'at ' + other.orgName + ', ' : '' }}outside {{ staffOrgLabel }}.} The Assistant is not in direct messages.</span></div>
                  } @else if (AudienceBand === 'Team') {
                    <div class="aud-bar team" data-testid="chat-aud-bar"><mjc-icon Name="lock" /><span class="grow"><strong>{{ StaffOrgName ? StaffOrgName + ' staff only' : 'Staff only' }} ({{ staffSeatCount }}).</strong> {{ hasOutsideMembers ? (ClientOrgName || 'The client') + ' never sees this. Assistant can use Team and Shared files.' : 'This space has no client seats.' }}</span>@if (AllowMentions) {<button #mentionBtn type="button" class="btn ghost sm" style="min-height:22px;flex:none" aria-haspopup="menu" data-testid="chat-mention-btn" (click)="onOpenMentionPopover(mentionBtn, mentionPop)"><mjc-icon Name="at" /><span>Mention</span></button>}</div>
                  } @else if (IsStaff) {
                    <div class="aud-bar shared" data-testid="chat-aud-bar"><mjc-icon Name="eye" /><span class="grow"><strong>{{ seatCount }} people can read this:</strong> {{ staffSeatCount }} {{ StaffOrgName || 'staff' }}, {{ outsideSeatCount }} {{ ClientOrgName || 'outside' }}. Assistant answers from Shared files only.</span>@if (AllowMentions) {<button #mentionBtn type="button" class="btn ghost sm" style="min-height:22px;flex:none" aria-haspopup="menu" data-testid="chat-mention-btn" (click)="onOpenMentionPopover(mentionBtn, mentionPop)"><mjc-icon Name="at" /><span>Mention</span></button>}</div>
                  } @else {
                    <div class="aud-bar" data-testid="chat-aud-bar"><mjc-icon Name="users" /><span class="grow"><strong>Everyone in this space can read this ({{ seatCount }} people).</strong> Assistant answers from files shared with you.</span>@if (AllowMentions) {<button #mentionBtn type="button" class="btn ghost sm" style="min-height:22px;flex:none" aria-haspopup="menu" data-testid="chat-mention-btn" (click)="onOpenMentionPopover(mentionBtn, mentionPop)"><mjc-icon Name="at" /><span>Mention</span></button>}</div>
                  }
                  @if (replyToMessage) {
                    <div class="aud-bar" style="background:var(--mj-bg-surface)" data-testid="composer-reply-banner"><mjc-icon Name="reply" /><span class="grow">Replying to <strong>{{ getSpeakerName(replyToMessage) }}</strong></span><button type="button" class="btn ghost sm" style="min-height:22px" data-testid="composer-reply-cancel" (click)="clearReplyTo()">Cancel</button></div>
                  }
                  @if (showAiScopeBar) {
                    <div class="aud-bar private" id="chat-ai-scope" data-testid="chat-ai-scope"><mjc-icon Name="spark" /><span class="grow">Assistant will look in <strong>{{ SpaceName || 'this space' }}{{ isSubtreeScope ? ' & ' + SubSpaceCount + ' sub-spaces' : ' only' }}</strong>.{{ isSubtreeScope && ExcludedSubSpaceNames.length ? ' (' + ExcludedSubSpaceNames.join(', ') + ' excluded.)' : '' }}</span><button type="button" class="btn ghost sm" style="min-height:22px" data-testid="chat-scope-toggle" (click)="onToggleAiScope()">{{ isSubtreeScope ? 'This space only' : 'Include sub-spaces' }}</button></div>
                  }
                  @if (pendingAgentPrompt) {
                    <div class="aud-bar private" role="region" data-testid="ask-agent-should-go-bar" [attr.aria-label]="'Ask if ' + (DefaultAgentName || 'the Assistant') + ' should answer'"><mjc-icon Name="spark" /><span class="grow"><strong>Ask {{ pendingAgentPrompt.suggestedAgentName }} to answer?</strong> {{ pendingAgentPrompt.reasonLabel }}</span><button type="button" class="btn ghost sm" style="min-height:22px" data-testid="ask-agent-go-confirm" (click)="confirmAgentShouldGo()">Ask {{ pendingAgentPrompt.suggestedAgentName }}</button><button type="button" class="btn ghost sm" style="min-height:22px" data-testid="ask-agent-go-dismiss" (click)="dismissAgentPrompt()">Dismiss</button></div>
                  }
                </ng-template>

              </mj-conversation-chat-area>
            </div>
          </div>
          @if (filesOpen && !activeDirectWith) {
            <mjc-chat-files-scope-panel [Files]="ScopedFiles" [ThreadBand]="AudienceBand" [IsStaff]="IsStaff" [CanSeeTeamSide]="IsStaff" [IsClientPreview]="ReadOnlyState === 'preview'" (FileSelected)="ScopedFileSelected.emit($event)" (CollapsedChanged)="onScopePanelCollapsed($event)" />
          }
        </div>
      </main>
    } @else {
      <main class="main-pane" data-testid="space-chat">
        <div class="container">
          @if (IsPending) {
            <div class="card pad" role="status" aria-live="polite"><mj-loading Size="small" [ShowText]="false"></mj-loading></div>
          } @else {
            <div class="card pad" data-testid="chat-empty"><p class="fw6">{{ HasConversations ? 'Choose a conversation to read it.' : 'No conversations yet.' }}</p></div>
            @if (IsReadOnly) {
              <mjc-chat-readonly-bar [State]="ReadOnlyState ?? 'closed'" [CustomMessage]="ReadOnlyState ? '' : ReadOnlyNote" [ViewerName]="ViewerName" [SelfName]="SelfName" [PosterNames]="PosterNames" [SpaceStatus]="SpaceStatus" />
            }
          }
        </div>
      </main>
    }

    <div #mentionPop id="pop" popover="auto" data-testid="chat-mention-pop" (toggle)="onMentionPopToggle($event)">
      <ng-container [ngTemplateOutlet]="mentionList" />
    </div>
    @if (mentionSheetOpen) {
      <mjc-dlg Mode="modal" Title="Mention someone" (Closed)="mentionSheetOpen = false">
        <div class="pop-sheet"><ng-container [ngTemplateOutlet]="mentionList" /></div>
      </mjc-dlg>
    }
    <ng-template #mentionList>
      <div class="pop-pad">
        @if (hasAssistant) {
          <button type="button" class="pop-item" data-testid="chat-mention-pick" (click)="onPickMention(DefaultAgentName || 'Assistant', mentionPop, { type: 'agent', id: DefaultAgentId || AllowedAgentIDs[0] || '' })"><span class="ai-av sm"><mjc-icon Name="spark" /></span><div><div class="fw6">Space Assistant</div><div class="t-xs muted">Answers here using {{ AudienceBand === 'Team' ? 'Team + Shared' : 'Shared' }} files</div></div></button><hr class="pop-sep">
        }
        @for (p of mentionPeopleList; track p.id) {
          <button type="button" class="pop-item" data-testid="chat-mention-pick" (click)="onPickMention(p.name, mentionPop, { type: 'user', id: p.id })"><span [class]="avatarClass(p.name, 'sm', p.isOutside)" aria-hidden="true">{{ p.initials }}</span><div><div class="fw6">{{ p.name }}</div><div class="t-xs muted">{{ p.role }}</div></div></button>
        }
      </div>
    </ng-template>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabSpaceChatComponent implements OnInit, AfterViewInit, AfterViewChecked, OnDestroy {
  constructor(
    @Optional() @Inject(ConversationStreamingService) private readonly streaming?: ConversationStreamingService,
    /** This chat's own element, for finding a message to scroll to and the surface's width. */
    @Optional() @Inject(ElementRef) private readonly host?: ElementRef<HTMLElement>,
    @Optional() @Inject(ChangeDetectorRef) private readonly cdr?: ChangeDetectorRef,
  ) {}

  @ViewChild('chatAreaRef') private chatArea?: ChatAreaRefLike;

  private boundChatArea: ChatAreaRefLike | null = null;
  private boundInputInstance: ChatMessageInputLike | null = null;
  private destroyed = false;
  private chatAreaCleanups: Array<() => void> = [];
  private inputCleanups: Array<() => void> = [];
  private noAgentPromptTimer: ReturnType<typeof setTimeout> | undefined;
  private threadDrafts = new Map<string, string>();
  private cachedRawTurnHandler: AgentTurnHandler | null = null;
  private cachedWrappedTurnHandler: AgentTurnHandler | null = null;

  public ngOnInit(): void {
    this.streaming?.initialize();
  }

  public ngAfterViewInit(): void {
    this.bindChatAreaListeners();
  }

  /** Another conversation opened: the reply target, the Assistant prompt, the open threads and the drafts belong to the old one. */
  private resetConversationState(): void {
    if (this.noAgentPromptTimer !== undefined) {
      clearTimeout(this.noAgentPromptTimer);
      this.noAgentPromptTimer = undefined;
    }
    this.replyToMessage = null;
    this.pendingAgentPrompt = null;
    this.editingMessageId = null;
    this.editingMessageDraft = '';
    this.onAgentTurnCompleted();
    this.expandedThreadIds.clear();
    this.collapsedThreadIds.clear();
    this.threadDrafts.clear();
    this.composerMentionsAssistant = false;
    this.syncParentMessageIdToComposer(null);
  }

  public ngAfterViewChecked(): void {
    this.bindChatAreaListeners();
    this.syncLiveProgressFromChatArea();
  }

  public ngOnDestroy(): void {
    this.destroyed = true;
    this.clearSubscriptions();
    if (this.noAgentPromptTimer !== undefined) {
      clearTimeout(this.noAgentPromptTimer);
    }
  }

  /** The conversation can be read and not posted in: MJ's chat area takes `ReadOnly` and shows the read-only note where the composer was. */
  @Input() public IsReadOnly = false;
  /** The caller's seat is not known yet: neither a composer nor a note, only a quiet wait, so nobody is told they can't post before the page knows. */
  @Input() public IsPending = false;
  @Input() public ReadOnlyNote = 'This space is closed. Conversations are read-only.';

  /** Linked actionable item (Task or Document) when this conversation is a focused Workstream. */
  @Input() public LinkedWorkstreamItem: WorkstreamLinkedItem | null = null;
  /** Name of the space's default AI agent, when one is configured and allowed. */
  @Input() public DefaultAgentName = '';
  /** Optional explicit thread messages list (used by tests or before chatArea populates). */
  @Input() public ThreadMessages: readonly ChatThreadMessageLike[] = [];
  /** Space roster members so thread avatars and outside participant rings use `mjc-avatar` without reading internal chat area state. */
  @Input() public SpaceMembers: readonly SpaceMemberModel[] = [];

  @Output() public LinkedItemOpenRequested = new EventEmitter<WorkstreamLinkedItem>();
  /** A record link in a thread reply was clicked. */
  @Output() public RecordLinkOpenRequested = new EventEmitter<ChatRecordLink>();

  /** Active message being replied to in a thread (`ParentID`). */
  public replyToMessage: ChatThreadMessageLike | null = null;
  /** Threads the person opened. A thread of two replies or fewer is open until closed, as the design shows it. */
  public expandedThreadIds = new Set<string>();
  /** Threads the person closed. */
  public collapsedThreadIds = new Set<string>();
  /** True while routing decision is checking whether the Assistant should answer. */
  public isRoutingCheck = false;
  /** True while an AI agent turn is actively running. */
  public isAgentWorking = false;
  public activeAgentName = '';
  public activeAgentRoute: AgentTurnRoute | null = null;
  public activeAgentStatusText = '';
  public activeAgentElapsed = '';
  public activeAgentProgressPercent: number | null = null;
  /** Prompt shown when a user message resolves to `NoAgent` so the user can ask the Assistant to answer if desired. */
  public pendingAgentPrompt: PendingAgentPromptState | null = null;

  public get effectiveAgentTurnHandler(): AgentTurnHandler | null {
    const raw = this.AgentTurnHandler;
    if (!raw) return null;
    if (raw === this.cachedRawTurnHandler && this.cachedWrappedTurnHandler) {
      return this.cachedWrappedTurnHandler;
    }
    this.cachedRawTurnHandler = raw;
    this.cachedWrappedTurnHandler = async (request: AgentTurnRequest) => {
      this.onAgentTurnStarted({
        agentName: request.AgentName ?? this.DefaultAgentName,
        route: request.Route,
      });
      try {
        return await raw(request);
      } finally {
        this.onAgentTurnCompleted();
      }
    };
    return this.cachedWrappedTurnHandler;
  }

  public get hasRealChatArea(): boolean {
    const area = this.chatArea;
    return typeof area?.slotTemplate === 'function';
  }

  /** What the empty conversation area says, for someone who may start a conversation and for someone who may only read. */
  public get emptyMessage(): string {
    if (this.HasConversations) return this.CanStartConversation ? 'Choose a conversation from the space sidebar or start a new one.' : 'Choose a conversation from the space sidebar to read it.';
    return this.CanStartConversation ? 'Start a new conversation to begin collaborating.' : 'There are no conversations in this space.';
  }

  @Input()
  public set ConversationId(value: string | null) {
    if (this.conversationIdSet && value !== this._conversationId) {
      this.resetConversationState();
    }
    this._conversationId = value;
    this.conversationIdSet = true;
  }
  public get ConversationId(): string | null {
    return this._conversationId;
  }
  private _conversationId: string | null = null;
  private conversationIdSet = false;
  @Input() public ConversationName: string = '';
  @Input() public EnvironmentId = '';
  @Input() public CurrentUser: UserInfo | null = null;
  @Input() public SpaceId = '';
  @Input() public SpaceName = '';
  @Input() public SpaceEntityId = '';
  @Input() public AudienceBand: SpaceBand = 'Shared';
  @Input() public ApplicationId: string | null = null;
  @Input() public DefaultAgentId: string | null = null;
  @Input() public ParticipantCount = 0;
  @Input() public OutsideParticipantCount = 0;

  @Input() public AllowMentions = true;
  @Input() public AllowAttachments = false;
  @Input() public AgentReplyMode: AgentReplyMode = 'MentionOnly';
  @Input() public AllowedAgentIDs: readonly string[] = [];
  @Input() public EnableDecisionRouting = false;
  @Input() public CanStartConversation = false;
  @Input() public CanBranch = true;
  @Input() public HasConversations = false;
  /** The space's conversations for the rail; `SpaceConversationItem` rows work as they are, and the extra fields add detail. */
  @Input() public Conversations: readonly SpaceChatConversationItem[] = [];
  @Input() public ActiveConversationId = '';
  /** Draws the Conversations rail beside the chat. */
  @Input() public ShowConversationsRail = true;
  /** The viewer may pin a conversation for everyone (staff only, as the design shows it). */
  @Input() public CanPinConversation = false;
  /** The open conversation is pinned; the rail row's `isPinned` counts too. */
  @Input() public IsConversationPinned = false;
  /** Opens the "Files in scope" panel; the chat bar's button opens and closes it after that. */
  @Input()
  public set FilesInScopeOpen(value: boolean) {
    this.filesOpen = value;
  }
  public get FilesInScopeOpen(): boolean {
    return this.filesOpen;
  }
  /** The files the Assistant can cite in this space; a Shared conversation lists the Shared ones only. */
  @Input() public ScopedFiles: readonly CollabScopedFileItem[] = [];
  /** The viewer is staff: Team and Shared chips, staff counts, organization tags, Team locks and Pin show only to staff. */
  @Input() public IsStaff = false;
  /** The staff organization's name ("<name> staff only", "<name> team only"). */
  @Input() public StaffOrgName = '';
  /** The client organization's name, shown to staff beside outside people and in the audience bar. */
  @Input() public ClientOrgName = '';
  /** Why posting is off, for the design's read-only wording. When null, `ReadOnlyNote` is shown as it is. */
  @Input() public ReadOnlyState: CollabChatReadonlyState | null = null;
  /** The person a client preview shows the space as. */
  @Input() public ViewerName = '';
  /** The person previewing, who can post again after leaving the preview. */
  @Input() public SelfName = '';
  /** People who can post for someone with view access. */
  @Input() public PosterNames: readonly string[] = [];
  /** The space's status in words, for "Posting is off because this space is <status>". */
  @Input() public SpaceStatus = '';
  /** The viewer may start a direct message: the rail's "Direct messages" section offers a new one. */
  @Input() public CanStartDirectMessage = false;
  /** How many sub-spaces the Assistant can also look in; with none, the composer's scope bar never shows. */
  @Input() public SubSpaceCount = 0;
  /** Sub-spaces the Assistant leaves out even when it looks in sub-spaces. */
  @Input() public ExcludedSubSpaceNames: readonly string[] = [];
  /** Follow-up conversations started from messages here; each shows as a link under its message. */
  @Input() public MessageFollowUps: readonly SpaceChatMessageFollowUp[] = [];
  @Input() public MentionPeople: readonly MentionPerson[] | null = null;
  @Input() public AgentHistoryFrom: Date | null = null;
  @Input() public AgentTurnHandler: AgentTurnHandler | null = null;
  @Input() public AutoNameConversation: boolean = false;
  @Input() public ComposerDraft: string | null = null;
  @Input() public PendingMessage: string | null = null;
  @Input() public PendingMessageConversationId: string | null = null;
  @Input() public RetrievalScope: 'ThisSpace' | 'Subtree' | 'Everything' = 'Subtree';
  @Input() public AllowEverythingScope = false;
  @Input() public Citations: readonly SpaceChatCitationModel[] = [];
  @Input() public SourceReceipts: readonly SpaceChatAnswerSourceReceipt[] = [];

  @Output() public NewConversationRequested = new EventEmitter<void>();
  @Output() public ConversationSelectRequested = new EventEmitter<string>();
  @Output() public PinConversationRequested = new EventEmitter<{
    conversationId: string;
    pinned: boolean;
  }>();
  @Output() public FilesInScopeToggled = new EventEmitter<void>();
  /** The rail's "New direct message" button. */
  @Output() public NewDirectMessageRequested = new EventEmitter<void>();
  /** A file in the "Files in scope" panel was chosen. */
  @Output() public ScopedFileSelected = new EventEmitter<CollabScopedFileItem>();
  @Output() public ComposerDraftConsumed = new EventEmitter<void>();
  @Output() public PendingMessageConsumed = new EventEmitter<void>();
  @Output() public RetrievalScopeChanged = new EventEmitter<'ThisSpace' | 'Subtree' | 'Everything'>();
  @Output() public CitationClicked = new EventEmitter<SpaceChatCitationModel>();
  @Output() public SourceReceiptOpenRequested = new EventEmitter<SpaceChatAnswerSourceReceipt>();
  @Output() public ArtifactOpenRequested = new EventEmitter<SpaceArtifactOpenRequest>();
  @Output() public AfterAgentTurnCompleted = new EventEmitter<void>();
  @Output() public BranchFromMessage = new EventEmitter<SpaceChatBranchRequest>();
  @Output() public MessageEditRequested = new EventEmitter<{ messageId: string; text: string }>();

  public editingMessageId: string | null = null;
  public editingMessageDraft = '';
  private readonly editedMessageIds = new Set<string>();

  public isMessageEdited(message: ChatThreadMessageLike): boolean {
    if (!message?.ID) return false;
    if (this.editedMessageIds.has(message.ID)) return true;
    const created = message.__mj_CreatedAt ? new Date(message.__mj_CreatedAt).getTime() : 0;
    const updated = message.__mj_UpdatedAt ? new Date(message.__mj_UpdatedAt).getTime() : 0;
    return created > 0 && updated > created + 2000;
  }

  public startEditMessage(message: ChatThreadMessageLike): void {
    if (!this.canWrite || !this.isOwnMessage(message) || this.isAiMessage(message) || !message.ID) return;
    this.editingMessageId = message.ID;
    this.editingMessageDraft = String(message.Message ?? '');
    this.cdr?.markForCheck();
  }

  public onEditMessageInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement | null;
    this.editingMessageDraft = target?.value ?? '';
  }

  public onEditMessageKeydown(event: KeyboardEvent, message: ChatThreadMessageLike): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEditMessage();
    } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      this.saveEditMessage(message);
    }
  }

  public cancelEditMessage(): void {
    this.editingMessageId = null;
    this.editingMessageDraft = '';
    this.cdr?.markForCheck();
  }

  public saveEditMessage(message: ChatThreadMessageLike): void {
    const text = this.editingMessageDraft.trim();
    if (!text || !message?.ID) return;
    if (text === String(message.Message ?? '').trim()) {
      this.cancelEditMessage();
      return;
    }
    message.Message = text;
    this.editedMessageIds.add(message.ID);
    this.editingMessageId = null;
    this.editingMessageDraft = '';
    this.MessageEditRequested.emit({ messageId: message.ID, text });
    this.cdr?.markForCheck();
  }

  public ConversationSearchQuery = '';
  public ConversationWhoFilter = '';
  public dmFoldOpen = false;
  public chatFindOpen = false;
  public filesOpen = false;
  public mentionSheetOpen = false;
  /** The composer's text names the Assistant, so the scope bar asks where it should look. */
  public composerMentionsAssistant = false;

  // ── Rail ─────────────────────────────────────────────────────────────────

  public isDirectMessage(c: SpaceChatConversationItem): boolean {
    return c.directWith != null;
  }

  public isUnread(c: SpaceChatConversationItem): boolean {
    return (c.unreadCount ?? 0) > 0;
  }

  public conversationTitle(c: SpaceChatConversationItem): string {
    return c.directWith?.name || c.name;
  }

  /** The time part of the last message's label ("Mon 9:40 AM · Today" shows "Mon 9:40 AM"). */
  public conversationTime(c: SpaceChatConversationItem): string {
    return (c.lastMessageTime ?? '').split(' · ')[0];
  }

  /** "Ada: the last message", "No messages yet" for a known-empty thread, or nothing when the last message was not loaded. */
  public conversationPreview(c: SpaceChatConversationItem): string {
    if (c.lastMessageSnippet == null) return '';
    const text = c.lastMessageSnippet.trim();
    if (!text) return 'No messages yet';
    const author = this.firstNameOf(c.lastAuthorName ?? '');
    return author ? `${author}: ${text}` : text;
  }

  /** Staff see a lock on a Team conversation when the space has people outside the staff organization. */
  public showsLockMark(c: SpaceChatConversationItem): boolean {
    return this.IsStaff && c.band === 'Team' && this.hasOutsideMembers;
  }

  public get teamOnlyTitle(): string {
    return this.StaffOrgName.trim() ? `${this.StaffOrgName.trim()} team only` : 'Team only';
  }

  /** The conversations that match the search (title or last message) and the person filter. */
  public get railMatches(): SpaceChatConversationItem[] {
    const q = this.ConversationSearchQuery.trim().toLowerCase();
    const who = this.ConversationWhoFilter;
    return this.Conversations.filter((c) =>
      (!q || this.conversationTitle(c).toLowerCase().includes(q) || (c.lastMessageSnippet ?? '').toLowerCase().includes(q)) &&
      (!who || (c.participantNames ?? []).includes(who)));
  }

  public get railPinned(): SpaceChatConversationItem[] {
    return this.railMatches.filter((c) => c.isPinned && !this.isDirectMessage(c));
  }

  public get railDms(): SpaceChatConversationItem[] {
    return this.railMatches.filter((c) => this.isDirectMessage(c));
  }

  /** The Direct messages section is open when the person opened it, or while a search or person filter is on. */
  public get railDmOpen(): boolean {
    return this.dmFoldOpen || !!this.ConversationSearchQuery.trim() || !!this.ConversationWhoFilter;
  }

  /** Folded, the section still shows unread direct messages and the open one. */
  public get railDmShown(): SpaceChatConversationItem[] {
    const dms = this.railDms;
    return this.railDmOpen ? dms : dms.filter((c) => this.isUnread(c) || this.IsActiveConversation(c.id));
  }

  public get showDmFold(): boolean {
    const filtered = !!this.ConversationSearchQuery.trim() || !!this.ConversationWhoFilter;
    return this.railDms.length > 0 || (this.CanStartDirectMessage && this.canWrite && !filtered);
  }

  /** The rest, unread first, in the host's order otherwise. */
  public get railRecent(): SpaceChatConversationItem[] {
    const rest = this.railMatches.filter((c) => !c.isPinned && !this.isDirectMessage(c));
    return [...rest].sort((a, b) => Number(this.isUnread(b)) - Number(this.isUnread(a)));
  }

  public get topicCount(): number {
    return this.Conversations.filter((c) => !this.isDirectMessage(c)).length;
  }

  /** Everyone who posted in any conversation, for the person filters. */
  public get participantFilterNames(): string[] {
    const names = new Set<string>();
    for (const c of this.Conversations) {
      for (const n of c.participantNames ?? []) {
        if (n.trim()) names.add(n.trim());
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  public get phoneFiltersOpen(): boolean {
    return this.chatFindOpen || !!this.ConversationSearchQuery || !!this.ConversationWhoFilter;
  }

  public onConversationSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.ConversationSearchQuery = input?.value ?? '';
    this.cdr?.markForCheck();
  }

  public onWhoFilterChange(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    this.ConversationWhoFilter = select?.value ?? '';
    this.cdr?.markForCheck();
  }

  public onToggleDmFold(): void {
    this.dmFoldOpen = !this.railDmOpen;
    this.cdr?.markForCheck();
  }

  /** The phone's search button: closing it clears the search and the person filter; opening it focuses the search. */
  public onToggleChatFind(searchInput?: HTMLInputElement): void {
    if (this.phoneFiltersOpen) {
      this.chatFindOpen = false;
      this.ConversationSearchQuery = '';
      this.ConversationWhoFilter = '';
    } else {
      this.chatFindOpen = true;
      Promise.resolve().then(() => searchInput?.focus());
    }
    this.cdr?.markForCheck();
  }

  // ── Chat bar and audience ────────────────────────────────────────────────

  /** Posting is on: not read-only, and the seat is known. */
  public get canWrite(): boolean {
    return !this.IsReadOnly && !this.IsPending;
  }

  public get canStartConversationNow(): boolean {
    return this.CanStartConversation && this.canWrite;
  }

  public get activeConversation(): SpaceChatConversationItem | null {
    return this.Conversations.find((c) => this.IsActiveConversation(c.id)) ?? null;
  }

  /** The other person when the open conversation is a direct message. */
  public get activeDirectWith(): SpaceChatDirectPerson | null {
    return this.activeConversation?.directWith ?? null;
  }

  public get chatTitle(): string {
    const active = this.activeConversation;
    if (active?.directWith) return active.directWith.name;
    return this.ConversationName || active?.name || (this.SpaceName ? `${this.SpaceName} General` : 'General');
  }

  public get isActivePinned(): boolean {
    return this.IsConversationPinned || this.activeConversation?.isPinned === true;
  }

  public get canPin(): boolean {
    return this.IsStaff && this.CanPinConversation && this.canWrite && !this.activeDirectWith;
  }

  private get activeMembers(): SpaceMemberModel[] {
    return this.SpaceMembers.filter((m) => !m.status || m.status === 'Active');
  }

  public get staffSeatCount(): number {
    return this.activeMembers.filter((m) => m.band === 'Team').length;
  }

  public get outsideSeatCount(): number {
    const outside = this.activeMembers.filter((m) => m.band === 'Shared').length;
    return outside || this.OutsideParticipantCount;
  }

  public get seatCount(): number {
    return this.staffSeatCount + this.outsideSeatCount || this.ParticipantCount;
  }

  /** The space has people outside the staff organization, so Team and Shared differ. */
  public get hasOutsideMembers(): boolean {
    return this.outsideSeatCount > 0;
  }

  public get staffOrgLabel(): string {
    return this.StaffOrgName.trim() || 'your organization';
  }

  /** What MJ's chat area says where the composer was: the design's words when the reason is known. */
  public get effectiveReadOnlyNote(): string {
    if (!this.ReadOnlyState) return this.ReadOnlyNote;
    return ChatReadonlyText(this.ReadOnlyState, {
      ViewerName: this.ViewerName,
      SelfName: this.SelfName,
      PosterNames: this.PosterNames,
      SpaceStatus: this.SpaceStatus,
    });
  }

  /** The files the Assistant can cite in the open conversation: Team and Shared in a Team room for staff, Shared otherwise. */
  public get scopedFiles(): CollabScopedFileItem[] {
    return filterScopedFilesForThread(this.ScopedFiles, this.AudienceBand, this.IsStaff && this.ReadOnlyState !== 'preview');
  }

  public onScopePanelCollapsed(collapsed: boolean): void {
    if (collapsed && this.filesOpen) {
      this.filesOpen = false;
      this.FilesInScopeToggled.emit();
      this.cdr?.markForCheck();
    }
  }

  // ── Composer: Assistant scope and Mention ────────────────────────────────

  public get hasAssistant(): boolean {
    return !!(this.DefaultAgentId?.trim() || this.DefaultAgentName.trim());
  }

  public get isSubtreeScope(): boolean {
    return this.RetrievalScope !== 'ThisSpace';
  }

  public get showAiScopeBar(): boolean {
    return this.composerMentionsAssistant && this.SubSpaceCount > 0 && this.hasAssistant && !this.activeDirectWith;
  }

  /** Text typed in MJ's composer: when it names the Assistant, the scope bar asks where it should look. */
  public onComposerInput(event: Event): void {
    const target = event.target;
    let text = '';
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) text = target.value;
    else if (target instanceof HTMLElement && target.isContentEditable) text = target.textContent ?? '';
    else return;
    const names = ['assistant', this.DefaultAgentName.trim().toLowerCase()].filter(Boolean);
    const lower = text.toLowerCase();
    const mentions = names.some((n) => lower.includes(`@${n}`));
    if (mentions !== this.composerMentionsAssistant) {
      this.composerMentionsAssistant = mentions;
      this.cdr?.markForCheck();
    }
  }

  public onToggleAiScope(): void {
    this.onScopeChange(this.isSubtreeScope ? 'ThisSpace' : 'Subtree');
    this.cdr?.markForCheck();
  }

  /** People the Mention menu offers: a Team room's staff, or everyone; never the viewer; at most seven. */
  public get mentionPeopleList(): SpaceChatMentionItem[] {
    return this.conversationPeopleList
      .filter((p) => p.role !== 'You' && !(this.AudienceBand === 'Team' && p.isOutside))
      .slice(0, MENTION_PEOPLE_MAX)
      .map((p) => ({
        id: p.id,
        name: p.name,
        initials: p.initials,
        role: this.getMemberForUser(p.id, p.name)?.roleName ?? '',
        isOutside: p.isOutside,
      }));
  }

  /** Opens the Mention menu above its button, or as a sheet on a phone-width surface. */
  public onOpenMentionPopover(anchor: HTMLElement, pop: HTMLElement): void {
    const surface = anchor.closest('.mjc-ui');
    if (surface && surface.clientWidth < NARROW_SURFACE_PX) {
      this.mentionSheetOpen = true;
      this.cdr?.markForCheck();
      return;
    }
    if (typeof pop.showPopover !== 'function') return;
    pop.style.width = `${Math.min(MENTION_POP_WIDTH_PX, window.innerWidth - 2 * POP_VIEWPORT_MARGIN_PX)}px`;
    pop.showPopover();
    const box = anchor.getBoundingClientRect();
    const top = Math.max(POP_VIEWPORT_MARGIN_PX, box.top - pop.offsetHeight - POP_GAP_PX);
    const left = Math.max(POP_VIEWPORT_MARGIN_PX, Math.min(box.left, window.innerWidth - pop.offsetWidth - POP_VIEWPORT_MARGIN_PX));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
  }

  private mentionPopOpen = false;

  public onMentionPopToggle(event: Event): void {
    this.mentionPopOpen = 'newState' in event && event.newState === 'open';
  }

  public onPickMention(name: string, pop: HTMLElement, target?: { type: 'agent' | 'user'; id?: string | null }): void {
    this.mentionParticipant(name, target);
    if (this.mentionPopOpen && typeof pop.hidePopover === 'function') pop.hidePopover();
    this.mentionSheetOpen = false;
    this.cdr?.markForCheck();
  }

  // ── Message helpers ──────────────────────────────────────────────────────

  public followUpsFor(messageId: string | null | undefined): SpaceChatMessageFollowUp[] {
    if (!messageId) return [];
    return this.MessageFollowUps.filter((f) => UUIDsEqual(f.messageId, messageId));
  }

  public isOwnMessage(message: ChatThreadMessageLike): boolean {
    return !this.isAiMessage(message) && !!message.UserID && !!this.CurrentUser?.ID && UUIDsEqual(message.UserID, this.CurrentUser.ID);
  }

  /** "9:40 AM" today, "Mon 9:40 AM" otherwise. */
  public formatMessageTime(message: ChatThreadMessageLike): string {
    const raw = message.__mj_CreatedAt;
    if (!raw) return '';
    const date = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(date.getTime())) return '';
    const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString([], { weekday: 'short' })} ${time}`;
  }

  /** Returns a day divider label ('Today', 'Yesterday', or short date) when this top-level message starts a new day. */
  public messageDayDivider(message: ChatThreadMessageLike): string | null {
    const raw = message?.__mj_CreatedAt;
    if (!raw) return null;
    const d = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const list = this.chatArea?.DisplayMessages ?? [];
    const idx = list.findIndex((m: ChatThreadMessageLike) => m.ID === message.ID);
    if (idx > 0) {
      const prevRaw = list[idx - 1]?.__mj_CreatedAt;
      if (prevRaw) {
        const pd = prevRaw instanceof Date ? prevRaw : new Date(prevRaw);
        if (!Number.isNaN(pd.getTime()) && `${pd.getFullYear()}-${pd.getMonth()}-${pd.getDate()}` === dayKey) {
          return null;
        }
      }
    }
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (dayKey === todayKey) return 'Today';
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yKey = `${y.getFullYear()}-${y.getMonth()}-${y.getDate()}`;
    if (dayKey === yKey) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  public firstNameOf(name: string): string {
    return name.trim().split(/\s+/)[0] ?? '';
  }

  public initialsOf(name: string): string {
    return InitialsOf(name);
  }

  /** The design's avatar classes: a tint from the name, a size, and the outside ring for staff. */
  public avatarClass(name: string, size: 'xs' | 'sm' | 'md', isOutside: boolean): string {
    return `av ${AvatarTintOf(name)} ${size}${isOutside && this.IsStaff ? ' ext' : ''}`;
  }

  public onPhoneConversationSelect(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    const id = (select?.value ?? '').trim();
    if (id) {
      this.onSelectConversation(id);
    }
  }

  public onTogglePinConversation(): void {
    const id = (this.ActiveConversationId || this.ConversationId || '').trim();
    if (!id) return;
    this.PinConversationRequested.emit({
      conversationId: id,
      pinned: !this.isActivePinned,
    });
  }

  public onToggleFilesInScope(): void {
    this.filesOpen = !this.filesOpen;
    this.FilesInScopeToggled.emit();
    this.cdr?.markForCheck();
  }

  public IsActiveConversation(conversationId: string): boolean {
    const activeId = this.ActiveConversationId || this.ConversationId || '';
    return !!activeId && UUIDsEqual(activeId, conversationId);
  }

  public onSelectConversation(conversationId: string): void {
    this.ConversationSelectRequested.emit(conversationId);
  }

  public onNewConversation(): void {
    this.NewConversationRequested.emit();
  }

  public onOpenLinkedItem(): void {
    if (this.LinkedWorkstreamItem) {
      this.LinkedItemOpenRequested.emit(this.LinkedWorkstreamItem);
    }
  }

  public onScopeChange(scope: 'ThisSpace' | 'Subtree' | 'Everything'): void {
    this.RetrievalScope = scope;
    this.RetrievalScopeChanged.emit(scope);
  }

  public onCitationClick(citation: SpaceChatCitationModel): void {
    this.CitationClicked.emit(citation);
  }

  public onSourceReceiptOpen(receipt: SpaceChatAnswerSourceReceipt): void {
    this.SourceReceiptOpenRequested.emit(receipt);
  }

  public onChatAreaOpenEntityRecord(event: { entityName: string; compositeKey: CompositeKey }): void {
    if (!event?.entityName) return;
    const keys: Record<string, string | number> = {};
    for (const pair of event.compositeKey?.KeyValuePairs ?? []) {
      if (pair?.FieldName && (typeof pair.Value === 'string' || typeof pair.Value === 'number')) {
        keys[pair.FieldName] = pair.Value;
      }
    }
    if (event.entityName.trim().toLowerCase() === 'mj: artifacts') {
      const artifactId = String(keys['ID'] ?? keys['id'] ?? '').trim();
      if (artifactId && this.ArtifactOpenRequested.observed) {
        this.ArtifactOpenRequested.emit({ artifactId });
        return;
      }
    }
    this.RecordLinkOpenRequested.emit({ entityName: event.entityName, keys });
  }

  public onChatAreaBeforeArtifactPanelOpen(event: BeforeArtifactPanelOpenEventArgs): void {
    const artifactId = (event?.ArtifactId ?? '').trim();
    if (!artifactId || !this.ArtifactOpenRequested.observed) return;
    event.Cancel = true;
    this.ArtifactOpenRequested.emit({
      artifactId,
      ...(event.VersionNumber != null ? { versionNumber: event.VersionNumber } : {}),
    });
  }

  /**
   * Returns all persisted in-reach source receipts for a specific assistant message ID,
   * filtered fail-closed against `AudienceBand` and ordered deterministically.
   */
  public getReceiptsForMessage(messageId: string | null | undefined): SpaceChatAnswerSourceReceipt[] {
    const cleanId = (messageId ?? '').trim().toLowerCase();
    if (!cleanId || this.SourceReceipts.length === 0) {
      return [];
    }
    const matching = this.SourceReceipts.filter(
      (r) => r.conversationDetailId.trim().toLowerCase() === cleanId && canDisplaySourceReceiptInAudience(r, this.AudienceBand),
    );
    return sortAnswerSourceReceipts(matching);
  }

  public onComposerDraftConsumed(): void {
    this.ComposerDraft = null;
    this.ComposerDraftConsumed.emit();
  }

  public onPendingMessageConsumed(): void {
    this.PendingMessage = null;
    this.PendingMessageConsumed.emit();
  }

  // ── Cached AI Agent Metadata (`MJ: AI Agents`) & Participants Menu ────────

  public getCachedAgents(): CachedAiAgentMetadata[] {
    const out: CachedAiAgentMetadata[] = [];
    const seen = new Set<string>();
    try {
      const agents = AIEngineBase.Instance?.ReadableAgents ?? [];
      for (const agent of agents) {
        if (!agent) continue;
        const id = typeof agent.ID === 'string' ? agent.ID.trim() : '';
        const name = typeof agent.Name === 'string' ? agent.Name.trim() : '';
        if (!id && !name) continue;
        const key = (id || name).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          ID: id,
          Name: name,
          LogoURL: typeof agent.LogoURL === 'string' && agent.LogoURL.trim() ? agent.LogoURL.trim() : null,
          IconClass: typeof agent.IconClass === 'string' && agent.IconClass.trim() ? agent.IconClass.trim() : null,
          Description: typeof agent.Description === 'string' && agent.Description.trim() ? agent.Description.trim() : null,
        });
      }
    } catch {
      // AIEngineBase.Instance.Agents throws when not loaded or permission-constrained
    }
    return out;
  }

  public resolveAgentMetadata(agentId?: string | null, agentName?: string | null): CachedAiAgentMetadata | null {
    const agents = this.getCachedAgents();
    if (agents.length === 0) return null;
    const idNorm = (agentId ?? '').trim().toLowerCase();
    if (idNorm) {
      const byId = agents.find((a) => a.ID.toLowerCase() === idNorm);
      if (byId) return byId;
    }
    const nameNorm = (agentName ?? '').trim().toLowerCase();
    if (nameNorm) {
      const byName = agents.find((a) => a.Name.toLowerCase() === nameNorm);
      if (byName) return byName;
    }
    return null;
  }

  public normalizeAgentIconClass(iconClass?: string | null, hasLogoUrl = false): string {
    const raw = (iconClass ?? '').trim();
    if (!raw) {
      return hasLogoUrl ? '' : 'fa-solid fa-robot';
    }
    if (
      raw.startsWith('fa-') &&
      !/\b(fa-solid|fa-regular|fa-brands|fa-light|fa-thin|fa-duotone|fas|far|fab)\b/.test(raw)
    ) {
      return `fa-solid ${raw}`;
    }
    return raw;
  }

  private getMemberForUser(userId: string | null | undefined, name?: string | null): SpaceMemberModel | null {
    const uid = (userId ?? '').trim().toLowerCase();
    if (uid) {
      const byId = this.SpaceMembers.find((m) => (m.userId ?? '').trim().toLowerCase() === uid || (m.id ?? '').trim().toLowerCase() === uid);
      if (byId) return byId;
    }
    const cleanName = (name ?? '').trim().toLowerCase();
    if (cleanName) {
      return this.SpaceMembers.find((m) => (m.name ?? '').trim().toLowerCase() === cleanName) ?? null;
    }
    return null;
  }

  private isSystemUser(userId?: string | null, userName?: string | null): boolean {
    const uid = (userId ?? '').trim().toLowerCase();
    if (uid === '00000000-0000-0000-0000-000000000000' || uid === 'ecafccec-6a37-ef11-86d4-000d3a4e707e') {
      return true;
    }
    const uname = (userName ?? '').trim().toLowerCase();
    return uname === 'system';
  }

  public get conversationPeopleList(): ChatParticipantListItem[] {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const list: ChatParticipantListItem[] = [];

    const addPerson = (opts: {
      id?: string | null;
      name?: string | null;
      email?: string | null;
      role?: string;
      member?: SpaceMemberModel | null;
    }): void => {
      const rawId = (opts.id ?? opts.member?.userId ?? opts.member?.id ?? '').trim();
      const rawName = (opts.name ?? opts.member?.name ?? '').trim();
      if (!rawId && !rawName) return;
      if (this.isSystemUser(rawId, rawName)) return;
      const idKey = rawId.toLowerCase();
      const nameKey = rawName.toLowerCase();
      if ((idKey && seenIds.has(idKey)) || (nameKey && seenNames.has(nameKey))) return;
      if (idKey) seenIds.add(idKey);
      if (nameKey) seenNames.add(nameKey);

      const member = opts.member ?? this.getMemberForUser(rawId, rawName);
      const displayName = rawName || member?.name || 'Team Member';
      const emailSubtitle = member?.hideContactEmail ? '' : (opts.email ?? member?.email ?? '').trim();
      list.push({
        id: rawId || member?.userId || member?.id || `person-${nameKey}`,
        name: displayName,
        initials: member?.initials || this.computeInitials(displayName),
        imageUrl: member?.avatarUrl ?? null,
        iconClass: member?.iconClass ?? '',
        colorClass: member?.colorClass ?? '',
        role: opts.role ?? '',
        subtitle: emailSubtitle,
        isAi: false,
        isOutside: member?.band === 'Shared',
      });
    };

    if (this.CurrentUser?.ID || this.CurrentUser?.Name) {
      addPerson({
        id: this.CurrentUser.ID,
        name: this.CurrentUser.Name || 'You',
        email: this.CurrentUser.Email,
        role: 'You',
      });
    }

    for (const person of this.MentionPeople ?? []) {
      addPerson({
        id: person.ID,
        name: person.Name || 'Team Member',
        email: person.Email,
      });
    }

    for (const member of this.SpaceMembers ?? []) {
      if (member.status && member.status !== 'Active') continue;
      if (this.AudienceBand === 'Team' && member.band !== 'Team') continue;
      addPerson({
        id: member.userId || member.id,
        name: member.name,
        email: member.hideContactEmail ? '' : member.email,
        member,
      });
    }

    for (const msg of this.allMessages) {
      if (this.isAiMessage(msg)) continue;
      if (!msg.UserID?.trim() && !msg.User?.trim()) continue;
      addPerson({
        id: msg.UserID,
        name: msg.User || this.getSpeakerName(msg),
      });
    }

    return list;
  }

  public get conversationAgentsList(): ChatParticipantListItem[] {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const list: ChatParticipantListItem[] = [];

    const addAgent = (agentId?: string | null, agentName?: string | null): void => {
      const meta = this.resolveAgentMetadata(agentId, agentName);
      const displayName = (meta?.Name || agentName || '').trim();
      const resolvedId = (meta?.ID || agentId || '').trim();
      if (!displayName && !resolvedId) return;
      const finalName = displayName || 'Assistant';
      const finalId = resolvedId || `agent-${finalName.toLowerCase()}`;
      const idKey = finalId.toLowerCase();
      const nameKey = finalName.toLowerCase();
      if ((idKey && seenIds.has(idKey)) || (nameKey && seenNames.has(nameKey))) return;
      if (idKey) seenIds.add(idKey);
      if (nameKey) seenNames.add(nameKey);

      const logoUrl = meta?.LogoURL?.trim() || null;
      const iconClass = this.normalizeAgentIconClass(meta?.IconClass, !!logoUrl);
      list.push({
        id: finalId,
        name: finalName,
        initials: this.computeInitials(finalName),
        imageUrl: logoUrl,
        iconClass,
        colorClass: '',
        role: 'Assistant',
        subtitle: meta?.Description?.trim() || 'Answers when mentioned or in a thread',
        isAi: true,
        isOutside: false,
      });
    };

    if (this.DefaultAgentName.trim() || this.DefaultAgentId?.trim()) {
      addAgent(this.DefaultAgentId, this.DefaultAgentName);
    }

    for (const msg of this.allMessages) {
      if (!this.isAiMessage(msg)) continue;
      addAgent(msg.AgentID, msg.Agent || this.DefaultAgentName);
    }

    if (this.isAgentWorking && this.activeAgentName.trim()) {
      addAgent(null, this.activeAgentName);
    }

    return list;
  }

  public get conversationParticipantsList(): ChatParticipantListItem[] {
    return [...this.conversationPeopleList, ...this.conversationAgentsList];
  }

  public get conversationParticipantTotal(): number {
    return this.conversationParticipantsList.length;
  }

  public mentionParticipant(name: string, target?: { type: 'agent' | 'user'; id?: string | null }): void {
    if (!this.canWrite || !name) return;
    const trimmed = name.trim();
    const prefix = `@${trimmed} `;

    // Prefer MJ's native MessageInputBoxComponent.InsertMention so agents and multi-word
    // names serialize as structured `@{"type":"agent","id":...,"name":...}` chips that
    // MentionParser + MessageInputComponent route directly to AgentTurnHandler.
    // Note: MentionSuggestion REQUIRES `displayName` (omitting it renders `@undefined`),
    // and we must NOT set ComposerDraft when InsertMention succeeds or Angular will
    // overwrite the structured chip with plain text on the next change-detection pass.
    type MentionSuggestionLike = {
      id: string;
      type: 'agent' | 'user';
      name: string;
      displayName: string;
      icon?: string;
      imageUrl?: string;
    };
    const activeInput = this.getActiveMessageInput() as {
      InputBox?: {
        InsertMention?: (suggestion: MentionSuggestionLike, focus?: boolean) => boolean;
        mentionEditor?: {
          InsertMention?: (suggestion: MentionSuggestionLike, focus?: boolean) => boolean;
        };
      };
    } | null;
    const targetId = (target?.id ?? '').trim();
    const insertFn =
      typeof activeInput?.InputBox?.InsertMention === 'function'
        ? activeInput.InputBox.InsertMention.bind(activeInput.InputBox)
        : typeof activeInput?.InputBox?.mentionEditor?.InsertMention === 'function'
          ? activeInput.InputBox.mentionEditor.InsertMention.bind(activeInput.InputBox.mentionEditor)
          : null;
    if (target && targetId && insertFn) {
      const meta = target.type === 'agent' ? this.resolveAgentMetadata(targetId, trimmed) : null;
      const suggestion: MentionSuggestionLike = {
        id: targetId,
        type: target.type,
        name: trimmed,
        displayName: trimmed,
        ...(meta?.IconClass ? { icon: meta.IconClass } : {}),
        ...(meta?.LogoURL ? { imageUrl: meta.LogoURL } : {}),
      };
      const inserted = insertFn(suggestion, true);
      if (inserted) {
        if (target.type === 'agent') {
          this.composerMentionsAssistant = true;
        }
        this.cdr?.markForCheck();
        return;
      }
    }

    // Fallback when running without MJ's MessageInputBoxComponent (e.g. unit-test stubs):
    const existing = (this.ComposerDraft ?? '').trim();
    this.ComposerDraft = existing ? `${existing} ${prefix}` : prefix;
    // Quote multi-word names in live DOM text so MentionParser's legacy regex still matches them.
    const domPrefix = trimmed.includes(' ') ? `@"${trimmed}" ` : prefix;
    const hostEl = this.host?.nativeElement;
    if (hostEl) {
      const ce = hostEl.querySelector<HTMLElement>('.mention-editor[contenteditable="true"]');
      if (ce) {
        const current = (ce.textContent ?? '').trimEnd();
        ce.textContent = current ? `${current} ${domPrefix}` : domPrefix;
        ce.focus();
        if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof document.createRange === 'function') {
          const range = document.createRange();
          range.selectNodeContents(ce);
          range.collapse(false);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
        ce.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        const ta = hostEl.querySelector<HTMLTextAreaElement>('textarea.message-input-box-textarea');
        if (ta) {
          const current = ta.value.trimEnd();
          ta.value = current ? `${current} ${domPrefix}` : domPrefix;
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    }
    if (target?.type === 'agent') {
      this.composerMentionsAssistant = true;
    }
    this.cdr?.markForCheck();
  }

  // ── Threads & Replies (`ParentID` & `ThreadReply`) ────────────────────────

  public get allMessages(): readonly ChatThreadMessageLike[] {
    const area = this.chatArea as { DisplayMessages?: ChatThreadMessageLike[]; messages?: ChatThreadMessageLike[] } | undefined;
    if (Array.isArray(area?.messages) && area.messages.length > 0) {
      return area.messages;
    }
    if (this.ThreadMessages.length > 0) {
      return this.ThreadMessages;
    }
    if (Array.isArray(area?.DisplayMessages) && area.DisplayMessages.length > 0) {
      return area.DisplayMessages;
    }
    return this.ThreadMessages;
  }

  /**
   * Resolves the message `ParentID` points to in `allMessages` (for both person replies and agent replies).
   */
  public getParentMessage(message: ChatThreadMessageLike | null | undefined): ChatThreadMessageLike | null {
    const parentId = message?.ParentID;
    if (!parentId) return null;
    const norm = parentId.trim().toLowerCase();
    if (!norm || norm === 'null') return null;
    return this.allMessages.find((m) => (m.ID ?? '').trim().toLowerCase() === norm) ?? null;
  }

  /**
   * Collects all transitive replies in the thread rooted at `parentId`
   * (person replies to `parentId`, plus person or agent replies to those thread replies),
   * preserving chronological order. An agent's direct answer to a top-level message stays in
   * the main flow and is not part of the thread.
   */
  public getRepliesFor(parentId: string | null | undefined): ChatThreadMessageLike[] {
    if (!parentId) return [];
    const rootNorm = parentId.trim().toLowerCase();
    if (!rootNorm) return [];
    const all = this.allMessages;
    const inThread = new Set<string>([rootNorm]);
    let added = true;
    while (added) {
      added = false;
      for (const m of all) {
        const id = (m.ID ?? '').trim().toLowerCase();
        const pid = (m.ParentID ?? '').trim().toLowerCase();
        if (!id || !pid || pid === 'null' || !inThread.has(pid) || inThread.has(id)) {
          continue;
        }
        if (pid === rootNorm && this.isAiMessage(m)) {
          continue;
        }
        inThread.add(id);
        added = true;
      }
    }
    inThread.delete(rootNorm);
    if (inThread.size === 0) return [];
    return all.filter((m) => inThread.has((m.ID ?? '').trim().toLowerCase()));
  }

  public getThreadParticipants(parentId: string | null | undefined): Array<{
    key: string;
    name: string;
    initials: string;
    imageUrl: string | null;
    iconClass: string;
    colorClass: string;
    personId: string;
    isAi: boolean;
    isOutside: boolean;
  }> {
    const replies = this.getRepliesFor(parentId);
    const seen = new Set<string>();
    const participants: Array<{
      key: string;
      name: string;
      initials: string;
      imageUrl: string | null;
      iconClass: string;
      colorClass: string;
      personId: string;
      isAi: boolean;
      isOutside: boolean;
    }> = [];
    for (const r of replies) {
      const isAi = this.isAiMessage(r);
      const name = this.getSpeakerName(r);
      const key = `${isAi ? 'ai' : 'user'}:${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      participants.push({
        key,
        name,
        initials: this.getSpeakerInitials(r),
        imageUrl: this.getSpeakerAvatarUrl(r),
        iconClass: this.getSpeakerIconClass(r),
        colorClass: this.getSpeakerColorClass(r),
        personId: this.getSpeakerPersonId(r),
        isAi,
        isOutside: this.isOutsideSpeaker(r),
      });
      if (participants.length >= 4) break;
    }
    return participants;
  }

  public getLastReplySpeaker(parentId: string | null | undefined): string {
    const replies = this.getRepliesFor(parentId);
    if (replies.length === 0) return '';
    return this.getSpeakerName(replies[replies.length - 1]);
  }

  public hasInProgressReply(parentId: string | null | undefined): boolean {
    const replies = this.getRepliesFor(parentId);
    return replies.some((r) => (r.Status ?? '').trim().toLowerCase() === 'in-progress');
  }

  public getLatestThreadTarget(rootMessage: ChatThreadMessageLike): ChatThreadMessageLike {
    const replies = this.getRepliesFor(rootMessage.ID);
    return replies.length > 0 ? replies[replies.length - 1] : rootMessage;
  }

  /**
   * Returns the message a thread drawer item is replying to:
   * - for an AI reply in the thread, the message it answers (`ParentID`);
   * - for a nested human reply in the thread (`ParentID !== rootMessageId`), the message it answers.
   */
  public getThreadReplyTarget(reply: ChatThreadMessageLike, rootMessageId: string): ChatThreadMessageLike | null {
    const pid = (reply?.ParentID ?? '').trim().toLowerCase();
    const rootNorm = (rootMessageId ?? '').trim().toLowerCase();
    if (!pid || pid === 'null') return null;
    if (!this.isAiMessage(reply) && pid === rootNorm) return null;
    return this.getParentMessage(reply);
  }

  public getNestedReplyTargetName(reply: ChatThreadMessageLike, rootMessageId: string): string | null {
    const target = this.getThreadReplyTarget(reply, rootMessageId);
    return target ? this.getSpeakerName(target) : null;
  }

  /** A thread the person opened or closed stays so; otherwise one of two replies or fewer is open. */
  public isThreadExpanded(messageId: string): boolean {
    if (this.expandedThreadIds.has(messageId)) return true;
    if (this.collapsedThreadIds.has(messageId)) return false;
    return this.getRepliesFor(messageId).length <= 2;
  }

  public toggleThreadExpanded(messageId: string): void {
    if (this.isThreadExpanded(messageId)) {
      this.expandedThreadIds.delete(messageId);
      this.collapsedThreadIds.add(messageId);
    } else {
      this.collapsedThreadIds.delete(messageId);
      this.expandedThreadIds.add(messageId);
    }
    this.cdr?.markForCheck();
  }

  public getThreadDraft(rootMessageId: string): string {
    return this.threadDrafts.get(rootMessageId) ?? '';
  }

  public onThreadDraftInput(rootMessageId: string, value: string): void {
    this.threadDrafts.set(rootMessageId, value);
    this.cdr?.markForCheck();
  }

  public async submitThreadReply(rootMessage: ChatThreadMessageLike): Promise<void> {
    if (this.IsReadOnly) return;
    const draft = (this.threadDrafts.get(rootMessage.ID) ?? '').trim();
    if (!draft) return;
    const target = this.getLatestThreadTarget(rootMessage);
    this.threadDrafts.set(rootMessage.ID, '');
    this.replyToMessage = target;
    this.syncParentMessageIdToComposer(target.ID);
    const input = this.getActiveMessageInput() as { SendMessageWithText?: (text: string) => Promise<boolean> } | null;
    if (typeof input?.SendMessageWithText === 'function') {
      await input.SendMessageWithText(draft);
      this.replyToMessage = null;
      this.syncParentMessageIdToComposer(null);
    } else {
      this.PendingMessageConversationId = this.ConversationId;
      this.PendingMessage = draft;
    }
    this.cdr?.markForCheck();
  }

  public isAiMessage(message: ChatThreadMessageLike | null | undefined): boolean {
    if (!message) return false;
    const role = (message.Role ?? '').trim().toLowerCase();
    return role === 'ai' || role === 'assistant' || !!message.AgentID;
  }

  public isOutsideSpeaker(message: ChatThreadMessageLike | null | undefined): boolean {
    if (!message || this.isAiMessage(message)) return false;
    const member = this.getMemberForUser(message.UserID, message.User);
    return member?.band === 'Shared';
  }

  public getSpeakerName(message: ChatThreadMessageLike | null | undefined): string {
    if (!message) return 'Member';
    if (this.isAiMessage(message)) {
      const meta = this.resolveAgentMetadata(message.AgentID, message.Agent)
        ?? this.resolveAgentMetadata(this.DefaultAgentId, this.DefaultAgentName);
      return meta?.Name || message.Agent?.trim() || this.DefaultAgentName || 'Assistant';
    }
    if (message.User?.trim() && !this.isSystemUser(message.UserID, message.User)) {
      return message.User.trim();
    }
    if (message.UserID && this.CurrentUser?.ID && message.UserID.toLowerCase() === this.CurrentUser.ID.toLowerCase()) {
      return this.CurrentUser.Name || 'You';
    }
    const member = this.getMemberForUser(message.UserID);
    if (member?.name) return member.name;
    const person = this.MentionPeople?.find((p) => p.ID.toLowerCase() === (message.UserID ?? '').toLowerCase());
    return person?.Name || 'Team Member';
  }

  public getSpeakerInitials(message: ChatThreadMessageLike | null | undefined): string {
    if (this.isAiMessage(message)) {
      return this.computeInitials(this.getSpeakerName(message));
    }
    const member = this.getMemberForUser(message?.UserID, message?.User);
    if (member?.initials) return member.initials;
    return this.computeInitials(this.getSpeakerName(message));
  }

  public getSpeakerAvatarUrl(message: ChatThreadMessageLike | null | undefined): string | null {
    if (!message) return null;
    if (this.isAiMessage(message)) {
      const meta = this.resolveAgentMetadata(message.AgentID, message.Agent)
        ?? this.resolveAgentMetadata(this.DefaultAgentId, this.DefaultAgentName);
      return meta?.LogoURL?.trim() || null;
    }
    const member = this.getMemberForUser(message.UserID, message.User);
    return member?.avatarUrl ?? null;
  }

  public getSpeakerIconClass(message: ChatThreadMessageLike | null | undefined): string {
    if (!message) return '';
    if (this.isAiMessage(message)) {
      const meta = this.resolveAgentMetadata(message.AgentID, message.Agent)
        ?? this.resolveAgentMetadata(this.DefaultAgentId, this.DefaultAgentName);
      const hasLogo = !!meta?.LogoURL?.trim();
      return this.normalizeAgentIconClass(meta?.IconClass, hasLogo);
    }
    return this.getMemberForUser(message.UserID, message.User)?.iconClass ?? '';
  }

  public getSpeakerColorClass(message: ChatThreadMessageLike | null | undefined): string {
    if (!message || this.isAiMessage(message)) return '';
    return this.getMemberForUser(message.UserID, message.User)?.colorClass ?? '';
  }

  public getSpeakerPersonId(message: ChatThreadMessageLike | null | undefined): string {
    if (!message) return '';
    if (this.isAiMessage(message)) {
      const meta = this.resolveAgentMetadata(message.AgentID, message.Agent);
      return meta?.ID || message.AgentID || this.DefaultAgentId || 'assistant';
    }
    return message.UserID || this.getMemberForUser(message.UserID, message.User)?.userId || '';
  }

  private computeInitials(name: string): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'P';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  public getFormattedMessageBody(message: ChatThreadMessageLike | null | undefined): string {
    // A nameless record link is an icon beside the name the agent already wrote, so as text it is dropped
    return this.getMessageParts(message).map((part) => part.text).join('').replace(/ {2,}/g, ' ').trim();
  }

  /**
   * The message body with each `@{...}` token read as MJ reads it: a mention becomes its `@name`, and a record link stays a link.
   * Agents write the record's name and then a nameless link, which MJ's chat shows as an open icon, so a nameless link here is
   * icon-only too. An empty reply still being written reads "Answering…".
   */
  public isStreamingMessage(message: ChatThreadMessageLike | null | undefined): boolean {
    return (message?.Status ?? '').trim().toLowerCase() === 'in-progress';
  }

  /**
   * True when a markdown segment is a single inline line (no line breaks or block-level prefixes),
   * so it flows on the same baseline beside an inline `@mention` pill or record link.
   */
  public isInlineMarkdownSegment(text: string): boolean {
    if (!text || text.includes('\n')) return false;
    const trimmed = text.trimStart();
    if (!trimmed) return true;
    const ch = trimmed[0];
    if (ch === '#' || ch === '>' || ch === '`') return false;
    if ((ch === '-' || ch === '*' || ch === '+') && trimmed[1] === ' ') return false;
    if (ch >= '0' && ch <= '9') {
      let i = 1;
      while (i < trimmed.length && trimmed[i] >= '0' && trimmed[i] <= '9') i++;
      if ((trimmed[i] === '.' || trimmed[i] === ')') && trimmed[i + 1] === ' ') return false;
    }
    return true;
  }

  public getMessageParts(message: ChatThreadMessageLike | null | undefined): ChatMessagePart[] {
    const body = (message?.Message ?? '').trim();
    if (!body && this.isStreamingMessage(message)) return [{ text: 'Answering…' }];
    const parts: ChatMessagePart[] = [];
    const pushPart = (part: ChatMessagePart): void => {
      // Merge adjacent plain-text parts into one contiguous markdown segment while keeping
      // record links and @mention pills as distinct inline runs.
      const isPlain = !part.record && !part.mention;
      if (isPlain && parts.length > 0 && !parts[parts.length - 1].record && !parts[parts.length - 1].mention) {
        parts[parts.length - 1].text += part.text;
        return;
      }
      parts.push(part);
    };
    let last = 0;
    for (const token of parseMessageTokens(body)) {
      if (token.start > last) pushPart({ text: body.slice(last, token.start) });
      pushPart(this.tokenPart(token.content));
      last = token.end;
    }
    if (last < body.length) pushPart({ text: body.slice(last) });
    return parts;
  }

  private tokenPart(content: ChatTokenContent | null): ChatMessagePart {
    const name = typeof content?.['name'] === 'string' ? content['name'].trim() : '';
    const entityName = content?.['entityName'];
    const mode = content?.['_mode'] || 'mention';
    if (content && mode === 'mention' && content['type'] === 'record' && typeof entityName === 'string' && entityName) {
      return { text: name, record: { entityName, keys: recordLinkKeys(content) } };
    }
    if (content && mode === 'mention' && (content['type'] === 'agent' || content['type'] === 'user')) {
      const id = typeof content['id'] === 'string' ? content['id'].trim() : '';
      const label = name || 'mention';
      const meta = content['type'] === 'agent' ? this.resolveAgentMetadata(id, label) : null;
      const imageUrl = meta?.LogoURL?.trim() || undefined;
      const iconClass =
        content['type'] === 'agent'
          ? (meta?.IconClass?.trim() || 'fa-solid fa-robot')
          : 'fa-solid fa-user';
      return {
        text: `@${label}`,
        mention: {
          type: content['type'],
          id,
          name: label,
          ...(imageUrl ? { imageUrl } : { iconClass }),
        },
      };
    }
    return { text: name ? `@${name}` : '@mention' };
  }

  public getMessageExcerpt(message: ChatThreadMessageLike | null | undefined, maxLen = 80): string {
    const raw = stripCitationMarkdown(this.getFormattedMessageBody(message));
    if (raw.length <= maxLen) return raw;
    return raw.slice(0, Math.max(0, maxLen - 1)).trimEnd() + '…';
  }

  public startReplyTo(message: ChatThreadMessageLike): void {
    if (this.IsReadOnly) return;
    if (this.getRepliesFor(message.ID).length > 0) {
      this.collapsedThreadIds.delete(message.ID);
      this.expandedThreadIds.add(message.ID);
    }
    this.replyToMessage = message;
    this.pendingAgentPrompt = null;
    this.syncParentMessageIdToComposer(message.ID);
    this.cdr?.markForCheck();
  }

  public onBranchFromMessage(message: ChatThreadMessageLike): void {
    if (this.IsReadOnly || !this.CanBranch || !message?.ID) {
      return;
    }
    const conversationId = (this.ActiveConversationId || this.ConversationId || '').trim();
    this.BranchFromMessage.emit({
      conversationId,
      messageId: message.ID,
      authorName: this.getSpeakerName(message),
      excerpt: this.getMessageExcerpt(message, 160),
    });
  }

  public clearReplyTo(): void {
    this.replyToMessage = null;
    this.syncParentMessageIdToComposer(null);
    this.cdr?.markForCheck();
  }

  public scrollToMessage(messageId: string): void {
    const area = this.chatArea as { OnJumpToMessage?: (id: string) => void } | undefined;
    if (typeof area?.OnJumpToMessage === 'function') {
      area.OnJumpToMessage(messageId);
      return;
    }
    const el = this.host?.nativeElement.querySelector(`[data-message-id="${messageId}"]`);
    if (el && typeof (el as HTMLElement).scrollIntoView === 'function') {
      (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // ── Live Assistant Presence & Route Reason ────────────────────────────────

  /**
   * Formats a plain-words reason for `AgentTurnRoute` only when the reason isn't obvious
   * (no emoji, no invented route names). A null route shows no label.
   */
  public formatRouteBadge(route: AgentTurnRoute | null | undefined): string {
    if (!route) return '';
    switch (route) {
      case 'ThreadReply':
        return 'Replying in the thread';
      case 'DecisionRouted':
      case 'Continuity':
        return 'Following up';
      case 'Redirect':
        return `Handed to ${this.activeAgentName || this.DefaultAgentName || 'Assistant'}`;
      case 'Mention':
      case 'ConversationDefault':
      case 'HostDefault':
      case 'ConversationManager':
        return '';
      default: {
        const _exhaustive: never = route;
        return _exhaustive;
      }
    }
  }

  /**
   * Called when a user sends a message so we can track whether it started an Assistant turn
   * or settled without one, and clear any active thread `ParentMessageId`.
   */
  public onUserMessageSent(message: ChatThreadMessageLike, hadReplyParent: ChatThreadMessageLike | null = this.replyToMessage): void {
    if (this.isAiMessage(message)) {
      if (this.noAgentPromptTimer !== undefined) {
        clearTimeout(this.noAgentPromptTimer);
        this.noAgentPromptTimer = undefined;
      }
      this.pendingAgentPrompt = null;
      this.cdr?.markForCheck();
      return;
    }
    this.replyToMessage = null;
    this.syncParentMessageIdToComposer(null);
    this.pendingAgentPrompt = null;
    this.activeAgentRoute = null;
    this.activeAgentStatusText = '';
    this.activeAgentElapsed = '';

    const resolvedAgentId = (this.DefaultAgentId ?? '').trim();
    const resolvedAgentName = (this.DefaultAgentName ?? '').trim();
    if (!resolvedAgentId || !resolvedAgentName) {
      this.cdr?.markForCheck();
      return;
    }

    const text = message.Message ?? '';
    const escapedAgentName = resolvedAgentName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const explicitMentionRe = escapedAgentName
      ? new RegExp(`@\\b(${escapedAgentName}|agent|assistant)\\b`, 'i')
      : /@\b(agent|assistant)\b/i;
    const hasExplicitAgentMention = text.includes('"type":"agent"') || explicitMentionRe.test(text);
    const msgIdNorm = (message.ID ?? '').trim().toLowerCase();
    const alreadyAnsweredByAi =
      (hadReplyParent != null && this.isAiMessage(hadReplyParent)) ||
      (msgIdNorm.length > 0 &&
        this.allMessages.some((m) => this.isAiMessage(m) && (m.ParentID ?? '').trim().toLowerCase() === msgIdNorm));
    if (hasExplicitAgentMention || alreadyAnsweredByAi) {
      this.cdr?.markForCheck();
      return;
    }

    let reasonLabel = `${resolvedAgentName || 'The Assistant'} only steps in when mentioned or in a thread.`;
    if (hadReplyParent && !this.isAiMessage(hadReplyParent)) {
      reasonLabel = `You replied to ${this.getSpeakerName(hadReplyParent)}.`;
    } else if (text.includes('"type":"user"')) {
      reasonLabel = 'Your message was addressed to a person.';
    }

    if (this.noAgentPromptTimer !== undefined) {
      clearTimeout(this.noAgentPromptTimer);
    }
    const scheduledConvId = this.ConversationId;
    this.noAgentPromptTimer = setTimeout(() => {
      this.noAgentPromptTimer = undefined;
      if (this.destroyed || !UUIDsEqual(this.ConversationId, scheduledConvId)) {
        return;
      }
      if (!this.isAgentWorking && !this.isRoutingCheck) {
        this.pendingAgentPrompt = {
          messageId: message.ID,
          messageText: text,
          reasonLabel,
          suggestedAgentName: resolvedAgentName,
          suggestedAgentId: resolvedAgentId,
        };
        this.cdr?.markForCheck();
      }
    }, 120);
  }

  public onBeforeAgentTurn(args: BeforeAgentTurnEventArgs): void {
    this.onAgentTurnStarted({
      agentName: args.AgentName,
      route: args.Route,
    });
  }

  public onAfterAgentTurn(_args: AfterAgentTurnEventArgs): void {
    this.onAgentTurnCompleted();
    this.AfterAgentTurnCompleted.emit();
  }

  public onAgentTurnStarted(info: { agentName?: string | null; route?: AgentTurnRoute | null; statusText?: string | null }): void {
    if (this.noAgentPromptTimer !== undefined) {
      clearTimeout(this.noAgentPromptTimer);
      this.noAgentPromptTimer = undefined;
    }
    this.pendingAgentPrompt = null;
    this.isRoutingCheck = false;
    this.isAgentWorking = true;
    this.activeAgentName = info.agentName?.trim() || this.DefaultAgentName || 'Assistant';
    this.activeAgentRoute = info.route ?? null;
    this.activeAgentStatusText = info.statusText?.trim() || '';
    this.cdr?.markForCheck();
  }

  public onAgentTurnCompleted(): void {
    this.isRoutingCheck = false;
    this.isAgentWorking = false;
    this.activeAgentName = '';
    this.activeAgentRoute = null;
    this.activeAgentStatusText = '';
    this.activeAgentElapsed = '';
    this.activeAgentProgressPercent = null;
    this.cdr?.markForCheck();
  }

  public async confirmAgentShouldGo(): Promise<void> {
    const prompt = this.pendingAgentPrompt;
    if (!prompt) return;
    this.pendingAgentPrompt = null;

    const handler = this.effectiveAgentTurnHandler;
    const convId = this.ConversationId;
    const targetAgentId = (prompt.suggestedAgentId || this.DefaultAgentId || '').trim();
    if (!handler || !convId || !targetAgentId) {
      this.cdr?.markForCheck();
      return;
    }

    const result = await handler({
      ConversationId: convId,
      BranchID: null,
      UserMessageId: prompt.messageId,
      MessageText: prompt.messageText,
      AgentId: targetAgentId,
      AgentName: prompt.suggestedAgentName,
      Route: 'Redirect',
      ApplicationId: this.ApplicationId,
      AppContext: null,
      AgentHistoryFrom: this.AgentHistoryFrom,
      ConfigurationPresetId: null,
      RequestedSkillIDs: [],
      PlanMode: false,
      TargetArtifactVersionId: null,
    });
    if (this.destroyed || !UUIDsEqual(this.ConversationId, convId)) {
      return;
    }

    if (result?.Success && result.ReplyDetailIds?.length) {
      const activeInput = this.getActiveMessageInput();
      const area = this.chatArea;

      for (const detailId of result.ReplyDetailIds) {
        if (!detailId) continue;
        try {
          const detail = await activeInput?.dataCache?.getConversationDetail?.(detailId, this.CurrentUser);
          if (this.destroyed || !UUIDsEqual(this.ConversationId, convId)) {
            return;
          }
          if (detail) {
            if (typeof activeInput?.MessageSent?.emit === 'function') {
              activeInput.MessageSent.emit(detail);
            } else if (typeof area?.OnMessageSent === 'function') {
              area.OnMessageSent(detail);
            }
          }
        } catch (error: unknown) {
          // Live PubSub completion still delivers the reply if the cache read fails
          LogError(`Space chat: could not read the Assistant's reply ${detailId}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }
    this.cdr?.markForCheck();
  }

  public dismissAgentPrompt(): void {
    this.pendingAgentPrompt = null;
    this.cdr?.markForCheck();
  }

  private getActiveMessageInput(): ChatMessageInputLike | null {
    const list = this.chatArea?.messageInputComponents?.toArray?.() ?? [];
    if (list.length === 0) return null;
    const matching = list.find((inp) => inp['ConversationId'] === this.ConversationId || inp['conversationId'] === this.ConversationId);
    return matching ?? list[0] ?? null;
  }

  private syncParentMessageIdToComposer(parentId: string | null): void {
    const input = this.getActiveMessageInput();
    if (input) {
      input['ParentMessageId'] = parentId;
    }
  }

  private bindChatAreaListeners(): void {
    if (this.chatArea !== this.boundChatArea) {
      this.clearChatAreaSubscriptions();
      this.clearInputSubscriptions();
      this.boundChatArea = this.chatArea ?? null;
      if (this.chatArea) {
        const loadEnded = this.chatArea.conversationLoadEnded$;
        if (typeof loadEnded?.subscribe === 'function') {
          const sub = loadEnded.subscribe(() => {
            Promise.resolve().then(() => {
              if (!this.destroyed) {
                this.bindChatAreaListeners();
                this.cdr?.markForCheck();
              }
            });
          });
          this.chatAreaCleanups.push(() => sub.unsubscribe());
        }
      }
    }

    const activeInput = this.getActiveMessageInput();
    if (activeInput !== this.boundInputInstance) {
      this.clearInputSubscriptions();
      this.boundInputInstance = activeInput;
    }
    if (activeInput && this.inputCleanups.length === 0) {
      this.boundInputInstance = activeInput;
      if (this.replyToMessage) {
        activeInput['ParentMessageId'] = this.replyToMessage.ID;
      }
      const messageSent = activeInput['MessageSent'] as { subscribe?: (fn: (msg: ChatThreadMessageLike) => void) => { unsubscribe: () => void } } | undefined;
      if (typeof messageSent?.subscribe === 'function') {
        const sub = messageSent.subscribe((msg) => {
          this.onUserMessageSent(msg, this.replyToMessage);
        });
        this.inputCleanups.push(() => sub.unsubscribe());
      }
      const intentStart = activeInput['IntentCheckStarted'] as { subscribe?: (fn: () => void) => { unsubscribe: () => void } } | undefined;
      if (typeof intentStart?.subscribe === 'function') {
        const sub = intentStart.subscribe(() => {
          this.isRoutingCheck = true;
          this.cdr?.markForCheck();
        });
        this.inputCleanups.push(() => sub.unsubscribe());
      }
      const intentEnd = activeInput['IntentCheckCompleted'] as { subscribe?: (fn: () => void) => { unsubscribe: () => void } } | undefined;
      if (typeof intentEnd?.subscribe === 'function') {
        const sub = intentEnd.subscribe(() => {
          this.isRoutingCheck = false;
          this.cdr?.markForCheck();
        });
        this.inputCleanups.push(() => sub.unsubscribe());
      }
    }
  }

  private lastKnownMessageCount = 0;

  private syncLiveProgressFromChatArea(): void {
    const currentMessageCount = this.allMessages.length;
    if (currentMessageCount !== this.lastKnownMessageCount) {
      this.lastKnownMessageCount = currentMessageCount;
      this.cdr?.markForCheck();
    }
    const area = this.chatArea as {
      isProcessing?: boolean;
      StatusText?: string | null;
      StatusElapsed?: string | null;
    } | undefined;
    if (!area) return;
    if (area.isProcessing && !this.isAgentWorking) {
      this.isAgentWorking = true;
      if (!this.activeAgentName) {
        this.activeAgentName = this.DefaultAgentName || 'Assistant';
      }
    } else if (area.isProcessing === false && this.isAgentWorking) {
      const hasInProgress = this.allMessages.some((m) => (m.Status ?? '').trim().toLowerCase() === 'in-progress');
      if (!hasInProgress) {
        this.onAgentTurnCompleted();
        this.AfterAgentTurnCompleted.emit();
        return;
      }
    }
    if (area.StatusText && area.StatusText !== this.activeAgentStatusText) {
      this.activeAgentStatusText = area.StatusText;
    }
    if (area.StatusElapsed !== undefined && (area.StatusElapsed ?? '') !== this.activeAgentElapsed) {
      this.activeAgentElapsed = area.StatusElapsed ?? '';
    }
  }

  private clearChatAreaSubscriptions(): void {
    for (const fn of this.chatAreaCleanups) {
      fn();
    }
    this.chatAreaCleanups = [];
    this.boundChatArea = null;
  }

  private clearInputSubscriptions(): void {
    for (const fn of this.inputCleanups) {
      fn();
    }
    this.inputCleanups = [];
    this.boundInputInstance = null;
  }

  private clearSubscriptions(): void {
    this.clearChatAreaSubscriptions();
    this.clearInputSubscriptions();
  }
}
