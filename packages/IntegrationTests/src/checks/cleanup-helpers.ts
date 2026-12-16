import { mjBizAppsCollaborationSpaceEntity } from '@mj-biz-apps/collaboration-entities';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { Assert, IntegrationCheckRegistry, type IntegrationCheckContext, type NamedCheck } from '@memberjunction/testing-integration/registry';
import { CompositeKey, RunView, type BaseEntity, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import {
    CONVERSATION_ENTITY,
    CONVERSATION_DETAIL_ENTITY,
    SPACE_ENTITY,
    SPACE_ITEM_ENTITY,
    SPACE_CHAT_ENTITY,
    SPACE_AGENT_SOURCE_RECEIPT_ENTITY,
    SPACE_ANCHOR_ENTITY,
    SPACE_GRANT_ENTITY,
    SPACE_NOTE_ENTITY,
    SPACE_MEMBER_PIN_ENTITY,
    SPACE_NOTICE_EVENT_ENTITY,
    SPACE_NOTICE_WATERMARK_ENTITY,
    SPACE_DIGEST_CHECKPOINT_ENTITY,
    PERSON_ENTITY,
    SPACE_MEMBER_ENTITY,
    USER_ENTITY,
    USER_ROLE_ENTITY,
} from '../entity-names.js';

/** The harness signs its cleanups as the system user: it owns the rows the checks create. */
export function requireHarnessUser(user: UserInfo): void {
    Assert(
        user.Type.trim() === 'Owner',
        `Cleanup must run as the harness's system user (type Owner); ${user.Email ?? user.ID} is type ${user.Type}.`,
    );
}

/** Every row of a read, or a failed check: a read that fails must not look like "nothing to clean up". */
async function readAll<T extends { ID: string }>(
    rv: RunView,
    user: UserInfo,
    entityName: string,
    extraFilter: string,
): Promise<T[]> {
    // BypassCache: a provider replays an identical read for a few seconds, and rows the server wrote (a turn's agent run) would be missing from it
    const res = await rv.RunView<T>({ EntityName: entityName, ExtraFilter: extraFilter, Fields: ['ID'], ResultType: 'simple', BypassCache: true }, user);
    Assert(res.Success === true, `Cleanup could not read ${entityName} where ${extraFilter}: ${res.ErrorMessage ?? 'unknown error'}`);
    return res.Results ?? [];
}

/** Reads a filter back and fails while any row is still there. */
async function assertNoRows(rv: RunView, user: UserInfo, entityName: string, extraFilter: string): Promise<void> {
    const left = await readAll(rv, user, entityName, extraFilter);
    Assert(left.length === 0, `Cleanup left ${left.length} ${entityName} row(s) where ${extraFilter}`);
}

/**
 * Deletes one row and reads it back to confirm it is gone. A row that won't load is not "already gone":
 * the read-back decides. Use it for every row a check creates outside `cleanupConversation` and `cleanupSpace`.
 */
async function deleteRowAndConfirmUnguarded(
    provider: IMetadataProvider,
    user: UserInfo,
    entityName: string,
    id: string,
    what: string,
): Promise<void> {
    const entity = await provider.GetEntityObject<BaseEntity>(entityName, user);
    // A space may be a subtype (an IsA child): a full `Load` finds its child, so the delete goes through the leaf and takes both rows.
    // `InnerLoad` skips that discovery, and deleting the parent under a live child row is not a delete this app makes.
    const loaded = entity instanceof mjBizAppsCollaborationSpaceEntity ? await entity.Load(id) : await entity.InnerLoad(CompositeKey.FromID(id));
    if (loaded) {
        // A space with its subtype attached is deleted through the subtype by core itself, in one transaction, on the server and over
        // GraphQL alike. `Delete()`'s answer is checked; the read-back below is the confirmation.
        const deleted = await entity.Delete();
        if (!deleted) {
            Assert(false, `Delete of ${what} ${id} failed: ${entity.LatestResult?.CompleteMessage ?? 'unknown error'}`);
        }
    }
    await assertNoRows(RunView.FromMetadataProvider(provider), user, entityName, `ID = '${id}'`);
}

/**
 * A failed assert in a cleanup runs in a `finally`, where it would replace the check's own error.
 * So a cleanup reports a failure to the check that is running: the check's first error is the one thrown,
 * and a cleanup failure fails the check only when the check had no error of its own.
 * Outside a registered check there is nobody to report to, so the failure throws.
 */
const cleanupFailures = new AsyncLocalStorage<Error[]>();

type CleanupErrorValue = {} | null | undefined;

function reportCleanupFailure(error: CleanupErrorValue): void {
    const failure = error instanceof Error ? error : new Error(String(error));
    const sink = cleanupFailures.getStore();
    if (!sink) throw failure;
    console.error(`Cleanup failed: ${failure.message}`);
    sink.push(failure);
}

/** Runs one cleanup step, reporting a failure to the running check instead of throwing it from a `finally`. */
export async function cleanupStep(step: () => Promise<void>): Promise<void> {
    try {
        await step();
    } catch (error) {
        reportCleanupFailure(error);
    }
}

/**
 * Removes what an invite hung on the account it created: its seats, person record, sign-in invites and their child rows, role and
 * application grants. Every read is checked and every delete read back. The account and its notifications stay until the purge.
 */
export async function deleteInvitee(provider: IMetadataProvider, user: UserInfo, email: string): Promise<void> {
    await cleanupStep(async () => {
        requireHarnessUser(user);
        const rv = RunView.FromMetadataProvider(provider);
        const quoted = email.replace(/'/g, "''");
        const removeAll = async (entityName: string, filter: string, what: string): Promise<void> => {
            for (const row of await readAll(rv, user, entityName, filter)) {
                await deleteRowAndConfirmUnguarded(provider, user, entityName, row.ID, what);
            }
        };
        for (const invite of await readAll(rv, user, 'MJ: Magic Link Invites', `Email = '${quoted}'`)) {
            await removeAll('MJ: Magic Link Redemptions', `InviteID = '${invite.ID}'`, 'a redemption');
            await removeAll('MJ: Magic Link Invite Applications', `InviteID = '${invite.ID}'`, "an invite's application");
            await removeAll('MJ: Magic Link Invite Roles', `InviteID = '${invite.ID}'`, "an invite's role");
            await deleteRowAndConfirmUnguarded(provider, user, 'MJ: Magic Link Invites', invite.ID, 'a sign-in invite');
        }
        for (const account of await readAll(rv, user, USER_ENTITY, `Email = '${quoted}'`)) {
            await removeAll(SPACE_MEMBER_ENTITY, `UserID = '${account.ID}'`, "the invitee's seat");
            await removeAll(PERSON_ENTITY, `LinkedUserID = '${account.ID}' OR Email = '${quoted}'`, "the invitee's person record");
            await removeAll(USER_ROLE_ENTITY, `UserID = '${account.ID}'`, "the invitee's role grant");
            await removeAll('MJ: User Applications', `UserID = '${account.ID}'`, "the invitee's application grant");
            // The account itself, and its notifications, stay until the purge: the system user may not delete a notification
        }
    });
}

/**
 * Runs every step even when one fails, then throws the first failure. A bundle's Teardown uses it so one row that won't delete
 * doesn't leave the rest behind.
 */
export async function runAllSteps(steps: ReadonlyArray<() => Promise<void>>): Promise<void> {
    let first: CleanupErrorValue;
    let failed = false;
    for (const step of steps) {
        try {
            await step();
        } catch (error) {
            if (!failed) {
                failed = true;
                first = error;
            } else {
                console.error(`Teardown step also failed: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
    }
    if (failed) throw first;
}

/** Registers a bundle's checks, each one reporting its cleanup failures as described on `reportCleanupFailure`. */
export function registerChecks(checks: readonly NamedCheck[]): void {
    for (const check of checks) {
        IntegrationCheckRegistry.Instance.Register({
            ...check,
            Fn: async (ctx: IntegrationCheckContext) => {
                // A check's own error propagates untouched; a cleanup failure fails the check only when it passed
                const failures: Error[] = [];
                await cleanupFailures.run(failures, () => check.Fn(ctx));
                if (failures.length > 0) throw failures[0];
            },
        });
    }
}

/**
 * Deletes a conversation and everything a check hangs on it: its agent runs, space chats, details,
 * resource permissions and the conversation row. Every read and delete is checked, and a last read-back
 * fails while any of it is still there.
 */
async function cleanupConversationUnguarded(
    provider: IMetadataProvider,
    user: UserInfo,
    conversationId?: string | null,
    spaceChatId?: string | null,
): Promise<void> {
    requireHarnessUser(user);
    const rv = RunView.FromMetadataProvider(provider);
    if (conversationId) {
        const byConversation = `ConversationID = '${conversationId}'`;
        const agentRuns = await readAll(rv, user, 'MJ: AI Agent Runs', byConversation);
        const promptRunIds = new Set<string>();
        for (const agentRun of agentRuns) {
            const steps = await rv.RunView<{ ID: string; StepType: string; TargetLogID: string | null }>(
                {
                    EntityName: 'MJ: AI Agent Run Steps',
                    ExtraFilter: `AgentRunID = '${agentRun.ID}' AND StepType = 'Prompt' AND TargetLogID IS NOT NULL`,
                    Fields: ['ID', 'StepType', 'TargetLogID'],
                    ResultType: 'simple',
                    BypassCache: true,
                },
                user,
            );
            Assert(steps.Success === true, `Cleanup could not read AI Agent Run Steps for ${agentRun.ID}: ${steps.ErrorMessage ?? 'unknown error'}`);
            for (const step of steps.Results ?? []) {
                if (step.TargetLogID) promptRunIds.add(step.TargetLogID);
            }
        }
        const steps: Array<{ entityName: string; filter: string; what: string }> = [
            { entityName: SPACE_AGENT_SOURCE_RECEIPT_ENTITY, filter: byConversation, what: 'Space Agent Source Receipt' },
            { entityName: 'MJ: AI Agent Runs', filter: byConversation, what: 'AI Agent Run' },
            { entityName: SPACE_CHAT_ENTITY, filter: byConversation, what: 'Space Chat' },
            { entityName: CONVERSATION_DETAIL_ENTITY, filter: byConversation, what: 'Conversation Detail' },
            { entityName: 'MJ: Resource Permissions', filter: `ResourceRecordID = '${conversationId}'`, what: 'Resource Permission' },
        ];
        for (const step of steps) {
            for (const row of await readAll(rv, user, step.entityName, step.filter)) {
                await deleteRowAndConfirmUnguarded(provider, user, step.entityName, row.ID, step.what);
            }
        }
        for (const promptRunId of promptRunIds) {
            await deleteRowAndConfirmUnguarded(provider, user, 'MJ: AI Prompt Runs', promptRunId, 'AI Prompt Run');
        }
        await deleteRowAndConfirmUnguarded(provider, user, CONVERSATION_ENTITY, conversationId, 'Conversation');
        for (const step of steps) {
            await assertNoRows(rv, user, step.entityName, step.filter);
        }
    } else if (spaceChatId) {
        await deleteRowAndConfirmUnguarded(provider, user, SPACE_CHAT_ENTITY, spaceChatId, 'Space Chat');
    }
}

/** Deletes a space with its conversations, pins, notes, grants, anchors, items and seats, checking every read and delete and reading the space back. */
async function cleanupSpaceUnguarded(
    provider: IMetadataProvider,
    user: UserInfo,
    spaceId: string,
): Promise<void> {
    requireHarnessUser(user);
    const rv = RunView.FromMetadataProvider(provider);

    const chats = await rv.RunView<{ ID: string; ConversationID: string }>(
        { EntityName: SPACE_CHAT_ENTITY, ExtraFilter: `SpaceID = '${spaceId}'`, Fields: ['ID', 'ConversationID'], ResultType: 'simple', BypassCache: true },
        user,
    );
    Assert(chats.Success === true, `Cleanup could not read the space's chats: ${chats.ErrorMessage ?? 'unknown error'}`);
    for (const chat of chats.Results ?? []) {
        await cleanupConversationUnguarded(provider, user, chat.ConversationID, chat.ID);
    }

    // Stage 1 child rows go first: receipts hang on items/chats, pins on items/seats, the rest on the space alone
    for (const [entityName, what] of [
        [SPACE_NOTICE_WATERMARK_ENTITY, 'Space Notice Watermark'],
        [SPACE_NOTICE_EVENT_ENTITY, 'Space Notice Event'],
        [SPACE_DIGEST_CHECKPOINT_ENTITY, 'Space Digest Checkpoint'],
        [SPACE_AGENT_SOURCE_RECEIPT_ENTITY, 'Space Agent Source Receipt'],
        [SPACE_MEMBER_PIN_ENTITY, 'Space Member Pin'],
        [SPACE_NOTE_ENTITY, 'Space Note'],
        [SPACE_GRANT_ENTITY, 'Space Grant'],
        [SPACE_ANCHOR_ENTITY, 'Space Anchor'],
        [SPACE_ITEM_ENTITY, 'Space Item'],
        [SPACE_MEMBER_ENTITY, 'Space Member'],
    ] as const) {
        const filter = `SpaceID = '${spaceId}'`;
        for (const row of await readAll(rv, user, entityName, filter)) {
            await deleteRowAndConfirmUnguarded(provider, user, entityName, row.ID, what);
        }
        await assertNoRows(rv, user, entityName, filter);
    }

    await deleteRowAndConfirmUnguarded(provider, user, SPACE_ENTITY, spaceId, 'Space');
}

/** Deletes every row matching a filter, reads the filter back to confirm none is left. A failure is reported to the running check. */
export const deleteWhere = (
    provider: IMetadataProvider,
    user: UserInfo,
    entityName: string,
    filter: string,
    what: string,
): Promise<void> => cleanupStep(async () => {
    requireHarnessUser(user);
    const rv = RunView.FromMetadataProvider(provider);
    for (const row of await readAll(rv, user, entityName, filter)) {
        await deleteRowAndConfirmUnguarded(provider, user, entityName, row.ID, what);
    }
    await assertNoRows(rv, user, entityName, filter);
});

/** Deletes one row and reads it back to confirm it is gone (see `deleteRowAndConfirmUnguarded`). A failure is reported to the running check. */
export const deleteRowAndConfirm = (
    ...args: Parameters<typeof deleteRowAndConfirmUnguarded>
): Promise<void> => cleanupStep(() => deleteRowAndConfirmUnguarded(...args));

/** Deletes a conversation and what hangs on it (see `cleanupConversationUnguarded`). A failure is reported to the running check. */
export const cleanupConversation = (
    ...args: Parameters<typeof cleanupConversationUnguarded>
): Promise<void> => cleanupStep(() => cleanupConversationUnguarded(...args));

/** Deletes a space and what hangs on it (see `cleanupSpaceUnguarded`). A failure is reported to the running check. */
export const cleanupSpace = (
    ...args: Parameters<typeof cleanupSpaceUnguarded>
): Promise<void> => cleanupStep(() => cleanupSpaceUnguarded(...args));

interface SqlCapableCleanupProvider {
    ExecuteSQL?: <T = unknown>(
        sql: string,
        params?: unknown,
        options?: { description?: string; ignoreLogging?: boolean; isMutation?: boolean },
        contextUser?: UserInfo,
    ) => Promise<T[]>;
    PlatformKey?: string;
    ConfigData?: { MJCoreSchemaName?: string };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Grants `user` a short-lived `RecordAccessGrant` row on `entityName`/`recordId` via `ExecuteSQL`
 * (when running on a SQL provider) so server-harness cleanup can read and delete rows filtered by
 * `UI`-role RLS (e.g. `Tasks: Visible Meetings` / `Tasks: Visible Tasks`), then removes the grant.
 */
export async function withTemporaryRecordAccessGrant<T>(
    provider: IMetadataProvider,
    user: UserInfo,
    entityName: string,
    recordId: string,
    fn: () => Promise<T>,
): Promise<T> {
    const sqlProvider = provider as unknown as SqlCapableCleanupProvider;
    const entityInfo = provider.EntityByName(entityName);
    if (
        typeof sqlProvider.ExecuteSQL !== 'function' ||
        !entityInfo?.ID ||
        !UUID_RE.test(entityInfo.ID) ||
        !UUID_RE.test(recordId) ||
        !UUID_RE.test(user.ID)
    ) {
        return fn();
    }
    const isPg = sqlProvider.PlatformKey === 'postgresql';
    const q = (ident: string): string => (isPg ? `"${ident}"` : `[${ident}]`);
    const coreSchema = q(sqlProvider.ConfigData?.MJCoreSchemaName?.trim() || '__mj');
    const ragTbl = `${coreSchema}.${q('RecordAccessGrant')}`;
    const grantId = randomUUID();
    const boolTrue = isPg ? 'TRUE' : '1';
    const boolFalse = isPg ? 'FALSE' : '0';
    let inserted = false;
    try {
        await sqlProvider.ExecuteSQL(
            `INSERT INTO ${ragTbl} ` +
                `(${q('ID')}, ${q('EntityID')}, ${q('RecordUUID')}, ${q('RecordKey')}, ${q('PrincipalType')}, ${q('PrincipalID')}, ` +
                `${q('CanRead')}, ${q('CanUpdate')}, ${q('CanDelete')}, ${q('CanShare')}, ` +
                `${q('MaxVisibilityTier')}, ${q('InheritUpHierarchy')}, ${q('PropagatesToLinked')}, ` +
                `${q('SourceKind')}, ${q('SourceEntityID')}, ${q('SourceRecordKey')}, ${q('ExpiresAt')}) ` +
                `VALUES ('${grantId}', '${entityInfo.ID}', '${recordId}', '${recordId.toLowerCase()}', 'User', '${user.ID}', ` +
                `${boolTrue}, ${boolTrue}, ${boolTrue}, ${boolFalse}, 0, ${boolFalse}, ${boolFalse}, ` +
                `'Delegate', '${entityInfo.ID}', '${recordId.toLowerCase()}', NULL)`,
            undefined,
            { description: 'harness cleanup temporary record access grant', isMutation: true },
            user,
        );
        inserted = true;
    } catch {
        // Proceed even if grant creation is unavailable; inner cleanup will report any failure.
    }
    try {
        return await fn();
    } finally {
        if (inserted) {
            try {
                await sqlProvider.ExecuteSQL(
                    `DELETE FROM ${ragTbl} WHERE ${q('ID')} = '${grantId}'`,
                    undefined,
                    { description: 'harness cleanup temporary record access grant delete', isMutation: true },
                    user,
                );
            } catch {
                // Best-effort cleanup of temporary grant.
            }
        }
    }
}

/**
 * Deletes a single `MJ_BizApps_Tasks: Meetings` row. In `bizapps-tasks@7.0.0`, `CanDelete = 0` on
 * `MJ_BizApps_Tasks: Meetings` for all roles (`UI`, `Developer`, `Integration`, `Space Participant`).
 * On SQL-capable providers (server harness), removes any `RecordAccessGrant` rows for the meeting
 * and deletes the `Meeting` row directly via `ExecuteSQL`, then reads back to confirm removal.
 * On GraphQL providers (client harness), deletes via entity API only when `CanDelete` is granted;
 * otherwise leaves the already-unlinked meeting row for `purge-world.ts` (same pattern as
 * `deleteInvitee` for non-deletable user/notification rows).
 */
export async function deleteMeetingRow(
    provider: IMetadataProvider,
    user: UserInfo,
    meetingId: string,
    what = 'meeting',
): Promise<void> {
    await cleanupStep(async () => {
        const sqlProvider = provider as unknown as SqlCapableCleanupProvider;
        const meetingEntity = provider.EntityByName('MJ_BizApps_Tasks: Meetings');
        if (typeof sqlProvider.ExecuteSQL === 'function' && UUID_RE.test(meetingId)) {
            requireHarnessUser(user);
            const isPg = sqlProvider.PlatformKey === 'postgresql';
            const q = (ident: string): string => (isPg ? `"${ident}"` : `[${ident}]`);
            const coreSchema = q(sqlProvider.ConfigData?.MJCoreSchemaName?.trim() || '__mj');
            const tasksSchema = q(meetingEntity?.SchemaName?.trim() || (isPg ? '__mj_bizappstasks' : '__mj_BizAppsTasks'));
            const meetingTable = `${tasksSchema}.${q(meetingEntity?.BaseTable?.trim() || 'Meeting')}`;
            if (meetingEntity?.ID && UUID_RE.test(meetingEntity.ID)) {
                await sqlProvider.ExecuteSQL(
                    `DELETE FROM ${coreSchema}.${q('RecordAccessGrant')} ` +
                        `WHERE ${q('EntityID')} = '${meetingEntity.ID}' AND ${q('RecordUUID')} = '${meetingId}'`,
                    undefined,
                    { description: `harness cleanup ${what} record access grants`, isMutation: true },
                    user,
                );
            }
            await sqlProvider.ExecuteSQL(
                `DELETE FROM ${meetingTable} WHERE ${q('ID')} = '${meetingId}'`,
                undefined,
                { description: `harness cleanup ${what} row`, isMutation: true },
                user,
            );
            await assertNoRows(RunView.FromMetadataProvider(provider), user, 'MJ_BizApps_Tasks: Meetings', `ID = '${meetingId}'`);
            return;
        }

        const meeting = await provider.GetEntityObject<BaseEntity>('MJ_BizApps_Tasks: Meetings', user);
        if (!meeting.EntityInfo.GetUserPermisions(user).CanDelete) {
            // bizapps-tasks@7.0.0 sets CanDelete=0 on Meetings for all roles; attendees, links,
            // and SpaceItems are already deleted, and purge-world.ts removes unlinked test meetings.
            return;
        }
        const loaded = await meeting.InnerLoad(CompositeKey.FromID(meetingId));
        if (loaded) {
            const deleted = await meeting.Delete();
            Assert(deleted, `Delete of ${what} ${meetingId} failed: ${meeting.LatestResult?.CompleteMessage ?? 'unknown error'}`);
        }
    });
}

/**
 * Deletes a meeting's attendees, links, and (when permitted) meeting row over GraphQL using a
 * persona that can see the meeting (the staff organizer, or a temporarily seated `Owner` for
 * Space Participant-organized Standard meetings).
 */
export async function deleteMeetingAsActor(
    provider: IMetadataProvider,
    actor: UserInfo,
    meetingId: string,
): Promise<void> {
    await cleanupStep(async () => {
        const rv = RunView.FromMetadataProvider(provider);
        const meeting = await provider.GetEntityObject<BaseEntity>('MJ_BizApps_Tasks: Meetings', actor);
        const canDeleteMeeting = meeting.EntityInfo.GetUserPermisions(actor).CanDelete;
        const loaded = canDeleteMeeting ? await meeting.InnerLoad(CompositeKey.FromID(meetingId)) : false;

        for (const [entityName, filter, what] of [
            ['MJ_BizApps_Tasks: Meeting Attendees', `MeetingID = '${meetingId}'`, 'meeting attendee'],
            ['MJ_BizApps_Tasks: Meeting Links', `MeetingID = '${meetingId}'`, 'meeting link'],
        ] as const) {
            const rows = await readAll(rv, actor, entityName, filter);
            for (const row of rows) {
                const ent = await provider.GetEntityObject<BaseEntity>(entityName, actor);
                if (await ent.InnerLoad(CompositeKey.FromID(row.ID))) {
                    const deleted = await ent.Delete();
                    Assert(deleted, `Delete of ${what} ${row.ID} failed: ${ent.LatestResult?.CompleteMessage ?? 'unknown error'}`);
                }
            }
        }

        if (loaded && canDeleteMeeting) {
            const deleted = await meeting.Delete();
            Assert(deleted, `Delete of meeting ${meetingId} failed: ${meeting.LatestResult?.CompleteMessage ?? 'unknown error'}`);
        }
    });
}
