import {
    type IMetadataProvider,
    RunView,
    type UserInfo,
} from '@memberjunction/core';
import {
    WORK_ACTIVITY_ENTITY_NAME,
    USER_WORK_SURFACE_PREFERENCE_ENTITY_NAME,
    USER_CONNECTED_ACCOUNT_ENTITY_NAME,
    USER_CONNECTED_ACCOUNT_TOKEN_ENTITY_NAME,
    USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME,
    type WorkActivityParticipant,
} from '@memberjunction/core-entities';
import type { ObservedWorkSurfaceItem } from '@memberjunction/ai-agents';
import { loadSpaceMeetings, type SpaceMeetingSummary } from './space-meetings.js';
import { parseUuid } from './uuid.js';

const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_NOTICE_EVENTS_ENTITY = 'MJ_BizApps_Collaboration: Space Notice Events';

/**
 * Sensitive MJ Core work-surface entity names that hold a user's private followed content
 * (mailbox, calendar, Slack, Teams, preferences, tokens, account bindings). Uses canonical `@memberjunction/core-entities`
 * constants (including `'MJ: Work Activities'`) so these records MUST NEVER be filed into a
 * shared space or returned from a shared space chat turn.
 */
const PRIVATE_WORK_SURFACE_ENTITIES = new Set<string>([
    WORK_ACTIVITY_ENTITY_NAME.toLowerCase(),
    USER_WORK_SURFACE_PREFERENCE_ENTITY_NAME.toLowerCase(),
    USER_CONNECTED_ACCOUNT_ENTITY_NAME.toLowerCase(),
    USER_CONNECTED_ACCOUNT_TOKEN_ENTITY_NAME.toLowerCase(),
    USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME.toLowerCase(),
    'mj: work activities',
    'mj: work activity',
    'mj: user work surface preferences',
    'mj: user connected accounts',
    'mj: user connected account tokens',
    'mj: user connected account bindings',
    'mj: user connected account binding',
    'workactivity',
    'userworksurfacepreference',
    'userconnectedaccount',
    'userconnectedaccounttoken',
    'userconnectedaccountbinding',
]);

/**
 * Returns `true` when `entityName` refers to a private per-user work-surface entity
 * whose rows must never enter a shared space chat context (Master Plan §8A).
 */
export function isPrivateWorkSurfaceEntity(entityName: string | null | undefined): boolean {  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    if (!entityName) return false;
    return PRIVATE_WORK_SURFACE_ENTITIES.has(entityName.trim().toLowerCase());
}

interface SpaceSummaryRow {
    ID: string;
    Name: string;
    ClosedAt: string | null;
}

interface SpaceNoticeEventRow {
    ID: string;
    SpaceID: string;
    ActorUserID: string | null;
    EventKind: string;
    Band: string;
    Title: string;
    TargetEntityID: string | null;
    TargetRecordID: string | null;
    EventTimestamp: string;
}

export interface CrossSpaceChiefOfStaffSummary {  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    callerUserId: string;
    spaces: Array<{
        id: string;
        name: string;
        recentNotices: Array<{
            id: string;
            eventKind: string;
            band: string;
            title: string;
            occurredAt: string;
        }>;
        upcomingMeetings: SpaceMeetingSummary[];
    }>;
}

function mapNoticeEventKindToActivityKind(eventKind: string): ObservedWorkSurfaceItem['ActivityKind'] {
    switch (eventKind) {
        case 'Mention':
            return 'Mention';
        case 'Approval':
            return 'Approval Request';
        case 'Task':
        case 'Share':
        case 'StatusChanged':
        case 'Reply':
        case 'Announcement':
        default:
            return 'Space Update';
    }
}

/**
 * Reads recent Collaboration space notices (mentions, shared items, pending approvals,
 * and status changes) strictly as `callerUser` under the spaces' own RLS rules, and maps
 * them into metadata-only `ObservedWorkSurfaceItem` entries to feed the user's home thread.
 *
 * - Runs strictly as `callerUser` (never elevated) so spaces and `Team`-band notices
 *   outside the caller's seats are invisible.
 * - Honors `excludedSpaceIds` before mapping any item.
 * - Never copies message/body text into `SnippetForSummary` beyond the notice's title.
 */
export async function collectUserSpaceActivityForHomeThread(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider,
    callerUser: UserInfo,
    options?: {
        since?: Date;
        maxItems?: number;
        excludedSpaceIds?: readonly string[];
    }
): Promise<ObservedWorkSurfaceItem[]> {
    const callerId = parseUuid(callerUser?.ID);
    if (!callerId) {
        return [];
    }

    const excluded = new Set(
        (options?.excludedSpaceIds ?? [])
            .map((id) => parseUuid(id)?.toLowerCase())
            .filter((id): id is string => Boolean(id))
    );
    const maxItems = Math.max(1, Math.min(options?.maxItems ?? 50, 200));
    const sinceIso = (options?.since ?? new Date(Date.now() - 24 * 3600000)).toISOString();

    const rv = RunView.FromMetadataProvider(provider);
    const spacesRes = await rv.RunView<SpaceSummaryRow>(
        {
            EntityName: SPACES_ENTITY,
            ExtraFilter: 'ClosedAt IS NULL',
            Fields: ['ID', 'Name', 'ClosedAt'],
            MaxRows: 200, // row-cap-ok: bounded per-user active space feed window for home thread
            ResultType: 'simple',
        },
        callerUser
    );
    if (!spacesRes.Success || spacesRes.Results.length === 0) {
        return [];
    }

    const spaceNameById = new Map<string, string>();
    const allowedSpaceIds: string[] = [];
    for (const s of spacesRes.Results) {
        const sid = parseUuid(s.ID);
        if (!sid || excluded.has(sid.toLowerCase())) continue;
        spaceNameById.set(sid.toLowerCase(), s.Name);
        allowedSpaceIds.push(sid);
    }
    if (allowedSpaceIds.length === 0) {
        return [];
    }

    const quotedSpaces = allowedSpaceIds.map((id) => `'${id}'`).join(', ');
    const noticesRes = await rv.RunView<SpaceNoticeEventRow>(
        {
            EntityName: SPACE_NOTICE_EVENTS_ENTITY,
            ExtraFilter: `SpaceID IN (${quotedSpaces}) AND EventTimestamp >= '${sinceIso}'`,
            OrderBy: 'EventTimestamp DESC',
            Fields: ['ID', 'SpaceID', 'ActorUserID', 'EventKind', 'Band', 'Title', 'TargetEntityID', 'TargetRecordID', 'EventTimestamp'],
            MaxRows: maxItems,
            ResultType: 'simple',
        },
        callerUser
    );
    if (!noticesRes.Success || noticesRes.Results.length === 0) {
        return [];
    }

    const items: ObservedWorkSurfaceItem[] = [];
    for (const row of noticesRes.Results) {
        // Do not echo the user's own actions back to their home thread
        if (row.ActorUserID && parseUuid(row.ActorUserID)?.toLowerCase() === callerId.toLowerCase()) {
            continue;
        }
        const sid = parseUuid(row.SpaceID);
        if (!sid) continue;
        const spaceName = spaceNameById.get(sid.toLowerCase()) ?? sid;
        const occurredAt = new Date(row.EventTimestamp);
        const participants: WorkActivityParticipant[] = row.ActorUserID
            ? [{ address: row.ActorUserID, role: 'from' }]
            : [];

        items.push({
            ExternalItemKey: `space-notice:${row.ID}`,
            ExternalThreadKey: `space:${sid}`,
            ChannelOrFolderKey: sid,
            ActivityKind: mapNoticeEventKindToActivityKind(row.EventKind),
            SubjectOrTitle: `[${spaceName}] ${row.Title}`.slice(0, 200),
            Participants: participants,
            OccurredAt: Number.isFinite(occurredAt.getTime()) ? occurredAt : new Date(),
            DeepLinkURL: null,
            SensitivityLabel: null,
            IsPrivate: false,
            IsDirectMessage: false,
            SenderAddress: row.ActorUserID,
            FolderOrLabelKeys: [sid, spaceName, row.Band],
            SnippetForSummary: null,
        });
    }

    return items;
}

/**
 * Builds cross-space context for the Chief of Staff running in a user's private home thread.
 *
 * Strictly executes every query as `callerUser` (zero privilege escalation):
 * - Only open spaces readable by `callerUser` are included.
 * - Only notices and meetings readable by `callerUser` are returned.
 * - Never called inside a shared space chat (where `executeSpaceChatTurn` enforces the
 *   common-audience intersection rule across `viewerBands`).
 */
export async function buildCrossSpaceChiefOfStaffContext(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider,
    callerUser: UserInfo,
    options?: {
        maxSpaces?: number;
        maxNoticesPerSpace?: number;
        includeUpcomingMeetings?: boolean;
    }
): Promise<CrossSpaceChiefOfStaffSummary> {
    const callerId = parseUuid(callerUser?.ID) ?? callerUser.ID;
    const maxSpaces = Math.max(1, Math.min(options?.maxSpaces ?? 25, 100));
    const maxNoticesPerSpace = Math.max(1, Math.min(options?.maxNoticesPerSpace ?? 10, 50));
    const includeMeetings = options?.includeUpcomingMeetings !== false;

    const rv = RunView.FromMetadataProvider(provider);
    const spacesRes = await rv.RunView<SpaceSummaryRow>(
        {
            EntityName: SPACES_ENTITY,
            ExtraFilter: 'ClosedAt IS NULL',
            OrderBy: 'Name ASC',
            Fields: ['ID', 'Name', 'ClosedAt'],
            MaxRows: maxSpaces,
            ResultType: 'simple',
        },
        callerUser
    );
    if (!spacesRes.Success || spacesRes.Results.length === 0) {
        return { callerUserId: callerId, spaces: [] };
    }

    const spaceIds = spacesRes.Results.map((s) => parseUuid(s.ID)).filter((id): id is string => Boolean(id));
    const noticesBySpace = new Map<string, Array<{ id: string; eventKind: string; band: string; title: string; occurredAt: string }>>();

    if (spaceIds.length > 0) {
        const quoted = spaceIds.map((id) => `'${id}'`).join(', ');
        const noticesRes = await rv.RunView<SpaceNoticeEventRow>(
            {
                EntityName: SPACE_NOTICE_EVENTS_ENTITY,
                ExtraFilter: `SpaceID IN (${quoted})`,
                OrderBy: 'EventTimestamp DESC',
                Fields: ['ID', 'SpaceID', 'ActorUserID', 'EventKind', 'Band', 'Title', 'TargetEntityID', 'TargetRecordID', 'EventTimestamp'],
                MaxRows: maxSpaces * maxNoticesPerSpace,
                ResultType: 'simple',
            },
            callerUser
        );
        if (noticesRes.Success) {
            for (const row of noticesRes.Results) {
                const sid = parseUuid(row.SpaceID)?.toLowerCase();
                if (!sid) continue;
                const bucket = noticesBySpace.get(sid) ?? [];
                if (bucket.length < maxNoticesPerSpace) {
                    bucket.push({
                        id: row.ID,
                        eventKind: row.EventKind,
                        band: row.Band,
                        title: row.Title,
                        occurredAt: row.EventTimestamp,
                    });
                    noticesBySpace.set(sid, bucket);
                }
            }
        }
    }

    const out: CrossSpaceChiefOfStaffSummary['spaces'] = [];
    for (const s of spacesRes.Results) {
        const sid = parseUuid(s.ID);
        if (!sid) continue;
        let upcomingMeetings: SpaceMeetingSummary[] = [];
        if (includeMeetings) {
            const loaded = await loadSpaceMeetings(provider, sid, callerUser, { includeDetails: false });
            upcomingMeetings = loaded.upcoming;
        }
        out.push({
            id: sid,
            name: s.Name,
            recentNotices: noticesBySpace.get(sid.toLowerCase()) ?? [],
            upcomingMeetings,
        });
    }

    return {
        callerUserId: callerId,
        spaces: out,
    };
}
