import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    CollabSpaceRailComponent,
    CollabSpaceHeaderComponent,
    CollabSpaceTabsComponent,
    CollabAudiencePillComponent,
    CollabBandChipComponent,
    CollabChatScopeBarComponent,
    CollabAnswerSourceReceiptsComponent,
    CollabNewConversationDialogComponent,
    type NewConversationSubmitPayload,
    type SpaceChatAnswerSourceReceipt,
    type SpaceChatCitationModel,
} from '@mj-biz-apps/collaboration-ng-widgets';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import {
    ExampleBoardNextMeetingCard,
    ExampleBoardAgendaCard,
    ExampleBoardVoteCard,
    ExampleBoardMembersCard,
    ExampleBoardMeetingsTab,
    ExampleBoardMotionsTab,
    ExampleBoardPapersTab,
} from '@mj-biz-apps/collaboration-example-space-types-ng';
import { FRAME_08_FIXTURE, type Frame08FixtureData } from '../fixtures/frame-08.fixture.js';

@Component({
    selector: 'gallery-frame-08',
    standalone: true,
    imports: [
        CommonModule,
        CollabSpaceRailComponent,
        CollabSpaceHeaderComponent,
        CollabSpaceTabsComponent,
        CollabAudiencePillComponent,
        CollabBandChipComponent,
        CollabChatScopeBarComponent,
        CollabAnswerSourceReceiptsComponent,
        CollabNewConversationDialogComponent,
        MJButtonDirective,
        ExampleBoardNextMeetingCard,
        ExampleBoardAgendaCard,
        ExampleBoardVoteCard,
        ExampleBoardMembersCard,
        ExampleBoardMeetingsTab,
        ExampleBoardMotionsTab,
        ExampleBoardPapersTab,
    ],
    template: `
        <div class="shell">
            <!-- Topbar (56px) -->
            <header class="topbar">
                <span class="mark"></span>
                <span class="app-pill"><i class="fa-solid fa-people-roof"></i>{{ f.topbar.appName }}<i class="fa-solid fa-chevron-down caret"></i></span>
                <span class="spacer"></span>
                <span class="search"><i class="fa-solid fa-magnifying-glass"></i>Search everything…<span class="kbd">⌘K</span></span>
                <span class="icon-btn"><i class="fa-regular fa-bell"></i><span class="dot"></span></span>
                <span class="av c10 md ext" title="Dana Whitfield">{{ f.topbar.userInitials }}</span>
            </header>

            <div class="body">
                <mjc-space-rail
                    [Spaces]="f.rail.spaces"
                    [ActiveSpaceId]="'audit-committee'"
                    [InboxCount]="f.rail.inboxCount"
                    [MyTaskCount]="f.rail.taskCount"
                ></mjc-space-rail>

                <main class="main">
                    <mjc-space-header
                        [Breadcrumbs]="f.header.crumbs"
                        [TypeColor]="f.header.typeColor"
                        [TypeIconClass]="f.header.typeIconClass"
                        [Title]="f.header.title"
                        [TypeName]="f.header.typeName"
                        [Status]="f.header.status"
                        [Subtitle]="f.header.subtitle"
                    >
                        <div actions class="row gap8">
                            <mjc-audience-pill
                                [StaffAvatars]="f.header.staffAvatars"
                                [OutsideAvatars]="f.header.outsideAvatars"
                                [TotalPeople]="f.header.totalPeople"
                                [Summary]="f.header.audienceSummary"
                            ></mjc-audience-pill>
                        </div>
                        <mjc-space-tabs
                            [Tabs]="f.header.tabs"
                            [ActiveTab]="activeTab"
                            (TabSelectRequested)="activeTab = $event"
                        ></mjc-space-tabs>
                    </mjc-space-header>

                    <!-- Tab Views -->
                    @if (activeTab === 'overview') {
                        <div class="cm">
                            <section class="col">
                                <mjc-example-board-next-meeting-card></mjc-example-board-next-meeting-card>
                                <mjc-example-board-agenda-card></mjc-example-board-agenda-card>
                            </section>
                            <aside class="col">
                                <mjc-example-board-vote-card></mjc-example-board-vote-card>
                                <div class="card ask" style="border: 1px solid var(--mj-border-default); border-radius: 12px; background: var(--mj-bg-surface-card); padding: 16px;">
                                    <div style="display: flex; align-items: center; gap: 10px;">
                                        <div style="width: 28px; height: 28px; border-radius: 8px; background: var(--mj-brand-primary); color: var(--mj-brand-on-primary); display: grid; place-items: center; font-size: 13px;">
                                            <i class="fa-solid fa-sparkles"></i>
                                        </div>
                                        <div>
                                            <div style="font-weight: 700; font-size: 14px;">Ask about this committee</div>
                                            <div style="font-size: 12px; color: var(--mj-text-muted);">Private to you</div>
                                        </div>
                                    </div>
                                    <div style="margin-top: 12px; height: 40px; border-radius: 10px; border: 1px solid var(--mj-border-default); background: var(--mj-bg-surface); display: flex; align-items: center; padding: 0 12px; font-size: 13px; color: var(--mj-text-muted);">
                                        How does the fee compare to last year?
                                    </div>
                                    <div style="margin-top: 10px; font-size: 12px; color: var(--mj-text-secondary); display: flex; gap: 7px;">
                                        <i class="fa-solid fa-lock" style="margin-top: 2px;"></i>
                                        <span>Uses papers published to members, never unpublished drafts.</span>
                                    </div>
                                </div>
                                <mjc-example-board-members-card></mjc-example-board-members-card>
                            </aside>
                        </div>
                    } @else if (activeTab === 'meetings') {
                        <mjc-example-board-meetings-tab></mjc-example-board-meetings-tab>
                    } @else if (activeTab === 'papers') {
                        <mjc-example-board-papers-tab></mjc-example-board-papers-tab>
                    } @else if (activeTab === 'motions') {
                        <mjc-example-board-motions-tab></mjc-example-board-motions-tab>
                    } @else if (activeTab === 'chat') {
                        <div class="chat-gallery-surface" data-testid="frame-08-chat-view">
                            <div class="chat-header-bar">
                                <div class="chat-header-left">
                                    <div class="row gap8">
                                        <i [class]="activeChatKind === 'Assistant' ? 'fa-solid fa-robot' : 'fa-solid fa-hashtag'" style="color: var(--mj-brand-primary);" aria-hidden="true"></i>
                                        <span class="chat-header-title" data-testid="active-chat-title">{{ activeChatName }}</span>
                                        <mjc-band-chip [Band]="activeChatKind === 'Private' ? 'Team' : 'Shared'" />
                                    </div>
                                    <div class="chat-header-sub" data-testid="active-chat-subtitle">
                                        {{ activeChatKind === 'Assistant' ? '1-to-1 Assistant · Private to you' : 'Team members and outside participants can see this conversation.' }}
                                    </div>
                                </div>
                                <div class="row gap8">
                                    <button
                                        type="button"
                                        mjButton
                                        Variant="primary"
                                        Size="sm"
                                        data-testid="btn-open-new-conversation"
                                        (click)="showNewConversationDialog = true">
                                        <i class="fa-solid fa-plus" aria-hidden="true"></i>
                                        <span>New Conversation</span>
                                    </button>
                                </div>
                            </div>
                            <mjc-chat-scope-bar
                                [RetrievalScope]="chatRetrievalScope"
                                [AllowEverythingScope]="activeChatKind === 'Assistant'"
                                [Citations]="sourcesInScope"
                                (RetrievalScopeChanged)="chatRetrievalScope = $event"
                            />
                            <div class="chat-transcript" data-testid="frame-08-chat-transcript">
                                <div class="chat-msg">
                                    <div class="chat-msg-head">
                                        <span class="chat-msg-author">Dana Whitfield</span>
                                        <span class="chat-msg-time">9:41 AM</span>
                                    </div>
                                    <div class="chat-msg-body">
                                        @Sage what does the FY2026 audit pack say about internal control testing and external auditor independence?
                                    </div>
                                </div>
                                <div class="chat-msg is-ai" data-testid="frame-08-agent-answer">
                                    <div class="chat-msg-head">
                                        <span class="chat-msg-author">Sage</span>
                                        <span class="chat-ai-badge">Assistant</span>
                                        <span class="chat-msg-time">9:42 AM</span>
                                    </div>
                                    <div class="chat-msg-body" data-testid="frame-08-agent-answer-body">
                                        The FY2026 Audit Committee Pack confirms quarterly walkthroughs for key revenue controls and annual rotation review under the Audit Charter Review Memo.
                                    </div>
                                    <mjc-answer-source-receipts
                                        [MessageId]="'msg-audit-answer-1'"
                                        [AudienceBand]="activeChatKind === 'Private' ? 'Team' : 'Shared'"
                                        [Receipts]="answerSourceReceipts"
                                        (ReceiptOpenRequested)="onGalleryReceiptOpen($event)"
                                    />
                                </div>
                                @if (openedReceiptLabel) {
                                    <div class="opened-source-banner" data-testid="gallery-opened-source-banner" role="status">
                                        <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
                                        <span>Opened source: <strong>{{ openedReceiptLabel }}</strong></span>
                                    </div>
                                }
                            </div>
                        </div>
                        @if (showNewConversationDialog) {
                            <mjc-new-conversation-dialog
                                [SpaceName]="f.header.title"
                                [AllowedKinds]="['General', 'Topic', 'Private', 'Assistant']"
                                (CancelRequested)="showNewConversationDialog = false"
                                (SubmitRequested)="onConversationCreated($event)"
                            />
                        }
                    } @else {
                        <div style="padding: 32px; color: var(--mj-text-muted);">
                            {{ activeTab | titlecase }} view
                        </div>
                    }
                </main>
            </div>
        </div>
    `,
    styles: [`
        :host {
            display: block;
            width: 1440px;
            height: 900px;
            background: var(--mj-bg-surface);
            color: var(--mj-text-primary);
        }
        .shell {
            display: flex;
            flex-direction: column;
            width: 1440px;
            height: 900px;
            overflow: hidden;
        }
        .topbar {
            height: 56px;
            background: var(--mj-bg-surface);
            border-bottom: 1px solid var(--mj-border-default);
            display: flex;
            align-items: center;
            padding: 0 16px;
            gap: 16px;
            flex: none;
        }
        .app-pill {
            font-weight: 600;
            font-size: 14px;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .spacer {
            flex: 1;
        }
        .search {
            background: var(--mj-bg-surface-card);
            border: 1px solid var(--mj-border-default);
            border-radius: 8px;
            padding: 6px 12px;
            font-size: 13px;
            color: var(--mj-text-muted);
            display: flex;
            align-items: center;
            gap: 8px;
            width: 260px;
        }
        .kbd {
            margin-left: auto;
            font-size: 11px;
            background: var(--mj-bg-surface);
            padding: 2px 6px;
            border-radius: 4px;
            border: 1px solid var(--mj-border-default);
        }
        .body {
            display: flex;
            flex: 1;
            min-height: 0;
        }
        .main {
            flex: 1;
            display: flex;
            flex-direction: column;
            min-width: 0;
            overflow-y: auto;
        }
        .cm {
            display: grid;
            grid-template-columns: minmax(0, 1fr) 344px;
            gap: 18px;
            padding: 16px 28px;
            min-height: 0;
        }
        .col {
            display: flex;
            flex-direction: column;
            gap: 14px;
            min-width: 0;
        }
        .row {
            display: flex;
            align-items: center;
        }
        .gap8 {
            gap: 8px;
        }
        .av {
            width: 32px;
            height: 32px;
            border-radius: 99px;
            display: grid;
            place-items: center;
            font-size: 12px;
            font-weight: 700;
        }
        .av.c10 {
            background: #fbcfe8;
            color: #9d174d;
        }
        .av.ext {
            border: 2px solid #ec4899;
        }
        .chat-gallery-surface {
            display: flex;
            flex-direction: column;
            border-bottom: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface);
        }
        .chat-header-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 20px;
            border-bottom: 1px solid var(--mj-border-default);
        }
        .chat-header-left {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
        .chat-header-title {
            font-size: 15px;
            font-weight: 700;
            color: var(--mj-text-primary);
        }
        .chat-header-sub {
            font-size: 12px;
            color: var(--mj-text-secondary);
        }
        .chat-transcript {
            display: flex;
            flex-direction: column;
            gap: var(--mj-space-3);
            padding: var(--mj-space-4) var(--mj-space-5);
            background: var(--mj-bg-surface);
        }
        .chat-msg {
            display: flex;
            flex-direction: column;
            gap: var(--mj-space-1-5);
            padding: var(--mj-space-3);
            border-radius: var(--mj-radius-md);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface-card);
        }
        .chat-msg.is-ai {
            background: var(--mj-bg-surface);
            border-color: var(--mj-border-strong);
        }
        .chat-msg-head {
            display: flex;
            align-items: center;
            gap: var(--mj-space-2);
            font-size: var(--mj-text-xs);
        }
        .chat-msg-author {
            font-weight: var(--mj-font-bold);
            color: var(--mj-text-primary);
        }
        .chat-ai-badge {
            padding: 1px var(--mj-space-1-5);
            border-radius: var(--mj-radius-pill);
            font-size: var(--mj-text-xs);
            font-weight: var(--mj-font-semibold);
            background: var(--mj-status-info-bg);
            color: var(--mj-status-info-text);
            border: 1px solid var(--mj-status-info-border);
        }
        .chat-msg-time {
            color: var(--mj-text-muted);
        }
        .chat-msg-body {
            font-size: var(--mj-text-sm);
            color: var(--mj-text-primary);
            line-height: 1.5;
        }
        .opened-source-banner {
            display: flex;
            align-items: center;
            gap: var(--mj-space-2);
            padding: var(--mj-space-2) var(--mj-space-3);
            border-radius: var(--mj-radius-sm);
            border: 1px solid var(--mj-status-info-border);
            background: var(--mj-status-info-bg);
            color: var(--mj-status-info-text);
            font-size: var(--mj-text-xs);
        }
    `],
})
export class Frame08Component {
    public f: Frame08FixtureData = FRAME_08_FIXTURE;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public activeTab: string = 'overview';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public showNewConversationDialog = false;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public activeChatName = 'Audit Committee General';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public activeChatKind: 'General' | 'Topic' | 'Private' | 'Assistant' = 'General';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public chatRetrievalScope: 'ThisSpace' | 'Subtree' | 'Everything' = 'Subtree';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public sourcesInScope: SpaceChatCitationModel[] = [  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        {
            SpaceItemID: 'item-board-pack-fy26',
            SpaceID: 'space-audit-committee',
            EntityID: 'entity-files',
            RecordID: 'file-board-pack-fy26',
            Name: 'FY2026 Audit Committee Pack.pdf',
            Band: 'Shared',
        },
        {
            SpaceItemID: 'item-charter-review',
            SpaceID: 'space-audit-committee',
            EntityID: 'entity-files',
            RecordID: 'file-charter-review',
            Name: 'Audit Charter Review Memo.docx',
            Band: 'Shared',
        },
    ];
    public openedReceiptLabel = '';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    public answerSourceReceipts: SpaceChatAnswerSourceReceipt[] = [  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        {
            id: 'rcpt-board-pack',
            conversationDetailId: 'msg-audit-answer-1',
            spaceId: 'space-audit-committee',
            sourceKind: 'SpaceItem',
            spaceItemId: 'item-board-pack-fy26',
            contentSourceId: null,
            targetEntityId: 'entity-files',
            targetRecordId: 'ID|file-board-pack-fy26',
            sourceTitle: 'FY2026 Audit Committee Pack.pdf',
            band: 'Shared',
            wasSupplied: true,
            wasCited: true,
            retrievalRank: 1,
            relevanceScore: 0.96,
            rankingMode: 'vector',
            citationOrdinal: 1,
            estimatedTokens: 340,
            wasTruncated: false,
            sequence: 1,
        },
        {
            id: 'rcpt-charter-review',
            conversationDetailId: 'msg-audit-answer-1',
            spaceId: 'space-audit-committee',
            sourceKind: 'SpaceItem',
            spaceItemId: 'item-charter-review',
            contentSourceId: null,
            targetEntityId: 'entity-files',
            targetRecordId: 'ID|file-charter-review',
            sourceTitle: 'Audit Charter Review Memo.docx',
            band: 'Shared',
            wasSupplied: true,
            wasCited: true,
            retrievalRank: 2,
            relevanceScore: 0.87,
            rankingMode: 'lexical',
            citationOrdinal: 2,
            estimatedTokens: 215,
            wasTruncated: false,
            sequence: 2,
        },
        {
            id: 'rcpt-internal-fee-memo',
            conversationDetailId: 'msg-audit-answer-1',
            spaceId: 'space-audit-committee',
            sourceKind: 'SpaceItem',
            spaceItemId: 'item-internal-fee-memo',
            contentSourceId: null,
            targetEntityId: 'entity-files',
            targetRecordId: 'ID|file-internal-fee-memo',
            sourceTitle: 'Internal Partner Fee Margin.xlsx',
            band: 'Team',
            wasSupplied: true,
            wasCited: true,
            retrievalRank: 3,
            relevanceScore: 0.91,
            rankingMode: 'vector',
            citationOrdinal: 3,
            estimatedTokens: 180,
            wasTruncated: false,
            sequence: 3,
        },
    ];

    public onGalleryReceiptOpen(receipt: SpaceChatAnswerSourceReceipt): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        this.openedReceiptLabel = `${receipt.sourceTitle} (${receipt.band})`;
    }

    public onConversationCreated(payload: NewConversationSubmitPayload): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        this.activeChatName = payload.name;
        this.activeChatKind = payload.kind;
        if (payload.kind !== 'Assistant' && this.chatRetrievalScope === 'Everything') {
            this.chatRetrievalScope = 'Subtree';
        }
        this.showNewConversationDialog = false;
    }
}
