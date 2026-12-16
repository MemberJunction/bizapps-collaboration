import {
    type IMetadataProvider,
    type UserInfo,
    LogError,
    RunView,
} from '@memberjunction/core';
import { EscapeSQLString, UUIDsEqual } from '@memberjunction/global';
import type { MJConversationEntity, MJResourcePermissionEntity } from '@memberjunction/core-entities';
import type { mjBizAppsCollaborationSpaceChatEntity } from '@mj-biz-apps/collaboration-entities';
import { spaceIsReadOnly, membershipReaches } from '@mj-biz-apps/collaboration-core';
import { loadMemberReach, loadWriteContext, requireSystemUser } from './load-graph.js';
import { resolveSpaceChatSettings } from './resolve-space-chat-settings.js';
import { syncRoomEditGrantsForSpace, CONVERSATIONS_RESOURCE_TYPE_ID } from './room-edit-grants.js';
import { refusalOf, resolveSpaceDriver } from './space-driver-call.js';
import { parseUuid } from './uuid.js';
import { COLLABORATION_APP_ID } from '@mj-biz-apps/collaboration-engine-base';


export interface CreateSpaceConversationInput {
    SpaceID: string;
    Name: string;
    Kind?: 'General' | 'Topic' | 'Private' | 'Assistant' | 'Direct';
    Subject?: string | null;
    ParticipantUserID?: string | null;
}

export interface CreateSpaceConversationResult {
    ok: boolean;
    message?: string;
    conversationId?: string;
    spaceChatId?: string;
    name?: string;
    kind?: string;
}

function isDirectMessageUniqueConflict(message: string | null | undefined): boolean {
    if (!message) return false;
    const lower = message.toLowerCase();
    return (
        lower.includes('uq_spacechat_direct_activepair') ||
        lower.includes('unique constraint') ||
        lower.includes('duplicate key') ||
        lower.includes('cannot insert duplicate key') ||
        lower.includes('2601') ||
        lower.includes('2627') ||
        lower.includes('23505')
    );
}

export function evaluateCanStartSpaceConversation(
    isSpaceClosed: boolean,
    whoCanStart: string,
    reachRole: { isOwnerRole?: boolean; canContribute?: boolean; canSeeTeamBand?: boolean } | null | undefined
): { canStartConversation: boolean; allowedConversationKinds: ('General' | 'Topic' | 'Private' | 'Assistant' | 'Direct')[] } {
    if (isSpaceClosed || !reachRole || !reachRole.canContribute) {
        return { canStartConversation: false, allowedConversationKinds: [] };
    }
    if (whoCanStart === 'Owners' && !reachRole.isOwnerRole) {
        return { canStartConversation: false, allowedConversationKinds: [] };
    }
    const kinds: ('General' | 'Topic' | 'Private' | 'Assistant' | 'Direct')[] = ['General', 'Topic', 'Assistant', 'Direct'];
    if (reachRole.canSeeTeamBand) {
        kinds.push('Private');
    }
    return { canStartConversation: true, allowedConversationKinds: kinds };
}

/**
 * Creates a new conversation in a space (Item 23).
 *
 * Rules:
 * - Who can start one: a seat that passes Chats.WhoCanStart from the settings chain
 *   and can post in the kind it picks.
 * - Ownership: the system user owns the new conversation, as it owns the room.
 * - Atomicity: the conversation and SpaceChat row save in one transaction, with no fallback.
 * - Edit grants sync to eligible seats based on kind (Private requires Team visibility).
 * - Fails if grant sync fails.
 */
export async function createSpaceConversation(
    provider: IMetadataProvider,
    user: UserInfo,
    input: CreateSpaceConversationInput,
): Promise<CreateSpaceConversationResult> {
    const spaceId = parseUuid(input.SpaceID);
    if (!spaceId) {
        return { ok: false, message: 'Invalid Space ID.' };
    }

    const rawName = input.Name?.trim() ?? '';
    const cleanName = rawName.startsWith('#') ? rawName.slice(1).trim() : rawName;
    if (!cleanName) {
        return { ok: false, message: 'Conversation name cannot be empty.' };
    }

    const probe = await provider.GetEntityObject<mjBizAppsCollaborationSpaceChatEntity>('MJ_BizApps_Collaboration: Space Chats', user);
    let context;
    try {
        context = await loadWriteContext(probe, user, spaceId, null);
    } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : 'The space could not be read.' };
    }

    const targetSpace = context.spaces.find(s => s.id === spaceId);
    if (!targetSpace) {
        return { ok: false, message: 'Space not found or caller cannot access this space.' };
    }
    if (spaceIsReadOnly(targetSpace)) {
        return { ok: false, message: targetSpace.closedAt ? 'Cannot create conversation in a closed space.' : 'Cannot create conversation in a read-only space.' };
    }

    const reach = membershipReaches(context.spaces, context.memberships, user.ID, spaceId);
    if (!reach) {
        return { ok: false, message: 'Caller does not reach this space.' };
    }

    // 1. Check Chats.WhoCanStart and allowed kinds. The chain is read as the system user, as the host rules and the turn read it:
    // what the caller can see of the tree must not change which narrowing overrides apply.
    const system = await requireSystemUser(probe);
    let chatSettings;
    try {
        chatSettings = await resolveSpaceChatSettings(provider, spaceId, system);
    } catch (settingsError) {
        return { ok: false, message: settingsError instanceof Error ? settingsError.message : 'Space settings refused.' };
    }
    const whoCanStart = chatSettings.resolvedSettings.Chats?.WhoCanStart ?? 'Anyone';

    const startPerms = evaluateCanStartSpaceConversation(
        !!targetSpace.closedAt,
        whoCanStart,
        reach.role
    );
    if (!startPerms.canStartConversation) {
        return { ok: false, message: 'Caller is not permitted to start a conversation in this space.' };
    }

    if (
        input.Kind !== undefined &&
        input.Kind !== 'General' &&
        input.Kind !== 'Topic' &&
        input.Kind !== 'Private' &&
        input.Kind !== 'Assistant' &&
        input.Kind !== 'Direct'
    ) {
        return { ok: false, message: 'Invalid conversation kind. Only General, Topic, Private (Internal Only), Assistant (1-to-1), and Direct are permitted.' };
    }

    const targetKind = input.Kind ?? 'General';
    if (!startPerms.allowedConversationKinds.includes(targetKind)) {
        return { ok: false, message: `Caller cannot start a ${targetKind} conversation.` };
    }
    const callerId = parseUuid(user.ID);
    if (!callerId) {
        return { ok: false, message: 'Caller user ID is invalid.' };
    }

    let participantUserId: string | null = null;
    if (targetKind === 'Direct') {
        participantUserId = parseUuid(input.ParticipantUserID);
        if (!participantUserId) {
            return { ok: false, message: 'A valid recipient user ID is required for a direct message.' };
        }
        if (UUIDsEqual(participantUserId, callerId)) {
            return { ok: false, message: 'Cannot start a direct message with yourself.' };
        }
        const recipientReach = await loadMemberReach(probe, system, participantUserId, spaceId);
        if (!recipientReach) {
            return { ok: false, message: 'Recipient does not hold an active seat reaching this space.' };
        }
        if (!recipientReach.role.canContribute) {
            return { ok: false, message: 'Recipient has read-only access in this space and cannot receive direct messages.' };
        }
    }

    // The space type's driver has the last word, and a type whose driver is missing refuses (fail closed)
    const resolved = await resolveSpaceDriver(probe, provider, user, spaceId);
    if (!resolved.ok) return { ok: false, message: resolved.message };
    const chatRefusal = refusalOf(await resolved.call.driver.ValidateChatChange({
        ...resolved.call.base,
        chatName: cleanName,
        chatKind: targetKind,
        isNew: true,
    }));
    if (chatRefusal) return { ok: false, message: chatRefusal };

    if (targetKind === 'Direct' && participantUserId) {
        // Reuse existing active 1:1 DM between these two users in this space (in either direction).
        const rv = RunView.FromMetadataProvider(provider);
        const safeSpaceId = EscapeSQLString(spaceId);
        const safeCallerId = EscapeSQLString(callerId);
        const safeParticipantId = EscapeSQLString(participantUserId);
        const existingDmRes = await rv.RunView<{ ID: string; ConversationID: string; Name: string; Kind: string }>({
            EntityName: 'MJ_BizApps_Collaboration: Space Chats',
            ExtraFilter: `SpaceID = '${safeSpaceId}' AND Kind = 'Direct' AND Status = 'Active' AND ((OwnerUserID = '${safeCallerId}' AND ParticipantUserID = '${safeParticipantId}') OR (OwnerUserID = '${safeParticipantId}' AND ParticipantUserID = '${safeCallerId}'))`,
            Fields: ['ID', 'ConversationID', 'Name', 'Kind'],
            MaxRows: 1,
            ResultType: 'simple',
        }, system);
        if (!existingDmRes.Success) {
            return {
                ok: false,
                message: existingDmRes.ErrorMessage || 'Could not verify existing direct messages in this space.',
            };
        }
        const existingDm = existingDmRes.Results?.[0];
        if (existingDm?.ConversationID) {
            return {
                ok: true,
                conversationId: existingDm.ConversationID,
                spaceChatId: existingDm.ID,
                name: existingDm.Name,
                kind: existingDm.Kind,
            };
        }
    }

    // 2. Create Conversation and SpaceChat in one transaction owned by system user
    const conversation = await provider.GetEntityObject<MJConversationEntity>('MJ: Conversations', system);
    conversation.NewRecord();
    conversation.Name = cleanName;
    conversation.UserID = system.ID;
    conversation.ApplicationScope = 'Application';
    conversation.ApplicationID = COLLABORATION_APP_ID;

    const spaceChat = await provider.GetEntityObject<mjBizAppsCollaborationSpaceChatEntity>('MJ_BizApps_Collaboration: Space Chats', system);
    spaceChat.NewRecord();
    spaceChat.SpaceID = spaceId;
    spaceChat.ConversationID = conversation.ID;
    spaceChat.Name = cleanName;
    spaceChat.Kind = targetKind;
    spaceChat.Subject = input.Subject?.trim() ? input.Subject.trim() : null;
    spaceChat.OwnerUserID = targetKind === 'Assistant' || targetKind === 'Direct' ? callerId : null;
    spaceChat.ParticipantUserID = targetKind === 'Direct' ? participantUserId : null;
    spaceChat.Status = 'Active';

    if (typeof provider.CreateTransactionGroup === 'function') {
        const tg = await provider.CreateTransactionGroup();
        conversation.TransactionGroup = tg;
        spaceChat.TransactionGroup = tg;
        let submitted = false;
        let submitError = '';
        try {
            await conversation.Save();
            await spaceChat.Save();
            submitted = await tg.Submit();
        } catch (err) {
            submitError = err instanceof Error ? err.message : String(err);
            submitted = false;
        }
        if (!submitted || !conversation.ID || !spaceChat.ID) {
            const msg =
                submitError ||
                conversation.LatestResult?.CompleteMessage ||
                spaceChat.LatestResult?.CompleteMessage ||
                'Failed to submit conversation creation transaction.';
            if (targetKind === 'Direct' && participantUserId && isDirectMessageUniqueConflict(msg)) {
                // Concurrent 1:1 DM creation race (A->B and B->A or double-click):
                // re-query for the winning active Direct chat ONLY on unique-constraint conflict.
                const rvRetry = RunView.FromMetadataProvider(provider);
                const safeSpaceId = EscapeSQLString(spaceId);
                const safeCallerId = EscapeSQLString(callerId);
                const safeParticipantId = EscapeSQLString(participantUserId);
                const retryDmRes = await rvRetry.RunView<{ ID: string; ConversationID: string; Name: string; Kind: string }>({
                    EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                    ExtraFilter: `SpaceID = '${safeSpaceId}' AND Kind = 'Direct' AND Status = 'Active' AND ((OwnerUserID = '${safeCallerId}' AND ParticipantUserID = '${safeParticipantId}') OR (OwnerUserID = '${safeParticipantId}' AND ParticipantUserID = '${safeCallerId}'))`,
                    Fields: ['ID', 'ConversationID', 'Name', 'Kind'],
                    MaxRows: 1,
                    ResultType: 'simple',
                }, system);
                const winner = retryDmRes.Success ? retryDmRes.Results?.[0] : undefined;
                if (winner?.ConversationID) {
                    return {
                        ok: true,
                        conversationId: winner.ConversationID,
                        spaceChatId: winner.ID,
                        name: winner.Name,
                        kind: winner.Kind,
                    };
                }
            }
            LogError(`createSpaceConversation transaction failed for space ${spaceId}: ${msg}`);
            return { ok: false, message: msg };
        }
    } else {
        LogError(`createSpaceConversation requires CreateTransactionGroup`);
        return { ok: false, message: 'Transaction group not available.' };
    }

    // 3. Sync edit grants across all space chats - fail if sync fails
    try {
        const grantSync = await syncRoomEditGrantsForSpace(provider, spaceId);
        if (!grantSync.ok) {
            const msg = grantSync.message ?? 'Failed to sync permissions for new conversation.';
            LogError(`createSpaceConversation: grant sync failed for space ${spaceId}: ${msg}`);
            await rollbackFailedConversation(provider, system, spaceChat, conversation, spaceId);
            return { ok: false, message: msg };
        }
    } catch (grantErr) {
        const msg = `Failed to sync room edit grants after conversation creation for space ${spaceId}: ${grantErr instanceof Error ? grantErr.message : String(grantErr)}`;
        LogError(msg);
        await rollbackFailedConversation(provider, system, spaceChat, conversation, spaceId);
        return { ok: false, message: msg };
    }

    return {
        ok: true,
        conversationId: conversation.ID,
        spaceChatId: spaceChat.ID,
        name: cleanName,
        kind: targetKind,
    };
}

async function rollbackFailedConversation(
    provider: IMetadataProvider,
    system: UserInfo,
    spaceChat: mjBizAppsCollaborationSpaceChatEntity,
    conversation: MJConversationEntity,
    spaceId: string
): Promise<void> {
    // 1. Remove any resource permissions that may have been written for this conversation
    try {
        const rv = RunView.FromMetadataProvider(provider);
        const grantsRes = await rv.RunView<{ ID: string }>({
            EntityName: 'MJ: Resource Permissions',
            ExtraFilter: `ResourceTypeID = '${CONVERSATIONS_RESOURCE_TYPE_ID}' AND ResourceRecordID = '${conversation.ID}'`,
            Fields: ['ID'],
            MaxRows: 1000,
        }, system);
        if (grantsRes.Success && grantsRes.Results) {
            for (const g of grantsRes.Results) {
                const perm = await provider.GetEntityObject<MJResourcePermissionEntity>('MJ: Resource Permissions', system);
                if (await perm.Load(g.ID)) {
                    const deleted = await perm.Delete();
                    if (!deleted) {
                        LogError(`createSpaceConversation rollback: failed to delete resource permission ${g.ID}: ${perm.LatestResult?.CompleteMessage ?? ''}`);
                    }
                }
            }
        } else if (!grantsRes.Success) {
            LogError(`createSpaceConversation rollback: failed to read resource permissions for conversation ${conversation.ID}: ${grantsRes.ErrorMessage ?? 'Unknown error'}`);
        }
    } catch (permErr) {
        LogError(`createSpaceConversation rollback: failed to clean up permissions for conversation ${conversation.ID}: ${permErr instanceof Error ? permErr.message : String(permErr)}`);
    }

    // 2. Delete spaceChat and check return value
    try {
        const chatDeleted = await spaceChat.Delete();
        if (!chatDeleted) {
            LogError(`createSpaceConversation rollback: spaceChat.Delete() returned false for ${spaceChat.ID}: ${spaceChat.LatestResult?.CompleteMessage ?? ''}`);
        }
    } catch (chatDelErr) {
        LogError(`createSpaceConversation rollback: error deleting spaceChat ${spaceChat.ID}: ${chatDelErr instanceof Error ? chatDelErr.message : String(chatDelErr)}`);
    }

    // 3. Delete conversation and check return value
    try {
        const convDeleted = await conversation.Delete();
        if (!convDeleted) {
            LogError(`createSpaceConversation rollback: conversation.Delete() returned false for ${conversation.ID}: ${conversation.LatestResult?.CompleteMessage ?? ''}`);
        }
    } catch (convDelErr) {
        LogError(`createSpaceConversation rollback: error deleting conversation ${conversation.ID}: ${convDelErr instanceof Error ? convDelErr.message : String(convDelErr)}`);
    }

    // 4. Re-sync remaining space room grants so the space is left in a consistent state
    try {
        const syncResult = await syncRoomEditGrantsForSpace(provider, spaceId);
        if (!syncResult.ok) {
            LogError(`createSpaceConversation rollback: failed to re-sync space grants: ${syncResult.message ?? ''}`);
        }
    } catch (resyncErr) {
        LogError(`createSpaceConversation rollback: error re-syncing space grants: ${resyncErr instanceof Error ? resyncErr.message : String(resyncErr)}`);
    }
}
