import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    agentMayQuote,
    authorizeItemWrite,
    authorizeTaskAssignment,
    mayFileRootTask,
    authorizeSpaceWrite,
    chainsForSpaceWrite,
    isSelfRemoval,
    leavingWouldStrand,
    wouldStrandLastOwner,
    callerMayReceiveLink,
    handInviteToEngine,
    idpInviteEmail,
    inviteEmail,
    linkHandoff,
    lockoutMessage,
    magicLinkBlocksAccount,
    resourcesFromRoster,
    membershipReaches,
    organizationBoundaryRefusal,
    organizationForNewSpace,
    resolveTargetApplicationId,
    sameOrganization,
    rosterActions,
    rosterBySeat,
    seatSpacesForSubtree,
    parentCreatesCycle,
    planSpaceWrite,
    promotionStamps,
    refuseInvite,
    strandFromSavedRow,
    spaceAllowsAgentRetrieval,
    spaceIsReadOnly,
    spaceIsVisible,
    visibleSpaces,
    type InviteEmail,
    type MemberSnapshot,
    type RoleFlags,
    type SpaceNode,
} from './rules.ts';

const ownerRole: RoleFlags = {
    level: 30,
    maxGrantableLevel: 30,
    canInvite: true,
    canPromoteBand: true,
    canSeeTeamBand: true,
    isOwnerRole: true,
    canContribute: true,
};
const guestRole: RoleFlags = {
    level: 10,
    maxGrantableLevel: 10,
    canInvite: true,
    canPromoteBand: false,
    canSeeTeamBand: false,
    isOwnerRole: false,
    canContribute: false,
};
const readerRole: RoleFlags = {
    level: 10,
    maxGrantableLevel: 0,
    canInvite: false,
    canPromoteBand: false,
    canSeeTeamBand: false,
    isOwnerRole: false,
    canContribute: false,
};

function space(partial: Partial<SpaceNode> & Pick<SpaceNode, 'id'>): SpaceNode {
    return {
        parentId: null,
        inheritsMembership: true,
        ownerId: 'owner',
        agentRetrieval: 'Included',
        ...partial,
    };
}

function member(partial: Partial<MemberSnapshot> & Pick<MemberSnapshot, 'spaceId' | 'userId' | 'role'>): MemberSnapshot {
    return { status: 'Active', band: 'Team', ...partial };
}

const tree: SpaceNode[] = [
    space({ id: 'root', ownerId: 'ada' }),
    space({ id: 'child', parentId: 'root' }),
    space({ id: 'grandchild', parentId: 'child' }),
    space({ id: 'sealed', parentId: 'root', inheritsMembership: false }),
    space({ id: 'under-sealed', parentId: 'sealed' }),
];

describe('seatSpacesForSubtree', () => {
    const estate: SpaceNode[] = [
        space({ id: 'top' }),
        space({ id: 'client', parentId: 'top' }),
        space({ id: 'project', parentId: 'client' }),
        space({ id: 'task-room', parentId: 'project' }),
        space({ id: 'sealed-room', parentId: 'project', inheritsMembership: false }),
        space({ id: 'under-sealed-room', parentId: 'sealed-room' }),
        space({ id: 'other-project', parentId: 'client' }),
        space({ id: 'elsewhere' }),
    ];

    it('takes the target, the ancestors it inherits from, and everything below it', () => {
        assert.deepEqual(
            seatSpacesForSubtree(estate, 'project').sort(),
            ['client', 'project', 'sealed-room', 'task-room', 'top', 'under-sealed-room'],
        );
    });

    it('leaves out siblings and unrelated spaces', () => {
        const ids = seatSpacesForSubtree(estate, 'project');
        assert.ok(!ids.includes('other-project'));
        assert.ok(!ids.includes('elsewhere'));
    });

    it('stops going up at a sealed target, and at a sealed ancestor', () => {
        assert.deepEqual(seatSpacesForSubtree(estate, 'sealed-room').sort(), ['sealed-room', 'under-sealed-room']);
        assert.deepEqual(seatSpacesForSubtree(estate, 'under-sealed-room').sort(), ['sealed-room', 'under-sealed-room']);
    });

    it('is empty for a target that was not loaded, and ends on a parent loop', () => {
        assert.deepEqual(seatSpacesForSubtree(estate, 'missing'), []);
        const loop = [space({ id: 'a', parentId: 'b' }), space({ id: 'b', parentId: 'a' })];
        assert.deepEqual(seatSpacesForSubtree(loop, 'a').sort(), ['a', 'b']);
    });

    it('holds every seat membershipReaches reads for the target and for each space below it', () => {
        const people = ['ada', 'bea', 'cy'];
        const everySeat: MemberSnapshot[] = estate.flatMap((node, index) => [
            member({ spaceId: node.id, userId: people[index % people.length], role: index % 2 ? guestRole : ownerRole }),
        ]);
        for (const target of estate) {
            const scope = new Set(seatSpacesForSubtree(estate, target.id));
            const scoped = everySeat.filter((seat) => scope.has(seat.spaceId));
            const below = estate.filter((node) => scope.has(node.id) && isUnder(estate, node.id, target.id));
            for (const node of below) {
                for (const person of people) {
                    assert.deepEqual(
                        membershipReaches(estate, scoped, person, node.id),
                        membershipReaches(estate, everySeat, person, node.id),
                        `${person} at ${node.id}, asked from ${target.id}`,
                    );
                }
            }
        }
    });
});

/** Whether `id` is `ancestorId` or below it. */
function isUnder(spaces: readonly SpaceNode[], id: string, ancestorId: string): boolean {
    const seen = new Set<string>();
    let current = spaces.find((node) => node.id === id);
    while (current && !seen.has(current.id)) {
        if (current.id === ancestorId) return true;
        seen.add(current.id);
        current = spaces.find((node) => node.id === current!.parentId);
    }
    return false;
}

describe('membershipReaches', () => {
    it('treats a direct membership as reaching that space', () => {
        const memberships = [member({ spaceId: 'child', userId: 'ada', role: ownerRole })];
        assert.equal(membershipReaches(tree, memberships, 'ada', 'child')?.spaceId, 'child');
    });

    it('walks into a child that inherits', () => {
        const memberships = [member({ spaceId: 'root', userId: 'ada', role: ownerRole })];
        assert.equal(membershipReaches(tree, memberships, 'ada', 'child')?.spaceId, 'root');
    });

    it('stops at a sealed space', () => {
        const memberships = [member({ spaceId: 'root', userId: 'ada', role: ownerRole })];
        assert.equal(membershipReaches(tree, memberships, 'ada', 'sealed'), null);
        assert.equal(membershipReaches(tree, memberships, 'ada', 'under-sealed'), null);
    });

    it('lets a direct member of a sealed space reach its inheriting children', () => {
        const memberships = [member({ spaceId: 'sealed', userId: 'bea', role: guestRole, band: 'Shared' })];
        assert.equal(membershipReaches(tree, memberships, 'bea', 'under-sealed')?.userId, 'bea');
        assert.equal(visibleSpaces(tree, memberships, 'bea').map((s) => s.id).sort().join(','), 'sealed,under-sealed');
    });

    it('ignores invited and removed rows', () => {
        const memberships = [member({ spaceId: 'root', userId: 'cy', role: ownerRole, status: 'Invited' })];
        assert.equal(membershipReaches(tree, memberships, 'cy', 'root'), null);
    });
});

describe('magic link and roster permission', () => {
    const memberships = [
        member({ spaceId: 'root', userId: 'ada', role: ownerRole }),
        member({ spaceId: 'root', userId: 'sam', role: readerRole, band: 'Shared' }),
    ];

    it('withholds the sign-in link from a space owner who is not a host issuer', () => {
        assert.equal(callerMayReceiveLink({ userType: 'User', roleNames: ['UI'], issuerRoleNames: [] }), false);
        assert.equal(callerMayReceiveLink({ userType: 'User', roleNames: [], issuerRoleNames: [], callerAuthorized: true }), true);
        assert.equal(callerMayReceiveLink({ userType: 'Owner', roleNames: [], issuerRoleNames: [] }), true);
        assert.equal(callerMayReceiveLink({ userType: 'User', roleNames: ['UI'], issuerRoleNames: ['UI'] }), true);
        assert.equal(linkHandoff({ emailChannel: false, callerIsIssuer: false }), 'withhold');
        assert.equal(linkHandoff({ emailChannel: false, callerIsIssuer: true }), 'show');
        assert.equal(linkHandoff({ emailChannel: true, callerIsIssuer: false }), 'email');
    });

    it('lists the spaces Sam reaches, including children he is not seated on', () => {
        const samTree: SpaceNode[] = [
            space({ id: 'northwind', ownerId: 'ada' }),
            space({ id: 'discovery', parentId: 'northwind' }),
            space({ id: 'field-notes', parentId: 'discovery' }),
            space({ id: 'delivery', parentId: 'northwind', inheritsMembership: false }),
            space({ id: 'delivery-room', parentId: 'delivery' }),
        ];
        const samSeats = [
            member({ spaceId: 'northwind', userId: 'sam', role: readerRole }),
            member({ spaceId: 'delivery', userId: 'sam', role: readerRole }),
        ];
        const names = new Map(resourcesFromRoster({ callerUserId: 'sam', spaces: samTree, memberships: samSeats }).map((row) => [row.spaceId, row.actions]));
        assert.ok(names.has('discovery'));
        assert.ok(names.has('field-notes'));
        assert.ok(names.has('delivery-room'));
        assert.deepEqual(names.get('discovery'), ['Read']);
    });

    it('does not issue a link MJ would refuse, unless the host warns instead', () => {
        const staff = {
            userType: 'User',
            roleNames: ['UI'],
            restrictedRoleName: 'Space Participant',
            grantableRoleNames: ['Space Participant'],
            invitedRoleName: 'Space Participant',
        };
        assert.equal(magicLinkBlocksAccount({ ...staff, provisioningGuard: 'block' }), true);
        assert.equal(magicLinkBlocksAccount({ ...staff, provisioningGuard: 'warn' }), false);
        assert.equal(magicLinkBlocksAccount({ ...staff, userType: 'Owner', roleNames: [], provisioningGuard: 'block' }), true);
        assert.equal(magicLinkBlocksAccount({
            userType: 'User',
            roleNames: ['Space Participant'],
            restrictedRoleName: 'Space Participant',
            grantableRoleNames: ['Space Participant'],
            invitedRoleName: 'Space Participant',
            provisioningGuard: 'block',
        }), false);
    });

    it('names an invited seat and a removed seat on the no-access page', () => {
        assert.equal(
            lockoutMessage([{ spaceName: 'Audit committee', status: 'Invited' }]),
            "Your invite to Audit committee is waiting for an owner's approval.",
        );
        assert.equal(
            lockoutMessage([{ spaceName: 'Discovery', status: 'Removed' }]),
            'Your seat on Discovery was removed.',
        );
        assert.match(lockoutMessage([]), /invite your account/);
    });

    it('sends the invite email with a from address and the link', async () => {
        const sent: InviteEmail[] = [];
        const message = inviteEmail({ from: 'invites@example.com', to: 'bea@example.com', url: 'http://host/magic-link/redeem?token=abc' });
        const ok = await handInviteToEngine({
            SendSingleMessage: async (_provider, _type, email) => {
                sent.push(email);
                return { Success: true };
            },
        }, 'smtp', message);
        assert.equal(ok, true);
        assert.equal(sent[0]?.from, 'invites@example.com');
        assert.equal(sent[0]?.to, 'bea@example.com');
        assert.match(sent[0]?.body ?? '', /token=abc/);
        assert.match(sent[0]?.subject ?? '', /Collaboration/);
    });

    it('uses the SpaceType applicationName in inviteEmail when provided', () => {
        const message = inviteEmail({
            from: 'invites@example.com',
            to: 'bea@example.com',
            url: 'http://host/magic-link/redeem?token=abc',
            applicationName: 'Vendor Portal',
        });
        assert.match(message.subject, /Vendor Portal/);
        assert.doesNotMatch(message.subject, /Collaboration/);
        assert.match(message.body, /Vendor Portal/);
    });

    it('builds an external IdP sign-in notification email without a magic-link token', () => {
        const message = idpInviteEmail({
            from: 'invites@example.com',
            to: 'bea@example.com',
            signInUrl: 'https://host.example/app/vendor-portal',
            applicationName: 'Vendor Portal',
            spaceName: 'Acme Onboarding',
        });
        assert.equal(message.from, 'invites@example.com');
        assert.equal(message.to, 'bea@example.com');
        assert.match(message.subject, /Vendor Portal/);
        assert.match(message.body, /Acme Onboarding/);
        assert.match(message.body, /https:\/\/host\.example\/app\/vendor-portal/);
        assert.doesNotMatch(message.body, /magic-link\/redeem/);
    });

    it('resolves TargetApplicationID from SpaceType with graceful default fallback', () => {
        const customAppId = 'cccccccc-1111-4111-8111-111111111111';
        const fallbackAppId = '94F5906B-38AB-4A9F-BFCA-3D395BBBC198';
        assert.equal(resolveTargetApplicationId(customAppId), customAppId);
        assert.equal(resolveTargetApplicationId(`  ${customAppId}  `), customAppId);
        assert.equal(resolveTargetApplicationId(null, fallbackAppId), fallbackAppId);
        assert.equal(resolveTargetApplicationId('not-a-uuid', fallbackAppId), fallbackAppId);
        assert.equal(resolveTargetApplicationId(null), '94F5906B-38AB-4A9F-BFCA-3D395BBBC198');
    });

    it('grants read to a member who reaches the space, and update to the owner', () => {
        assert.deepEqual(rosterActions({ callerUserId: 'sam', spaceId: 'child', spaces: tree, memberships }), ['Read']);
        assert.deepEqual(rosterActions({ callerUserId: 'ada', spaceId: 'sealed', spaces: tree, memberships }), []);
        assert.deepEqual(rosterActions({ callerUserId: 'ada', spaceId: 'child', spaces: tree, memberships }), ['Read', 'Update', 'Share']);
    });
});

describe('rosterBySeat', () => {
    const seated = [
        member({ spaceId: 'root', userId: 'ada', role: ownerRole }),
        member({ spaceId: 'child', userId: 'bea', role: readerRole, band: 'Shared' }),
        member({ spaceId: 'grandchild', userId: 'lee', role: readerRole, band: 'Shared' }),
        member({ spaceId: 'sealed', userId: 'sam', role: ownerRole }),
    ];

    it('lists a three-level chain by the seat, nearest first', () => {
        const walk = rosterBySeat(tree, seated, 'grandchild');
        assert.equal(walk.stop, 'root');
        assert.deepEqual(walk.groups.map((group) => group.spaceId), ['grandchild', 'child', 'root']);
        assert.deepEqual(walk.groups[2].members.map((member) => member.userId), ['ada']);
    });

    it('lists a person once, under their nearest seat', () => {
        const both = [...seated, member({ spaceId: 'child', userId: 'ada', role: ownerRole })];
        const walk = rosterBySeat(tree, both, 'grandchild');
        const seats = walk.groups.flatMap((group) => group.members.filter((member) => member.userId === 'ada').map(() => group.spaceId));
        assert.deepEqual(seats, ['child']);
    });

    it('stops the list at a sealed space', () => {
        const walk = rosterBySeat(tree, seated, 'under-sealed');
        assert.equal(walk.stop, 'sealed');
        assert.deepEqual(walk.groups.map((group) => group.spaceId), ['sealed']);
        assert.equal(membershipReaches(tree, seated, 'ada', 'under-sealed'), null);
        assert.equal(membershipReaches(tree, seated, 'sam', 'under-sealed')?.userId, 'sam');
    });

    it('stops the list at a parent whose status hides it, as membershipReaches does', () => {
        const hidden = { ReadOnly: true, Visible: false, AgentRetrieval: false };
        const closedChild = tree.map((node) => node.id === 'child' ? { ...node, closedAt: '2026-01-01T00:00:00Z', status: hidden } : node);
        const walk = rosterBySeat(closedChild, seated, 'grandchild');
        assert.equal(walk.stop, 'closed');
        assert.deepEqual(walk.groups.map((group) => group.spaceId), ['grandchild']);
        assert.equal(membershipReaches(closedChild, seated, 'bea', 'grandchild'), null);
        // A read-only status that stays visible still lets its people in, on both
        const readOnly = { ReadOnly: true, Visible: true, AgentRetrieval: true };
        const pausedChild = tree.map((node) => node.id === 'child' ? { ...node, status: readOnly } : node);
        assert.deepEqual(rosterBySeat(pausedChild, seated, 'grandchild').groups.map((group) => group.spaceId), ['grandchild', 'child', 'root']);
        assert.equal(membershipReaches(pausedChild, seated, 'ada', 'grandchild')?.spaceId, 'root');
    });

    it('reports a parent the viewer was not given, the way a row filter hides it', () => {
        const visible = tree.filter((space) => space.id === 'child' || space.id === 'grandchild');
        const visibleMembers = seated.filter((member) => member.spaceId === 'child' || member.spaceId === 'grandchild');
        const walk = rosterBySeat(visible, visibleMembers, 'grandchild');
        assert.equal(walk.stop, 'unloaded-parent');
        assert.deepEqual(walk.groups.map((group) => group.spaceId), ['grandchild', 'child']);
        assert.equal(membershipReaches(visible, visibleMembers, 'ada', 'grandchild'), null);
        assert.equal(membershipReaches(visible, visibleMembers, 'bea', 'grandchild')?.userId, 'bea');
    });
});

describe('refuseInvite', () => {
    const base = {
        callerUserId: 'ada',
        inviteeUserId: 'bea',
        targetSpaceId: 'child',
        granted: guestRole,
        approval: 'Approve' as const,
        memberCap: null,
        spaces: tree,
        memberships: [member({ spaceId: 'root', userId: 'ada', role: ownerRole })],
    };

    it('lets a reaching member invite at or below their ceiling, as Invited', () => {
        assert.deepEqual(refuseInvite(base), { ok: true, status: 'Active' });
    });

    it('auto-approves when the type says so', () => {
        assert.deepEqual(refuseInvite({ ...base, approval: 'AutoApprove' }), { ok: true, status: 'Active' });
    });

    it('refuses a role above the ceiling', () => {
        const decision = refuseInvite({ ...base, granted: { ...ownerRole, level: 40 } });
        assert.equal(decision.ok, false);
        if (!decision.ok) assert.equal(decision.code, 'above-ceiling');
    });

    it('refuses a role that cannot invite', () => {
        const decision = refuseInvite({
            ...base,
            memberships: [member({ spaceId: 'root', userId: 'ada', role: readerRole })],
        });
        assert.equal(decision.ok, false);
        if (!decision.ok) assert.equal(decision.code, 'cannot-invite');
    });

    it('refuses a parent member inviting into a sealed space', () => {
        const decision = refuseInvite({ ...base, targetSpaceId: 'sealed' });
        assert.equal(decision.ok, false);
        if (!decision.ok) assert.equal(decision.code, 'not-a-member');
    });

    it('seats the owner when the ids differ only by case', () => {
        const decision = refuseInvite({
            ...base,
            callerUserId: 'ADA',
            inviteeUserId: 'ada',
            targetSpaceId: 'ROOT',
            granted: ownerRole,
            memberships: [],
            spaces: tree.map((space) => space.id === 'root' ? { ...space, id: 'Root', ownerId: 'Ada' } : space),
        });
        assert.deepEqual(decision, { ok: true, status: 'Active' });
    });

    it('lets the owner seat themselves when the roster is empty', () => {
        const decision = refuseInvite({
            ...base,
            callerUserId: 'ada',
            inviteeUserId: 'ada',
            targetSpaceId: 'root',
            granted: ownerRole,
            memberships: [],
        });
        assert.deepEqual(decision, { ok: true, status: 'Active' });
    });

    it('does not let the owner seat someone else before they are a member', () => {
        const decision = refuseInvite({ ...base, targetSpaceId: 'root', memberships: [] });
        assert.equal(decision.ok, false);
        if (!decision.ok) assert.equal(decision.code, 'not-a-member');
    });

    it('lets the invited person accept, and refuses a cycle in the tree', () => {
        assert.equal(isSelfRemoval({ callerUserId: 'bea', inviteeUserId: 'bea', nextStatus: 'Removed' }), true);
        assert.equal(isSelfRemoval({ callerUserId: 'ada', inviteeUserId: 'bea', nextStatus: 'Removed' }), false);
        assert.equal(parentCreatesCycle(tree, 'root', 'child'), true);
        assert.equal(parentCreatesCycle(tree, 'child', 'root'), false);
    });

    it('refuses the owner reseating themselves when the roster is not empty', () => {
        const decision = refuseInvite({
            ...base,
            callerUserId: 'ada',
            inviteeUserId: 'ada',
            targetSpaceId: 'child',
            granted: ownerRole,
            memberships: [],
            occupied: 2,
        });
        assert.equal(decision.ok, false);
    });

    it('stops at the member cap', () => {
        const decision = refuseInvite({
            ...base,
            memberCap: 1,
            memberships: [
                member({ spaceId: 'root', userId: 'ada', role: ownerRole }),
                member({ spaceId: 'child', userId: 'ada', role: ownerRole }),
            ],
        });
        assert.equal(decision.ok, false);
        if (!decision.ok) assert.equal(decision.code, 'member-cap');
    });
});

describe('promotionStamps', () => {
    const spaces = tree;
    const memberships = [member({ spaceId: 'root', userId: 'ada', role: ownerRole })];

    it('clears the stamp on the team band', () => {
        const decision = promotionStamps({
            callerUserId: 'ada',
            itemSpaceId: 'child',
            nextBand: 'Team',
            now: new Date('2026-09-22T00:00:00Z'),
            spaces,
            memberships,
        });
        assert.deepEqual(decision, { ok: true, band: 'Team', promotedAt: null, promotedByUserId: null, rewriteStamp: true });
    });

    it('records who promoted a shared item, and when', () => {
        const now = new Date('2026-09-22T12:00:00Z');
        const decision = promotionStamps({
            callerUserId: 'ada',
            itemSpaceId: 'child',
            nextBand: 'Shared',
            now,
            spaces,
            memberships,
        });
        assert.deepEqual(decision, { ok: true, band: 'Shared', promotedAt: now, promotedByUserId: 'ada', rewriteStamp: true });
    });

    it('refuses a guest who cannot promote', () => {
        const decision = promotionStamps({
            callerUserId: 'bea',
            itemSpaceId: 'child',
            nextBand: 'Shared',
            now: new Date(),
            spaces,
            memberships: [member({ spaceId: 'root', userId: 'bea', role: guestRole, band: 'Shared' })],
        });
        assert.equal(decision.ok, false);
    });
});

describe('agentMayQuote', () => {
    const spaces: SpaceNode[] = [
        space({ id: 'root' }),
        space({ id: 'notes', parentId: 'root', agentRetrieval: 'ExcludedEntirely' }),
        space({ id: 'legal', parentId: 'root', agentRetrieval: 'ExcludedFromParentScope' }),
    ];
    const base = {
        callerCanRead: true,
        callerCanSeeTeam: true,
        itemBand: 'Shared' as const,
        spaces,
    };

    it('quotes a shared item in the asked subtree', () => {
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'root', askedFromSpaceId: 'root' }), true);
    });

    it('does not quote above the space the question was asked in', () => {
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'root', askedFromSpaceId: 'legal' }), false);
    });

    it('hides the team band from a caller who cannot see it', () => {
        assert.equal(
            agentMayQuote({ ...base, callerCanSeeTeam: false, itemBand: 'Team', itemSpaceId: 'root', askedFromSpaceId: 'root' }),
            false,
        );
    });

    it('never quotes a space excluded entirely', () => {
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'notes', askedFromSpaceId: 'notes' }), false);
    });

    it('hides a parent-excluded space when the question was asked above it', () => {
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'legal', askedFromSpaceId: 'root' }), false);
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'legal', askedFromSpaceId: 'legal' }), true);
    });

    it('does not widen a caller who cannot read', () => {
        assert.equal(agentMayQuote({ ...base, callerCanRead: false, itemSpaceId: 'root', askedFromSpaceId: 'root' }), false);
    });
});

describe('flag ceiling', () => {
    const wideGuest: RoleFlags = { ...guestRole, level: 10, canSeeTeamBand: true, canPromoteBand: true };
    it('refuses a lower level that can see the team band the grantor cannot', () => {
        const decision = refuseInvite({
            callerUserId: 'bea',
            inviteeUserId: 'cy',
            targetSpaceId: 'child',
            granted: wideGuest,
            approval: 'Approve',
            memberCap: null,
            spaces: tree,
            memberships: [member({ spaceId: 'root', userId: 'bea', role: { ...guestRole, level: 50 }, band: 'Shared' })],
        });
        assert.equal(decision.ok, false);
        if (!decision.ok) assert.equal(decision.code, 'above-ceiling');
    });
});

describe('space writes', () => {
    const here = member({ spaceId: 'child', userId: 'ada', role: ownerRole });
    const onRoot = member({ spaceId: 'root', userId: 'ada', role: ownerRole });
    it('treats mixed-case parent ids as the same parent, and mixed-case owners as the same person', () => {
        const parent = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2';
        const owner = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1';
        assert.equal(planSpaceWrite({ isNew: false, previousParentId: parent.toUpperCase(), nextParentId: parent }), 'edit');
        assert.equal(authorizeSpaceWrite({
            kind: 'create-root',
            callerUserId: owner,
            callerMayAdminister: true,
            nextOwnerId: owner.toUpperCase(),
            here: null,
            onParent: null,
        }).ok, true);
    });
    it('lets staff create a root they will own', () => {
        assert.equal(planSpaceWrite({ isNew: true, previousParentId: null, nextParentId: null }), 'create-root');
        assert.equal(authorizeSpaceWrite({ kind: 'create-root', callerUserId: 'ada', callerMayAdminister: true, nextOwnerId: 'ada', here: null, onParent: null }).ok, true);
    });
    it('refuses someone without the authorization creating a root, and says it is the authorization they lack', () => {
        const decision = authorizeSpaceWrite({ kind: 'create-root', callerUserId: 'ada', callerMayAdminister: false, nextOwnerId: 'ada', here: null, onParent: null });
        assert.equal(decision.ok, false);
        if (!decision.ok) {
            assert.equal(decision.code, 'not-authorized');
            assert.match(decision.message, /Administer Spaces authorization/);
        }
    });
    it('lets an owner of the parent create a child', () => {
        assert.equal(planSpaceWrite({ isNew: true, previousParentId: null, nextParentId: 'root' }), 'create-child');
        assert.equal(authorizeSpaceWrite({ kind: 'create-child', callerUserId: 'ada', callerMayAdminister: false, nextOwnerId: 'ada', here: null, onParent: onRoot }).ok, true);
    });
    it('lets an owner edit in place and move under a parent they own', () => {
        assert.equal(planSpaceWrite({ isNew: false, previousParentId: 'root', nextParentId: 'root' }), 'edit');
        assert.equal(authorizeSpaceWrite({ kind: 'edit', callerUserId: 'ada', callerMayAdminister: false, nextOwnerId: 'ada', here, onParent: null }).ok, true);
        assert.equal(planSpaceWrite({ isNew: false, previousParentId: 'root', nextParentId: 'legal' }), 'move');
        assert.equal(authorizeSpaceWrite({ kind: 'move', callerUserId: 'ada', callerMayAdminister: true, nextOwnerId: 'ada', here, onParent: onRoot }).ok, true);
    });
    it('lets staff move a space to the top level and refuses an owner who is not staff', () => {
        assert.deepEqual(chainsForSpaceWrite('move', true), { here: true, destination: false });
        assert.deepEqual(chainsForSpaceWrite('move', false), { here: true, destination: true });
        assert.equal(authorizeSpaceWrite({ kind: 'move', callerUserId: 'ada', callerMayAdminister: true, nextOwnerId: 'ada', toRoot: true, here, onParent: null }).ok, true);
        const refused = authorizeSpaceWrite({ kind: 'move', callerUserId: 'ada', callerMayAdminister: false, nextOwnerId: 'ada', toRoot: true, here, onParent: null });
        assert.equal(refused.ok, false);
        if (!refused.ok) assert.equal(refused.code, 'not-authorized');
    });
    it('refuses a move under a descendant and a guest edit', () => {
        assert.equal(parentCreatesCycle(tree, 'root', 'child'), true);
        const guest = member({ spaceId: 'child', userId: 'bea', role: guestRole, band: 'Shared' });
        assert.equal(authorizeSpaceWrite({ kind: 'edit', callerUserId: 'bea', callerMayAdminister: false, nextOwnerId: 'ada', here: guest, onParent: null }).ok, false);
        assert.equal(authorizeSpaceWrite({ kind: 'move', callerUserId: 'ada', callerMayAdminister: true, nextOwnerId: 'ada', here, onParent: null }).ok, false);
    });
});

describe('filing a root task', () => {
    const now = new Date('2026-09-22T00:00:00Z');
    it('refuses a guest', () => {
        const decision = mayFileRootTask({
            callerUserId: 'bea',
            spaceId: 'child',
            requestedBand: 'Team',
            now,
            spaces: tree,
            memberships: [member({ spaceId: 'child', userId: 'bea', role: guestRole, band: 'Shared' })],
        });
        assert.equal(decision.ok, false);
    });
    it('files a client member on Shared when they ask for Team', () => {
        const decision = mayFileRootTask({
            callerUserId: 'bea',
            spaceId: 'child',
            requestedBand: 'Team',
            now,
            spaces: tree,
            memberships: [member({ spaceId: 'child', userId: 'bea', role: { ...guestRole, canContribute: true }, band: 'Shared' })],
        });
        assert.equal(decision.ok, true);
        if (decision.ok) assert.equal(decision.band, 'Shared');
    });
    it('keeps Team when the caller can see it', () => {
        const decision = mayFileRootTask({
            callerUserId: 'ada',
            spaceId: 'child',
            requestedBand: 'Team',
            now,
            spaces: tree,
            memberships: [member({ spaceId: 'root', userId: 'ada', role: ownerRole })],
        });
        assert.equal(decision.ok, true);
        if (decision.ok) assert.equal(decision.band, 'Team');
    });
});

describe('item writes', () => {
    const now = new Date('2026-09-22T00:00:00Z');
    const memberships = [member({ spaceId: 'root', userId: 'ada', role: ownerRole })];
    const base = { callerUserId: 'ada', now, spaces: tree, memberships };
    it('refuses placing an item in a space the caller does not reach', () => {
        assert.equal(authorizeItemWrite({ ...base, callerUserId: 'cy', previousSpaceId: null, nextSpaceId: 'child', previousBand: null, nextBand: 'Team' }).ok, false);
    });
    it('requires promote to demote', () => {
        const decision = authorizeItemWrite({
            ...base,
            callerUserId: 'bea',
            previousSpaceId: 'child',
            nextSpaceId: 'child',
            previousBand: 'Shared',
            nextBand: 'Team',
            memberships: [member({ spaceId: 'root', userId: 'bea', role: guestRole, band: 'Shared' })],
        });
        assert.equal(decision.ok, false);
    });
    it('does not rewrite the stamp when a shared item stays shared', () => {
        const decision = authorizeItemWrite({ ...base, previousSpaceId: 'child', nextSpaceId: 'child', previousBand: 'Shared', nextBand: 'Shared' });
        assert.equal(decision.ok && decision.rewriteStamp, false);
    });
    it('stamps a new shared item and clears a team item', () => {
        const shared = authorizeItemWrite({ ...base, previousSpaceId: null, nextSpaceId: 'child', previousBand: null, nextBand: 'Shared' });
        assert.equal(shared.ok && shared.rewriteStamp, true);
        const team = authorizeItemWrite({ ...base, previousSpaceId: 'child', nextSpaceId: 'child', previousBand: 'Shared', nextBand: 'Team' });
        assert.equal(team.ok && team.band, 'Team');
    });
    it('re-stamps a shared move and refuses it without promote rights', () => {
        const client: RoleFlags = { ...guestRole, canContribute: true, canPromoteBand: false };
        const refused = authorizeItemWrite({
            ...base, callerUserId: 'bea', previousSpaceId: 'child', nextSpaceId: 'root', previousBand: 'Shared', nextBand: 'Shared',
            memberships: [member({ spaceId: 'root', userId: 'bea', role: client, band: 'Shared' })],
        });
        assert.equal(refused.ok, false);
        const allowed = authorizeItemWrite({ ...base, previousSpaceId: 'child', nextSpaceId: 'root', previousBand: 'Shared', nextBand: 'Shared' });
        assert.equal(allowed.ok && allowed.rewriteStamp, true);
    });
    it('keeps a non-owner invite Invited under Approve', () => {
        const admin: RoleFlags = { ...ownerRole, isOwnerRole: false, level: 30, maxGrantableLevel: 20 };
        const decision = refuseInvite({
            callerUserId: 'bea', inviteeUserId: 'cy', targetSpaceId: 'child', granted: guestRole,
            approval: 'Approve', memberCap: null, spaces: tree,
            memberships: [member({ spaceId: 'root', userId: 'bea', role: admin })],
        });
        assert.deepEqual(decision, { ok: true, status: 'Invited' });
    });
    it('refuses the last owner leaving', () => {
        assert.equal(leavingWouldStrand({ isOwner: true, activeOwners: 1 }), true);
        assert.equal(leavingWouldStrand({ isOwner: true, activeOwners: 2 }), false);
        assert.equal(leavingWouldStrand({ isOwner: false, activeOwners: 1 }), false);
        assert.equal(wouldStrandLastOwner({ currentlyActiveOwner: true, nextIsActive: true, nextIsOwner: false, activeOwners: 1 }), true);
        assert.equal(wouldStrandLastOwner({ currentlyActiveOwner: true, nextIsActive: false, nextIsOwner: true, activeOwners: 1 }), true);
        assert.equal(wouldStrandLastOwner({ currentlyActiveOwner: true, nextIsActive: false, nextIsOwner: false, activeOwners: 2 }), false);
        const approve = strandFromSavedRow({ savedStatus: 'Invited', savedIsOwner: false, nextStatus: 'Active', nextIsOwner: false, activeOwners: 1 });
        assert.equal(wouldStrandLastOwner(approve), false);
        const removeGuest = strandFromSavedRow({ savedStatus: 'Active', savedIsOwner: false, nextStatus: 'Removed', nextIsOwner: false, activeOwners: 1 });
        assert.equal(wouldStrandLastOwner(removeGuest), false);
        const demoteSelf = strandFromSavedRow({ savedStatus: 'Active', savedIsOwner: true, nextStatus: 'Active', nextIsOwner: false, activeOwners: 1 });
        assert.equal(wouldStrandLastOwner(demoteSelf), true);
        const coOwner = strandFromSavedRow({ savedStatus: 'Active', savedIsOwner: true, nextStatus: 'Removed', nextIsOwner: true, activeOwners: 2 });
        assert.equal(wouldStrandLastOwner(coOwner), false);
    });
    it('requires reach on both spaces for a move', () => {
        const decision = authorizeItemWrite({ ...base, previousSpaceId: 'sealed', nextSpaceId: 'child', previousBand: 'Team', nextBand: 'Team' });
        assert.equal(decision.ok, false);
    });
    it('B0.1: refuses demoting someone above, removing someone above, or peer admin, but allows self leaving', () => {
        const clientAdmin: RoleFlags = { level: 20, maxGrantableLevel: 10, canInvite: true, canPromoteBand: false, canSeeTeamBand: false, isOwnerRole: false, canContribute: true };
        const memberRole: RoleFlags = { level: 20, maxGrantableLevel: 10, canInvite: true, canPromoteBand: false, canSeeTeamBand: true, isOwnerRole: false, canContribute: true };
        const clientMember: RoleFlags = { level: 10, maxGrantableLevel: 0, canInvite: false, canPromoteBand: false, canSeeTeamBand: false, isOwnerRole: false, canContribute: true };

        const testTree: SpaceNode[] = [space({ id: 'northwind' })];
        const memberships: MemberSnapshot[] = [
            member({ spaceId: 'northwind', userId: 'casey', role: clientAdmin }),
            member({ spaceId: 'northwind', userId: 'sam', role: memberRole }),
        ];

        // 1. Demoting someone above: Casey tries to demote Sam (currentRole level 20 > 10) to client-member
        const demoteAbove = refuseInvite({
            callerUserId: 'casey',
            inviteeUserId: 'sam',
            targetSpaceId: 'northwind',
            currentRole: memberRole,
            granted: clientMember,
            approval: 'AutoApprove',
            memberCap: null,
            spaces: testTree,
            memberships,
        });
        assert.equal(demoteAbove.ok, false);
        if (!demoteAbove.ok) assert.equal(demoteAbove.code, 'above-ceiling');

        // 2. Removing someone above: Casey tries to remove Sam (currentRole level 20 > 10) while setting role to client-member
        const removeAbove = refuseInvite({
            callerUserId: 'casey',
            inviteeUserId: 'sam',
            targetSpaceId: 'northwind',
            currentRole: memberRole,
            granted: clientMember,
            approval: 'AutoApprove',
            memberCap: null,
            spaces: testTree,
            memberships,
        });
        assert.equal(removeAbove.ok, false);
        if (!removeAbove.ok) {
            assert.equal(removeAbove.code, 'above-ceiling');
            assert.equal(removeAbove.message, 'Invite refused: that role is above the level this member may grant.');
        }

        // 3. Peer admin: Casey tries to modify another client-admin peer (currentRole level 20 > 10)
        const peerAdmin = refuseInvite({
            callerUserId: 'casey',
            inviteeUserId: 'peer',
            targetSpaceId: 'northwind',
            currentRole: clientAdmin,
            granted: clientMember,
            approval: 'AutoApprove',
            memberCap: null,
            spaces: testTree,
            memberships,
        });
        assert.equal(peerAdmin.ok, false);
        if (!peerAdmin.ok) assert.equal(peerAdmin.code, 'above-ceiling');

        // 4. Own seat through refuseInvite: caller is target, current role is above ceiling (e.g. member level 20 > 10), current-role check does not refuse it
        const selfUpdate = refuseInvite({
            callerUserId: 'sam',
            inviteeUserId: 'sam',
            targetSpaceId: 'northwind',
            currentRole: memberRole,
            granted: clientMember,
            approval: 'AutoApprove',
            memberCap: null,
            spaces: testTree,
            memberships,
        });
        assert.equal(selfUpdate.ok, true);

        // 5. Own seat self-removal helper
        assert.equal(isSelfRemoval({ callerUserId: 'casey', inviteeUserId: 'casey', nextStatus: 'Removed' }), true);
        assert.equal(isSelfRemoval({ callerUserId: 'casey', inviteeUserId: 'sam', nextStatus: 'Removed' }), false);
    });
});

describe('agent exclusion covers descendants', () => {
    const spaces: SpaceNode[] = [
        space({ id: 'root' }),
        space({ id: 'econ', parentId: 'root', agentRetrieval: 'ExcludedEntirely' }),
        space({ id: 'econ-q3', parentId: 'econ' }),
        space({ id: 'legal', parentId: 'root', agentRetrieval: 'ExcludedFromParentScope' }),
        space({ id: 'legal-memo', parentId: 'legal' }),
    ];
    const base = { callerCanRead: true, callerCanSeeTeam: true, itemBand: 'Shared' as const, spaces };
    it('excludes a descendant of an entirely excluded space', () => {
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'econ-q3', askedFromSpaceId: 'root' }), false);
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'econ-q3', askedFromSpaceId: 'econ-q3' }), false);
    });
    it('treats mixed-case ids the same as lowercase', () => {
        const upper: SpaceNode[] = [
            space({ id: 'ROOT', agentRetrieval: 'ExcludedEntirely' }),
            space({ id: 'CHILD', parentId: 'ROOT' }),
        ];
        const baseQuote = { callerCanRead: true, callerCanSeeTeam: true, itemBand: 'Shared' as const };
        assert.equal(agentMayQuote({ ...baseQuote, itemSpaceId: 'child', askedFromSpaceId: 'root', spaces: upper }), false);
        const between: SpaceNode[] = [
            space({ id: 'ROOT' }),
            space({ id: 'MID', parentId: 'ROOT', agentRetrieval: 'ExcludedFromParentScope' }),
            space({ id: 'CHILD', parentId: 'MID' }),
        ];
        assert.equal(agentMayQuote({ ...baseQuote, itemSpaceId: 'child', askedFromSpaceId: 'root', spaces: between }), false);
        const included: SpaceNode[] = [
            space({ id: 'ROOT' }),
            space({ id: 'CHILD', parentId: 'ROOT' }),
        ];
        assert.equal(agentMayQuote({ ...baseQuote, itemSpaceId: 'CHILD', askedFromSpaceId: 'ROOT', spaces: included }), true);
    });
    it('excludes a memo under a parent-excluded space when asked from above', () => {
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'legal-memo', askedFromSpaceId: 'root' }), false);
        assert.equal(agentMayQuote({ ...base, itemSpaceId: 'legal-memo', askedFromSpaceId: 'legal' }), true);
    });
});

describe('external participant persona', () => {
    const sibling: SpaceNode[] = [
        space({ id: 'root' }),
        space({ id: 'theirs', parentId: 'root' }),
        space({ id: 'ours', parentId: 'root' }),
    ];
    const memberships = [member({ spaceId: 'ours', userId: 'guest', role: guestRole, band: 'Shared' })];
    it('sees only its own space, and not the team band', () => {
        assert.deepEqual(visibleSpaces(sibling, memberships, 'guest').map((s) => s.id), ['ours']);
        assert.equal(agentMayQuote({
            callerCanRead: true,
            callerCanSeeTeam: false,
            itemBand: 'Team',
            itemSpaceId: 'ours',
            askedFromSpaceId: 'ours',
            spaces: sibling,
        }), false);
        assert.equal(agentMayQuote({
            callerCanRead: false,
            callerCanSeeTeam: false,
            itemBand: 'Shared',
            itemSpaceId: 'theirs',
            askedFromSpaceId: 'root',
            spaces: sibling,
        }), false);
    });
});

describe('authorizeTaskAssignment', () => {
    const teamMemberRole: RoleFlags = { ...guestRole, canSeeTeamBand: true, canContribute: true };
    const sharedOnlyRole: RoleFlags = { ...guestRole, canSeeTeamBand: false, canContribute: true };

    it('allows a participant to assign an ancestor member when AllowParentAssignees is on', () => {
        const decision = authorizeTaskAssignment({
            callerMayAdminister: false,
            taskSpaceId: 'discovery',
            assigneeSeatSpaceId: 'northwind',
            allowParentAssignees: true,
            taskBand: 'Shared',
            assigneeRole: teamMemberRole,
        });
        assert.equal(decision.ok, true);
    });

    it('refuses a participant assigning an ancestor member when AllowParentAssignees is off', () => {
        const decision = authorizeTaskAssignment({
            callerMayAdminister: false,
            taskSpaceId: 'discovery',
            assigneeSeatSpaceId: 'northwind',
            allowParentAssignees: false,
            taskBand: 'Shared',
            assigneeRole: teamMemberRole,
        });
        assert.equal(decision.ok, false);
        if (!decision.ok) {
            assert.equal(decision.message, 'Assignment refused: participants may not assign people seated above this space.');
        }
    });

    it('allows a participant to assign someone seated in the same space even when AllowParentAssignees is off', () => {
        const decision = authorizeTaskAssignment({
            callerMayAdminister: false,
            taskSpaceId: 'discovery',
            assigneeSeatSpaceId: 'discovery',
            allowParentAssignees: false,
            taskBand: 'Shared',
            assigneeRole: teamMemberRole,
        });
        assert.equal(decision.ok, true);
    });

    it('allows staff to assign an ancestor member even when AllowParentAssignees is off', () => {
        const decision = authorizeTaskAssignment({
            callerMayAdminister: true,
            taskSpaceId: 'discovery',
            assigneeSeatSpaceId: 'northwind',
            allowParentAssignees: false,
            taskBand: 'Shared',
            assigneeRole: teamMemberRole,
        });
        assert.equal(decision.ok, true);
    });

    it('refuses assignment of a Team task to someone who cannot see Team', () => {
        const decision = authorizeTaskAssignment({
            callerMayAdminister: true,
            taskSpaceId: 'discovery',
            assigneeSeatSpaceId: 'discovery',
            allowParentAssignees: true,
            taskBand: 'Team',
            assigneeRole: sharedOnlyRole,
        });
        assert.equal(decision.ok, false);
        if (!decision.ok) {
            assert.equal(decision.message, 'Assignment refused: a Team task cannot be given to someone who cannot see Team.');
        }
    });
});

describe('access after close in membershipReaches', () => {
    const ownerRole: RoleFlags = { level: 100, maxGrantableLevel: 100, isOwnerRole: true, canInvite: true, canContribute: true, canSeeTeamBand: true, canPromoteBand: true };
    const memberRole: RoleFlags = { level: 50, maxGrantableLevel: 50, isOwnerRole: false, canInvite: false, canContribute: true, canSeeTeamBand: true, canPromoteBand: false };
    const guestRole: RoleFlags = { level: 10, maxGrantableLevel: 10, isOwnerRole: false, canInvite: false, canContribute: false, canSeeTeamBand: false, canPromoteBand: false };

    const active = { ReadOnly: false, Visible: true, AgentRetrieval: true };
    const paused = { ReadOnly: true, Visible: true, AgentRetrieval: true };
    const closed = { ReadOnly: true, Visible: true, AgentRetrieval: true };
    const archived = { ReadOnly: true, Visible: false, AgentRetrieval: false };
    const closedDate = new Date('2026-01-01T00:00:00Z');
    const node = (id: string, extra: Partial<SpaceNode> = {}): SpaceNode => ({ id, parentId: null, inheritsMembership: true, ownerId: 'u1', agentRetrieval: 'Included', closedAt: null, ...extra });

    it('an active space grants full rights including canInvite and canContribute', () => {
        const space = node('sp1', { status: active });
        const m: MemberSnapshot = { spaceId: 'sp1', userId: 'u1', status: 'Active', band: 'Team', role: ownerRole };
        const reach = membershipReaches([space], [m], 'u1', 'sp1');
        assert.ok(reach);
        assert.equal(reach.role.canInvite, true);
        assert.equal(reach.role.canContribute, true);
    });

    it('a hidden status (Archived) reaches no one, and the owner finds their seat only with the status filter off', () => {
        const space = node('sp1', { closedAt: closedDate, status: archived });
        const m: MemberSnapshot = { spaceId: 'sp1', userId: 'u1', status: 'Active', band: 'Team', role: ownerRole };
        assert.equal(membershipReaches([space], [m], 'u1', 'sp1'), null);
        const owner = membershipReaches([space], [m], 'u1', 'sp1', new Date(), true);
        assert.ok(owner);
        assert.equal(owner.role.isOwnerRole, true);
        assert.equal(owner.role.canContribute, true, 'with the filter off nothing is stripped: the caller judges the status change itself');
    });

    for (const [name, status] of [['Paused', paused], ['Closed', closed]] as const) {
        it(`a read-only status (${name}) lets members in and strips canInvite and canContribute`, () => {
            const space = node('sp1', { closedAt: name === 'Closed' ? closedDate : null, status });
            const mOwner: MemberSnapshot = { spaceId: 'sp1', userId: 'u1', status: 'Active', band: 'Team', role: ownerRole };
            const mMember: MemberSnapshot = { spaceId: 'sp1', userId: 'u2', status: 'Active', band: 'Team', role: memberRole };
            const mGuest: MemberSnapshot = { spaceId: 'sp1', userId: 'u3', status: 'Active', band: 'Shared', role: guestRole };

            const reachOwner = membershipReaches([space], [mOwner], 'u1', 'sp1');
            assert.ok(reachOwner);
            assert.equal(reachOwner.role.canInvite, false);
            assert.equal(reachOwner.role.canContribute, false);
            assert.equal(reachOwner.role.isOwnerRole, true);
            assert.equal(reachOwner.role.canSeeTeamBand, true);

            const reachMember = membershipReaches([space], [mMember], 'u2', 'sp1');
            assert.ok(reachMember);
            assert.equal(reachMember.role.canInvite, false);
            assert.equal(reachMember.role.canContribute, false);
            assert.equal(reachMember.role.canSeeTeamBand, true);

            const reachGuest = membershipReaches([space], [mGuest], 'u3', 'sp1');
            assert.ok(reachGuest);
            assert.equal(reachGuest.role.canInvite, false);
            assert.equal(reachGuest.role.canContribute, false);
            assert.equal(reachGuest.role.canSeeTeamBand, false);
        });
    }

    it('a space of a type with no statuses yet reads from closedAt alone: open = writable and visible, closed = read-only and visible', () => {
        const open = node('open');
        const shut = node('shut', { closedAt: closedDate });
        assert.deepEqual([spaceIsVisible(open), spaceIsReadOnly(open), spaceAllowsAgentRetrieval(open)], [true, false, true]);
        assert.deepEqual([spaceIsVisible(shut), spaceIsReadOnly(shut), spaceAllowsAgentRetrieval(shut)], [true, true, true]);
        const m: MemberSnapshot = { spaceId: 'shut', userId: 'u1', status: 'Active', band: 'Team', role: memberRole };
        const reach = membershipReaches([shut], [m], 'u1', 'shut');
        assert.ok(reach);
        assert.equal(reach.role.canContribute, false);
    });

    it('the status row wins over closedAt when both are known', () => {
        // A closed space whose status still allows writes (a type that chose so) is writable; an open space whose status is read-only is not
        assert.equal(spaceIsReadOnly(node('a', { closedAt: closedDate, status: active })), false);
        assert.equal(spaceIsReadOnly(node('b', { status: paused })), true);
        assert.equal(spaceAllowsAgentRetrieval(node('c', { status: archived })), false);
    });

    it('an open sub-space under a read-only parent strips contribute and invite rights from inherited members, and a hidden parent reaches no one', () => {
        const parentSpace = node('parent1', { inheritsMembership: false, closedAt: closedDate, status: closed });
        const childSpace = node('child1', { parentId: 'parent1', status: active });
        const parentSeat: MemberSnapshot = { spaceId: 'parent1', userId: 'u1', status: 'Active', band: 'Team', role: ownerRole };

        const reach = membershipReaches([parentSpace, childSpace], [parentSeat], 'u1', 'child1');
        assert.ok(reach, 'Member reaches the open child through the closed parent');
        assert.equal(reach.role.canInvite, false, 'canInvite stripped because the parent is read-only');
        assert.equal(reach.role.canContribute, false, 'canContribute stripped because the parent is read-only');

        const hiddenParent = { ...parentSpace, status: archived };
        assert.equal(membershipReaches([hiddenParent, childSpace], [parentSeat], 'u1', 'child1'), null, 'No access to the child when the parent is hidden');

        const ownerReach = membershipReaches([hiddenParent, childSpace], [parentSeat], 'u1', 'child1', new Date(), true);
        assert.ok(ownerReach);
        assert.equal(ownerReach.role.canContribute, true, 'the status filter off preserves rights for a status change');
    });
});



describe('organization boundary', () => {
    const orgA = 'aaaaaaaa-0000-4000-8000-00000000000a';
    const orgB = 'bbbbbbbb-0000-4000-8000-00000000000b';
    // A whole tree in organization A, a root of organization B, and one row that crosses the boundary as only bad SQL could write it
    const estate: SpaceNode[] = [
        space({ id: 'a-root', organizationId: orgA }),
        space({ id: 'a-child', parentId: 'a-root', organizationId: orgA.toUpperCase() }),
        space({ id: 'a-grandchild', parentId: 'a-child', organizationId: orgA }),
        space({ id: 'b-under-a', parentId: 'a-root', organizationId: orgB }),
        space({ id: 'b-below', parentId: 'b-under-a', organizationId: orgB }),
        space({ id: 'none-under-a', parentId: 'a-root' }),
        space({ id: 'b-root', organizationId: orgB }),
    ];
    const ownerOnA = member({ spaceId: 'a-root', userId: 'ada', role: ownerRole });

    it('treats two spaces that name no organization as one, and compares ids without case', () => {
        assert.equal(sameOrganization(null, undefined), true);
        assert.equal(sameOrganization(orgA, orgA.toUpperCase()), true);
        assert.equal(sameOrganization(orgA, null), false);
        assert.equal(sameOrganization(orgA, orgB), false);
    });

    it('stamps a new sub-space with its parent organization unless it names one', () => {
        assert.equal(organizationForNewSpace({ requested: null, parentOrganizationId: orgA }), orgA);
        assert.equal(organizationForNewSpace({ requested: '  ', parentOrganizationId: orgA }), orgA);
        assert.equal(organizationForNewSpace({ requested: orgB, parentOrganizationId: orgA }), orgB);
        assert.equal(organizationForNewSpace({ requested: null, parentOrganizationId: null }), null);
    });

    it('lets a seat reach down its own organization and stops it at another, as at a sealed space', () => {
        assert.equal(membershipReaches(estate, [ownerOnA], 'ada', 'a-grandchild')?.spaceId, 'a-root');
        assert.equal(membershipReaches(estate, [ownerOnA], 'ada', 'b-under-a'), null);
        assert.equal(membershipReaches(estate, [ownerOnA], 'ada', 'b-below'), null);
        assert.equal(membershipReaches(estate, [ownerOnA], 'ada', 'none-under-a'), null);
        assert.deepEqual(visibleSpaces(estate, [ownerOnA], 'ada').map((s) => s.id).sort(), ['a-child', 'a-grandchild', 'a-root']);
    });

    it('still lets a direct seat on the other organization reach it', () => {
        const seatOnB = member({ spaceId: 'b-under-a', userId: 'bo', role: guestRole, band: 'Shared' });
        assert.equal(membershipReaches(estate, [seatOnB], 'bo', 'b-below')?.spaceId, 'b-under-a');
    });

    it('ends a roster walk at the boundary', () => {
        const seats = [ownerOnA, member({ spaceId: 'b-under-a', userId: 'bo', role: guestRole, band: 'Shared' })];
        const walk = rosterBySeat(estate, seats, 'b-below');
        assert.equal(walk.stop, 'organization');
        assert.deepEqual(walk.groups.map((g) => g.spaceId), ['b-under-a']);
        assert.equal(rosterBySeat(estate, seats, 'a-grandchild').stop, 'root');
    });

    it('takes no seat space across the boundary, up or down', () => {
        assert.deepEqual(seatSpacesForSubtree(estate, 'a-root').sort(), ['a-child', 'a-grandchild', 'a-root']);
        assert.deepEqual(seatSpacesForSubtree(estate, 'b-below').sort(), ['b-below', 'b-under-a']);
    });

    it('refuses a sub-space of another organization, created or moved in', () => {
        const created = organizationBoundaryRefusal({ kind: 'create-child', organization: { next: orgB, previous: null, parent: orgA } });
        assert.equal(created?.code, 'organization-boundary');
        assert.equal(organizationBoundaryRefusal({ kind: 'create-child', organization: { next: null, previous: null, parent: orgA } })?.code, 'organization-boundary');
        assert.equal(organizationBoundaryRefusal({ kind: 'create-child', organization: { next: orgA, previous: null, parent: orgA.toUpperCase() } }), null);
        assert.equal(organizationBoundaryRefusal({ kind: 'move', organization: { next: orgA, previous: orgA, parent: orgB } })?.code, 'organization-boundary');
        assert.equal(organizationBoundaryRefusal({ kind: 'move', organization: { next: orgA, previous: orgA, parent: orgA } }), null);
        assert.equal(organizationBoundaryRefusal({ kind: 'move', toRoot: true, organization: { next: orgA, previous: orgA, parent: null } }), null);
        assert.equal(organizationBoundaryRefusal({ kind: 'create-root', organization: { next: orgB, previous: null, parent: null } }), null);
    });

    it('refuses a change of organization on a saved space, set or cleared', () => {
        assert.equal(organizationBoundaryRefusal({ kind: 'edit', organization: { next: orgB, previous: orgA, parent: null } })?.code, 'organization-boundary');
        assert.equal(organizationBoundaryRefusal({ kind: 'edit', organization: { next: null, previous: orgA, parent: null } })?.code, 'organization-boundary');
        assert.equal(organizationBoundaryRefusal({ kind: 'edit', organization: { next: orgA, previous: null, parent: null } })?.code, 'organization-boundary');
        assert.equal(organizationBoundaryRefusal({ kind: 'edit', organization: { next: orgA, previous: orgA.toUpperCase(), parent: null } }), null);
    });

    it('judges the boundary in authorizeSpaceWrite only after the rights pass, and only when given', () => {
        const onRoot = member({ spaceId: 'a-root', userId: 'ada', role: ownerRole });
        const base = { kind: 'create-child' as const, callerUserId: 'ada', callerMayAdminister: false, nextOwnerId: 'ada', here: null, onParent: onRoot };
        assert.equal(authorizeSpaceWrite(base).ok, true);
        const refused = authorizeSpaceWrite({ ...base, organization: { next: orgB, previous: null, parent: orgA } });
        assert.equal(refused.ok, false);
        if (!refused.ok) assert.equal(refused.code, 'organization-boundary');
        assert.equal(authorizeSpaceWrite({ ...base, organization: { next: orgA, previous: null, parent: orgA } }).ok, true);
        const noRights = authorizeSpaceWrite({ ...base, onParent: null, organization: { next: orgB, previous: null, parent: orgA } });
        assert.equal(!noRights.ok && noRights.code, 'not-a-member');
    });

    it('refuses moving an item to a space of another organization, even for someone seated on both', () => {
        const now = new Date('2026-09-22T00:00:00Z');
        const seats = [ownerOnA, member({ spaceId: 'b-root', userId: 'ada', role: ownerRole })];
        const crossing = authorizeItemWrite({ callerUserId: 'ada', previousSpaceId: 'a-child', nextSpaceId: 'b-root', previousBand: 'Team', nextBand: 'Team', now, spaces: estate, memberships: seats });
        assert.equal(crossing.ok, false);
        if (!crossing.ok) assert.equal(crossing.code, 'organization-boundary');
        const within = authorizeItemWrite({ callerUserId: 'ada', previousSpaceId: 'a-child', nextSpaceId: 'a-grandchild', previousBand: 'Team', nextBand: 'Team', now, spaces: estate, memberships: seats });
        assert.equal(within.ok, true);
    });

    it('changes nothing for a host whose spaces name no organization', () => {
        const seats = [member({ spaceId: 'root', userId: 'ada', role: ownerRole })];
        assert.equal(membershipReaches(tree, seats, 'ada', 'grandchild')?.spaceId, 'root');
        assert.equal(rosterBySeat(tree, seats, 'grandchild').stop, 'root');
    });
});
