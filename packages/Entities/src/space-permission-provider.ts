/**
 * Permission domain for a space. Loaded with the entity package, so Explorer
 * and the API both register it. Reads go through the caller's provider.
 * The system user is not used. A space id that is not a UUID never reaches SQL.
 */
import {
    Metadata,
    PermissionProviderBase,
    RunView,
    type IMetadataProvider,
    type NormalizedPermission,
    type PermissionAction,
    type PermissionCheckResult,
    type UserInfo,
} from '@memberjunction/core';
import { NormalizeUUID, RegisterClass } from '@memberjunction/global';
import { resourcesFromRoster, rosterActions, type MemberSnapshot, type RoleFlags, type RosterAction, type SpaceNode } from '@mj-biz-apps/collaboration-core';

const SPACES = 'MJ_BizApps_Collaboration: Spaces';
const MEMBERS = 'MJ_BizApps_Collaboration: Space Members';
const ROLES = 'MJ_BizApps_Collaboration: Space Role Types';
const DOMAIN = 'Collaboration Spaces';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 100000;

@RegisterClass(PermissionProviderBase, 'CollaborationSpacePermissionProvider')
export class CollaborationSpacePermissionProvider extends PermissionProviderBase {
    readonly DomainName = DOMAIN;
    readonly Description = 'Who reaches a Collaboration space, read from the roster.';
    readonly SupportedGranteeTypes = ['User' as const];
    readonly SupportedActions: PermissionAction[] = ['Read', 'Update', 'Share'];
    readonly SupportsDeny = false;

    override GetResourceTypes(): string[] {
        return ['Space'];
    }

    async CheckPermission(user: UserInfo, resourceType: string, resourceId: string | null, action: PermissionAction, provider?: IMetadataProvider): Promise<PermissionCheckResult> {
        if (resourceType && resourceType !== 'Space') {
            return { Allowed: false, DomainName: DOMAIN, Reason: 'This domain only answers for a space.' };
        }
        const spaceId = asUuid(resourceId);
        if (!spaceId) return { Allowed: false, DomainName: DOMAIN, Reason: 'Name a real space id.' };
        const actions = await actionsFor(user, spaceId, provider);
        const allowed = actions.includes(action as RosterAction);
        return { Allowed: allowed, DomainName: DOMAIN, Reason: allowed ? `The roster grants ${action}.` : `The roster does not grant ${action}.` };
    }

    async GetEffectivePermissions(user: UserInfo, resourceType: string, resourceId: string, provider?: IMetadataProvider): Promise<NormalizedPermission[]> {
        if (resourceType && resourceType !== 'Space') return [];
        const spaceId = asUuid(resourceId);
        if (!spaceId) return [];
        const actions = await actionsFor(user, spaceId, provider);
        if (!actions.length) return [];
        return [this.permission(spaceId, user.ID, user.Name, actions)];
    }

    async GetUserResources(user: UserInfo, resourceType?: string, provider?: IMetadataProvider): Promise<NormalizedPermission[]> {
        if (resourceType && resourceType !== 'Space') return [];
        const userId = asUuid(user.ID);
        if (!userId) return [];
        const view = viewFor(provider);
        const [spaces, members] = await view.RunViews([
            {
                EntityName: SPACES,
                ExtraFilter: 'ID IS NOT NULL',
                Fields: ['ID', 'ParentID', 'OrganizationID', 'InheritsMembership', 'OwnerID', 'AgentRetrieval'],
                ResultType: 'simple',
                MaxRows: PAGE,
            },
            {
                EntityName: MEMBERS,
                ExtraFilter: `UserID = '${userId}' AND Status = 'Active'`,
                Fields: ['SpaceID', 'UserID', 'Status', 'Band', 'SpaceRoleTypeID'],
                ResultType: 'simple',
                MaxRows: PAGE,
            },
        ], user);
        const spaceRows = (spaces?.Results ?? []) as Array<{ ID: string; ParentID: string | null; OrganizationID: string | null; InheritsMembership: boolean; OwnerID: string; AgentRetrieval: SpaceNode['agentRetrieval'] }>;
        const memberRows = (members?.Results ?? []) as Array<{ SpaceID: string; UserID: string; Status: MemberSnapshot['status']; Band: MemberSnapshot['band']; SpaceRoleTypeID: string }>;
        if (!spaces?.Success || spaceRows.length >= PAGE) return [];
        if (!members?.Success || memberRows.length >= PAGE) return [];
        const flags = await roleFlags(view, user, memberRows.map((row) => row.SpaceRoleTypeID));
        if (!flags) return [];
        const empty = blankRole();
        const graph = {
            spaces: spaceRows.map((row) => ({
                id: row.ID,
                parentId: row.ParentID,
                inheritsMembership: !!row.InheritsMembership,
                ownerId: row.OwnerID,
                agentRetrieval: row.AgentRetrieval,
                organizationId: row.OrganizationID ?? null,
            })),
            memberships: memberRows.map((row) => ({
                spaceId: row.SpaceID,
                userId: row.UserID,
                status: row.Status,
                band: row.Band,
                role: flags.get(row.SpaceRoleTypeID.toLowerCase()) ?? empty,
            })),
        };
        return resourcesFromRoster({ callerUserId: user.ID, spaces: graph.spaces, memberships: graph.memberships })
            .map((row) => this.permission(row.spaceId, user.ID, user.Name, row.actions));
    }

    async GetResourcePermissions(resourceType: string, resourceId: string, provider?: IMetadataProvider): Promise<NormalizedPermission[]> {
        if (resourceType && resourceType !== 'Space') return [];
        const spaceId = asUuid(resourceId);
        const caller = provider?.CurrentUser ?? new Metadata().CurrentUser;
        if (!spaceId || !caller) return [];
        const graph = await rosterGraph(caller, spaceId, provider);
        const people = new Map<string, string>();
        for (const member of graph.memberships) people.set(member.userId.toLowerCase(), member.userId);
        const results: NormalizedPermission[] = [];
        for (const userId of people.values()) {
            const actions = rosterActions({ callerUserId: userId, spaceId, spaces: graph.spaces, memberships: graph.memberships });
            if (!actions.length) continue;
            results.push(this.permission(spaceId, userId, undefined, actions));
        }
        return results;
    }

    private permission(resourceId: string, userId: string, name: string | undefined, actions: RosterAction[]): NormalizedPermission {
        return this.buildNormalizedPermission({
            resourceType: 'Space',
            resourceId,
            granteeType: 'User',
            granteeId: userId,
            granteeName: name,
            actions,
        });
    }
}

function asUuid(value: string | null | undefined): string | null {
    const normalized = NormalizeUUID(value);
    return normalized && UUID.test(normalized) ? normalized : null;
}

function blankRole(): RoleFlags {
    return { level: 0, maxGrantableLevel: 0, canInvite: false, canPromoteBand: false, canSeeTeamBand: false, isOwnerRole: false, canContribute: false };
}

async function roleFlags(view: RunView, user: UserInfo, roleIds: string[]): Promise<Map<string, RoleFlags> | null> {
    const wanted = [...new Set(roleIds.map((id) => asUuid(id)).filter((id): id is string => !!id))];
    const roles = await view.RunView<{ ID: string; Level: number; MaxGrantableLevel: number; CanInvite: boolean; CanPromoteBand: boolean; CanSeeTeamBand: boolean; IsOwnerRole: boolean; CanContribute: boolean }>({
        EntityName: ROLES,
        ExtraFilter: wanted.length ? `ID IN (${wanted.map((id) => `'${id}'`).join(',')})` : '1 = 0',
        Fields: ['ID', 'Level', 'MaxGrantableLevel', 'CanInvite', 'CanPromoteBand', 'CanSeeTeamBand', 'IsOwnerRole', 'CanContribute'],
        ResultType: 'simple',
        MaxRows: 50,
    }, user);
    if (!roles.Success) return null;
    const flags = new Map<string, RoleFlags>();
    for (const role of roles.Results ?? []) {
        flags.set(role.ID.toLowerCase(), {
            level: Number(role.Level),
            maxGrantableLevel: Number(role.MaxGrantableLevel),
            canInvite: !!role.CanInvite,
            canPromoteBand: !!role.CanPromoteBand,
            canSeeTeamBand: !!role.CanSeeTeamBand,
            isOwnerRole: !!role.IsOwnerRole,
            canContribute: !!role.CanContribute,
        });
    }
    return flags;
}

function viewFor(provider?: IMetadataProvider): RunView {
    return provider ? RunView.FromMetadataProvider(provider) : new RunView();
}

async function actionsFor(user: UserInfo, spaceId: string, provider?: IMetadataProvider): Promise<RosterAction[]> {
    const graph = await rosterGraph(user, spaceId, provider);
    return rosterActions({ callerUserId: user.ID, spaceId, spaces: graph.spaces, memberships: graph.memberships });
}

async function rosterGraph(user: UserInfo, spaceId: string, provider?: IMetadataProvider): Promise<{ spaces: SpaceNode[]; memberships: MemberSnapshot[] }> {
    const view = viewFor(provider);
    const spaces: SpaceNode[] = [];
    const spaceIds: string[] = [];
    let current: string | null = spaceId;
    const seen = new Set<string>();
    while (current && !seen.has(current.toLowerCase())) {
        const id = asUuid(current);
        if (!id) break;
        seen.add(id.toLowerCase());
        const rows = await view.RunView<{ ID: string; ParentID: string | null; OrganizationID: string | null; InheritsMembership: boolean; OwnerID: string; AgentRetrieval: SpaceNode['agentRetrieval'] }>({
            EntityName: SPACES,
            ExtraFilter: `ID = '${id}'`,
            Fields: ['ID', 'ParentID', 'OrganizationID', 'InheritsMembership', 'OwnerID', 'AgentRetrieval'],
            MaxRows: 1,
            ResultType: 'simple',
        }, user);
        const row = rows.Results?.[0];
        if (!rows.Success || !row) break;
        spaces.push({
            id: row.ID,
            parentId: row.ParentID,
            inheritsMembership: !!row.InheritsMembership,
            ownerId: row.OwnerID,
            agentRetrieval: row.AgentRetrieval,
            organizationId: row.OrganizationID ?? null,
        });
        spaceIds.push(row.ID);
        current = row.ParentID;
    }
    if (!spaceIds.length) return { spaces, memberships: [] };
    const members = await view.RunView<{ SpaceID: string; UserID: string; Status: MemberSnapshot['status']; Band: MemberSnapshot['band']; SpaceRoleTypeID: string }>({
        EntityName: MEMBERS,
        ExtraFilter: `SpaceID IN (${spaceIds.map((id) => `'${asUuid(id)}'`).join(',')}) AND Status = 'Active'`,
        Fields: ['SpaceID', 'UserID', 'Status', 'Band', 'SpaceRoleTypeID'],
        ResultType: 'simple',
        MaxRows: PAGE,
    }, user);
    if (!members.Success || (members.Results?.length ?? 0) >= PAGE) return { spaces, memberships: [] };
    const flags = await roleFlags(view, user, (members.Results ?? []).map((member) => member.SpaceRoleTypeID));
    if (!flags) return { spaces, memberships: [] };
    const empty = blankRole();
    const memberships = (members.Results ?? []).map((member) => ({
        spaceId: member.SpaceID,
        userId: member.UserID,
        status: member.Status,
        band: member.Band,
        role: flags.get(member.SpaceRoleTypeID.toLowerCase()) ?? empty,
    }));
    return { spaces, memberships };
}

export function LoadCollaborationPermissionProvider(): void {
    void CollaborationSpacePermissionProvider;
}
