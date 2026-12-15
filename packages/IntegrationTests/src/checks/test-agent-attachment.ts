import { Assert, type IntegrationCheckContext } from '@memberjunction/testing-integration/registry';
import type { mjBizAppsCollaborationSpaceGrantEntity } from '@mj-biz-apps/collaboration-entities';
import { COLLABORATION_TEST_AGENT_DRIVER_CLASS, COLLABORATION_TEST_AGENT_ID } from '../agents/test-agent.js';
import { AI_AGENT_ENTITY, SPACE_GRANT_ENTITY } from '../entity-names.js';
import { FindRows, RequireSave } from '../wire.js';
import { cleanupStep } from './cleanup-helpers.js';

/**
 * Lets a bundle's turns run on the harness's own test agent without touching a shipped row.
 * The test agent is a row in `metadata-tests/agents`. A bundle attaches it to the space its turns run in
 * (an Agent grant of the space, stage 1, added in Setup) and detaches it in Teardown. A turn then names it by mention.
 */
export async function attachTestAgent(ctx: IntegrationCheckContext, spaceId: string): Promise<string> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const agents = await FindRows<{ ID: string; DriverClass: string | null }>(
        ctx,
        AI_AGENT_ENTITY,
        `ID = '${COLLABORATION_TEST_AGENT_ID}'`,
        ['ID', 'DriverClass'],
    );
    Assert(
        agents.length === 1,
        `The harness's test agent row is missing. Push it with "pnpm run mj:push:tests" (metadata-tests/agents).`,
    );
    Assert(
        agents[0].DriverClass === COLLABORATION_TEST_AGENT_DRIVER_CLASS,
        `The test agent's DriverClass must be ${COLLABORATION_TEST_AGENT_DRIVER_CLASS} (saw ${agents[0].DriverClass ?? 'null'}).`,
    );

    // A run that died between Setup and Teardown leaves its attachment behind: clear any before adding this one
    const leftovers = await FindRows<{ ID: string }>(ctx, SPACE_GRANT_ENTITY, `Kind = 'Agent' AND TargetRecordID = '${COLLABORATION_TEST_AGENT_ID}'`, ['ID']);
    for (const leftover of leftovers) {
        await detachTestAgent(ctx, leftover.ID);
    }

    const attachment = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceGrantEntity>(SPACE_GRANT_ENTITY, ctx.User);
    attachment.NewRecord();
    attachment.Kind = 'Agent';
    attachment.TargetEntityID = ctx.Provider.EntityByName(AI_AGENT_ENTITY)!.ID;
    attachment.TargetRecordID = COLLABORATION_TEST_AGENT_ID;
    attachment.SpaceID = spaceId;
    attachment.Band = 'Shared';
    attachment.IsDefault = false;
    attachment.Mode = 'Extend';
    attachment.Sequence = 0;
    await RequireSave(attachment, 'Agent grant for the test agent');
    return attachment.ID;
}

/** Attaches any agent to a space, for a check that needs an agent a caller does not reach. Detach it with `detachTestAgent`. */
export async function attachAgentToSpace(ctx: IntegrationCheckContext, agentId: string, spaceId: string): Promise<string> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const attachment = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceGrantEntity>(SPACE_GRANT_ENTITY, ctx.User);
    attachment.NewRecord();
    attachment.Kind = 'Agent';
    attachment.TargetEntityID = ctx.Provider.EntityByName(AI_AGENT_ENTITY)!.ID;
    attachment.TargetRecordID = agentId;
    attachment.SpaceID = spaceId;
    attachment.Band = 'Shared';
    attachment.IsDefault = false;
    attachment.Mode = 'Extend';
    attachment.Sequence = 0;
    await RequireSave(attachment, 'Agent grant');
    return attachment.ID;
}

/** Removes an attachment and reads it back to confirm it is gone. */
export async function detachTestAgent(ctx: IntegrationCheckContext, attachmentId: string): Promise<void> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    // A cleanup failure is reported to the running check, so it never replaces the check's own error from a `finally`
    await cleanupStep(async () => {
        const attachment = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceGrantEntity>(SPACE_GRANT_ENTITY, ctx.User);
        if (await attachment.Load(attachmentId)) {
            const deleted = await attachment.Delete();
            Assert(deleted, `Agent grant ${attachmentId} delete failed: ${attachment.LatestResult?.CompleteMessage ?? 'unknown'}`);
        }
        const left = await FindRows<{ ID: string }>(ctx, SPACE_GRANT_ENTITY, `ID = '${attachmentId}'`, ['ID'], undefined, { BypassCache: true });
        Assert(left.length === 0, `Agent grant ${attachmentId} is still there after its delete`);
    });
}
