/**
 * Collaboration rules. Pure. The server, the workspace, and the SQL function
 * `fnCollaborationAccess` all follow this file. A change here is a change to
 * the security model, so the tests in rules.test.ts move with it.
 *
 * The caller's own access is the ceiling. Nothing in this module grants a
 * read the caller did not already have. It only narrows.
 */

export type Band = 'Team' | 'Shared';
export type MemberStatus = 'Invited' | 'Active' | 'Removed';
import { effectiveStatusReach, type SpaceStatusReach } from './statuses.ts';

export type AgentRetrieval = 'Included' | 'ExcludedFromParentScope' | 'ExcludedEntirely';
export type InviteApproval = 'Approve' | 'AutoApprove';

export interface RoleFlags {
    level: number;
    maxGrantableLevel: number;
    canInvite: boolean;
    canPromoteBand: boolean;
    canSeeTeamBand: boolean;
    isOwnerRole: boolean;
    /** May place and move items. Guest is false. Client members are true without the team band. */
    canContribute: boolean;
    /** Authorized signatory right to approve governed operational flows routed to Shared/Tiered bands. */
    canApproveGovernedFlows?: boolean;
    /** Authorized signatory right to modify per-flow governance gates or autonomy presets. */
    canManageGovernanceGates?: boolean;
}

export interface MemberSnapshot {
    spaceId: string;
    userId: string;
    status: MemberStatus;
    band: Band;
    role: RoleFlags;
}

export type AssistantIndexingPolicy = 'Included' | 'Self Only' | 'Excluded';

export function normalizeAssistantIndexingPolicy(raw: string | null | undefined): AssistantIndexingPolicy {
    if (typeof raw !== 'string') {
        return 'Included';
    }
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'off' || normalized === 'excluded') return 'Excluded';
    if (normalized === 'self' || normalized === 'self only') return 'Self Only';
    return 'Included';
}

export interface SpaceNode {
    id: string;
    parentId: string | null;
    inheritsMembership: boolean;
    ownerId: string;
    agentRetrieval: AgentRetrieval;
    assistantIndexingPolicy?: AssistantIndexingPolicy | 'in' | 'self' | 'off' | null;
    allowParentAssignees?: boolean;
    /** When the space entered a terminal status; null while it has not. */
    closedAt?: string | Date | null;
    /** The space's effective status (stage 1): the attributes its status row allows, or the ones the server derived for a space that names none. Absent means derived from `closedAt` alone, as `effectiveStatusReach` does. */
    status?: SpaceStatusReach | null;
    /**
     * The organization the space belongs to (`Space.OrganizationID`, a `MJ_BizApps_Common: Organizations` row), or null for a space
     * that names none. A space's tree is one organization: a seat never reaches across a change of organization, the way it never
     * reaches past a sealed space. The server enforces this; the database's Membership closure does not read the organization
     * (V202612161700's header). Absent reads as null.
     */
    organizationId?: string | null;
}

export interface InviteRefusal {
    ok: false;
    /** Stable code. The sentence in `message` is what a person reads. */
    code:
        | 'not-signed-in'
        | 'unknown-space'
        | 'not-a-member'
        | 'not-authorized'
        | 'cannot-invite'
        | 'above-ceiling'
        | 'sealed'
        | 'member-cap'
        | 'owner-seed'
        | 'organization-boundary';
    message: string;
}

export type InviteDecision =
    | { ok: true; status: 'Invited' | 'Active' }
    | InviteRefusal;

const ACTIVE = 'Active';

export function idKey(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase();
}

function byId(spaces: readonly SpaceNode[]): Map<string, SpaceNode> {
    return new Map(spaces.map((space) => [idKey(space.id), space]));
}

/** Whether two spaces belong to the same organization. Two spaces that name none are the same; one that names none and one that names one are not. */
export function sameOrganization(a: string | null | undefined, b: string | null | undefined): boolean {
    return idKey(a) === idKey(b);
}

/**
 * The organization a new space takes: the one it asks for, else its parent's. A sub-space that names none is stamped with its
 * parent's, so a host that opens a sub-space never has to repeat it. A root takes only what it asks for.
 */
export function organizationForNewSpace(input: { requested: string | null | undefined; parentOrganizationId: string | null | undefined }): string | null {
    const requested = idKey(input.requested) ? input.requested ?? null : null;
    if (requested) return requested;
    return idKey(input.parentOrganizationId) ? input.parentOrganizationId ?? null : null;
}

/** The organizations a space write touches: what the save holds, what the row held before it, and the destination parent's. */
export interface SpaceOrganizationChange {
    /** `OrganizationID` as the save will write it, after `organizationForNewSpace` stamped a new sub-space. */
    next: string | null;
    /** `OrganizationID` as the saved row holds it. Null on a create. */
    previous: string | null;
    /** The destination parent's `OrganizationID`: the parent of a new sub-space, or the parent a move goes to. Null for a root or a move to the top. */
    parent: string | null;
}

/**
 * The organization boundary on a space write. A space's tree is one organization, so:
 * - a sub-space, created or moved in, belongs to its parent's organization;
 * - a saved space keeps the organization it was created with. Changing it would carry its sub-spaces, seats and material across
 *   the boundary with it, so it is refused; a host that re-homes a space opens a new one.
 * A root is created in whatever organization it names, or none. Null when the write keeps the boundary.
 */
export function organizationBoundaryRefusal(input: {
    kind: SpaceWriteKind;
    toRoot?: boolean;
    organization: SpaceOrganizationChange;
}): InviteRefusal | null {
    const { kind, organization } = input;
    if ((kind === 'edit' || kind === 'move') && !sameOrganization(organization.previous, organization.next)) {
        return { ok: false, code: 'organization-boundary', message: "Space change refused: a space's organization is set when it is created and does not change." };
    }
    const joinsParent = kind === 'create-child' || (kind === 'move' && !input.toRoot);
    if (joinsParent && !sameOrganization(organization.next, organization.parent)) {
        return { ok: false, code: 'organization-boundary', message: "Space change refused: a sub-space belongs to its parent's organization." };
    }
    return null;
}

/** What a space's effective status allows: its status row when it names one, else what the server derives from `closedAt`. */
export function spaceReach(space: Pick<SpaceNode, 'closedAt' | 'status'>): SpaceStatusReach {
    return effectiveStatusReach(space.status, space.closedAt);
}

/** Whether members reach the space at all: its effective status is Visible. Owners and staff read a hidden space through the row filter's own clause, not this. */
export function spaceIsVisible(space: Pick<SpaceNode, 'closedAt' | 'status'>): boolean {
    return spaceReach(space).Visible;
}

/** Whether the space takes no writes (posts, uploads, assignments, edits): its effective status is ReadOnly. */
export function spaceIsReadOnly(space: Pick<SpaceNode, 'closedAt' | 'status'>): boolean {
    return spaceReach(space).ReadOnly;
}

/** Whether an agent may quote the space's material: its effective status allows agent retrieval. */
export function spaceAllowsAgentRetrieval(space: Pick<SpaceNode, 'closedAt' | 'status'>): boolean {
    return spaceReach(space).AgentRetrieval;
}

/**
 * The membership that governs `targetId` for this person.
 *
 * A direct row on the target wins. Otherwise walk to the parent, and only
 * when this space inherits. A space with `inheritsMembership` false is sealed:
 * a parent member does not reach it. The first membership found on that walk
 * is the one whose role flags apply.
 *
 * Statuses (stage 1):
 * - A target, or an ancestor on the walk, whose effective status is not Visible reaches no one: null.
 * - A target or an ancestor on the walk whose effective status is ReadOnly strips canInvite and canContribute from the seat.
 * - `ignoreStatusFilter` (a status change by an owner) skips both, so an owner's seat is found on a hidden or read-only space.
 */
export function membershipReaches(
    spaces: readonly SpaceNode[],
    memberships: readonly MemberSnapshot[],
    userId: string,
    targetId: string,
    _now: Date = new Date(),
    ignoreStatusFilter: boolean = false,
): MemberSnapshot | null {
    const index = byId(spaces);
    const active = memberships.filter((member) => idKey(member.userId) === idKey(userId) && member.status === ACTIVE);
    const target = index.get(idKey(targetId));
    if (!target) {
        return null;
    }

    let current: SpaceNode | undefined = target;
    const seen = new Set<string>();
    let readOnlyOnPath = false;
    while (current && !seen.has(idKey(current.id))) {
        seen.add(idKey(current.id));
        const reach = spaceReach(current);
        if (!ignoreStatusFilter && !reach.Visible) {
            return null;
        }
        if (reach.ReadOnly) {
            readOnlyOnPath = true;
        }
        const direct = active.find((member) => idKey(member.spaceId) === idKey(current!.id));
        if (direct) {
            if (readOnlyOnPath && !ignoreStatusFilter) {
                return {
                    ...direct,
                    role: {
                        ...direct.role,
                        canInvite: false,
                        canContribute: false,
                    },
                };
            }
            return direct;
        }
        if (!current.inheritsMembership || !current.parentId) {
            return null;
        }
        const parent = index.get(idKey(current.parentId));
        // A parent of another organization is a boundary, as a sealed space is: its seats do not reach down across it
        if (parent && !sameOrganization(current.organizationId, parent.organizationId)) {
            return null;
        }
        current = parent;
    }
    return null;
}

export interface RosterGroup {
    /** The space these people are seated on. The first group is the target. */
    spaceId: string;
    members: MemberSnapshot[];
}

export type RosterStop = 'root' | 'sealed' | 'unloaded-parent' | 'closed' | 'organization';

export interface RosterWalk {
    groups: RosterGroup[];
    /** Why the walk ended. `unloaded-parent` means the next parent was not in `spaces`. */
    stop: RosterStop;
}

/**
 * Everyone who reaches `targetId`, grouped by the space they sit on.
 * Each person is listed once, under their nearest active seat. That is the
 * seat `membershipReaches` returns for a space that is open; for a hidden target `membershipReaches` gives no one, while this
 * still lists the target's own seats. The walk stops at a root, at a sealed space, at a parent whose status hides it (as
 * `membershipReaches` stops there; the stop is still called `closed`), or at a parent the caller did not load.
 */
export function rosterBySeat(
    spaces: readonly SpaceNode[],
    memberships: readonly MemberSnapshot[],
    targetId: string,
    _now: Date = new Date(),
): RosterWalk {
    const index = byId(spaces);
    const groups: RosterGroup[] = [];
    const listed = new Set<string>();
    let current = index.get(idKey(targetId));
    const seen = new Set<string>();
    if (!current) {
        return { groups, stop: 'unloaded-parent' };
    }
    let stop: RosterStop = 'root';
    while (current && !seen.has(idKey(current.id))) {
        seen.add(idKey(current.id));
        const seated = memberships.filter((member) => {
            if (idKey(member.spaceId) !== idKey(current!.id) || member.status !== ACTIVE) return false;
            const key = idKey(member.userId);
            if (listed.has(key)) return false;
            listed.add(key);
            return true;
        });
        if (seated.length) {
            groups.push({ spaceId: current.id, members: seated });
        }
        if (!current.inheritsMembership) {
            stop = 'sealed';
            break;
        }
        if (!current.parentId) {
            stop = 'root';
            break;
        }
        const parent = index.get(idKey(current.parentId));
        if (!parent) {
            stop = 'unloaded-parent';
            break;
        }
        // A parent whose status hides it doesn't reach this space, and neither does anything above it
        if (!spaceIsVisible(parent)) {
            stop = 'closed';
            break;
        }
        // Nor does a parent of another organization, as `membershipReaches` stops there
        if (!sameOrganization(current.organizationId, parent.organizationId)) {
            stop = 'organization';
            break;
        }
        current = parent;
    }
    return { groups, stop };
}

/** Every space this person's active memberships reach, including sealed stops. */
export function visibleSpaces(
    spaces: readonly SpaceNode[],
    memberships: readonly MemberSnapshot[],
    userId: string,
): SpaceNode[] {
    return spaces.filter((space) => membershipReaches(spaces, memberships, userId, space.id) !== null);
}

/**
 * The spaces whose seats decide who reaches `targetId`, and what each of those people reaches below it: the target, each
 * ancestor on the walk `membershipReaches` makes from it (up while the space it is leaving inherits membership), and every
 * descendant of the target. A seat on any other space changes neither answer, so a caller that needs both loads the seats of
 * these spaces and no others. Empty when the target is not among `spaces`.
 */
export function seatSpacesForSubtree(spaces: readonly SpaceNode[], targetId: string): string[] {
    const index = byId(spaces);
    const target = index.get(idKey(targetId));
    if (!target) return [];
    const ids: string[] = [];
    const taken = new Set<string>();
    let current: SpaceNode | undefined = target;
    while (current && !taken.has(idKey(current.id))) {
        taken.add(idKey(current.id));
        ids.push(current.id);
        const parent: SpaceNode | undefined = current.inheritsMembership && current.parentId ? index.get(idKey(current.parentId)) : undefined;
        current = parent && sameOrganization(current.organizationId, parent.organizationId) ? parent : undefined;
    }
    const children = new Map<string, SpaceNode[]>();
    for (const space of spaces) {
        if (!space.parentId) continue;
        const siblings = children.get(idKey(space.parentId)) ?? [];
        siblings.push(space);
        children.set(idKey(space.parentId), siblings);
    }
    const queue: SpaceNode[] = [...(children.get(idKey(target.id)) ?? [])];
    for (let next = queue.shift(); next; next = queue.shift()) {
        if (taken.has(idKey(next.id))) continue;
        // A sub-space of another organization is reached by none of these seats, so its subtree decides nothing here
        const above = next.parentId ? index.get(idKey(next.parentId)) : undefined;
        if (above && !sameOrganization(next.organizationId, above.organizationId)) continue;
        taken.add(idKey(next.id));
        ids.push(next.id);
        queue.push(...(children.get(idKey(next.id)) ?? []));
    }
    return ids;
}

/** A person may set their own roster row to Removed. They may not change anything else that way. */
export function isSelfRemoval(input: { callerUserId: string | null; inviteeUserId: string; nextStatus: MemberStatus }): boolean {
    return idKey(input.callerUserId) !== '' && idKey(input.callerUserId) === idKey(input.inviteeUserId) && input.nextStatus === 'Removed';
}

/** The last Active owner cannot leave. After that, nobody can manage the space. */
export function leavingWouldStrand(input: { isOwner: boolean; activeOwners: number }): boolean {
    return input.isOwner && input.activeOwners <= 1;
}

/**
 * True when this save takes the last Active owner out of ownership,
 * whether by status, by role, or by both at once.
 */
/**
 * Build the last-owner check from the row being saved, not from the person editing.
 * The saved status and saved owner flag are the database values. The next values are the save.
 */
export function strandFromSavedRow(input: {
    savedStatus: MemberStatus;
    savedIsOwner: boolean;
    nextStatus: MemberStatus;
    nextIsOwner: boolean;
    activeOwners: number;
}): { currentlyActiveOwner: boolean; nextIsActive: boolean; nextIsOwner: boolean; activeOwners: number } {
    return {
        currentlyActiveOwner: input.savedStatus === 'Active' && input.savedIsOwner,
        nextIsActive: input.nextStatus === 'Active',
        nextIsOwner: input.nextIsOwner,
        activeOwners: input.activeOwners,
    };
}

export function wouldStrandLastOwner(input: {
    currentlyActiveOwner: boolean;
    nextIsActive: boolean;
    nextIsOwner: boolean;
    activeOwners: number;
}): boolean {
    if (!input.currentlyActiveOwner) {
        return false;
    }
    const staysOwner = input.nextIsActive && input.nextIsOwner;
    return !staysOwner && input.activeOwners <= 1;
}

/** True when setting `parentId` on `spaceId` would put the space inside its own subtree. */
export function parentCreatesCycle(spaces: readonly SpaceNode[], spaceId: string, parentId: string | null): boolean {
    if (!parentId) {
        return false;
    }
    if (idKey(parentId) === idKey(spaceId)) {
        return true;
    }
    const index = byId(spaces);
    let current = index.get(idKey(parentId));
    const seen = new Set<string>();
    while (current && !seen.has(idKey(current.id))) {
        if (idKey(current.id) === idKey(spaceId)) {
            return true;
        }
        seen.add(idKey(current.id));
        current = current.parentId ? index.get(idKey(current.parentId)) : undefined;
    }
    return false;
}

export type SpaceWriteKind = 'create-root' | 'create-child' | 'edit' | 'move';

/** Which chains a space write loads. `here` is the space as it stands. `destination` is the new parent. */
export function chainsForSpaceWrite(kind: SpaceWriteKind, toRoot = false): { here: boolean; destination: boolean } {
    if (kind === 'create-root') return { here: false, destination: false };
    if (kind === 'create-child') return { here: false, destination: true };
    if (kind === 'edit') return { here: true, destination: false };
    return { here: true, destination: !toRoot };
}

/**
 * Which space the write is authorized against. Creating a child is authorized
 * on the parent, because the new row has no roster yet. A move checks the
 * space as it is now and the destination parent separately.
 */
export function planSpaceWrite(input: {
    isNew: boolean;
    previousParentId: string | null;
    nextParentId: string | null;
}): SpaceWriteKind {
    if (input.isNew) {
        return input.nextParentId ? 'create-child' : 'create-root';
    }
    if (idKey(input.previousParentId) !== idKey(input.nextParentId)) {
        return 'move';
    }
    return 'edit';
}

/**
 * Create a child: owner of the parent. Create a root: someone who may administer spaces, and the caller is
 * the owner they are about to be. Edit or move: owner of the space as it stands.
 * A move also requires owner of the destination parent. Participants do not create roots.
 */
export function authorizeSpaceWrite(input: {
    kind: SpaceWriteKind;
    callerUserId: string | null;
    callerMayAdminister: boolean;
    nextOwnerId: string;
    /** True when a move clears ParentID. Only someone who may administer spaces may do that. */
    toRoot?: boolean;
    /** Reaching membership on the space being edited, before the move. Null on create. */
    here: MemberSnapshot | null;
    /** Reaching membership on the destination parent. */
    onParent: MemberSnapshot | null;
    /** The organizations the write touches. When given, the organization boundary is judged after the caller's rights pass. */
    organization?: SpaceOrganizationChange;
}): InviteRefusal | { ok: true } {
    const rights = authorizeSpaceWriteRights(input);
    if (!rights.ok || !input.organization) {
        return rights;
    }
    return organizationBoundaryRefusal({ kind: input.kind, toRoot: input.toRoot, organization: input.organization }) ?? rights;
}

function authorizeSpaceWriteRights(input: {
    kind: SpaceWriteKind;
    callerUserId: string | null;
    callerMayAdminister: boolean;
    nextOwnerId: string;
    toRoot?: boolean;
    here: MemberSnapshot | null;
    onParent: MemberSnapshot | null;
}): InviteRefusal | { ok: true } {
    if (!input.callerUserId) {
        return { ok: false, code: 'not-signed-in', message: 'Space change refused: there is no signed-in user.' };
    }
    if (input.kind === 'create-root') {
        if (!input.callerMayAdminister || idKey(input.nextOwnerId) !== idKey(input.callerUserId)) {
            return { ok: false, code: 'not-authorized', message: 'Space change refused: only someone with the Administer Spaces authorization may create a root, and they must own it.' };
        }
        return { ok: true };
    }
    if (input.kind === 'create-child') {
        if (!input.onParent?.role.isOwnerRole) {
            return { ok: false, code: 'not-a-member', message: 'Space change refused: only an owner of the parent may create a space under it.' };
        }
        return { ok: true };
    }
    if (!input.here?.role.isOwnerRole) {
        return { ok: false, code: 'cannot-invite', message: 'Space change refused: only an owner of this space may change it.' };
    }
    if (input.kind === 'move' && input.toRoot) {
        if (!input.callerMayAdminister) {
            return { ok: false, code: 'not-authorized', message: 'Space change refused: only someone with the Administer Spaces authorization may move a space to the top level.' };
        }
        return { ok: true };
    }
    if (input.kind === 'move' && !input.onParent?.role.isOwnerRole) {
        return { ok: false, code: 'not-a-member', message: 'Space change refused: only an owner of the destination parent may move a space there.' };
    }
    return { ok: true };
}

/**
 * Filing a task as the root item of a space. The same rules as a new file:
 * the caller must be able to add material, and a caller who cannot see Team
 * lands the item on Shared.
 */
export function mayFileRootTask(input: {
    callerUserId: string | null;
    spaceId: string;
    requestedBand: Band;
    now: Date;
    spaces: readonly SpaceNode[];
    memberships: readonly MemberSnapshot[];
}): PromotionDecision | InviteRefusal {
    return authorizeItemWrite({
        callerUserId: input.callerUserId,
        previousSpaceId: null,
        nextSpaceId: input.spaceId,
        previousBand: null,
        nextBand: input.requestedBand,
        now: input.now,
        spaces: input.spaces,
        memberships: input.memberships,
    });
}

/**
 * Authorize task assignment to a member whose seat is known.
 *
 * When the filed task's space has `allowParentAssignees` off and the caller is
 * unable to administer spaces, participants may only assign people seated in their space or below.
 * An ancestor seat reaches the space through inheritance, but the switch
 * restricts assignment to local seats.
 * A Team task can never be given to someone who cannot see Team.
 */
export function authorizeTaskAssignment(input: {
    callerMayAdminister: boolean;
    taskSpaceId: string;
    assigneeSeatSpaceId: string;
    allowParentAssignees: boolean;
    taskBand: Band;
    assigneeRole: RoleFlags;
}): { ok: true } | { ok: false; message: string } {
    if (input.taskBand === 'Team' && !input.assigneeRole.canSeeTeamBand) {
        return { ok: false, message: 'Assignment refused: a Team task cannot be given to someone who cannot see Team.' };
    }
    const isAncestorSeat = idKey(input.assigneeSeatSpaceId) !== idKey(input.taskSpaceId);
    if (isAncestorSeat && !input.allowParentAssignees && !input.callerMayAdminister) {
        return { ok: false, message: 'Assignment refused: participants may not assign people seated above this space.' };
    }
    return { ok: true };
}

/**
 * Placing, moving, or demoting an item. The caller must reach every space
 * involved. Leaving the shared band, or entering it, requires CanPromoteBand.
 * A shared item that stays shared does not rewrite the promotion stamp.
 */
export function authorizeItemWrite(input: {
    callerUserId: string | null;
    previousSpaceId: string | null;
    nextSpaceId: string;
    previousBand: Band | null;
    nextBand: Band;
    now: Date;
    spaces: readonly SpaceNode[];
    memberships: readonly MemberSnapshot[];
}): PromotionDecision | InviteRefusal {
    if (!input.callerUserId) {
        return { ok: false, code: 'not-signed-in', message: 'Item change refused: there is no signed-in user.' };
    }
    const next = membershipReaches(input.spaces, input.memberships, input.callerUserId, input.nextSpaceId);
    if (!next) {
        return { ok: false, code: 'not-a-member', message: 'Item change refused: the signer does not reach this space.' };
    }
    if (!next.role.canContribute) {
        return { ok: false, code: 'cannot-invite', message: 'Item change refused: this role cannot add or move material.' };
    }
    // A new item from someone who cannot see Team lands in Shared, whichever band was asked for.
    // It is stamped as them. The material is already theirs.
    if (!next.role.canSeeTeamBand && !input.previousSpaceId) {
        return { ok: true, band: 'Shared', promotedAt: input.now, promotedByUserId: input.callerUserId, rewriteStamp: true };
    }
    const crossesSpace = !!input.previousSpaceId && idKey(input.previousSpaceId) !== idKey(input.nextSpaceId);
    if (crossesSpace && input.previousSpaceId) {
        const previous = membershipReaches(input.spaces, input.memberships, input.callerUserId, input.previousSpaceId);
        if (!previous) {
            return { ok: false, code: 'not-a-member', message: 'Item change refused: the signer does not reach the space this item is leaving.' };
        }
        // Material stays inside its organization: a move to another organization's space would hand it to that organization's people
        const index = byId(input.spaces);
        const leaving = index.get(idKey(input.previousSpaceId));
        const entering = index.get(idKey(input.nextSpaceId));
        if (!leaving || !entering || !sameOrganization(leaving.organizationId, entering.organizationId)) {
            return { ok: false, code: 'organization-boundary', message: "Item change refused: an item cannot move to a space of another organization." };
        }
    }
    const sharedMove = crossesSpace && input.previousBand === 'Shared' && input.nextBand === 'Shared';
    if (sharedMove && !next.role.canPromoteBand) {
        return { ok: false, code: 'cannot-invite', message: 'Item change refused: moving shared material to another space requires promote rights there.' };
    }
    const enteringShared = input.nextBand === 'Shared' && input.previousBand !== 'Shared';
    const leavingShared = input.previousBand === 'Shared' && input.nextBand === 'Team';
    if ((enteringShared || leavingShared) && !next.role.canPromoteBand) {
        return { ok: false, code: 'cannot-invite', message: 'Item change refused: this role cannot change the band.' };
    }
    if (input.nextBand === 'Team') {
        return { ok: true, band: 'Team', promotedAt: null, promotedByUserId: null, rewriteStamp: true };
    }
    if (enteringShared || sharedMove) {
        return { ok: true, band: 'Shared', promotedAt: input.now, promotedByUserId: input.callerUserId, rewriteStamp: true };
    }
    return { ok: true, band: 'Shared', promotedAt: null, promotedByUserId: null, rewriteStamp: false };
}

/**
 * Who may be handed the raw sign-in link. An email channel delivers it to the
 * address instead. Otherwise only an Owner-type account, a caller holding the
 * declarative MJ Authorization (`callerAuthorized`), or a role the host
 * listed in `inviteIssuerRoleNames`, may see it. A space owner is not enough:
 * the link signs in as the address it names.
 */
export function callerMayReceiveLink(input: {
    userType: string | null | undefined;
    roleNames: readonly string[];
    issuerRoleNames: readonly string[];
    callerAuthorized?: boolean;
}): boolean {
    if ((input.userType ?? '').trim().toLowerCase() === 'owner') return true;
    if (input.callerAuthorized) return true;
    const allowed = new Set(input.issuerRoleNames.map((name) => name.trim().toLowerCase()).filter((name) => name.length > 0));
    if (allowed.size === 0) return false;
    return input.roleNames.some((name) => allowed.has(name.trim().toLowerCase()));
}

export interface InviteEmail {
    from: string;
    to: string;
    subject: string;
    body: string;
}

const RULE_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FALLBACK_COLLAB_APP_ID = '94F5906B-38AB-4A9F-BFCA-3D395BBBC198';

/** Resolves the SpaceType's configured target MJ Application ID, falling back to `defaultApplicationId` when unset or invalid. */
export function resolveTargetApplicationId(
    typeTargetApplicationId: string | null | undefined,
    defaultApplicationId: string = FALLBACK_COLLAB_APP_ID,
): string {
    const trimmed = (typeTargetApplicationId ?? '').trim();
    if (RULE_UUID_RE.test(trimmed)) return trimmed;
    const trimmedDefault = (defaultApplicationId ?? '').trim();
    return RULE_UUID_RE.test(trimmedDefault) ? trimmedDefault : FALLBACK_COLLAB_APP_ID;
}

/** The message MJ's mailer is asked to send. `from` is the host's magicLink.fromAddress. */
export function inviteEmail(input: { from: string; to: string; url: string; applicationName?: string }): InviteEmail {
    const appName = input.applicationName?.trim() || 'Collaboration';
    return {
        from: input.from,
        to: input.to,
        subject: `You've been invited to ${appName}`,
        body: `Open this link to sign in to ${appName}:\n\n${input.url}\n\nThis link is single-use and will expire.`,
    };
}

/**
 * The sign-in notification email sent when magic links are disabled and the invited person
 * authenticates through an external identity provider (such as Auth0 or WorkOS).
 */
export function idpInviteEmail(input: {
    from: string;
    to: string;
    signInUrl: string;
    applicationName?: string;
    spaceName?: string | null;
}): InviteEmail {
    const appName = input.applicationName?.trim() || 'Collaboration';
    const space = input.spaceName?.trim();
    const location = space ? `"${space}" in ${appName}` : appName;
    return {
        from: input.from,
        to: input.to,
        subject: `You've been invited to ${appName}`,
        body: `You have been invited to ${location}.\n\nSign in with your organization account at:\n\n${input.signInUrl}\n\nUse the email address ${input.to} when signing in.`,
    };
}

export async function handInviteToEngine(
    engine: { SendSingleMessage: (provider: string, type: string, message: InviteEmail) => Promise<{ Success?: boolean } | null | undefined> },
    providerName: string,
    message: InviteEmail,
): Promise<boolean> {
    const result = await engine.SendSingleMessage(providerName, 'Email', message);
    return !!result?.Success;
}

/** Spaces the roster grants this person, including spaces they reach through a parent. */
export function resourcesFromRoster(input: {
    callerUserId: string;
    spaces: readonly SpaceNode[];
    memberships: readonly MemberSnapshot[];
}): { spaceId: string; actions: RosterAction[] }[] {
    const listed: { spaceId: string; actions: RosterAction[] }[] = [];
    for (const space of input.spaces) {
        const actions = rosterActions({
            callerUserId: input.callerUserId,
            spaceId: space.id,
            spaces: input.spaces,
            memberships: input.memberships,
        });
        if (actions.length) listed.push({ spaceId: space.id, actions });
    }
    return listed;
}

/**
 * MJ refuses to redeem a link onto an existing Owner, or onto an account that
 * holds a role outside the restricted role, the grantable names, and the role
 * the link itself grants. It consumes the link before that check. `block` is
 * MJ's default. `warn` still issues the link.
 */
export function magicLinkBlocksAccount(input: {
    userType: string | null | undefined;
    roleNames: readonly string[];
    restrictedRoleName: string;
    grantableRoleNames: readonly string[];
    invitedRoleName: string;
    provisioningGuard: 'block' | 'warn';
}): boolean {
    if (input.provisioningGuard !== 'block') return false;
    if ((input.userType ?? '').trim().toLowerCase() === 'owner') return true;
    const allowed = new Set(
        [input.restrictedRoleName, ...input.grantableRoleNames, input.invitedRoleName]
            .map((name) => name.trim().toLowerCase())
            .filter((name) => name.length > 0),
    );
    return input.roleNames.some((name) => {
        const normalized = name.trim().toLowerCase();
        return normalized.length > 0 && !allowed.has(normalized);
    });
}

/**
 * What to tell someone who reaches no space. An Invited seat is waiting.
 * A Removed seat names the space. Anyone else gets the general line.
 */
export function lockoutMessage(seats: readonly { spaceName: string; status: string }[]): string {
    const own = seats.filter((seat) => seat.spaceName.trim().length > 0);
    const invited = own.find((seat) => seat.status.trim() === 'Invited');
    if (invited) return `Your invite to ${invited.spaceName.trim()} is waiting for an owner's approval.`;
    const removed = own.find((seat) => seat.status.trim() === 'Removed');
    if (removed) return `Your seat on ${removed.spaceName.trim()} was removed.`;
    return 'Ask a member of the space to invite your account. Signing in is not the same thing as being on the roster.';
}

/** Where a sign-in link goes. `withhold` means the response carries no URL. */
export function linkHandoff(input: { emailChannel: boolean; callerIsIssuer: boolean }): 'email' | 'show' | 'withhold' {
    if (input.emailChannel) return 'email';
    if (input.callerIsIssuer) return 'show';
    return 'withhold';
}

export type RosterAction = 'Read' | 'Update' | 'Share';

/** What the roster grants on one space. Read follows reach. Update and Share follow the owner role. */
export function rosterActions(input: {
    callerUserId: string | null;
    spaceId: string;
    spaces: readonly SpaceNode[];
    memberships: readonly MemberSnapshot[];
}): RosterAction[] {
    if (!input.callerUserId) return [];
    const reach = membershipReaches(input.spaces, input.memberships, input.callerUserId, input.spaceId);
    if (!reach) return [];
    return reach.role.isOwnerRole ? ['Read', 'Update', 'Share'] : ['Read'];
}

export function initialMemberStatus(approval: InviteApproval): 'Invited' | 'Active' {
    return approval === 'AutoApprove' ? 'Active' : 'Invited';
}

/** A granted flag the grantor does not hold is a wider role, even when its level is lower. */
export function flagExceedsGrantor(granted: RoleFlags, grantor: RoleFlags): string | null {
    if (granted.canSeeTeamBand && !grantor.canSeeTeamBand) return 'see the team band';
    if (granted.canPromoteBand && !grantor.canPromoteBand) return 'promote to the shared band';
    if (granted.canInvite && !grantor.canInvite) return 'invite';
    if (granted.isOwnerRole && !grantor.isOwnerRole) return 'own the space';
    if (granted.canContribute && !grantor.canContribute) return 'add material';
    return null;
}

function countTowardCap(memberships: readonly MemberSnapshot[], spaceId: string): number {
    return memberships.filter((member) => idKey(member.spaceId) === idKey(spaceId) && member.status !== 'Removed').length;
}

/**
 * Whether `callerUserId` may add `inviteeUserId` to `targetSpaceId` with `granted`.
 *
 * The four clauses from the plan, plus the two that make the first row possible:
 * the owner of an empty space may seat themselves in the owner role, and a
 * member cap on the type stops the roster from growing past it.
 */
export function refuseInvite(input: {
    callerUserId: string | null;
    inviteeUserId: string;
    targetSpaceId: string;
    granted: RoleFlags;
    currentRole?: RoleFlags | null;
    approval: InviteApproval;
    memberCap: number | null;
    /** When set, the roster size already counted by the server. Otherwise counted from memberships. */
    occupied?: number;
    spaces: readonly SpaceNode[];
    memberships: readonly MemberSnapshot[];
}): InviteDecision {
    if (!input.callerUserId) {
        return { ok: false, code: 'not-signed-in', message: 'Invite refused: there is no signed-in user to grant it.' };
    }
    const target = input.spaces.find((space) => idKey(space.id) === idKey(input.targetSpaceId));
    if (!target) {
        return { ok: false, code: 'unknown-space', message: 'Invite refused: that space does not exist.' };
    }

    const occupied = input.occupied ?? countTowardCap(input.memberships, target.id);
    if (input.memberCap !== null && occupied >= input.memberCap) {
        return {
            ok: false,
            code: 'member-cap',
            message: `Invite refused: this space already has ${occupied} members, and its type caps the roster at ${input.memberCap}.`,
        };
    }

    const grantor = membershipReaches(input.spaces, input.memberships, input.callerUserId, target.id);
    if (!grantor) {
        const seatingSelf = idKey(input.callerUserId) === idKey(input.inviteeUserId) && idKey(input.callerUserId) === idKey(target.ownerId) && input.granted.isOwnerRole;
        const nobodyHere = occupied === 0;
        if (seatingSelf && nobodyHere) {
            return { ok: true, status: 'Active' };
        }
        return {
            ok: false,
            code: 'not-a-member',
            message: 'Invite refused: the signer is not an active member of this space.',
        };
    }

    if (!grantor.role.canInvite) {
        return { ok: false, code: 'cannot-invite', message: 'Invite refused: this role cannot invite.' };
    }
    if (input.currentRole && idKey(input.callerUserId) !== idKey(input.inviteeUserId)) {
        if (input.currentRole.level > grantor.role.maxGrantableLevel) {
            return {
                ok: false,
                code: 'above-ceiling',
                message: 'Invite refused: that role is above the level this member may grant.',
            };
        }
        const currentFlagGap = flagExceedsGrantor(input.currentRole, grantor.role);
        if (currentFlagGap) {
            return {
                ok: false,
                code: 'above-ceiling',
                message: `Invite refused: the granted role can ${currentFlagGap}, and the signer cannot.`,
            };
        }
    }
    if (input.granted.level > grantor.role.maxGrantableLevel) {
        return {
            ok: false,
            code: 'above-ceiling',
            message: 'Invite refused: that role is above the level this member may grant.',
        };
    }
    const flagGap = flagExceedsGrantor(input.granted, grantor.role);
    if (flagGap) {
        return {
            ok: false,
            code: 'above-ceiling',
            message: `Invite refused: the granted role can ${flagGap}, and the signer cannot.`,
        };
    }

    const status = input.approval === 'AutoApprove' || grantor.role.isOwnerRole ? 'Active' : 'Invited';
    return { ok: true, status };
}

export interface PromotionDecision {
    ok: true;
    band: Band;
    promotedAt: Date | null;
    promotedByUserId: string | null;
    /** False when a Shared item stays Shared: the existing stamp is the audit record. */
    rewriteStamp: boolean;
}

/**
 * Team items carry no promotion stamp. Shared items always do.
 * Moving Team → Shared requires `canPromoteBand` on a membership that reaches the item's space.
 */
export function promotionStamps(input: {
    callerUserId: string | null;
    itemSpaceId: string;
    nextBand: Band;
    now: Date;
    spaces: readonly SpaceNode[];
    memberships: readonly MemberSnapshot[];
}): PromotionDecision | InviteRefusal {
    if (input.nextBand === 'Team') {
        return { ok: true, band: 'Team', promotedAt: null, promotedByUserId: null, rewriteStamp: true };
    }
    if (!input.callerUserId) {
        return { ok: false, code: 'not-signed-in', message: 'Promotion refused: there is no signed-in user to record.' };
    }
    const grantor = membershipReaches(input.spaces, input.memberships, input.callerUserId, input.itemSpaceId);
    if (!grantor) {
        return { ok: false, code: 'not-a-member', message: 'Promotion refused: the signer is not an active member of this space.' };
    }
    if (!grantor.role.canPromoteBand) {
        return { ok: false, code: 'cannot-invite', message: 'Promotion refused: this role cannot move material to the shared band.' };
    }
    return {
        ok: true,
        band: 'Shared',
        promotedAt: input.now,
        promotedByUserId: input.callerUserId,
        rewriteStamp: true,
    };
}

/**
 * Retrieval for one item. The caller already passed the read ceiling
 * (`callerCanRead`). This only narrows: subtree, band, and agent policy.
 *
 * `askedFromSpaceId` is the space the question was asked in. An item is in
 * that subtree when the asked space is the item's space or an ancestor of it.
 * `ExcludedFromParentScope` drops the item when the question was asked above
 * that space. `ExcludedEntirely` drops it for every agent, and so does a status
 * that allows no agent retrieval.
 */
export function agentMayQuote(input: {
    callerCanRead: boolean;
    callerCanSeeTeam: boolean;
    itemBand: Band;
    itemSpaceId: string;
    askedFromSpaceId: string;
    spaces: readonly SpaceNode[];
    now?: Date;
}): boolean {
    if (!input.callerCanRead) {
        return false;
    }
    if (input.itemBand === 'Team' && !input.callerCanSeeTeam) {
        return false;
    }
    const index = byId(input.spaces);
    const itemSpace = index.get(idKey(input.itemSpaceId));
    if (!itemSpace) {
        return false;
    }
    if (!spaceAllowsAgentRetrieval(itemSpace)) {
        return false;
    }
    if (!isAncestorOrSelf(index, input.askedFromSpaceId, input.itemSpaceId)) {
        return false;
    }
    let current: SpaceNode | undefined = itemSpace;
    const seen = new Set<string>();
    while (current && !seen.has(idKey(current.id))) {
        if (
            current.agentRetrieval === 'ExcludedEntirely' ||
            normalizeAssistantIndexingPolicy(current.assistantIndexingPolicy) === 'Excluded'
        ) {
            return false;
        }
        seen.add(idKey(current.id));
        current = current.parentId ? index.get(idKey(current.parentId)) : undefined;
    }
    current = itemSpace;
    const between = new Set<string>();
    while (current && idKey(current.id) !== idKey(input.askedFromSpaceId) && !between.has(idKey(current.id))) {
        if (
            current.agentRetrieval === 'ExcludedFromParentScope' ||
            normalizeAssistantIndexingPolicy(current.assistantIndexingPolicy) === 'Self Only'
        ) {
            return false;
        }
        between.add(idKey(current.id));
        current = current.parentId ? index.get(idKey(current.parentId)) : undefined;
    }
    return true;
}

function isAncestorOrSelf(index: Map<string, SpaceNode>, ancestorId: string, nodeId: string): boolean {
    let current = index.get(idKey(nodeId));
    const seen = new Set<string>();
    while (current && !seen.has(idKey(current.id))) {
        if (idKey(current.id) === idKey(ancestorId)) {
            return true;
        }
        seen.add(idKey(current.id));
        current = current.parentId ? index.get(idKey(current.parentId)) : undefined;
    }
    return false;
}
