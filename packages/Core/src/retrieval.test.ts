import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    effectiveRetrievalScope,
    agentMayQuoteCandidate,
    type PrincipalReach,
    type AgentCandidateItem,
} from './retrieval.ts';
import { normalizeAssistantIndexingPolicy, type SpaceNode } from './rules.ts';

describe('Audience-Bounded Retrieval & Verification Matrix (§ 10)', () => {
    // ------------------------------------------------------------------------
    // Test World Definition
    // ------------------------------------------------------------------------
    const boardSpace: SpaceNode = {
        id: 'space-board',
        parentId: null,
        inheritsMembership: false,
        ownerId: 'user-admin',
        agentRetrieval: 'Included',
    };

    const compSpace: SpaceNode = {
        id: 'space-compensation',
        parentId: 'space-board',
        inheritsMembership: false, // Sealed / sub-spaces keep own membership
        ownerId: 'user-admin',
        agentRetrieval: 'Included',
    };

    const acmeSpace: SpaceNode = {
        id: 'space-acme',
        parentId: null,
        inheritsMembership: false,
        ownerId: 'user-admin',
        agentRetrieval: 'Included',
    };

    const acmeEngagementSpace: SpaceNode = {
        id: 'space-acme-engagement',
        parentId: 'space-acme',
        inheritsMembership: true,
        ownerId: 'user-admin',
        agentRetrieval: 'Included',
    };

    const testSpaces: SpaceNode[] = [boardSpace, compSpace, acmeSpace, acmeEngagementSpace];

    // Personas:
    // Director D: Board and Compensation (both Team band)
    const directorD: PrincipalReach = {
        userId: 'user-d',
        reachableSpaceIds: ['space-board', 'space-compensation'],
        canSeeTeamSpaceIds: ['space-board', 'space-compensation'],
        isInternalOrg: true,
    };

    // Director E: Board only (Team band)
    const directorE: PrincipalReach = {
        userId: 'user-e',
        reachableSpaceIds: ['space-board'],
        canSeeTeamSpaceIds: ['space-board'],
        isInternalOrg: true,
    };

    // Outside director O: Board only (Shared band)
    const outsideDirectorO: PrincipalReach = {
        userId: 'user-o',
        reachableSpaceIds: ['space-board'],
        canSeeTeamSpaceIds: [], // Shared only
        isInternalOrg: false,
    };

    // Consultant C: Acme and Acme Engagement (Team band on both)
    const consultantC: PrincipalReach = {
        userId: 'user-c',
        reachableSpaceIds: ['space-acme', 'space-acme-engagement'],
        canSeeTeamSpaceIds: ['space-acme', 'space-acme-engagement'],
        isInternalOrg: true,
    };

    // Client K: Acme (Shared band only)
    const clientK: PrincipalReach = {
        userId: 'user-k',
        reachableSpaceIds: ['space-acme'],
        canSeeTeamSpaceIds: [], // Shared only
        isInternalOrg: false,
    };

    // Stranger S: No seats
    const strangerS: PrincipalReach = {
        userId: 'user-s',
        reachableSpaceIds: [],
        canSeeTeamSpaceIds: [],
        isInternalOrg: false,
    };

    const allReaches: PrincipalReach[] = [
        directorD,
        directorE,
        outsideDirectorO,
        consultantC,
        clientK,
        strangerS,
    ];

    // ------------------------------------------------------------------------
    // Matrix Row 1: D, private chat, scope 'everything'
    // Expected: Uses Board and Compensation material (Team band on both)
    // ------------------------------------------------------------------------
    it('Matrix 1: Director D in private chat with scope everything can retrieve Board and Compensation', () => {
        const scope = effectiveRetrievalScope({
            audience: {
                principals: ['user-d'],
                mode: 'Private',
                narrowing: 'Everything',
            },
            spaces: testSpaces,
            principalReaches: allReaches,
        });

        assert.equal(scope.allowedSpaceIds.length, 2);
        assert.ok(scope.allowedSpaceIds.includes('space-board'));
        assert.ok(scope.allowedSpaceIds.includes('space-compensation'));
        assert.equal(scope.spaceBands.get('space-board'), 'Team');
        assert.equal(scope.spaceBands.get('space-compensation'), 'Team');
        assert.equal(scope.allowedBand, 'Team');

        // Can quote Team item from Compensation
        const compItem: AgentCandidateItem = {
            id: 'item-1',
            spaceId: 'space-compensation',
            band: 'Team',
        };
        const quoteDecision = agentMayQuoteCandidate(compItem, scope);
        assert.equal(quoteDecision.allowed, true);
    });

    // ------------------------------------------------------------------------
    // Matrix Row 2: D, private chat from Board, scope 'this space'
    // Expected: Board only (Compensation excluded by narrowing)
    // ------------------------------------------------------------------------
    it('Matrix 2: Director D in private chat scoped to ThisSpace retrieves Board only', () => {
        const scope = effectiveRetrievalScope({
            audience: {
                principals: ['user-d'],
                mode: 'Private',
                anchorSpaceId: 'space-board',
                narrowing: 'ThisSpace',
            },
            spaces: testSpaces,
            principalReaches: allReaches,
        });

        assert.deepEqual(scope.allowedSpaceIds, ['space-board']);
        assert.equal(scope.spaceBands.get('space-board'), 'Team');

        // Cannot quote Compensation item
        const compItem: AgentCandidateItem = {
            id: 'item-1',
            spaceId: 'space-compensation',
            band: 'Team',
        };
        const quoteDecision = agentMayQuoteCandidate(compItem, scope);
        assert.equal(quoteDecision.allowed, false);
        assert.match(quoteDecision.reason ?? '', /not within the effective retrieval scope/);
    });

    // ------------------------------------------------------------------------
    // Matrix Row 3: D and E in the Board's room
    // Expected: No Compensation material in retrieval, the answer, or access log
    // ------------------------------------------------------------------------
    it('Matrix 3: D and E in Board room intersection excludes Compensation material', () => {
        const scope = effectiveRetrievalScope({
            audience: {
                principals: ['user-d', 'user-e'],
                mode: 'Shared',
                anchorSpaceId: 'space-board',
                narrowing: 'ThisSpaceAndSubspaces',
            },
            spaces: testSpaces,
            principalReaches: allReaches,
        });

        // Intersection between D and E is only 'space-board'
        assert.deepEqual(scope.allowedSpaceIds, ['space-board']);
        assert.equal(scope.spaceBands.get('space-board'), 'Team');

        // Refusal for Compensation material
        const compItem: AgentCandidateItem = {
            id: 'comp-exec-salary',
            spaceId: 'space-compensation',
            band: 'Team',
        };
        const quoteDecision = agentMayQuoteCandidate(compItem, scope);
        assert.equal(quoteDecision.allowed, false);
        assert.match(quoteDecision.reason ?? '', /not within the effective retrieval scope/);
    });

    // ------------------------------------------------------------------------
    // Matrix Row 5: C alone asks about Acme
    // Expected: Team and Shared in Acme and its sub-space
    // ------------------------------------------------------------------------
    it('Matrix 5: Consultant C alone retrieves Team and Shared from Acme and sub-spaces', () => {
        const scope = effectiveRetrievalScope({
            audience: {
                principals: ['user-c'],
                mode: 'Private',
                anchorSpaceId: 'space-acme',
                narrowing: 'ThisSpaceAndSubspaces',
            },
            spaces: testSpaces,
            principalReaches: allReaches,
        });

        assert.equal(scope.allowedSpaceIds.length, 2);
        assert.ok(scope.allowedSpaceIds.includes('space-acme'));
        assert.ok(scope.allowedSpaceIds.includes('space-acme-engagement'));
        assert.equal(scope.spaceBands.get('space-acme'), 'Team');
        assert.equal(scope.spaceBands.get('space-acme-engagement'), 'Team');

        const teamItem: AgentCandidateItem = {
            id: 'item-deliverable-draft',
            spaceId: 'space-acme',
            band: 'Team',
        };
        assert.equal(agentMayQuoteCandidate(teamItem, scope).allowed, true);
    });

    // ------------------------------------------------------------------------
    // Matrix Row 6: C and K in the Acme room
    // Expected: Shared only! (K cannot see Team)
    // ------------------------------------------------------------------------
    it('Matrix 6: C and K in Acme room bounds retrieval to Shared only', () => {
        const scope = effectiveRetrievalScope({
            audience: {
                principals: ['user-c', 'user-k'],
                mode: 'Shared',
                anchorSpaceId: 'space-acme',
            },
            spaces: testSpaces,
            principalReaches: allReaches,
        });

        assert.deepEqual(scope.allowedSpaceIds, ['space-acme']);
        // Effective band MUST be 'Shared' because K cannot see Team
        assert.equal(scope.spaceBands.get('space-acme'), 'Shared');
        assert.equal(scope.allowedBand, 'Shared');

        // Shared item is allowed
        const sharedItem: AgentCandidateItem = {
            id: 'item-final-deck',
            spaceId: 'space-acme',
            band: 'Shared',
        };
        assert.equal(agentMayQuoteCandidate(sharedItem, scope).allowed, true);

        // Team item is REFUSED
        const teamItem: AgentCandidateItem = {
            id: 'item-internal-rate-sheet',
            spaceId: 'space-acme',
            band: 'Team',
        };
        const quoteDecision = agentMayQuoteCandidate(teamItem, scope);
        assert.equal(quoteDecision.allowed, false);
        assert.match(quoteDecision.reason ?? '', /Team-band material.*cannot be quoted/);
    });

    // ------------------------------------------------------------------------
    // Matrix Row 8: Mixed Teams channel with an unmapped member
    // Expected: Only Public knowledge; no space material
    // ------------------------------------------------------------------------
    it('Matrix 8: Mixed channel with an unmapped member allows only Public knowledge', () => {
        const scope = effectiveRetrievalScope({
            audience: {
                principals: ['user-k', 'user-unknown-external'],
                mode: 'Shared',
                hasUnmappedPrincipal: true,
            },
            spaces: testSpaces,
            principalReaches: allReaches,
        });

        assert.deepEqual(scope.allowedSpaceIds, []);

        // Space item refused
        const spaceItem: AgentCandidateItem = {
            id: 'item-shared',
            spaceId: 'space-acme',
            band: 'Shared',
        };
        const quoteDecision = agentMayQuoteCandidate(spaceItem, scope);
        assert.equal(quoteDecision.allowed, false);

        // Organization knowledge refused
        const orgItem: AgentCandidateItem = {
            id: 'kb-methodology',
            spaceId: '',
            band: 'Shared',
            classification: 'Organization',
        };
        assert.equal(agentMayQuoteCandidate(orgItem, scope).allowed, false);

        // Public knowledge allowed
        const publicItem: AgentCandidateItem = {
            id: 'kb-public-whitepaper',
            spaceId: '',
            band: 'Shared',
            classification: 'Public',
        };
        assert.equal(agentMayQuoteCandidate(publicItem, scope).allowed, true);
    });

    // ------------------------------------------------------------------------
    // Additional Edge Cases: ExcludedEntirely and ExcludedFromParentScope
    // ------------------------------------------------------------------------
    it('respects ExcludedEntirely and ExcludedFromParentScope on spaces', () => {
        const privateSubSpace: SpaceNode = {
            id: 'space-private-notes',
            parentId: 'space-board',
            inheritsMembership: false,
            ownerId: 'user-admin',
            agentRetrieval: 'ExcludedEntirely',
        };

        const isolatedSubSpace: SpaceNode = {
            id: 'space-isolated',
            parentId: 'space-board',
            inheritsMembership: false,
            ownerId: 'user-admin',
            agentRetrieval: 'ExcludedFromParentScope',
        };

        const spacesWithSpecial: SpaceNode[] = [
            boardSpace,
            privateSubSpace,
            isolatedSubSpace,
        ];

        const userWithAll: PrincipalReach = {
            userId: 'user-super',
            reachableSpaceIds: ['space-board', 'space-private-notes', 'space-isolated'],
            canSeeTeamSpaceIds: ['space-board', 'space-private-notes', 'space-isolated'],
            isInternalOrg: true,
        };

        // Queried from board: isolated and excluded-entirely sub-spaces should be omitted
        const scopeFromParent = effectiveRetrievalScope({
            audience: {
                principals: ['user-super'],
                anchorSpaceId: 'space-board',
                narrowing: 'ThisSpaceAndSubspaces',
            },
            spaces: spacesWithSpecial,
            principalReaches: [userWithAll],
        });

        assert.deepEqual(scopeFromParent.allowedSpaceIds, ['space-board']);

        // Queried from isolated space directly: isolated is included, but excluded-entirely is still omitted
        const scopeDirect = effectiveRetrievalScope({
            audience: {
                principals: ['user-super'],
                anchorSpaceId: 'space-isolated',
                narrowing: 'ThisSpaceAndSubspaces',
            },
            spaces: spacesWithSpecial,
            principalReaches: [userWithAll],
        });

        assert.deepEqual(scopeDirect.allowedSpaceIds, ['space-isolated']);
    });

    it('refuses Private or Caller mode if audience has multiple principals', () => {
        const userA: PrincipalReach = {
            userId: 'user-a',
            reachableSpaceIds: ['space-board'],
            canSeeTeamSpaceIds: ['space-board'],
            isInternalOrg: true,
        };
        const userB: PrincipalReach = {
            userId: 'user-b',
            reachableSpaceIds: ['space-board'],
            canSeeTeamSpaceIds: ['space-board'],
            isInternalOrg: true,
        };

        const scopePrivateMulti = effectiveRetrievalScope({
            audience: {
                principals: ['user-a', 'user-b'],
                mode: 'Private',
            },
            spaces: [boardSpace],
            principalReaches: [userA, userB],
        });
        assert.deepEqual(scopePrivateMulti.allowedSpaceIds, [], 'Private mode with >1 principal must return empty allowedSpaceIds');

        const scopeCallerMulti = effectiveRetrievalScope({
            audience: {
                principals: ['user-a', 'user-b'],
                mode: 'Caller',
            },
            spaces: [boardSpace],
            principalReaches: [userA, userB],
        });
        assert.deepEqual(scopeCallerMulti.allowedSpaceIds, [], 'Caller mode with >1 principal must return empty allowedSpaceIds');
    });

    it('excludes ExcludedFromParentScope space when question does not originate from that space', () => {
        const isolatedSpace: SpaceNode = {
            id: 'space-isolated-only',
            parentId: null,
            inheritsMembership: false,
            ownerId: 'user-admin',
            agentRetrieval: 'ExcludedFromParentScope',
        };
        const user: PrincipalReach = {
            userId: 'user-a',
            reachableSpaceIds: ['space-isolated-only'],
            canSeeTeamSpaceIds: ['space-isolated-only'],
            isInternalOrg: true,
        };

        // Queried without an anchor (e.g. cross-space chat): must NOT include isolated space
        const scopeNoAnchor = effectiveRetrievalScope({
            audience: {
                principals: ['user-a'],
                mode: 'Private',
                anchorSpaceId: null,
            },
            spaces: [isolatedSpace],
            principalReaches: [user],
        });
        assert.deepEqual(scopeNoAnchor.allowedSpaceIds, [], 'ExcludedFromParentScope without matching anchor must be excluded');

        // Queried with anchor matching the space: MUST include isolated space
        const scopeMatchingAnchor = effectiveRetrievalScope({
            audience: {
                principals: ['user-a'],
                mode: 'Private',
                anchorSpaceId: 'space-isolated-only',
            },
            spaces: [isolatedSpace],
            principalReaches: [user],
        });
        assert.deepEqual(scopeMatchingAnchor.allowedSpaceIds, ['space-isolated-only'], 'ExcludedFromParentScope with matching anchor must be included');
    });

    it('enforces AgentRetrieval floor under Everything narrowing (ExcludedEntirely on ancestor/self and ExcludedFromParentScope on non-anchor)', () => {
        const excludedParent: SpaceNode = {
            id: 'space-excluded-parent',
            parentId: null,
            inheritsMembership: true,
            ownerId: 'user-admin',
            agentRetrieval: 'ExcludedEntirely',
        };
        const childOfExcludedParent: SpaceNode = {
            id: 'space-child-of-excluded',
            parentId: 'space-excluded-parent',
            inheritsMembership: true,
            ownerId: 'user-admin',
            agentRetrieval: 'Included',
        };
        const siblingIsolated: SpaceNode = {
            id: 'space-sibling-isolated',
            parentId: 'space-board',
            inheritsMembership: true,
            ownerId: 'user-admin',
            agentRetrieval: 'ExcludedFromParentScope',
        };
        const user: PrincipalReach = {
            userId: 'user-a',
            reachableSpaceIds: ['space-board', 'space-acme', 'space-excluded-parent', 'space-child-of-excluded', 'space-sibling-isolated'],
            canSeeTeamSpaceIds: ['space-board', 'space-excluded-parent', 'space-child-of-excluded', 'space-sibling-isolated'],
            isInternalOrg: true,
        };

        const scopeEverything = effectiveRetrievalScope({
            audience: {
                principals: ['user-a'],
                mode: 'Private',
                anchorSpaceId: 'space-child-of-excluded',
                narrowing: 'Everything',
            },
            spaces: [boardSpace, acmeSpace, excludedParent, childOfExcludedParent, siblingIsolated],
            principalReaches: [user],
        });

        assert.deepEqual(
            [...scopeEverything.allowedSpaceIds].sort(),
            ['space-acme', 'space-board'],
            'Everything narrowing must still exclude child of ExcludedEntirely parent and non-anchor ExcludedFromParentScope space'
        );
        assert.equal(scopeEverything.spaceBands.get('space-board'), 'Team');
        assert.equal(scopeEverything.spaceBands.get('space-acme'), 'Shared');
    });
});

describe('closure and cycles in the retrieval scope (item 28)', () => {
    const open: SpaceNode = { id: 'open', parentId: null, inheritsMembership: false, ownerId: 'u', agentRetrieval: 'Included' };
    const closedNoStatuses: SpaceNode = { ...open, id: 'closed-plain', closedAt: '2026-01-01T00:00:00Z' };
    const archived: SpaceNode = { ...open, id: 'archived', closedAt: '2026-01-01T00:00:00Z', status: { ReadOnly: true, Visible: true, AgentRetrieval: false } };
    const reach: PrincipalReach = { userId: 'u', reachableSpaceIds: ['open', 'closed-plain', 'archived'], canSeeTeamSpaceIds: ['open', 'closed-plain', 'archived'], isInternalOrg: true };

    it('leaves out a space whose status allows no agent retrieval, and keeps a closed space of a type with no statuses', () => {
        const result = effectiveRetrievalScope({ audience: { principals: ['u'], mode: 'Private' }, spaces: [open, closedNoStatuses, archived], principalReaches: [reach] });
        assert.deepEqual([...result.allowedSpaceIds].sort(), ['closed-plain', 'open']);
    });

    it('ends the walk to the root at a space it has seen, so a cycle in the parent links cannot hang it', () => {
        const a: SpaceNode = { ...open, id: 'a', parentId: 'b' };
        const b: SpaceNode = { ...open, id: 'b', parentId: 'a' };
        const cyclic: PrincipalReach = { userId: 'u', reachableSpaceIds: ['a', 'b'], canSeeTeamSpaceIds: [], isInternalOrg: true };
        const result = effectiveRetrievalScope({ audience: { principals: ['u'], mode: 'Private' }, spaces: [a, b], principalReaches: [cyclic] });
        assert.deepEqual([...result.allowedSpaceIds].sort(), ['a', 'b']);
        assert.equal(result.allowedBand, 'Shared');
    });

    it('enforces AssistantIndexingPolicy (Excluded and Self Only, plus legacy aliases) in effectiveRetrievalScope', () => {
        assert.equal(normalizeAssistantIndexingPolicy(null), 'Included');
        assert.equal(normalizeAssistantIndexingPolicy('in'), 'Included');
        assert.equal(normalizeAssistantIndexingPolicy('self'), 'Self Only');
        assert.equal(normalizeAssistantIndexingPolicy('off'), 'Excluded');

        const rootSpace: SpaceNode = {
            id: 'root-space',
            parentId: null,
            inheritsMembership: false,
            ownerId: 'u',
            agentRetrieval: 'Included',
            assistantIndexingPolicy: 'Included',
        };
        const selfOnlyChild: SpaceNode = {
            id: 'child-self-only',
            parentId: 'root-space',
            inheritsMembership: true,
            ownerId: 'u',
            agentRetrieval: 'Included',
            assistantIndexingPolicy: 'Self Only',
        };
        const excludedChild: SpaceNode = {
            id: 'child-excluded',
            parentId: 'root-space',
            inheritsMembership: true,
            ownerId: 'u',
            agentRetrieval: 'Included',
            assistantIndexingPolicy: 'Excluded',
        };
        const legacySelfChild: SpaceNode = {
            id: 'child-legacy-self',
            parentId: 'root-space',
            inheritsMembership: true,
            ownerId: 'u',
            agentRetrieval: 'Included',
            assistantIndexingPolicy: 'self',
        };
        const legacyOffChild: SpaceNode = {
            id: 'child-legacy-off',
            parentId: 'root-space',
            inheritsMembership: true,
            ownerId: 'u',
            agentRetrieval: 'Included',
            assistantIndexingPolicy: 'off',
        };
        const childReach: PrincipalReach = {
            userId: 'u',
            reachableSpaceIds: ['root-space', 'child-self-only', 'child-excluded', 'child-legacy-self', 'child-legacy-off'],
            canSeeTeamSpaceIds: ['root-space', 'child-self-only', 'child-excluded', 'child-legacy-self', 'child-legacy-off'],
            isInternalOrg: true,
        };
        const tree = [rootSpace, selfOnlyChild, excludedChild, legacySelfChild, legacyOffChild];

        // Anchored at root: Self Only and Excluded children are excluded from parent retrieval
        const fromRoot = effectiveRetrievalScope({
            audience: { principals: ['u'], mode: 'Private', anchorSpaceId: 'root-space', narrowing: 'ThisSpaceAndSubspaces' },
            spaces: tree,
            principalReaches: [childReach],
        });
        assert.deepEqual(fromRoot.allowedSpaceIds, ['root-space']);

        // Anchored directly at Self Only child: included directly
        const directSelfOnly = effectiveRetrievalScope({
            audience: { principals: ['u'], mode: 'Private', anchorSpaceId: 'child-self-only', narrowing: 'ThisSpaceAndSubspaces' },
            spaces: tree,
            principalReaches: [childReach],
        });
        assert.deepEqual(directSelfOnly.allowedSpaceIds, ['child-self-only']);

        // Anchored directly at Excluded child: still excluded completely
        const directExcluded = effectiveRetrievalScope({
            audience: { principals: ['u'], mode: 'Private', anchorSpaceId: 'child-excluded', narrowing: 'ThisSpaceAndSubspaces' },
            spaces: tree,
            principalReaches: [childReach],
        });
        assert.deepEqual(directExcluded.allowedSpaceIds, []);

        // No anchor (Everything): Self Only and Excluded are excluded
        const everything = effectiveRetrievalScope({
            audience: { principals: ['u'], mode: 'Private', narrowing: 'Everything' },
            spaces: tree,
            principalReaches: [childReach],
        });
        assert.deepEqual(everything.allowedSpaceIds, ['root-space']);
    });
});
