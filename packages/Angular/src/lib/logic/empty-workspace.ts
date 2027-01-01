/**
 * What to show when the signed-in person can see no spaces.
 *
 * A missing roster is not the same thing as a missing permission. The server creates a top-level space only for someone
 * who holds Administer Spaces, and it writes that person's owner seat in the same transaction (`createSpace`). Entity
 * create rights on Spaces and Space Members are necessary for that save and are not sufficient on their own. An Invited
 * or Removed seat still uses the lockout message: those seats are why the person cannot get in, and this screen must
 * not offer to create a space over them.
 */

export type EmptyWorkspaceCheckId =
    | 'administer-spaces'
    | 'create-spaces'
    | 'create-members'
    | 'space-types'
    | 'owner-role';

export interface EmptyWorkspaceCheck {
    id: EmptyWorkspaceCheckId;
    label: string;
    ready: boolean;
    detail: string;
}

export interface EmptyWorkspaceSeat {
    spaceName: string;
    status: string;
}

/** How the owner role stands, as `createSpace` and the empty-roster seat rule read it. */
export type OwnerRoleReadiness = 'ready' | 'missing' | 'not-owner';

export interface EmptyWorkspaceInput {
    signedIn: boolean;
    /** `Administer Spaces`. The server refuses a top-level space without it. */
    mayAdministerSpaces: boolean;
    /** `CanCreate` on `MJ_BizApps_Collaboration: Spaces`. */
    canCreateSpaces: boolean;
    /** `CanCreate` on `MJ_BizApps_Collaboration: Space Members`. The owner seat is written as this person. */
    canCreateSpaceMembers: boolean;
    /** `CanCreate` on `MJ_BizApps_Collaboration: Space Types`. Not required when an active type is already loaded. */
    canCreateSpaceTypes: boolean;
    /** `CanCreate` on `MJ_BizApps_Collaboration: Space Role Types`. Not required when the owner role is already loaded. */
    canCreateSpaceRoleTypes: boolean;
    /** Space types the engine loaded, active or not. */
    loadedSpaceTypeCount: number;
    /** Active space types. A space cannot be started from an inactive type. */
    activeSpaceTypeCount: number;
    ownerRole: OwnerRoleReadiness;
    seats: readonly EmptyWorkspaceSeat[];
}

export interface EmptyWorkspaceDecision {
    kind: 'lockout' | 'setup';
    /**
     * True when this person can finish first-run setup in the app: Administer Spaces, create rights on Spaces and
     * Space Members, an active space type, and an owner role. The server still judges the save.
     */
    canCreate: boolean;
    checks: readonly EmptyWorkspaceCheck[];
}

const BLOCKING_SEAT = new Set(['Invited', 'Removed']);

/** An Invited or Removed seat is the reason this person is outside, even when they could otherwise create a space. */
export function hasBlockingSeat(seats: readonly EmptyWorkspaceSeat[]): boolean {
    return seats.some((seat) => BLOCKING_SEAT.has(seat.status.trim()));
}

const LOCKOUT: EmptyWorkspaceDecision = { kind: 'lockout', canCreate: false, checks: [] };

/**
 * Lockout when this person cannot create the core rows and does not hold Administer Spaces, or a blocking seat says
 * why they are outside. Otherwise the setup screen, with a create action only when every server requirement is met.
 */
export function decideEmptyWorkspace(input: EmptyWorkspaceInput): EmptyWorkspaceDecision {
    if (!input.signedIn || hasBlockingSeat(input.seats)) return LOCKOUT;
    const mayAttemptSetup = input.mayAdministerSpaces || input.canCreateSpaces || input.canCreateSpaceMembers;
    if (!mayAttemptSetup) return LOCKOUT;

    const checks: EmptyWorkspaceCheck[] = [
        administerCheck(input.mayAdministerSpaces),
        createSpacesCheck(input.canCreateSpaces),
        createMembersCheck(input.canCreateSpaceMembers),
        spaceTypesCheck(input),
        ownerRoleCheck(input),
    ];
    return { kind: 'setup', canCreate: checks.every((check) => check.ready), checks };
}

function administerCheck(ready: boolean): EmptyWorkspaceCheck {
    return {
        id: 'administer-spaces',
        label: 'Administer Spaces',
        ready,
        detail: ready
            ? 'You hold Administer Spaces. The server requires it to create a top-level space.'
            : 'Grant this account the Administer Spaces authorization. The server refuses a top-level space without it.',
    };
}

function createSpacesCheck(ready: boolean): EmptyWorkspaceCheck {
    return {
        id: 'create-spaces',
        label: 'Create spaces',
        ready,
        detail: ready
            ? 'You can create rows on Spaces.'
            : 'Grant Create on MJ_BizApps_Collaboration: Spaces. A space row cannot be saved without it.',
    };
}

function createMembersCheck(ready: boolean): EmptyWorkspaceCheck {
    return {
        id: 'create-members',
        label: 'Create space members',
        ready,
        detail: ready
            ? 'You can create rows on Space Members, so the owner seat can be saved with the space.'
            : 'Grant Create on MJ_BizApps_Collaboration: Space Members. The server seats you as owner in the same save, and rolls the space back if that seat is refused.',
    };
}

function spaceTypesCheck(input: EmptyWorkspaceInput): EmptyWorkspaceCheck {
    const ready = input.activeSpaceTypeCount > 0;
    let detail: string;
    if (ready) {
        detail = 'An active space type is loaded.';
    } else if (input.loadedSpaceTypeCount > 0) {
        detail = 'Space types are loaded, but none are active. A space can only be started from an active type.';
    } else if (input.canCreateSpaceTypes) {
        detail = 'No space type is loaded. You can create Space Types. Collaboration still needs at least one active type before a space can be started, so load the space-type metadata.';
    } else {
        detail = 'No space type is loaded. Load the Collaboration space-type metadata. Create on Space Types is not granted to this account.';
    }
    return { id: 'space-types', label: 'Space types', ready, detail };
}

function ownerRoleCheck(input: EmptyWorkspaceInput): EmptyWorkspaceCheck {
    const ready = input.ownerRole === 'ready';
    let detail: string;
    if (ready) {
        detail = 'The owner role is set up. Creating a space seats you as its active owner.';
    } else if (input.ownerRole === 'not-owner') {
        detail = 'A role with code owner is loaded, but it is not an owner role. The empty roster only accepts an owner role when you seat yourself.';
    } else if (input.canCreateSpaceRoleTypes) {
        detail = 'The owner role is not set up. You can create Space Role Types. Add an active owner role with code owner, or load the Collaboration role metadata. The server will not create a space without it.';
    } else {
        detail = 'The owner role is not set up. Load the Collaboration space role types. Create on Space Role Types is not granted to this account.';
    }
    return { id: 'owner-role', label: 'Owner role', ready, detail };
}
