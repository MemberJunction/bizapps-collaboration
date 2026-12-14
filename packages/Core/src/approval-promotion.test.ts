import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    evaluateDraftApprovalTaskVisibility,
    evaluateGovernanceGateMutationAuthority,
    evaluateGovernedApprovalAuthority,
} from './approval-promotion.ts';
import type { MemberSnapshot } from './rules.ts';

function makeMember(overrides: Partial<MemberSnapshot['role']> = {}, band: 'Team' | 'Shared' = 'Shared'): MemberSnapshot {
    return {
        spaceId: 'space-1',
        userId: 'user-1',
        status: 'Active',
        band,
        role: {
            level: 50,
            maxGrantableLevel: 50,
            canInvite: false,
            canPromoteBand: false,
            canSeeTeamBand: band === 'Team',
            isOwnerRole: false,
            canContribute: true,
            ...overrides,
        },
    };
}

describe('ApprovalAudienceBand & AuthorizedSignatory rules', () => {
    it('keeps Team-band draft tasks private from Shared members while allowing Shared/Tiered visibility', () => {
        const sharedEmployee = makeMember({ canSeeTeamBand: false }, 'Shared');

        assert.equal(
            evaluateDraftApprovalTaskVisibility({
                callerReach: sharedEmployee,
                itemBand: 'Team',
                isAdmin: false,
            }).allowed,
            false,
        );

        assert.equal(
            evaluateDraftApprovalTaskVisibility({
                callerReach: sharedEmployee,
                itemBand: 'Shared',
                isAdmin: false,
                approvalAudienceBand: 'Shared',
            }).allowed,
            true,
        );

        assert.equal(
            evaluateDraftApprovalTaskVisibility({
                callerReach: sharedEmployee,
                itemBand: 'Shared',
                isAdmin: false,
                approvalAudienceBand: 'Tiered',
            }).allowed,
            true,
        );
    });

    it('blocks non-signatory Shared employees from approving Shared/Tiered governed flows', () => {
        const regularEmployee = makeMember({ canApproveGovernedFlows: false }, 'Shared');
        const verdict = evaluateGovernedApprovalAuthority({
            callerUserId: 'user-1',
            callerReach: regularEmployee,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
            audienceBand: 'Shared',
        });
        assert.equal(verdict.allowed, false);
        if (!verdict.allowed) {
            assert.equal(verdict.code, 'SIGNATORY_REQUIRED');
        }
    });

    it('allows AuthorizedSignatory to approve Shared and Tiered governed flows', () => {
        const signatory = makeMember({ canApproveGovernedFlows: true }, 'Shared');
        const sharedVerdict = evaluateGovernedApprovalAuthority({
            callerUserId: 'user-sig',
            callerReach: signatory,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
            audienceBand: 'Shared',
        });
        assert.deepEqual(sharedVerdict, { allowed: true, authoritySource: 'AuthorizedSignatory' });

        const tieredVerdict = evaluateGovernedApprovalAuthority({
            callerUserId: 'user-sig',
            callerReach: signatory,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
            audienceBand: 'Tiered',
        });
        assert.deepEqual(tieredVerdict, { allowed: true, authoritySource: 'AuthorizedSignatory' });
    });

    it('blocks Shared signatories from Team-band approvals while permitting Team promoters on Tiered', () => {
        const sharedSignatory = makeMember({ canSeeTeamBand: false, canApproveGovernedFlows: true }, 'Shared');
        const teamBlocked = evaluateGovernedApprovalAuthority({
            callerUserId: 'user-sig',
            callerReach: sharedSignatory,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
            audienceBand: 'Team',
        });
        assert.equal(teamBlocked.allowed, false);
        if (!teamBlocked.allowed) {
            assert.equal(teamBlocked.code, 'PRIVACY_DENIED');
        }

        const teamPromoter = makeMember({ canSeeTeamBand: true, canPromoteBand: true }, 'Team');
        const tieredAllowed = evaluateGovernedApprovalAuthority({
            callerUserId: 'user-team',
            callerReach: teamPromoter,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
            audienceBand: 'Tiered',
        });
        assert.deepEqual(tieredAllowed, { allowed: true, authoritySource: 'TeamPromoter' });
    });

    it('enforces CanManageGovernanceGates for governance gate mutations', () => {
        const regularSignatory = makeMember({ canApproveGovernedFlows: true, canManageGovernanceGates: false }, 'Shared');
        const denied = evaluateGovernanceGateMutationAuthority({
            callerUserId: 'user-sig',
            callerReach: regularSignatory,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
        });
        assert.equal(denied.allowed, false);

        const gateAdmin = makeMember({ canManageGovernanceGates: true }, 'Shared');
        const allowed = evaluateGovernanceGateMutationAuthority({
            callerUserId: 'user-gate',
            callerReach: gateAdmin,
            isAdmin: false,
            isSpaceOwner: false,
            spaceReadOnly: false,
        });
        assert.deepEqual(allowed, { allowed: true, authoritySource: 'GovernanceGateManager' });
    });
});
