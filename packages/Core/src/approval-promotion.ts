/**
 * CA-2, CA-3 & CA-4 Pure Approval Promotion Rules:
 * - Team-band privacy on draft approval tasks and linked draft payloads (CA-3).
 * - Standing TaskDecision & promote-authority gating before promoting Team drafts to Shared (CA-2).
 * - Per-root delivery principal requirement without silent fallback to caller identity (CA-4).
 */
import type { Band, MemberSnapshot } from './rules.ts';

export type ApprovalTaskStatus = 'Open' | 'InProgress' | 'Completed' | 'Cancelled' | 'Blocked';

/**
 * Audience routing band for approval tasks and governed flow decisions:
 * - `'Team'`: visible and actionable only by internal Team-band staff (`canSeeTeamBand`).
 * - `'Shared'`: visible to Shared-band participants; approving governed flows still requires
 *   explicit authorized signatory authority (`canApproveGovernedFlows`, owner, or admin).
 * - `'Tiered'`: visible on Shared band, requiring either an authorized client signatory or
 *   internal Team promote authority (`canSeeTeamBand && canPromoteBand`).
 */
export type ApprovalAudienceBand = 'Team' | 'Shared' | 'Tiered';

export interface AuthorizedSignatoryCapabilities {  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    readonly canApproveGovernedFlows: boolean;
    readonly canManageGovernanceGates: boolean;
}

export interface GovernedApprovalAuthorityInput {  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    readonly callerUserId: string | null | undefined;
    readonly callerReach: MemberSnapshot | null;
    readonly isAdmin: boolean;
    readonly isSpaceOwner: boolean;
    readonly spaceReadOnly: boolean;
    readonly audienceBand: ApprovalAudienceBand;
    readonly requiresSignatory?: boolean;
}

export type GovernedApprovalAuthorityVerdict =  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    | { readonly allowed: true; readonly authoritySource: 'Admin' | 'SpaceOwner' | 'AuthorizedSignatory' | 'TeamPromoter' }
    | { readonly allowed: false; readonly code: 'UNAUTHORIZED' | 'PRIVACY_DENIED' | 'READ_ONLY' | 'SIGNATORY_REQUIRED'; readonly reason: string };

export interface GovernanceGateMutationInput {  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    readonly callerUserId: string | null | undefined;
    readonly callerReach: MemberSnapshot | null;
    readonly isAdmin: boolean;
    readonly isSpaceOwner: boolean;
    readonly spaceReadOnly: boolean;
}

export type GovernanceGateMutationVerdict =  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
    | { readonly allowed: true; readonly authoritySource: 'Admin' | 'SpaceOwner' | 'GovernanceGateManager' }
    | { readonly allowed: false; readonly code: 'UNAUTHORIZED' | 'READ_ONLY' | 'SIGNATORY_REQUIRED'; readonly reason: string };

export interface DraftVisibilityDecision {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    allowed: boolean;
    reason: string;
}

export interface ApprovalPromotionGateInput {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    callerUserId: string | null | undefined;
    callerReach: MemberSnapshot | null;
    isAdmin: boolean;
    isSpaceOwner: boolean;
    spaceReadOnly: boolean;
    itemBand: Band;
    taskStatus: ApprovalTaskStatus | string;
    hasApprovingDecision: boolean;
    hasRejectionDecision: boolean;
    deliveryPrincipalUserId: string | null | undefined;
}

export type ApprovalPromotionGateVerdict =  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    | { ok: true; deliveryPrincipalUserId: string }
    | { ok: false; code: 'UNAUTHORIZED' | 'PRIVACY_DENIED' | 'READ_ONLY' | 'INVALID_STATE' | 'MISSING_DECISION' | 'MISSING_PRINCIPAL'; message: string };

/**
 * Evaluates Team-band privacy for reading or enumerating a draft approval task or linked draft payload (CA-3).
 * Shared-band participants and non-Team callers are strictly denied access to Team-band draft approval tasks.
 */
export function evaluateDraftApprovalTaskVisibility(input: {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    callerReach: MemberSnapshot | null;
    itemBand: Band;
    isAdmin: boolean;
    approvalAudienceBand?: ApprovalAudienceBand;
}): DraftVisibilityDecision {
    if (input.isAdmin) {
        return { allowed: true, reason: 'Caller holds space administration authorization.' };
    }
    if (!input.callerReach) {
        return { allowed: false, reason: 'Access denied: caller does not hold an active seat reaching this space.' };
    }
    const effectiveAudience: ApprovalAudienceBand = input.approvalAudienceBand ?? (input.itemBand === 'Team' ? 'Team' : 'Shared');
    if ((effectiveAudience === 'Team' || input.itemBand === 'Team') && effectiveAudience === 'Team' && !input.callerReach.role.canSeeTeamBand) {
        return {
            allowed: false,
            reason: 'Access denied: Team-band draft approval tasks and draft payloads are private to Team members prior to promotion.',
        };
    }
    return { allowed: true, reason: `Caller reach permits ${effectiveAudience}-band approval visibility.` };
}

/**
 * Evaluates whether a caller may approve or reject a governed operational flow decision
 * routed to `audienceBand` (`Team | Shared | Tiered`).
 * Non-signatory Shared-band employees can read Shared items but are strictly refused
 * from approving governed flows unless they hold `canApproveGovernedFlows`, owner, or admin rights.
 */
export function evaluateGovernedApprovalAuthority(input: GovernedApprovalAuthorityInput): GovernedApprovalAuthorityVerdict {  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    if (!input.callerUserId || !input.callerUserId.trim()) {
        return { allowed: false, code: 'UNAUTHORIZED', reason: 'Approval refused: signed-in caller is required.' };
    }
    if (input.spaceReadOnly) {
        return { allowed: false, code: 'READ_ONLY', reason: 'Approval refused: space is read-only or closed.' };
    }
    if (input.isAdmin) {
        return { allowed: true, authoritySource: 'Admin' };
    }
    if (!input.callerReach) {
        return { allowed: false, code: 'PRIVACY_DENIED', reason: 'Approval refused: caller does not hold an active seat reaching this space.' };
    }
    if (input.audienceBand === 'Team') {
        if (!input.callerReach.role.canSeeTeamBand) {
            return {
                allowed: false,
                code: 'PRIVACY_DENIED',
                reason: 'Approval refused: Team-band approval decisions are restricted to Team members.',
            };
        }
        if (input.isSpaceOwner) {
            return { allowed: true, authoritySource: 'SpaceOwner' };
        }
        if (input.callerReach.role.canApproveGovernedFlows) {
            return { allowed: true, authoritySource: 'AuthorizedSignatory' };
        }
        if (!input.requiresSignatory && input.callerReach.role.canPromoteBand) {
            return { allowed: true, authoritySource: 'TeamPromoter' };
        }
        return {
            allowed: false,
            code: 'SIGNATORY_REQUIRED',
            reason: 'Approval refused: caller lacks authorized signatory or Team approval authority.',
        };
    }
    if (input.isSpaceOwner) {
        return { allowed: true, authoritySource: 'SpaceOwner' };
    }
    if (input.callerReach.role.canApproveGovernedFlows) {
        return { allowed: true, authoritySource: 'AuthorizedSignatory' };
    }
    if (input.audienceBand === 'Tiered' && input.callerReach.role.canSeeTeamBand && input.callerReach.role.canPromoteBand) {
        return { allowed: true, authoritySource: 'TeamPromoter' };
    }
    return {
        allowed: false,
        code: 'SIGNATORY_REQUIRED',
        reason: `Approval refused: ${input.audienceBand}-band governed flow decisions require an authorized signatory (CanApproveGovernedFlows).`,
    };
}

/**
 * Evaluates whether a caller may mutate governance gates, autonomy presets, or per-flow policies.
 */
export function evaluateGovernanceGateMutationAuthority(input: GovernanceGateMutationInput): GovernanceGateMutationVerdict {  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    if (!input.callerUserId || !input.callerUserId.trim()) {
        return { allowed: false, code: 'UNAUTHORIZED', reason: 'Gate update refused: signed-in caller is required.' };
    }
    if (input.spaceReadOnly) {
        return { allowed: false, code: 'READ_ONLY', reason: 'Gate update refused: space is read-only or closed.' };
    }
    if (input.isAdmin) {
        return { allowed: true, authoritySource: 'Admin' };
    }
    if (input.isSpaceOwner) {
        return { allowed: true, authoritySource: 'SpaceOwner' };
    }
    if (input.callerReach?.role.canManageGovernanceGates) {
        return { allowed: true, authoritySource: 'GovernanceGateManager' };
    }
    return {
        allowed: false,
        code: 'SIGNATORY_REQUIRED',
        reason: 'Gate update refused: modifying governance gates requires CanManageGovernanceGates, space owner, or admin authority.',
    };
}

/**
 * Evaluates all pre-promotion invariants for CA-2, CA-3, and CA-4 before promoting a Team-band draft to Shared.
 */
export function evaluateApprovalPromotionGate(input: ApprovalPromotionGateInput): ApprovalPromotionGateVerdict {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (!input.callerUserId || !input.callerUserId.trim()) {
        return { ok: false, code: 'UNAUTHORIZED', message: 'Promotion refused: signed-in caller is required.' };
    }
    if (input.spaceReadOnly) {
        return { ok: false, code: 'READ_ONLY', message: 'Promotion refused: space is read-only or closed.' };
    }
    if (!input.callerReach && !input.isAdmin) {
        return { ok: false, code: 'PRIVACY_DENIED', message: 'Promotion refused: caller does not reach this space.' };
    }
    if (!input.isAdmin && input.itemBand === 'Team' && !input.callerReach?.role.canSeeTeamBand) {
        return {
            ok: false,
            code: 'PRIVACY_DENIED',
            message: 'Promotion refused: Shared-band participants cannot access or promote Team-band draft approval tasks.',
        };
    }
    const hasPromoteRight = input.isAdmin || input.isSpaceOwner || Boolean(input.callerReach?.role.canPromoteBand);
    if (!hasPromoteRight) {
        return {
            ok: false,
            code: 'UNAUTHORIZED',
            message: 'Promotion refused: caller lacks CanPromoteBand or owner authority to promote drafts to Shared.',
        };
    }
    if (input.itemBand !== 'Team') {
        return {
            ok: false,
            code: 'INVALID_STATE',
            message: 'Promotion refused: draft item is not on the Team band.',
        };
    }
    if (input.taskStatus === 'Cancelled' || input.hasRejectionDecision) {
        return {
            ok: false,
            code: 'INVALID_STATE',
            message: 'Promotion refused: approval task was rejected or cancelled; draft remains private on Team band.',
        };
    }
    if (!input.hasApprovingDecision) {
        return {
            ok: false,
            code: 'MISSING_DECISION',
            message: 'Promotion refused: approval requires a standing approving TaskDecision before promoting to Shared.',
        };
    }
    const principal = input.deliveryPrincipalUserId?.trim();
    if (!principal) {
        return {
            ok: false,
            code: 'MISSING_PRINCIPAL',
            message: 'Promotion refused: per-root delivery principal is not configured; cannot fall back to approver personal identity.',
        };
    }
    return { ok: true, deliveryPrincipalUserId: principal };
}
