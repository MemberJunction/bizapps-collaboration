import {
    type IMetadataProvider,
    RunView,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import {
    type ChatChannelMemberIdentity,
    SlackSurface,
    TeamsChatSurface,
    type WorkSurfaceOAuthContext,
} from '@memberjunction/ai-agents';
import {
    type Band,
    type MemberSnapshot,
    membershipReaches,
    type RoleFlags,
    type SpaceNode,
} from '@mj-biz-apps/collaboration-core';
import { readEveryRow } from './read-every-row.js';
import { parseUuid } from './uuid.js';

const USERS_ENTITY = 'MJ: Users';
const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_MEMBERS_ENTITY = 'MJ_BizApps_Collaboration: Space Members';
const SPACE_ROLES_ENTITY = 'MJ_BizApps_Collaboration: Space Role Types';

export type BoundChannelProviderKind = 'Slack' | 'Teams';

export interface UnmatchedChannelMember {
    PlatformUserID: string;
    Email: string | null;
    DisplayName: string | null;
    Reason: 'MissingEmail' | 'NoMatchingMJUser' | 'NotASpaceMember';
}

export type BoundChannelAudienceResolution =  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    | {
          status: 'Active';
          spaceId: string;
          providerKind: BoundChannelProviderKind;
          viewerBands: Record<string, Band>;
          matchedUserIds: string[];
          effectiveBand: Band;
      }
    | {
          status: 'Suspended';
          spaceId: string;
          providerKind: BoundChannelProviderKind;
          reason: string;
          unmatchedMembers: UnmatchedChannelMember[];
      };

interface SpaceRow {
    ID: string;
    ParentID: string | null;
    InheritsMembership: boolean;
    OwnerID?: string | null;
    ClosedAt: string | null;
}

interface MemberRow {
    ID: string;
    SpaceID: string;
    UserID: string;
    SpaceRoleTypeID: string;
}

interface RoleRow {
    ID: string;
    Level?: number;
    MaxGrantableLevel?: number;
    CanInvite?: boolean;
    CanPromoteBand?: boolean;
    CanSeeTeamBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
}

function escapeSqlLiteral(value: string): string {
    return value.replace(/'/g, "''");
}

/**
 * Evaluates a Slack or Microsoft Teams channel's member roster bound to a Space under
 * Collaboration D6 & U3:
 *
 * - Every non-bot member in the external channel MUST map (by email) to an active MJ user
 *   AND hold an active seat reaching `spaceId`.
 * - If ANY non-bot member cannot be matched to an MJ user or is not a member of `spaceId`,
 *   or if the space is closed or has zero human channel members, the binding is **suspended
 *   fail-closed** (`status: 'Suspended'`) so the space agent never answers under a service
 *   account or leaks space material to an unmapped outsider.
 * - When active, returns `viewerBands` for every matched channel member so space-chat
 *   retrieval restricts answers strictly to what every person in the channel can read
 *   (`effectiveBand` is `'Shared'` whenever any member lacks `canSeeTeamBand`).
 */
export async function resolveBoundChannelAudience(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider,
    params: {
        spaceId: string;
        providerKind: BoundChannelProviderKind;
        channelMembers: readonly ChatChannelMemberIdentity[];
        contextUser: UserInfo;
    }
): Promise<BoundChannelAudienceResolution> {
    const spaceId = parseUuid(params.spaceId);
    if (!spaceId) {
        return {
            status: 'Suspended',
            spaceId: params.spaceId,
            providerKind: params.providerKind,
            reason: 'Bound channel suspended: invalid spaceId.',
            unmatchedMembers: [],
        };
    }

    const humanMembers = params.channelMembers.filter((m) => !m.IsBot);
    if (humanMembers.length === 0) {
        return {
            status: 'Suspended',
            spaceId,
            providerKind: params.providerKind,
            reason: 'Bound channel suspended: channel member list contains no human participants.',
            unmatchedMembers: [],
        };
    }

    // 1. Verify space inheritance chain and confirm space is open
    const rv = RunView.FromMetadataProvider(provider);
    const spaces: SpaceNode[] = [];
    const chainIds: string[] = [];
    let cursor: string | null = spaceId;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor.toLowerCase())) {
        seen.add(cursor.toLowerCase());
        const res: RunViewResult<SpaceRow> = await rv.RunView<SpaceRow>(
            {
                EntityName: SPACES_ENTITY,
                ExtraFilter: `ID = '${cursor}'`,
                Fields: ['ID', 'ParentID', 'InheritsMembership', 'OwnerID', 'ClosedAt'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            params.contextUser
        );
        const row: SpaceRow | undefined = res.Success ? res.Results[0] : undefined;
        if (!row) {
            return {
                status: 'Suspended',
                spaceId,
                providerKind: params.providerKind,
                reason: `Bound channel suspended: space '${spaceId}' could not be loaded.`,
                unmatchedMembers: [],
            };
        }
        if (cursor.toLowerCase() === spaceId.toLowerCase() && row.ClosedAt) {
            return {
                status: 'Suspended',
                spaceId,
                providerKind: params.providerKind,
                reason: 'Bound channel suspended: the bound space is closed.',
                unmatchedMembers: [],
            };
        }
        const normalizedId: string = parseUuid(row.ID) ?? row.ID;
        const parentId: string | null = row.ParentID ? parseUuid(row.ParentID) : null;
        spaces.push({
            id: normalizedId,
            parentId,
            inheritsMembership: Boolean(row.InheritsMembership),
            ownerId: parseUuid(row.OwnerID) ?? row.OwnerID ?? '',
            agentRetrieval: 'Included',
            allowParentAssignees: true,
            closedAt: row.ClosedAt ? String(row.ClosedAt) : null,
        });
        chainIds.push(normalizedId);
        cursor = row.InheritsMembership ? parentId : null;
    }

    // 2. Match every non-bot channel member's email to an active MJ user
    const emailsToLookup = Array.from(
        new Set(
            humanMembers
                .map((m) => m.Email?.trim().toLowerCase() ?? '')
                .filter((e) => e.length > 0)
        )
    );
    const usersByEmail = new Map<string, string>();
    if (emailsToLookup.length > 0) {
        const quotedEmails = emailsToLookup.map((e) => `'${escapeSqlLiteral(e)}'`).join(', ');
        let userRows: Array<{ ID: string; Email: string | null; IsActive?: boolean }>;
        try {
            userRows = await readEveryRow<{ ID: string; Email: string | null; IsActive?: boolean }>(
                rv,
                {
                    EntityName: USERS_ENTITY,
                    ExtraFilter: `LOWER(Email) IN (${quotedEmails}) AND IsActive = 1`,
                    Fields: ['ID', 'Email', 'IsActive'],
                },
                params.contextUser
            );
        } catch (err) {
            return {
                status: 'Suspended',
                spaceId,
                providerKind: params.providerKind,
                reason: `Bound channel suspended: failed to resolve channel users (${err instanceof Error ? err.message : String(err)}).`,
                unmatchedMembers: [],
            };
        }
        for (const u of userRows) {
            const email = u.Email?.trim().toLowerCase();
            const uid = parseUuid(u.ID);
            if (email && uid) {
                usersByEmail.set(email, uid);
            }
        }
    }

    // 3. Load space seats and roles across the inheritance chain
    const quotedChain = chainIds.map((id) => `'${id}'`).join(', ');
    let memberRows: MemberRow[];
    let roleRows: RoleRow[];
    try {
        memberRows = await readEveryRow<MemberRow>(
            rv,
            {
                EntityName: SPACE_MEMBERS_ENTITY,
                ExtraFilter: `SpaceID IN (${quotedChain}) AND Status = 'Active'`,
                Fields: ['ID', 'SpaceID', 'UserID', 'SpaceRoleTypeID'],
            },
            params.contextUser
        );
        roleRows = await readEveryRow<RoleRow>(
            rv,
            {
                EntityName: SPACE_ROLES_ENTITY,
                ExtraFilter: '',
                Fields: ['ID', 'Level', 'MaxGrantableLevel', 'CanInvite', 'CanPromoteBand', 'CanSeeTeamBand', 'IsOwnerRole', 'CanContribute'],
            },
            params.contextUser
        );
    } catch {
        return {
            status: 'Suspended',
            spaceId,
            providerKind: params.providerKind,
            reason: 'Bound channel suspended: failed to load space roster for audience verification.',
            unmatchedMembers: [],
        };
    }

    const roleMap = new Map<string, RoleFlags>();
    for (const r of roleRows) {
        const rid = (parseUuid(r.ID) ?? r.ID).toLowerCase();
        roleMap.set(rid, {
            level: r.Level ?? 0,
            maxGrantableLevel: r.MaxGrantableLevel ?? 0,
            canInvite: Boolean(r.CanInvite),
            canPromoteBand: Boolean(r.CanPromoteBand),
            canSeeTeamBand: Boolean(r.CanSeeTeamBand),
            isOwnerRole: Boolean(r.IsOwnerRole),
            canContribute: Boolean(r.CanContribute),
        });
    }

    const snapshots: MemberSnapshot[] = [];
    for (const m of memberRows) {
        const uid = parseUuid(m.UserID);
        const sid = parseUuid(m.SpaceID);
        const rid = parseUuid(m.SpaceRoleTypeID)?.toLowerCase();
        const role = rid ? roleMap.get(rid) : undefined;
        if (!uid || !sid || !role) continue;
        snapshots.push({
            userId: uid,
            spaceId: sid,
            status: 'Active',
            band: role.canSeeTeamBand ? 'Team' : 'Shared',
            role,
        });
    }

    // 4. Fail closed if ANY non-bot channel member is unmatched or outside the space
    const unmatched: UnmatchedChannelMember[] = [];
    const viewerBands: Record<string, Band> = {};
    const matchedUserIds: string[] = [];
    let effectiveBand: Band = 'Team';

    for (const member of humanMembers) {
        const email = member.Email?.trim().toLowerCase() ?? '';
        if (!email) {
            unmatched.push({
                PlatformUserID: member.PlatformUserID,
                Email: null,
                DisplayName: member.DisplayName,
                Reason: 'MissingEmail',
            });
            continue;
        }
        const mjUserId = usersByEmail.get(email);
        if (!mjUserId) {
            unmatched.push({
                PlatformUserID: member.PlatformUserID,
                Email: member.Email,
                DisplayName: member.DisplayName,
                Reason: 'NoMatchingMJUser',
            });
            continue;
        }
        const reach = membershipReaches(spaces, snapshots, mjUserId, spaceId);
        if (!reach) {
            unmatched.push({
                PlatformUserID: member.PlatformUserID,
                Email: member.Email,
                DisplayName: member.DisplayName,
                Reason: 'NotASpaceMember',
            });
            continue;
        }
        const band: Band = reach.role.canSeeTeamBand ? 'Team' : 'Shared';
        viewerBands[mjUserId] = band;
        if (!matchedUserIds.includes(mjUserId)) {
            matchedUserIds.push(mjUserId);
        }
        if (band === 'Shared') {
            effectiveBand = 'Shared';
        }
    }

    if (unmatched.length > 0) {
        return {
            status: 'Suspended',
            spaceId,
            providerKind: params.providerKind,
            reason: `Bound ${params.providerKind} channel suspended (Collaboration D6/U3): ${unmatched.length} channel member(s) could not be matched to an active space member.`,
            unmatchedMembers: unmatched,
        };
    }

    return {
        status: 'Active',
        spaceId,
        providerKind: params.providerKind,
        viewerBands,
        matchedUserIds,
        effectiveBand,
    };
}

/**
 * Fetches live channel membership through MJ Core's `SlackSurface` or `TeamsChatSurface`
 * (Wave 10 `@memberjunction/ai-agents`) and evaluates the bound channel's D6/U3 audience.
 */
export async function resolveLiveBoundChannelAudience(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider,
    params: {
        spaceId: string;
        providerKind: BoundChannelProviderKind;
        oauth: WorkSurfaceOAuthContext;
        channelId: string;
        teamId?: string;
        contextUser: UserInfo;
        slackSurface?: SlackSurface;
        teamsSurface?: TeamsChatSurface;
    }
): Promise<BoundChannelAudienceResolution> {
    let members: ChatChannelMemberIdentity[];
    if (params.providerKind === 'Slack') {
        const slack = params.slackSurface ?? new SlackSurface();
        members = await slack.ListChannelMemberIdentities(params.oauth, params.channelId);
    } else {
        if (!params.teamId?.trim()) {
            return {
                status: 'Suspended',
                spaceId: params.spaceId,
                providerKind: 'Teams',
                reason: 'Bound Teams channel suspended: teamId is required.',
                unmatchedMembers: [],
            };
        }
        const teams = params.teamsSurface ?? new TeamsChatSurface();
        members = await teams.ListChannelMemberIdentities(params.oauth, params.teamId, params.channelId);
    }

    return resolveBoundChannelAudience(provider, {
        spaceId: params.spaceId,
        providerKind: params.providerKind,
        channelMembers: members,
        contextUser: params.contextUser,
    });
}
