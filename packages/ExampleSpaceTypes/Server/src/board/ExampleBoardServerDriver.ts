/**
 * ExampleBoardServerDriver
 * Reference implementation of a server driver for board and committee spaces.
 * Extensibility plan § 5, § 10.3.
 */

import { RegisterClass } from '@memberjunction/global';
import {
    BaseSpaceTypeServerDriver,
    type DriverValidationResult,
    type SpaceChangeContext,
    type ChildSpaceChangeContext,
    type MemberChangeContext,
    type ItemChangeContext,
    type MessageValidationContext,
    type TaskFiledContext,
    type AgentContextParams,
    type AgentContextResult,
    type PersonSeatInput,
    type SyncSeatsOptions,
    type SyncSeatsResult,
    type DriverBaseContext,
} from '@mj-biz-apps/collaboration-core-entities-server';
import { type EffectiveSpaceRules } from '@mj-biz-apps/collaboration-core';
import { type mjBizAppsCollaborationSpaceEntity } from '@mj-biz-apps/collaboration-entities';
import { type mjBizAppsCollabExamplesExampleBoardEntity } from '@mj-biz-apps/collaboration-example-space-types-entities';
import { LogError, RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { requireSystemUser } from '@mj-biz-apps/collaboration-core-entities-server';
import { readExtension, stringList } from '../extension-config.js';

const KEY = 'example-board';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@RegisterClass(BaseSpaceTypeServerDriver, 'example-board')
export class ExampleBoardServerDriver extends BaseSpaceTypeServerDriver {
    /**
     * Narrows the rules for board spaces: only owners start a conversation, where the rules would let anyone whose seat can post. A
     * driver narrows; it never widens what the type or the app set.
     */
    public override AdjustRules(
        _ctx: DriverBaseContext,
        rules: EffectiveSpaceRules
    ): EffectiveSpaceRules {
        return {
            ...rules,
            Chats: {
                ...rules.Chats,
                WhoCanStart: 'Owners',
            },
        };
    }

    /**
     * Validates changes to the board space:
     * - Cannot delete an active board (must be closed first)
     * - Cannot close a board while motions are open for voting
     * - Cannot lower an open board's quorum (a rule on the subtype's own columns: the old value comes with the change, the new one is on
     *   the board row itself, whichever side the save started from)
     */
    public override ValidateSpaceChange(
        ctx: SpaceChangeContext
    ): DriverValidationResult {
        // A board with motions open (the count comes from the space's own configuration, kept by whatever runs the votes) stays open
        if (ctx.kind === 'Close' && Number(readExtension(ctx.space.Configuration, KEY)['OpenMotions'] ?? 0) > 0) {
            return { ok: false, message: 'Cannot close a Board space while motions are open for voting.' };
        }
        if (ctx.kind === 'Update' && ctx.space.ClosedAt == null && ctx.oldValues && 'QuorumPercentage' in ctx.oldValues) {
            const before = Number(ctx.oldValues['QuorumPercentage']);
            const after = Number((ctx.space.LeafEntity as mjBizAppsCollabExamplesExampleBoardEntity).QuorumPercentage);
            // A rule that compares two values can't pass a change it can't read: refuse, don't wave it through
            if (!Number.isFinite(before) || !Number.isFinite(after)) {
                return { ok: false, message: "A board's quorum change can't be judged: its old or new value couldn't be read.", field: 'QuorumPercentage' };
            }
            if (after < before) {
                return {
                    ok: false,
                    message: `A board's quorum can be raised while it is open, not lowered (${before}% to ${after}%). Close the board to change its rules.`,
                    field: 'QuorumPercentage',
                };
            }
        }
        if (ctx.kind === 'Delete') {
            const isClosed = ctx.space.ClosedAt != null;
            if (!isClosed) {
                return {
                    ok: false,
                    message: 'Cannot delete an active Board space. Close it first.',
                };
            }
        }
        return { ok: true };
    }

    public override OnSpaceChanged(_ctx: SpaceChangeContext): void {
        // Board lifecycle hook reaction inside transaction
    }

    /**
     * Validates child spaces under the board:
     * - Sub-committees the type names as sealed (`Extensions.example-board.SealedChildNames`) must not inherit membership.
     */
    public override ValidateChildSpaceChange(
        ctx: ChildSpaceChangeContext
    ): DriverValidationResult {
        // Every kind that leaves a child open under the board: a created, moved-in, changed or reopened sub-committee
        if (ctx.kind !== 'CreateChild' && ctx.kind !== 'MoveChildIn' && ctx.kind !== 'UpdateChild' && ctx.kind !== 'ReopenChild') return { ok: true };
        const sealedNames = stringList(readExtension(ctx.spaceType.Configuration, KEY)['SealedChildNames'], 'SealedChildNames');
        const childName = (ctx.childSpace.Name ?? '').toLowerCase();
        if (ctx.childSpace.InheritsMembership && sealedNames.some((name) => childName.includes(name))) {
            return {
                ok: false,
                message: 'Sealed sub-committees (for example Compensation) must not inherit membership.',
                field: 'InheritsMembership',
            };
        }
        return { ok: true };
    }

    public override OnChildSpaceChanged(_ctx: ChildSpaceChangeContext): void {
        // Child space change reaction
    }

    /**
     * Validates board membership changes: a board may seat only so many outside directors. The most is the type's
     * `Extensions.example-board.MaxOutsideDirectors`; with none set there is no cap. An outside seat is one on the Shared band, which
     * the seat gate sets from the role before it asks this driver, so the rule sees the band the seat will have. Every kind that
     * leaves someone holding a seat is judged (an invitation, a role change and a band change), not only invitations: a role
     * change to an outside role would otherwise walk around the cap. The others are counted, so a seat already counted passes on
     * a full board.
     */
    public override async ValidateMemberChange(
        ctx: MemberChangeContext
    ): Promise<DriverValidationResult> {
        if (ctx.kind === 'Remove' || ctx.member.Band !== 'Shared') return { ok: true };
        const cap = readExtension(ctx.spaceType.Configuration, KEY)['MaxOutsideDirectors'];
        if (cap === undefined) return { ok: true };
        if (typeof cap !== 'number' || !Number.isInteger(cap) || cap < 0) {
            const message = `The extension setting MaxOutsideDirectors of "${KEY}" must be a whole number, not ${JSON.stringify(cap)}.`;
            LogError(message);
            throw new Error(message);
        }
        const others = await this.CountOtherOutsideDirectors(ctx);
        if (others >= cap) {
            return {
                ok: false,
                message: `This board already has ${others} other outside director${others === 1 ? '' : 's'}, the most its type allows (${cap}).`,
                field: 'SpaceRoleTypeID',
            };
        }
        return { ok: true };
    }

    /**
     * The seats on the Shared band of this board that are not removed, other than the one being saved. Counted as the system user,
     * as the gate counts a roster, so it is every seat and not the ones the acting person can read.
     */
    protected async CountOtherOutsideDirectors(ctx: MemberChangeContext): Promise<number> {  // case-violation-ok-legacy-back-compat: Legacy protected member (>14d) — renaming breaks existing subclasses
        const spaceId = ctx.space.ID;
        if (!UUID_PATTERN.test(spaceId)) throw new Error(`The board's id is not a valid id: ${spaceId}`);
        const ownId = ctx.member.ID;
        if (ownId && !UUID_PATTERN.test(ownId)) throw new Error(`The seat's id is not a valid id: ${ownId}`);
        const own = ownId ? ` AND ID <> '${ownId}'` : '';
        const system = await requireSystemUser(ctx.member);
        const result = await RunView.FromMetadataProvider(ctx.provider as IMetadataProvider).RunView<{ ID: string }>({
            EntityName: 'MJ_BizApps_Collaboration: Space Members',
            ExtraFilter: `SpaceID = '${spaceId}' AND Band = 'Shared' AND Status <> 'Removed'${own}`,
            Fields: ['ID'],
            ResultType: 'simple',
        }, system);
        if (!result.Success) throw new Error(`The outside directors could not be counted: ${result.ErrorMessage ?? 'unknown error'}`);
        return result.Results?.length ?? 0;
    }

    public override OnMemberChanged(_ctx: MemberChangeContext): void {
        // Member change reaction
    }

    /**
     * Validates item additions or promotions in the board space.
     */
    public override ValidateItemChange(
        _ctx: ItemChangeContext
    ): DriverValidationResult {
        return { ok: true };
    }

    public override OnItemChanged(_ctx: ItemChangeContext): void {
        // Item change reaction
    }

    /**
     * Validates messages posted via the server `PostSpaceMessage` path against `Extensions.example-board.BlockedPhrases`.
     * Note: Gates the server `PostSpaceMessage` path only; direct browser `MJ: Conversation Details` entity saves bypass this until A19 / D44.
     */
    public override ValidateMessage(
        ctx: MessageValidationContext
    ): DriverValidationResult {
        const blockedPhrases = stringList(readExtension(ctx.spaceType.Configuration, KEY)['BlockedPhrases'], 'BlockedPhrases');
        const text = (ctx.messageText ?? '').toLowerCase();
        const matched = blockedPhrases.find((phrase) => phrase.length > 0 && text.includes(phrase));
        if (matched) {
            return {
                ok: false,
                message: `Message contains a phrase ("${matched}") that is not permitted in this Board space.`,
            };
        }
        return { ok: true };
    }

    public override OnTaskFiled(_ctx: TaskFiledContext): void {
        // Governance task notification hook
    }

    /**
     * Injects board-specific governance context into agent runs:
     * - Current term, quorum threshold, and meeting dates
     */
    public override BuildAgentContext(
        _ctx: AgentContextParams
    ): AgentContextResult {
        return {
            instructions: [
                'This space is an Audit Committee / Board space governed by formal committee rules of order.',
                'Current term: FY2026. Next meeting: Q3 Audit Committee meeting on Oct 2, 4:00-5:30 PM.',
                'Quorum requirement: 50% of voting members.',
            ],
            contextData: {
                term: 'FY2026',
                quorumPercent: 50,
                nextMeeting: '2026-10-02T16:00:00Z',
                cadence: 'Meets quarterly',
            },
        };
    }

    /**
     * Syncs board seats from an external roster (Committees memberships).
     */
    public override async SyncSeats(
        space: mjBizAppsCollaborationSpaceEntity,
        source: string,
        people: PersonSeatInput[],
        actingUser: UserInfo,
        provider: IMetadataProvider,
        options?: SyncSeatsOptions
    ): Promise<SyncSeatsResult> {
        return super.SyncSeats(space, source, people, actingUser, provider, options);
    }
}
