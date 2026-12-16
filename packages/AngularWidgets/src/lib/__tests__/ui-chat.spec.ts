// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ChangeDetectorRef, Component, ContentChildren, EventEmitter, type TemplateRef, type Type } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed, getTestBed, type ComponentFixture } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { UserInfo } from '@memberjunction/core';
import { ChatSlotDirective, ConversationStreamingService } from '@memberjunction/ng-conversations';
import { MarkdownModule } from '@memberjunction/ng-markdown';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import {
  CollabSpaceChatComponent,
  type ChatThreadMessageLike,
  type SpaceChatConversationItem,
} from '../space-chat.component.ts';
import { CollabAnswerSourceReceiptsComponent } from '../answer-source-receipts.component.ts';
import {
  ChatReadonlyText,
  CollabChatFilesScopePanelComponent,
  CollabChatReadonlyBarComponent,
  type CollabScopedFileItem,
} from '../chat-files-scope-panel.component.ts';
import { CollabChatBranchDialogComponent } from '../chat-branch-dialog.component.ts';
import { CollabNewConversationDialogComponent } from '../new-conversation-dialog.component.ts';
import { CollabDialogComponent } from '../dialog.component.ts';
import { CollabIconComponent } from '../icon.component.ts';
import type { SpaceChatAnswerSourceReceipt, SpaceMemberModel } from '../types.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // jsdom may not open native dialogs; the dialog shell only needs the element to accept the call.
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void; close?: () => void };
  if (typeof proto.showModal !== 'function') proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  if (typeof proto.close !== 'function') proto.close = function (this: HTMLDialogElement) { this.removeAttribute('open'); };
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

/** Messages the chat area stand-in draws, as MJ's chat area draws its feed. */
let stubMessages: ChatThreadMessageLike[] = [];

/** Stands in for MJ's chat area: draws the slots the space projects, and hides the composer and its extras when read-only, as MJ does. */
class ChatAreaStub {
  public slots?: { find: (fn: (slot: ChatSlotDirective) => boolean) => ChatSlotDirective | undefined };
  public ReadOnly = false;
  public ReadOnlyMessage: string | null = null;
  public ShowAgentCharacter = false;
  public BeforeAgentTurn = new EventEmitter<unknown>();
  public AfterAgentTurn = new EventEmitter<unknown>();
  public OpenEntityRecord = new EventEmitter<unknown>();
  public BeforeArtifactPanelOpen = new EventEmitter<unknown>();
  public ComposerDraftConsumed = new EventEmitter<void>();
  public PendingMessageConsumed = new EventEmitter<void>();
  public get DisplayMessages(): ChatThreadMessageLike[] {
    return stubMessages;
  }
  private slot(name: string): TemplateRef<unknown> | null {
    return this.slots?.find((s) => s.SlotName === name)?.Template ?? null;
  }
  public get messageRenderer(): TemplateRef<unknown> | null { return this.slot('messageRenderer'); }
  public get messageExtra(): TemplateRef<unknown> | null { return this.slot('messageExtra'); }
  public get composerExtra(): TemplateRef<unknown> | null { return this.slot('composerExtra'); }
  public get header(): TemplateRef<unknown> | null { return this.slot('header'); }
}
Component({
  standalone: true,
  selector: 'mj-conversation-chat-area',
  imports: [NgTemplateOutlet],
  template: `
    <div class="stub-header"><ng-container *ngTemplateOutlet="header"></ng-container></div>
    @for (m of DisplayMessages; track $index) {
      <div class="stub-msg"><ng-container *ngTemplateOutlet="messageExtra; context: { message: m, $implicit: m }"></ng-container></div>
    }
    @if (ReadOnly) {
      <div class="read-only-banner">{{ ReadOnlyMessage }}</div>
    } @else {
      <div class="stub-composer"><ng-container *ngTemplateOutlet="composerExtra"></ng-container><textarea class="stub-ta" aria-label="Message"></textarea></div>
    }
  `,
  inputs: [
    'EnvironmentId', 'CurrentUser', 'ConversationId', 'ApplicationScope', 'ApplicationId', 'LinkedEntityId', 'LinkedRecordId', 'DefaultAgentId',
    'ReadOnly', 'ReadOnlyMessage', 'AllowMentions', 'AllowEntityMentions', 'AllowSkillCommands', 'AllowAttachments', 'AllowRealtime',
    'CollapseThreadReplies', 'ShowAgentCharacter', 'AgentReplyMode', 'AllowedAgentIDs', 'EnableDecisionRouting', 'MentionPeople', 'AgentHistoryFrom',
    'AgentTurnHandler', 'AutoNameConversation', 'ComposerDraft', 'PendingMessage', 'PendingMessageConversationId',
  ],
  outputs: ['BeforeAgentTurn', 'AfterAgentTurn', 'OpenEntityRecord', 'BeforeArtifactPanelOpen', 'ComposerDraftConsumed', 'PendingMessageConsumed'],
})(ChatAreaStub as Type<unknown>);
// The property decorator, called as `@ContentChildren` would be: the slot templates the space projects.
ContentChildren(ChatSlotDirective)(ChatAreaStub.prototype, 'slots');

const ME = 'AAAAAAAA-0000-0000-0000-000000000001';
const user = { ID: ME, Name: 'Ada Lovell', Email: 'ada@example.com' } as unknown as UserInfo;

const members: SpaceMemberModel[] = [
  { id: 'm1', userId: ME, name: 'Ada Lovell', email: '', initials: 'AL', roleName: 'Lead', band: 'Team', status: 'Active' } as SpaceMemberModel,
  { id: 'm2', userId: 'u2', name: 'Priya Shah', email: '', initials: 'PS', roleName: 'Analyst', band: 'Team', status: 'Active' } as SpaceMemberModel,
  { id: 'm3', userId: 'u3', name: 'Casey Morgan', email: '', initials: 'CM', roleName: 'Client lead', band: 'Shared', status: 'Active' } as SpaceMemberModel,
];

const conversations: SpaceChatConversationItem[] = [
  { id: 'c-general', name: 'General', kind: 'General', band: 'Shared', isPinned: true, lastMessageTime: 'Mon 9:40 AM · Today', lastMessageSnippet: 'Kickoff notes', lastAuthorName: 'Casey Morgan', participantNames: ['Casey Morgan', 'Ada Lovell'] },
  { id: 'c-team', name: 'Pricing', kind: 'Private', band: 'Team', unreadCount: 2, lastMessageSnippet: 'Margins look off', lastAuthorName: 'Priya Shah', participantNames: ['Priya Shah'] },
  { id: 'c-plan', name: 'Phase 2 plan', kind: 'Topic', band: 'Shared', lastMessageSnippet: '', from: { id: 'c-general', title: 'General' } },
  { id: 'c-dm', name: 'Ada and Casey', kind: 'Private', band: 'Shared', directWith: { name: 'Casey Morgan', initials: 'CM', isOutside: true, orgName: 'Northwind' }, unreadCount: 1 },
];

const messages: ChatThreadMessageLike[] = [
  { ID: 'msg-1', Role: 'User', Message: 'Can we move the cost section up front?', UserID: 'u3', User: 'Casey Morgan' },
  { ID: 'msg-2', Role: 'User', Message: 'Yes, will do.', UserID: ME, User: 'Ada Lovell', ParentID: 'msg-1' },
  { ID: 'msg-3', Role: 'AI', Message: 'Here is the summary.', AgentID: 'agent-1', Agent: 'Space Assistant' },
];

const files: CollabScopedFileItem[] = [
  { Id: 'f1', Name: 'Readout.pdf', Kind: 'pdf', Band: 'Shared', Folder: 'Deliverables' },
  { Id: 'f2', Name: 'Margin model.xlsx', Kind: 'xls', Band: 'Team', Folder: 'Internal' },
];

function createChat(inputs: Record<string, unknown>, msgs: ChatThreadMessageLike[] = []): ComponentFixture<CollabSpaceChatComponent> {
  stubMessages = msgs;
  TestBed.overrideProvider(ConversationStreamingService, { useValue: { initialize: vi.fn() } });
  TestBed.overrideComponent(CollabSpaceChatComponent, {
    set: {
      imports: [
        ChatAreaStub as Type<unknown>, ChatSlotDirective, MarkdownModule, NgTemplateOutlet, SharedGenericModule, CollabIconComponent, CollabDialogComponent,
        CollabAnswerSourceReceiptsComponent, CollabChatFilesScopePanelComponent, CollabChatReadonlyBarComponent,
      ],
    },
  });
  const fixture = TestBed.createComponent(CollabSpaceChatComponent);
  const base: Record<string, unknown> = {
    CurrentUser: user, ConversationId: 'c-general', ActiveConversationId: 'c-general', Conversations: conversations, SpaceMembers: members,
    SpaceName: 'Discovery', StaffOrgName: 'Meridian', ClientOrgName: 'Northwind', ThreadMessages: msgs, CanStartConversation: true,
    DefaultAgentId: 'agent-1', DefaultAgentName: 'Space Assistant',
  };
  for (const [k, v] of Object.entries({ ...base, ...inputs })) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return fixture;
}

/** Re-renders an OnPush component after a DOM event the test fired outside Angular's own bindings. */
function refresh(fixture: ComponentFixture<unknown>): void {
  fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
  fixture.detectChanges();
}

const q = (fixture: ComponentFixture<unknown>, sel: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(sel);
const qa = (fixture: ComponentFixture<unknown>, sel: string): HTMLElement[] => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(sel));

describe('CollabSpaceChatComponent, as the design draws it', () => {
  it('renders the Conversations rail and the chat pane as sibling top-level elements', () => {
    const f = createChat({ IsStaff: true });
    const root = f.nativeElement as HTMLElement;
    const rail = root.querySelector(':scope > aside.ctx-rail.chat-rail');
    const main = root.querySelector(':scope > main.main-pane.flush');
    expect(rail).not.toBeNull();
    expect(main).not.toBeNull();
    expect(rail!.compareDocumentPosition(main!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main!.querySelector('.chat-wrap > .chat-col > .chat-bar')).not.toBeNull();
    expect(rail!.querySelector('.chat-rail-head .fw7')?.textContent?.trim()).toBe('Conversations (3)');
    expect(rail!.querySelector('[data-testid="chat-rail-pinned-heading"]')?.textContent).toContain('Pinned for everyone');
    expect(rail!.querySelector('[data-testid="chat-rail-recent-heading"]')?.textContent).toContain('Recent');
    const pinned = rail!.querySelector('.chat-item.is-pin');
    expect(pinned?.getAttribute('aria-current')).toBe('true');
    expect(pinned?.textContent).toContain('Mon 9:40 AM');
    // Unread first among the rest, with the design's "Name: message" preview
    const heading = q(f, '[data-testid="chat-rail-recent-heading"]')!;
    const recent = qa(f, '.chat-rail-list > .chat-item:not(.is-pin)').filter((b) => heading.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(recent[0].textContent).toContain('Pricing');
    expect(recent[0].querySelector('.unread-dot')).not.toBeNull();
    expect(recent[0].textContent).toContain('Priya: Margins look off');
    expect(recent[1].textContent).toContain('No messages yet');
  });

  it('filters the rail by search and by person, and says so when nothing matches', () => {
    const f = createChat({});
    const search = q(f, '#chat-q') as HTMLInputElement;
    search.value = 'margins';
    search.dispatchEvent(new Event('input'));
    refresh(f);
    expect(qa(f, '.chat-rail-list .chat-item').map((b) => b.textContent ?? '').join('|')).toContain('Pricing');
    expect(qa(f, '.chat-rail-list .chat-item').length).toBe(1);
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    refresh(f);
    expect(q(f, '[data-testid="chat-rail-empty"]')?.textContent).toContain('No matching conversations.');
    search.value = '';
    search.dispatchEvent(new Event('input'));
    const who = q(f, '#chat-who') as HTMLSelectElement;
    expect(Array.from(who.options).map((o) => o.textContent?.trim())).toEqual(['With anyone', 'Ada Lovell', 'Casey Morgan', 'Priya Shah']);
    who.value = 'Priya Shah';
    who.dispatchEvent(new Event('change'));
    refresh(f);
    expect(qa(f, '.chat-rail-list .chat-item').length).toBe(1);
  });

  it('shows direct messages in their own fold, and the new-DM button only when the host allows it', () => {
    const f = createChat({});
    expect(q(f, '[data-testid="chat-dm-fold"]')?.textContent).toContain('Direct messages (1)');
    // Folded, an unread direct message still shows
    expect(qa(f, '.chat-rail-list .chat-item').some((b) => b.textContent?.includes('Casey Morgan'))).toBe(true);
    expect(q(f, '[data-testid="chat-new-dm-btn"]')).toBeNull();
    f.componentRef.setInput('CanStartDirectMessage', true);
    f.detectChanges();
    const dm = vi.fn();
    f.componentInstance.NewDirectMessageRequested.subscribe(dm);
    q(f, '[data-testid="chat-new-dm-btn"]')!.click();
    expect(dm).toHaveBeenCalledTimes(1);
  });

  it('emits NewConversationRequested and ConversationSelectRequested from the rail', () => {
    const f = createChat({});
    const created = vi.fn();
    const selected = vi.fn();
    f.componentInstance.NewConversationRequested.subscribe(created);
    f.componentInstance.ConversationSelectRequested.subscribe(selected);
    q(f, '[data-testid="chat-new-conversation-btn"]')!.click();
    expect(created).toHaveBeenCalledTimes(1);
    qa(f, '.chat-rail-list .chat-item').find((b) => b.textContent?.includes('Pricing'))!.click();
    expect(selected).toHaveBeenCalledWith('c-team');
  });

  it('shows staff the band chip, Pin and Team locks, and hides them from a client', () => {
    const staff = createChat({ IsStaff: true, CanPinConversation: true });
    expect(q(staff, '.chat-bar .chip.shared')?.textContent).toContain('Shared');
    expect(q(staff, '[data-testid="chat-pin-btn"]')?.textContent).toContain('Unpin');
    expect(qa(staff, '.chat-rail-list .sr').some((s) => s.textContent === 'Team only. ')).toBe(true);
    expect(q(staff, '[data-testid="chat-aud-bar"]')?.className).toContain('shared');
    expect(q(staff, '[data-testid="chat-aud-bar"]')?.textContent).toContain('3 people can read this: 2 Meridian, 1 Northwind.');
    const pinned = vi.fn();
    staff.componentInstance.PinConversationRequested.subscribe(pinned);
    q(staff, '[data-testid="chat-pin-btn"]')!.click();
    expect(pinned).toHaveBeenCalledWith({ conversationId: 'c-general', pinned: false });
    TestBed.resetTestingModule();

    const client = createChat({ IsStaff: false, CanPinConversation: true });
    expect(q(client, '.chat-bar .chip.shared')).toBeNull();
    expect(q(client, '.chat-bar .chip.team')).toBeNull();
    expect(q(client, '[data-testid="chat-pin-btn"]')).toBeNull();
    expect(qa(client, '.chat-rail-list .sr').some((s) => s.textContent === 'Team only. ')).toBe(false);
    expect(q(client, '[data-testid="chat-aud-bar"]')?.textContent).toContain('Everyone in this space can read this (3 people).');
  });

  it('draws the Team audience bar and the follow-up source pill', () => {
    const f = createChat({ IsStaff: true, ConversationId: 'c-plan', ActiveConversationId: 'c-plan', AudienceBand: 'Team' });
    expect(q(f, '[data-testid="chat-aud-bar"]')?.className).toContain('team');
    expect(q(f, '[data-testid="chat-aud-bar"]')?.textContent).toContain('Meridian staff only (2).');
    expect(q(f, '.chat-bar .chip.team')).not.toBeNull();
    const selected = vi.fn();
    f.componentInstance.ConversationSelectRequested.subscribe(selected);
    q(f, '[data-testid="chat-from-pill"]')!.click();
    expect(selected).toHaveBeenCalledWith('c-general');
  });

  it('opens the Files in scope panel with Shared files only in a Shared conversation, and emits the chosen file', () => {
    const f = createChat({ IsStaff: true, ScopedFiles: files });
    const toggled = vi.fn();
    const chosen = vi.fn();
    f.componentInstance.FilesInScopeToggled.subscribe(toggled);
    f.componentInstance.ScopedFileSelected.subscribe(chosen);
    const btn = q(f, '[data-testid="chat-files-scope-btn"]')!;
    expect(btn.getAttribute('aria-label')).toBe('Files in scope (1)');
    btn.click();
    f.detectChanges();
    expect(toggled).toHaveBeenCalledTimes(1);
    const panel = q(f, '.chat-wrap aside.scope-panel');
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain('Readout.pdf');
    expect(panel!.textContent).not.toContain('Margin model.xlsx');
    q(f, '[data-testid="fsp-file-f1"]')!.click();
    expect(chosen).toHaveBeenCalledWith(files[0]);
    q(f, '[data-testid="fsp-collapse-toggle"]')!.click();
    f.detectChanges();
    expect(q(f, 'aside.scope-panel')).toBeNull();
    expect(toggled).toHaveBeenCalledTimes(2);
  });

  it('puts receipts, Reply, Follow up and the replies toggle under each message, and opens a short thread', () => {
    const receipts: SpaceChatAnswerSourceReceipt[] = [
      { id: 'r1', conversationDetailId: 'msg-3', sourceKind: 'File', sourceTitle: 'Readout.pdf', band: 'Shared', wasCited: true, citationOrdinal: 1, retrievalRank: 1, sequence: 1 } as SpaceChatAnswerSourceReceipt,
    ];
    const f = createChat({ IsStaff: true, SourceReceipts: receipts }, messages);
    const branched = vi.fn();
    f.componentInstance.BranchFromMessage.subscribe(branched);
    const acts = qa(f, '.msg-acts');
    expect(acts.length).toBeGreaterThan(0);
    const first = acts[0];
    expect(first.querySelector('[data-testid="message-reply-btn"]')?.textContent).toContain('Reply');
    expect(first.querySelector('[data-testid="message-thread-replies"]')?.textContent).toContain('1 reply · Hide');
    // A thread of two replies or fewer is open by default
    expect(q(f, '.replies-box')?.textContent).toContain('Ada Lovell');
    expect(q(f, '.replies-box')?.textContent).toContain('(you)');
    (first.querySelector('[data-testid="message-thread-replies"]') as HTMLElement).click();
    f.detectChanges();
    expect(q(f, '.replies-box')).toBeNull();
    (first.querySelector('[data-testid="message-branch-btn"]') as HTMLElement).click();
    expect(branched).toHaveBeenCalledWith(expect.objectContaining({ messageId: 'msg-1', authorName: 'Casey Morgan' }));
    expect(q(f, 'details.receipt-box summary')?.textContent).toContain('Used 1 Shared source');
    // Reply puts the composer in reply mode with the design's bar
    (first.querySelector('[data-testid="message-reply-btn"]') as HTMLElement).click();
    f.detectChanges();
    expect(q(f, '[data-testid="composer-reply-banner"]')?.textContent).toContain('Replying to Casey Morgan');
    q(f, '[data-testid="composer-reply-cancel"]')!.click();
    f.detectChanges();
    expect(q(f, '[data-testid="composer-reply-banner"]')).toBeNull();
  });

  it('asks where the Assistant should look once the composer names it, and emits the scope change', () => {
    const f = createChat({ SubSpaceCount: 2, ExcludedSubSpaceNames: ['Legal'] });
    expect(q(f, '[data-testid="chat-ai-scope"]')).toBeNull();
    const ta = q(f, '.stub-ta') as HTMLTextAreaElement;
    ta.value = 'Hey @Assistant what changed?';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    f.detectChanges();
    const bar = q(f, '[data-testid="chat-ai-scope"]');
    expect(bar?.textContent).toContain('Assistant will look in Discovery & 2 sub-spaces.');
    expect(bar?.textContent).toContain('(Legal excluded.)');
    const changed = vi.fn();
    f.componentInstance.RetrievalScopeChanged.subscribe(changed);
    q(f, '[data-testid="chat-scope-toggle"]')!.click();
    expect(changed).toHaveBeenCalledWith('ThisSpace');
  });

  it('offers the Space Assistant and people in the Mention menu, and adds the pick to the composer draft', () => {
    const f = createChat({}, messages);
    const pop = q(f, '[data-testid="chat-mention-pop"]')!;
    const picks = Array.from(pop.querySelectorAll<HTMLElement>('[data-testid="chat-mention-pick"]'));
    expect(picks[0].textContent).toContain('Space Assistant');
    expect(picks[0].textContent).toContain('Answers here using Shared files');
    expect(picks.some((p) => p.textContent?.includes('Ada Lovell'))).toBe(false);
    picks.find((p) => p.textContent?.includes('Priya Shah'))!.click();
    expect(f.componentInstance.ComposerDraft).toBe('@Priya Shah ');
  });

  it('passes displayName to MJ InputBox.InsertMention for agent mentions and does not overwrite ComposerDraft', () => {
    const f = createChat({}, messages);
    const insertMention = vi.fn(() => true);
    const chatAreaStub = {
      messageInputComponents: {
        toArray: () => [{ ConversationId: 'c-general', InputBox: { InsertMention: insertMention } }],
      },
    };
    (f.componentInstance as unknown as { chatArea: unknown }).chatArea = chatAreaStub;
    f.componentInstance.mentionParticipant('Collaboration Space Agent', {
      type: 'agent',
      id: '9E6D761A-197A-40AF-995B-3D3DD9BD7B9E',
    });
    expect(insertMention).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '9E6D761A-197A-40AF-995B-3D3DD9BD7B9E',
        type: 'agent',
        name: 'Collaboration Space Agent',
        displayName: 'Collaboration Space Agent',
      }),
      true,
    );
    expect(f.componentInstance.ComposerDraft).toBeNull();
    expect(f.componentInstance.composerMentionsAssistant).toBe(true);
  });

  it('when read-only, hides Reply and Follow up, keeps the replies toggle, and gives MJ the design wording', () => {
    const f = createChat({ IsReadOnly: true, ReadOnlyState: 'viewer', PosterNames: ['Casey Morgan', 'Ada Lovell'] }, messages);
    expect(q(f, '[data-testid="message-reply-btn"]')).toBeNull();
    expect(q(f, '[data-testid="message-branch-btn"]')).toBeNull();
    expect(q(f, '[data-testid="message-thread-replies"]')).not.toBeNull();
    expect(q(f, '[data-testid="chat-new-conversation-btn"]')).toBeNull();
    expect(q(f, '.read-only-banner')?.textContent).toBe('You have view access, so you can read but not post. Casey Morgan or Ada Lovell can post for you.');
  });

  it('shows the design empty state, with the read-only bar when posting is off', () => {
    const f = createChat({ ConversationId: null, ActiveConversationId: '', HasConversations: false, IsReadOnly: true, ReadOnlyState: 'closed', SpaceStatus: 'Closed' });
    expect(q(f, 'main.main-pane [data-testid="chat-empty"]')?.textContent).toContain('No conversations yet.');
    expect(q(f, '.readonly-bar')?.textContent).toContain('Posting is off because this space is closed.');
    expect(q(f, 'mj-conversation-chat-area')).toBeNull();
  });

  it('messageRenderer embedded view has an HTMLElement as rootNodes[0] so MJ MessageListComponent.computeMountedRange never throws on send', () => {
    const f = createChat({ IsStaff: true }, messages);
    const stub = (f.componentInstance as unknown as { chatArea?: ChatAreaStub }).chatArea;
    const tpl = stub?.messageRenderer;
    expect(tpl).not.toBeNull();
    const viewRef = tpl!.createEmbeddedView({ $implicit: messages[0], message: messages[0] });
    try {
      viewRef.detectChanges();
      const firstRoot = viewRef.rootNodes[0] as HTMLElement | undefined;
      expect(firstRoot).toBeInstanceOf(HTMLElement);
      expect(firstRoot?.nodeType).toBe(1);
      expect(typeof firstRoot?.getBoundingClientRect).toBe('function');
      expect(firstRoot?.querySelector('article.msg-row')?.textContent).toContain('Can we move the cost section up front?');
    } finally {
      viewRef.destroy();
    }
  });

  it('never yanks scroll back to bottom when the user scrolls up and MJ toggles .scroll-to-bottom-icon', async () => {
    const f = createChat({ IsStaff: true }, messages);
    const scroller = document.createElement('div');
    scroller.className = 'chat-messages-container';
    Object.defineProperty(scroller, 'scrollHeight', { value: 1200, configurable: true });
    Object.defineProperty(scroller, 'clientHeight', { value: 400, configurable: true });
    scroller.scrollTop = 800; // starts at bottom (800 + 400 === 1200)
    q(f, 'mj-conversation-chat-area')!.appendChild(scroller);
    f.componentInstance.ngAfterViewChecked();

    // User scrolls up by 30px; MJ responds by mounting .scroll-to-bottom-icon inside .chat-messages-container.
    scroller.dispatchEvent(new WheelEvent('wheel', { deltaY: -30 }));
    scroller.scrollTop = 770;
    scroller.dispatchEvent(new Event('scroll'));
    const icon = document.createElement('span');
    icon.className = 'scroll-to-bottom-icon';
    scroller.appendChild(icon);

    await Promise.resolve();
    await Promise.resolve();
    expect(scroller.scrollTop).toBe(770);
  });

  it('renders @agent and @user mentions as styled pills inline while keeping plain getFormattedMessageBody', () => {
    const rawMsg: ChatThreadMessageLike = {
      ID: 'm-mention-1',
      Role: 'User',
      UserID: 'u1',
      Message: '@{"type":"agent","id":"a-1","name":"Collaboration Space Agent"} Which two carriers are calibrating? cc @{"type":"user","id":"u2","name":"Bianca Fonseca"}',
    };
    const f = createChat({ IsStaff: true, DefaultAgentId: 'a-1', DefaultAgentName: 'Collaboration Space Agent' }, [rawMsg]);
    const parts = f.componentInstance.getMessageParts(rawMsg);
    expect(parts.length).toBe(3);
    expect(parts[0].mention).toMatchObject({ type: 'agent', id: 'a-1', name: 'Collaboration Space Agent' });
    expect(parts[1].text).toBe(' Which two carriers are calibrating? cc ');
    expect(parts[2].mention).toMatchObject({ type: 'user', id: 'u2', name: 'Bianca Fonseca' });
    expect(f.componentInstance.getFormattedMessageBody(rawMsg)).toBe('@Collaboration Space Agent Which two carriers are calibrating? cc @Bianca Fonseca');
    expect(f.componentInstance.isInlineMarkdownSegment(parts[1].text)).toBe(true);
    expect(f.componentInstance.isInlineMarkdownSegment('line 1\n- bullet')).toBe(false);

    const stub = (f.componentInstance as unknown as { chatArea?: ChatAreaStub }).chatArea;
    const tpl = stub?.messageRenderer;
    expect(tpl).toBeTruthy();
    const viewRef = tpl!.createEmbeddedView({ $implicit: rawMsg, message: rawMsg });
    try {
      viewRef.detectChanges();
      const root = viewRef.rootNodes[0] as HTMLElement;
      const pills = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="message-mention-pill"]'));
      expect(pills.length).toBe(2);
      expect(pills[0].classList.contains('agent')).toBe(true);
      expect(pills[0].textContent).toContain('Collaboration Space Agent');
      expect(pills[1].classList.contains('user')).toBe(true);
      expect(pills[1].textContent).toContain('Bianca Fonseca');
    } finally {
      viewRef.destroy();
    }
  });
});

describe('CollabAnswerSourceReceiptsComponent', () => {
  const receipts: SpaceChatAnswerSourceReceipt[] = [
    { id: 'r1', conversationDetailId: 'm', sourceKind: 'File', sourceTitle: 'Readout.pdf', band: 'Shared', wasCited: true, citationOrdinal: 1, retrievalRank: 1, sequence: 1 } as SpaceChatAnswerSourceReceipt,
    { id: 'r2', conversationDetailId: 'm', sourceKind: 'File', sourceTitle: 'Notes.docx', band: 'Shared', wasCited: false, citationOrdinal: null, retrievalRank: 2, sequence: 2 } as SpaceChatAnswerSourceReceipt,
    { id: 'r3', conversationDetailId: 'm', sourceKind: 'File', sourceTitle: 'Margin model.xlsx', band: 'Team', wasCited: false, citationOrdinal: null, retrievalRank: 3, sequence: 3 } as SpaceChatAnswerSourceReceipt,
  ];

  it('splits the count by band for staff in a Team room and locks Team sources', () => {
    const f = TestBed.createComponent(CollabAnswerSourceReceiptsComponent);
    f.componentRef.setInput('Receipts', receipts);
    f.componentRef.setInput('AudienceBand', 'Team');
    f.componentRef.setInput('IsStaff', true);
    f.componentRef.setInput('StaffOrgName', 'Meridian');
    f.detectChanges();
    expect(q(f, 'details.receipt-box > summary')?.textContent).toContain('Used 2 Shared, 1 Team sources');
    expect(qa(f, '.receipt-list > button.receipt-item').length).toBe(3);
    expect(q(f, '[data-receipt-id="r3"] .sr')?.textContent).toBe('Team only. ');
    expect(q(f, '[data-receipt-id="r1"] .ftype')?.className).toContain('sm');
  });

  it('shows a client a plain count, never a Team source, and emits the opened receipt', () => {
    const f = TestBed.createComponent(CollabAnswerSourceReceiptsComponent);
    f.componentRef.setInput('Receipts', receipts);
    f.componentRef.setInput('AudienceBand', 'Shared');
    f.detectChanges();
    expect(q(f, 'summary')?.textContent).toContain('Used 2 sources');
    expect(q(f, '[data-receipt-id="r3"]')).toBeNull();
    const opened = vi.fn();
    f.componentInstance.ReceiptOpenRequested.subscribe(opened);
    q(f, '[data-receipt-id="r2"]')!.click();
    expect(opened).toHaveBeenCalledWith(receipts[1]);
  });

  it('renders nothing without receipts', () => {
    const f = TestBed.createComponent(CollabAnswerSourceReceiptsComponent);
    f.detectChanges();
    expect(q(f, '.receipt-box')).toBeNull();
  });
});

describe('the read-only bar and its words', () => {
  it('words each state as the design does', () => {
    expect(ChatReadonlyText('preview', { ViewerName: 'Casey Morgan', SelfName: 'Ada Lovell' })).toBe('Viewing as Casey Morgan (read-only preview). Exit preview to post or edit as Ada Lovell.');
    expect(ChatReadonlyText('paused')).toBe('Posting is off because this space is paused.');
    expect(ChatReadonlyText('viewer')).toBe('You have view access, so you can read but not post.');
  });

  it('renders the design bar with its icon and a custom message when given', () => {
    const f = TestBed.createComponent(CollabChatReadonlyBarComponent);
    f.componentRef.setInput('State', 'preview');
    f.componentRef.setInput('ViewerName', 'Casey Morgan');
    f.detectChanges();
    expect(q(f, 'div.readonly-bar')?.textContent).toContain('Viewing as Casey Morgan');
    expect(q(f, 'div.readonly-bar button')).toBeNull();
    f.componentRef.setInput('CustomMessage', 'Read-only for now.');
    f.detectChanges();
    expect(q(f, 'div.readonly-bar')?.textContent).toContain('Read-only for now.');
  });
});

describe('CollabChatFilesScopePanelComponent', () => {
  it('lists Team and Shared files to staff in a Team room, marking Team ones', () => {
    const f = TestBed.createComponent(CollabChatFilesScopePanelComponent);
    f.componentRef.setInput('Files', files);
    f.componentRef.setInput('ThreadBand', 'Team');
    f.detectChanges();
    expect(q(f, 'aside.scope-panel .fw7')?.textContent).toContain('Files in scope (2)');
    expect(q(f, 'aside.scope-panel p.t-sm.muted')?.textContent).toContain('Team and Shared files the assistant can cite in this Team room.');
    expect(q(f, '[data-testid="fsp-file-f2"]')?.textContent).toContain('Internal · Team only');
  });

  it('never lists a Team file to a client, and closes with CollapsedChanged(true)', () => {
    const f = TestBed.createComponent(CollabChatFilesScopePanelComponent);
    f.componentRef.setInput('Files', files);
    f.componentRef.setInput('ThreadBand', 'Team');
    f.componentRef.setInput('IsStaff', false);
    f.detectChanges();
    expect(q(f, '[data-testid="fsp-file-f2"]')).toBeNull();
    const collapsed = vi.fn();
    f.componentInstance.CollapsedChanged.subscribe(collapsed);
    q(f, 'button[aria-label="Close files in scope"]')!.click();
    f.detectChanges();
    expect(collapsed).toHaveBeenCalledWith(true);
    expect(q(f, 'aside.scope-panel')).toBeNull();
  });
});

describe('CollabChatBranchDialogComponent', () => {
  function create(inputs: Record<string, unknown>): ComponentFixture<CollabChatBranchDialogComponent> {
    const f = TestBed.createComponent(CollabChatBranchDialogComponent);
    for (const [k, v] of Object.entries({ SourceMessageId: 'msg-1', SourceThreadTitle: 'Pricing', SourceAuthorName: 'Priya Shah', SourceMessageText: 'Margins look off', StaffOrgName: 'Meridian', ...inputs })) {
      f.componentRef.setInput(k, v);
    }
    f.detectChanges();
    return f;
  }

  it('quotes the message and keeps a Team message Team', () => {
    const f = create({ SourceBand: 'Team' });
    expect(q(f, 'dialog .dlg-head h1')?.textContent).toContain('Start a follow-up conversation');
    expect(q(f, '.quote-box')?.textContent).toContain('Priya Shah in Pricing');
    expect(q(f, '.quote-box')?.textContent).toContain('"Margins look off"');
    expect((q(f, '#fk-t') as HTMLInputElement).value).toBe('Follow-up: Pricing');
    expect(qa(f, 'input[name="fk-b"]').length).toBe(1);
    expect(q(f, '[data-testid="bd-team-locked"]')?.textContent).toContain('Meridian team only (cannot widen a Team message to clients)');
  });

  it('lets staff narrow a Shared message, and submits topic, opening message and band', () => {
    const f = create({ SourceBand: 'Shared' });
    const submitted = vi.fn();
    f.componentInstance.BranchSubmitted.subscribe(submitted);
    (q(f, '[data-testid="bd-option-team"]') as HTMLInputElement).click();
    const msg = q(f, '#fk-m') as HTMLTextAreaElement;
    msg.value = 'Let us take this offline.';
    msg.dispatchEvent(new Event('input'));
    f.componentInstance.onSubmit();
    expect(submitted).toHaveBeenCalledWith(expect.objectContaining({ Title: 'Follow-up: Pricing', TargetBand: 'Team', OpeningMessage: 'Let us take this offline.' }));
  });

  it('offers a client no Team choice and needs an opening message', () => {
    const f = create({ SourceBand: 'Shared', IsStaff: false });
    expect(q(f, '[data-testid="bd-option-team"]')).toBeNull();
    const submitted = vi.fn();
    f.componentInstance.BranchSubmitted.subscribe(submitted);
    f.componentInstance.onSubmit();
    expect(submitted).not.toHaveBeenCalled();
    const cancelled = vi.fn();
    f.componentInstance.Cancelled.subscribe(cancelled);
    q(f, '[data-testid="bd-cancel-btn"]')!.click();
    expect(cancelled).toHaveBeenCalledTimes(1);
  });
});

describe('CollabNewConversationDialogComponent', () => {
  function create(inputs: Record<string, unknown>): ComponentFixture<CollabNewConversationDialogComponent> {
    const f = TestBed.createComponent(CollabNewConversationDialogComponent);
    for (const [k, v] of Object.entries({ SpaceName: 'Discovery', AllowedKinds: ['General', 'Topic', 'Private'], StaffOrgName: 'Meridian', ClientOrgName: 'Northwind', ...inputs })) {
      f.componentRef.setInput(k, v);
    }
    f.detectChanges();
    return f;
  }
  function type(f: ComponentFixture<unknown>, sel: string, value: string): void {
    const el = q(f, sel) as HTMLInputElement | HTMLTextAreaElement;
    el.value = value;
    el.dispatchEvent(new Event('input'));
  }

  it('offers staff a Team audience only when the space has outside members', () => {
    const staff = create({ IsStaff: true, HasOutsideMembers: true });
    expect(q(staff, '[data-testid="nt-audience"]')?.textContent).toContain('Everyone in Discovery, including Northwind');
    expect(q(staff, '[data-testid="nt-audience-team"]')).not.toBeNull();
    TestBed.resetTestingModule();
    const client = create({ IsStaff: false, HasOutsideMembers: true });
    expect(q(client, '[data-testid="nt-audience-team"]')).toBeNull();
    expect(q(client, '[data-testid="nt-audience"]')?.textContent).not.toContain('Northwind');
  });

  it('submits a Team conversation with its first message', () => {
    const f = create({ IsStaff: true, HasOutsideMembers: true });
    const submitted = vi.fn();
    f.componentInstance.SubmitRequested.subscribe(submitted);
    type(f, '#nt-t', 'Pricing');
    type(f, '#nt-m', 'Kicking this off.');
    (q(f, '[data-testid="nt-audience-team"]') as HTMLInputElement).click();
    f.componentInstance.onSubmit();
    expect(submitted).toHaveBeenCalledWith({ name: 'Pricing', kind: 'Private', firstMessage: 'Kicking this off.', audience: 'Team' });
  });

  it('turns into a direct message with a live audience note', () => {
    const f = create({ IsStaff: true, People: [{ id: 'u3', name: 'Casey Morgan', isOutside: true, orgName: 'Northwind', hasDirectMessage: true }] });
    const dm = vi.fn();
    f.componentInstance.DirectMessageSubmitted.subscribe(dm);
    (q(f, '[data-testid="nt-audience-dm"]') as HTMLInputElement).click();
    f.detectChanges();
    expect(q(f, 'dialog .dlg-head h1')?.textContent).toContain('New direct message');
    expect(q(f, '#nt-t-wrap')?.hasAttribute('hidden')).toBe(true);
    expect(q(f, '[data-testid="nt-aud-note"]')?.className).toContain('ext');
    expect(q(f, '[data-testid="nt-aud-note"]')?.textContent).toContain('Casey Morgan is at Northwind, outside Meridian. Only the two of you can read this. This adds to the conversation you already have.');
    expect(q(f, '[data-testid="nt-submit-btn"]')?.textContent).toContain('Send message');
    type(f, '#nt-m', 'Quick one.');
    f.componentInstance.onSubmit();
    expect(dm).toHaveBeenCalledWith({ toId: 'u3', toName: 'Casey Morgan', message: 'Quick one.' });
  });

  it('becomes "Discuss <item>" and inherits a Team item\'s audience', () => {
    const f = create({ IsStaff: true, HasOutsideMembers: true, About: { kind: 'task', id: 't1', title: 'Rate card', band: 'Team' } });
    expect(q(f, 'dialog .dlg-head h1')?.textContent).toContain('Discuss Rate card');
    expect((q(f, '#nt-t') as HTMLInputElement).value).toBe('Rate card');
    expect(q(f, '[data-testid="nt-audience-fixed"]')?.textContent).toContain('Meridian team only (inherits from this Team item).');
    const submitted = vi.fn();
    f.componentInstance.SubmitRequested.subscribe(submitted);
    type(f, '#nt-m', 'Thoughts?');
    f.componentInstance.onSubmit();
    expect(submitted).toHaveBeenCalledWith(expect.objectContaining({ kind: 'Private', audience: 'Team', linkedAction: { mode: 'task', targetId: 't1', targetTitle: 'Rate card' } }));
  });
});
