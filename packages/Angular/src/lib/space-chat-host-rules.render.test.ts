// @vitest-environment jsdom
import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import type { MemberSnapshot } from '@mj-biz-apps/collaboration-core';
import type { SpaceChatHostRulesGraphQLPayload } from '@mj-biz-apps/collaboration-entities';
import { CollaborationSectionResource } from './collaboration-section.component.ts';
import type { SeatLookup } from './logic/chat-state.ts';

/** What `loadSpaceChatHostRules` reads and writes on the section: the space shown, the caller's seat, and the chat's rules. */
interface HostRulesHost {
    activeSpaceId: string;
    hostRulesRequestId: number;
    seatLookup: SeatLookup;
    callerSeat: MemberSnapshot | null;
    graphQLExecutor: { ExecuteGQL: (query: string, variables: Record<string, string | undefined>) => Promise<{ GetSpaceChatHostRules: SpaceChatHostRulesGraphQLPayload }> };
    chatAgentReplyMode: string;
    chatAllowedAgentIds: string[];
    chatDecisionRoutingAvailable: boolean;
    chatDefaultAgentId: string | null;
    chatDefaultAgentName: string | null;
    chatAgentHistoryFrom: Date | null;
    chatMentionPeople: Array<{ ID: string; Name: string; Email: string | null }>;
    canStartConversation: boolean;
    canStartConversationKinds: string[];
    isOneToOneActiveConversation: boolean;
    chatRetrievalScope: string;
    uploadMaxBytes: number;
    refreshed: number;
    RefreshView(): void;
}

const SPACE_ID = '647c6df0-d0be-40b1-9929-88db0fb38a01';
const USER_ID = 'd1b99e8d-fb9d-4d84-a6d1-2127d8d61dff';
const AGENT_ID = 'aaaa1111-1111-4111-8111-111111111111';

const CONTRIBUTOR_SEAT: MemberSnapshot = {
    spaceId: SPACE_ID,
    userId: USER_ID,
    status: 'Active',
    band: 'Team',
    role: { level: 50, maxGrantableLevel: 0, canInvite: false, canPromoteBand: false, canSeeTeamBand: true, isOwnerRole: false, canContribute: true },
};

const GRANTED: SpaceChatHostRulesGraphQLPayload = {
    Success: true,
    AgentReplyMode: 'MentionOnly',
    AllowedAgentIDs: [AGENT_ID],
    MentionPeople: [{ ID: USER_ID, Name: 'Admin' }],
    CanStartConversation: true,
    AllowedConversationKinds: ['General', 'Topic'],
};

const REFUSED: SpaceChatHostRulesGraphQLPayload = {
    Success: false,
    ErrorMessage: 'Caller does not reach this space.',
    AgentReplyMode: 'MentionOnly',
    MentionPeople: [],
    CanStartConversation: false,
    AllowedConversationKinds: [],
};

function makeHost(seatLookup: SeatLookup, callerSeat: MemberSnapshot | null, payload: SpaceChatHostRulesGraphQLPayload): HostRulesHost {
    const host: HostRulesHost = {
        activeSpaceId: SPACE_ID,
        hostRulesRequestId: 0,
        seatLookup,
        callerSeat,
        graphQLExecutor: { ExecuteGQL: vi.fn(async () => ({ GetSpaceChatHostRules: payload })) },
        chatAgentReplyMode: 'Always',
        chatAllowedAgentIds: ['stale'],
        chatDecisionRoutingAvailable: true,
        chatDefaultAgentId: 'stale',
        chatDefaultAgentName: 'stale',
        chatAgentHistoryFrom: null,
        chatMentionPeople: [],
        canStartConversation: true,
        canStartConversationKinds: ['General'],
        isOneToOneActiveConversation: false,
        chatRetrievalScope: 'Subtree',
        uploadMaxBytes: 0,
        refreshed: 0,
        RefreshView: () => {
            host.refreshed += 1;
        },
    };
    return host;
}

const loadHostRules = (Reflect.get(CollaborationSectionResource.prototype, 'loadSpaceChatHostRules') as (
    this: HostRulesHost,
    spaceId: string,
    conversationId?: string,
) => Promise<void>);

describe("the chat's host rules for the space shown", () => {
    it("are not asked for when the caller's seat is known and none reaches the space: a reader with no seat gets the defaults, and no refusal is logged", async () => {
        const host = makeHost('known', null, REFUSED);
        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        try {
            await loadHostRules.call(host, SPACE_ID);
            expect(host.graphQLExecutor.ExecuteGQL).not.toHaveBeenCalled();
            expect(errors.mock.calls.flat().join(' ')).not.toContain('refused host rules');
        } finally {
            errors.mockRestore();
        }
        expect(host.canStartConversation).toBe(false);
        expect(host.canStartConversationKinds).toEqual([]);
        expect(host.chatAllowedAgentIds).toEqual([]);
        expect(host.chatDefaultAgentId).toBeNull();
        expect(host.chatAgentReplyMode).toBe('MentionOnly');
        expect(host.refreshed).toBe(1);
    });

    it('are asked for, and applied, when a seat reaches the space', async () => {
        const host = makeHost('known', CONTRIBUTOR_SEAT, GRANTED);
        await loadHostRules.call(host, SPACE_ID);
        expect(host.graphQLExecutor.ExecuteGQL).toHaveBeenCalledTimes(1);
        expect(host.canStartConversation).toBe(true);
        expect(host.chatAllowedAgentIds).toEqual([AGENT_ID]);
        expect(host.canStartConversationKinds).toEqual(['General', 'Topic']);
    });

    it('are asked for when the seat lookup failed: the page could not check, so the server decides', async () => {
        const host = makeHost('failed', null, GRANTED);
        await loadHostRules.call(host, SPACE_ID);
        expect(host.graphQLExecutor.ExecuteGQL).toHaveBeenCalledTimes(1);
        expect(host.canStartConversation).toBe(true);
    });
});
