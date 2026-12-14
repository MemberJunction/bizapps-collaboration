import { CompositeKey, DatabaseProviderBase, RunView, type UserInfo } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { ActionEngineServer, BaseAction } from '@memberjunction/actions';
import { LoadScopedSearchAction } from '@memberjunction/core-actions';
import { SearchEngine } from '@memberjunction/search-engine';
import { Assert, IntegrationCheckRegistry, type IntegrationCheckContext, type NamedCheck } from '@memberjunction/testing-integration/registry';
import type { MJContentSourceEntity, MJSearchScopeEntity, MJSearchScopePermissionEntity } from '@memberjunction/core-entities';
import {
    COLLABORATION_SPACE_SCOPE_NAME,
    querySpaceAgentSourceReceipts,
    resolveTurnKnowledgeScopes,
} from '@mj-biz-apps/collaboration-core-entities-server';
import type { mjBizAppsCollaborationSpaceGrantEntity } from '@mj-biz-apps/collaboration-entities';
import {
    SPACE_AGENT_SOURCE_RECEIPT_ENTITY,
    SPACE_GRANT_ENTITY as AG_SPACE_GRANT_ENTITY,
} from '../entity-names.js';
import {
    audienceOfConversationKind,
    hasStructuralChatScopeAccess,
    noteDocument,
} from '@mj-biz-apps/collaboration-core';
import {
    buildStructuralChatScopeQuery,
    collaborationFileStore,
    createSpaceConversation,
    createSpaceTask,
    decideUploadBand,
    EXPLICIT_ASK_MARKER,
    executeSpaceChatTurn,
    isDecisionRoutingAvailable,
    loadSpaceConfiguration,
    postSpaceMessage,
    resolveSpaceAgentRetrieval,
    resolveStructuralChatScope,
    resolveTurnTools,
    COLLABORATION_SPACE_SCOPE_ID,
    SCOPED_SEARCH_ACTION_ID,
    uploadSpaceFile,
} from '@mj-biz-apps/collaboration-core-entities-server';
import sql from 'mssql';
import type {
    mjBizAppsCollaborationSpaceItemEntity,
    mjBizAppsCollaborationSpaceMemberEntity,
    mjBizAppsCollaborationSpaceNoteEntity,
} from '@mj-biz-apps/collaboration-entities';
import type {
    mjBizAppsTasksTaskActivityEntity,
    mjBizAppsTasksTaskAssignmentEntity,
    mjBizAppsTasksTaskEntity,
    mjBizAppsTasksTaskLinkEntity,
} from '@mj-biz-apps/tasks-entities';
import { COLLABORATION_TEST_AGENT_ID, COLLABORATION_TEST_AGENT_NAME } from '../agents/test-agent.js';
import {
    AI_AGENT_ENTITY,
    AI_AGENT_PERMISSION_ENTITY,
    AI_AGENT_PROMPT_ENTITY,
    AI_AGENT_SEARCH_SCOPE_ENTITY,
    AI_AGENT_SKILL_ENTITY,
    ENTITY_PERMISSION_ENTITY,
    PERSON_ENTITY,
    ROW_LEVEL_SECURITY_FILTER_ENTITY,
    SEARCH_SCOPE_PERMISSION_ENTITY,
    AI_SKILL_ENTITY,
    CONVERSATION_DETAIL_ENTITY,
    FILE_ENTITY,
    SEARCH_SCOPE_ENTITY,
    SEARCH_SCOPE_ENTITY_ENTITY,
    SPACE_ITEM_ENTITY,
    SPACE_MEMBER_ENTITY,
    SPACE_ROLE_TYPE_ENTITY,
    TASK_ACTIVITY_ENTITY,
    TASK_ASSIGNMENT_ENTITY,
    TASK_ENTITY,
    TASK_LINK_ENTITY,
    USER_ENTITY,
} from '../entity-names.js';
import { FindRows, GetPersonaUser, SameID, View, isClientTransport } from '../wire.js';
import { COLLABORATION_STORAGE_ACCOUNT_ID, ensureLocalStorageAccount } from '../world/local-storage-account.js';
import { worldStorageRoot } from '../world/seed-files.js';
import { cleanupConversation, deleteRowAndConfirm, registerChecks, runAllSteps } from './cleanup-helpers.js';
import {
    makeDocx,
    makeGzip,
    makePdf,
    makeXlsx,
    makeZip,
    purgeTestSpaceItemPipelineRows,
    waitForSpaceItemPipeline,
} from './content-pipeline-fixtures.js';
import { attachAgentToSpace, attachTestAgent, detachTestAgent } from './test-agent-attachment.js';

const AGENT_ID = '9E6D761A-197A-40AF-995B-3D3DD9BD7B9E';
const SEARCH_SCOPE_ID = '6E5187CF-7E5B-447F-893D-D291994083C0';
const PROMPT_ID = 'F8DE6158-9A74-4C23-8B39-44F4C68B6E32';
const EXPANSION_QUERY_ID = 'FA742FD3-00D4-461F-A356-0265D72C39F4';
const NORTHWIND_SPACE_ID = 'C1000001-0000-4000-8000-000000000001';
const HARBOR_SPACE_ID = 'C1000001-0000-4000-8000-000000000006';
const DISCOVERY_SPACE_ID = 'C1000001-0000-4000-8000-000000000002';
const DELIVERY_SPACE_ID = 'C1000001-0000-4000-8000-000000000003';
const CLOSED_PAST_SPACE_ID = 'C1000001-0000-4000-8000-000000000008';
const FIELD_NOTES_SPACE_ID = 'C1000001-0000-4000-8000-000000000011';
const SEALED_CHILD_SPACE_ID = 'C1000001-0000-4000-8000-000000000015';

const EXPECTED_BEA_DISCOVERY_SPACES = new Set([
    DISCOVERY_SPACE_ID.toLowerCase(),
    FIELD_NOTES_SPACE_ID.toLowerCase(),
]);

// Stage 1: a Closed space stays in an agent's reach (its status allows agent retrieval) until it is Archived, so the two closed
// sub-spaces of Northwind that are not excluded entirely are in the answer; closed-past is ExcludedEntirely and stays out
const CLOSED_RECENT_SPACE_ID = 'C1000001-0000-4000-8000-000000000007';
const CLOSED_OPEN_SPACE_ID = 'C1000001-0000-4000-8000-000000000009';
const EXPECTED_ADA_NORTHWIND_SPACES = new Set([
    NORTHWIND_SPACE_ID.toLowerCase(),
    DISCOVERY_SPACE_ID.toLowerCase(),
    FIELD_NOTES_SPACE_ID.toLowerCase(),
    SEALED_CHILD_SPACE_ID.toLowerCase(),
    CLOSED_RECENT_SPACE_ID.toLowerCase(),
    CLOSED_OPEN_SPACE_ID.toLowerCase(),
]);

const EXPECTED_SKILL_NAMES = ['Find & act', 'Promote', 'Summarize'];
const createdDetailIds: string[] = [];
let testAgentAttachmentId: string | null = null;


const checks: NamedCheck[] = [
    {
        Id: 'agent.AG1',
        Name: 'AG1 — Collaboration Space Agent, skills, and Search Scope metadata contract',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            // 1. Verify Search Scope and its restricting SpaceID dimension with expansion query
            const scopes = await FindRows<{ ID: string; Name: string; SearchContextConfig: string }>(
                ctx,
                SEARCH_SCOPE_ENTITY,
                `ID = '${SEARCH_SCOPE_ID}'`,
                ['ID', 'Name', 'SearchContextConfig'],
            );
            Assert(scopes.length === 1, 'Collaboration Space Scope exists');
            Assert(scopes[0].Name === 'Collaboration Space Scope', 'Scope name matches');

            const parsedConfig = JSON.parse(scopes[0].SearchContextConfig ?? '{}');
            Assert(Array.isArray(parsedConfig.dimensions), 'SearchContextConfig declares dimensions');
            const spaceDimension = parsedConfig.dimensions.find((d: { name: string }) => d.name === 'SpaceID');
            Assert(!!spaceDimension, 'SearchContextConfig declares SpaceID dimension');
            Assert(spaceDimension.restricts === true, 'SpaceID dimension restricts: true');
            Assert(spaceDimension.trust === 'ServerDerived', 'SpaceID dimension trust: ServerDerived');
            Assert(spaceDimension.valueType === 'uuid[]', 'SpaceID dimension valueType: uuid[]');
            Assert(spaceDimension.valueDomain === 'set', 'SpaceID dimension valueDomain: set');
            Assert(spaceDimension.expansionQueryID?.toLowerCase() === EXPANSION_QUERY_ID.toLowerCase(), 'SpaceID dimension references expansion query');
            Assert(spaceDimension.required === true, 'SpaceID dimension required: true');

            // 2. Verify Search Scope Entities and RequiredMetadataKeys
            const scopeEntities = await FindRows<{ ID: string; SearchScopeID: string; ExtraFilter: string; RequiredMetadataKeys: string }>(
                ctx,
                SEARCH_SCOPE_ENTITY_ENTITY,
                `SearchScopeID = '${SEARCH_SCOPE_ID}'`,
                ['ID', 'SearchScopeID', 'ExtraFilter', 'RequiredMetadataKeys'],
            );
            Assert(scopeEntities.length === 3, 'Search Scope has 3 entity lanes (Space Items, Tasks, and Content Item Chunks)');
            for (const lane of scopeEntities) {
                Assert(lane.ExtraFilter.includes('context.SecondaryScopes.SpaceID'), 'ExtraFilter binds context.SecondaryScopes.SpaceID template');
                const reqKeys = JSON.parse(lane.RequiredMetadataKeys ?? '[]');
                Assert(Array.isArray(reqKeys) && reqKeys.includes('SpaceID'), 'Lane declares SpaceID in RequiredMetadataKeys');
            }

            // 3. Verify Collaboration Space Agent
            const agents = await FindRows<{ ID: string; Name: string; AcceptsSkills: string; SkillActivationMode: string; ExposeAsAction: boolean; DriverClass: string | null }>(
                ctx,
                AI_AGENT_ENTITY,
                `ID = '${AGENT_ID}'`,
                ['ID', 'Name', 'AcceptsSkills', 'SkillActivationMode', 'ExposeAsAction', 'DriverClass'],
            );
            Assert(agents.length === 1, 'Collaboration Space Agent exists');
            Assert(agents[0].Name === 'Collaboration Space Agent', 'Agent name matches');
            Assert(agents[0].AcceptsSkills === 'Limited', 'Agent AcceptsSkills is Limited');
            Assert(agents[0].SkillActivationMode === 'Auto', 'Agent SkillActivationMode is Auto');
            Assert(agents[0].ExposeAsAction === false, 'Agent ExposeAsAction is false (isolated from global chat area)');
            Assert(agents[0].DriverClass === null, `The shipped agent has no DriverClass; no test changes a shipped row (saw ${agents[0].DriverClass})`);

            // 4. Verify 3 assigned skills (Ask is prompt, not skill)
            const assignedSkills = await FindRows<{ ID: string; SkillID: string }>(
                ctx,
                AI_AGENT_SKILL_ENTITY,
                `AgentID = '${AGENT_ID}'`,
                ['ID', 'SkillID'],
            );
            Assert(assignedSkills.length === 3, 'Agent has 3 skills assigned (Promote, Summarize, Find & act)');

            const skillIds = assignedSkills.map((s) => `'${s.SkillID}'`).join(',');
            const skills = await FindRows<{ ID: string; Name: string; Instructions: string }>(
                ctx,
                AI_SKILL_ENTITY,
                `ID IN (${skillIds})`,
                ['ID', 'Name', 'Instructions'],
            );
            const foundSkillNames = skills.map((s) => s.Name).sort();
            Assert(JSON.stringify(foundSkillNames) === JSON.stringify(EXPECTED_SKILL_NAMES), 'Expected 3 collaboration skills assigned to agent');
            for (const skill of skills) {
                Assert(!!skill.Instructions && skill.Instructions.length > 0, `Skill ${skill.Name} has instructions`);
            }

            // 5. Verify Prompt link
            const agentPrompts = await FindRows<{ ID: string; PromptID: string; Status: string }>(
                ctx,
                AI_AGENT_PROMPT_ENTITY,
                `AgentID = '${AGENT_ID}'`,
                ['ID', 'PromptID', 'Status'],
            );
            Assert(agentPrompts.length === 1, 'Agent has 1 linked prompt');
            Assert(agentPrompts[0].PromptID.toLowerCase() === PROMPT_ID.toLowerCase(), 'Linked to Collaboration Space Agent - Ask prompt');
            Assert(agentPrompts[0].Status === 'Active', 'Agent prompt is Active');

            // 6. Verify Permissions: 5 roles (Space Participant, UI, Integration, Developer, Agent Administrator) with CanRun and CanView
            const agentPermissions = await FindRows<{ ID: string; CanRun: boolean; CanView: boolean }>(
                ctx,
                AI_AGENT_PERMISSION_ENTITY,
                `AgentID = '${AGENT_ID}'`,
                ['ID', 'CanRun', 'CanView'],
            );
            Assert(agentPermissions.length === 5, `Agent has 5 permission records, saw ${agentPermissions.length}`);
            for (const perm of agentPermissions) {
                Assert(perm.CanRun === true, 'Permission CanRun is true');
                Assert(perm.CanView === true, 'Permission CanView is true');
            }

            // 7. Verify Search Scope link and Ask template grounding
            const agentScopes = await FindRows<{ ID: string; SearchScopeID: string; Phase: string; IsDefault: boolean }>(
                ctx,
                AI_AGENT_SEARCH_SCOPE_ENTITY,
                `AgentID = '${AGENT_ID}'`,
                ['ID', 'SearchScopeID', 'Phase', 'IsDefault'],
            );
            Assert(agentScopes.length === 1, 'Agent is linked to 1 Search Scope');
            Assert(agentScopes[0].SearchScopeID.toLowerCase() === SEARCH_SCOPE_ID.toLowerCase(), 'Linked to Collaboration Space Scope');
            Assert(agentScopes[0].Phase === 'AgentInvoked', `Collaboration Space Scope Phase is AgentInvoked (saw ${agentScopes[0].Phase})`);
            Assert(agentScopes[0].IsDefault === true, `Collaboration Space Scope IsDefault is true (saw ${agentScopes[0].IsDefault})`);

            const askTemplateContents = await FindRows<{ ID: string; TemplateText: string }>(
                ctx,
                'MJ: Template Contents',
                `TemplateID = 'A61788A9-9524-4BE7-B5F5-3FB8DEAA7081' AND IsActive = 1`,
                ['ID', 'TemplateText'],
            );
            Assert(askTemplateContents.length >= 1, 'Collaboration Space Agent - Ask template has active content');
            Assert(
                askTemplateContents[0].TemplateText.includes('item.Status') &&
                    askTemplateContents[0].TemplateText.includes('item.Assignees') &&
                    askTemplateContents[0].TemplateText.includes('item.DueAt'),
                'Collaboration Space Agent - Ask template renders task Status, Assignees, and DueAt',
            );

            // 8. Verify SearchEngine.ExplainScope
            if (isClientTransport(ctx)) {
                // ExplainScope has no GraphQL endpoint on MJ next; covered on the server harness
                return;
            }
            const bea = await GetPersonaUser(ctx, 'bea');
            await SearchEngine.Instance.Config({}, bea);
            const explanations = await SearchEngine.Instance.ExplainScope(
                {
                    ScopeIDs: [SEARCH_SCOPE_ID],
                    SearchContext: {
                        PrimaryScopeRecordID: DISCOVERY_SPACE_ID,
                    },
                    AIAgentID: AGENT_ID,
                },
                bea,
            );
            Assert(explanations.length === 1, 'ExplainScope returned 1 explanation');
            const scopeExp = explanations[0];
            Assert(scopeExp.ScopeID.toLowerCase() === SEARCH_SCOPE_ID.toLowerCase(), 'Scope explanation matches ScopeID');
            Assert(scopeExp.Entitlement?.Allowed === true, `Entitlement.Allowed is true (saw ${JSON.stringify(scopeExp.Entitlement)})`);

            const spaceDim = scopeExp.Dimensions.find((d) => d.Name === 'SpaceID');
            Assert(!!spaceDim && spaceDim.Value !== null, 'SpaceID dimension is explained');
            if (!spaceDim || spaceDim.Value === null) throw new Error('SpaceID dimension missing in explanation');
            const rawVal = spaceDim.Value;
            const resolvedSpaceIds = (Array.isArray(rawVal) ? rawVal : [rawVal]).map((id) => String(id).toLowerCase());
            Assert(resolvedSpaceIds.includes(DISCOVERY_SPACE_ID.toLowerCase()), 'Resolved SpaceID set includes Discovery Space');

            Assert(scopeExp.Lanes.length === 3, 'ExplainScope reports 3 lanes');
            for (const lane of scopeExp.Lanes) {
                Assert(lane.Status === 'Active', `Lane ${lane.Target} status is Active`);
                Assert(!!lane.RenderedFilter && lane.RenderedFilter.toLowerCase().includes(DISCOVERY_SPACE_ID.toLowerCase()), `Lane ${lane.Target} filter rendered with Discovery SpaceID`);
            }

            // 9. Verify expansion query injection safety: single quote in PrimaryScopeRecordID returns empty set (not SQL error), which ScopeDimensionResolver refuses on required SpaceID
            const injectionExp = await SearchEngine.Instance.ExplainScope(
                {
                    ScopeIDs: [SEARCH_SCOPE_ID],
                    SearchContext: {
                        PrimaryScopeRecordID: `${DISCOVERY_SPACE_ID}' OR '1'='1`,
                    },
                    AIAgentID: AGENT_ID,
                },
                bea,
            );
            Assert(injectionExp.length === 1, 'ExplainScope with quote handled without error');
            const injSpaceDim = injectionExp[0].Dimensions.find((d) => d.Name === 'SpaceID');
            if (injSpaceDim) {
                Assert(injSpaceDim.Provenance === 'ServerDerived', 'SpaceID dimension provenance must be ServerDerived');
                const injVals = (Array.isArray(injSpaceDim.Value) ? injSpaceDim.Value : (injSpaceDim.Value ? [injSpaceDim.Value] : []));
                Assert(injVals.length === 0, `Quote injection must return empty SpaceID set, saw ${injVals.length}`);
                Assert(injectionExp[0].Reachable === true, 'Lanes are active with always-false branch, so Reachable is true');
                Assert(injectionExp[0].Lanes.length === 3, 'ExplainScope reports 3 lanes (Space Items, Tasks, Content Item Chunks)');
                for (const lane of injectionExp[0].Lanes) {
                    Assert(lane.Status === 'Active', `Lane ${lane.Target} status is Active`);
                    Assert(
                        !!lane.RenderedFilter && lane.RenderedFilter.includes('SpaceID IS NULL AND 1 = 0'),
                        `Lane ${lane.Target} renders always-false branch (saw: ${lane.RenderedFilter})`,
                    );
                }
            } else {
                Assert(injectionExp[0].Reachable === false, 'Quote injection resulting in empty required SpaceID is refused as unreachable');
                Assert(
                    injectionExp[0].Diagnostics.some((d) => d.includes('Required dimension "SpaceID" resolved to no value')),
                    `Diagnostics report empty required SpaceID refusal (saw: ${injectionExp[0].Diagnostics.join('; ')})`,
                );
                Assert(injectionExp[0].Lanes.length === 3, 'ExplainScope reports 3 lanes (Space Items, Tasks, Content Item Chunks)');
                for (const lane of injectionExp[0].Lanes) {
                    Assert(lane.Status === 'Skipped', `Lane ${lane.Target} status is Skipped when required dimension resolves to empty`);
                }
            }

            // 10. Verify parity between expansion query and resolveSpaceAgentRetrieval for Bea in Discovery
            const retrieval = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID);
            const explainedSet = new Set(resolvedSpaceIds);
            const retrievalSearchedSet = new Set(retrieval.searchedSpaceIds.map((s) => s.toLowerCase()));

            // Assert both implementations against the world's own answer: Discovery and Field notes
            Assert(
                explainedSet.size === EXPECTED_BEA_DISCOVERY_SPACES.size &&
                    [...explainedSet].every((id) => EXPECTED_BEA_DISCOVERY_SPACES.has(id)),
                `ExplainScope for Bea in Discovery must match expected world answer: query=${[...explainedSet].sort().join(',')} expected=${[...EXPECTED_BEA_DISCOVERY_SPACES].sort().join(',')}`,
            );
            Assert(
                retrievalSearchedSet.size === EXPECTED_BEA_DISCOVERY_SPACES.size &&
                    [...retrievalSearchedSet].every((id) => EXPECTED_BEA_DISCOVERY_SPACES.has(id)),
                `resolveSpaceAgentRetrieval for Bea in Discovery must match expected world answer: retrieval=${[...retrievalSearchedSet].sort().join(',')} expected=${[...EXPECTED_BEA_DISCOVERY_SPACES].sort().join(',')}`,
            );

            // Assert exact bidirectional set equality between both implementations
            Assert(
                explainedSet.size === retrievalSearchedSet.size &&
                    [...retrievalSearchedSet].every((id) => explainedSet.has(id)),
                `Bea in Discovery searched space sets must match exactly: query=${[...explainedSet].sort().join(',')} retrieval=${[...retrievalSearchedSet].sort().join(',')}`,
            );
            for (const item of retrieval.quotedItems) {
                Assert(explainedSet.has(item.SpaceID.toLowerCase()), `Item ${item.Name} space ${item.SpaceID} must be in expansion query scope`);
            }

            // 11. Ask from Northwind as Ada: covers Delivery (ExcludedFromParentScope), closed-past (ExcludedEntirely), and sealed-child
            const ada = await GetPersonaUser(ctx, 'ada');
            const adaExplanations = await SearchEngine.Instance.ExplainScope(
                {
                    ScopeIDs: [SEARCH_SCOPE_ID],
                    SearchContext: {
                        PrimaryScopeRecordID: NORTHWIND_SPACE_ID,
                    },
                    AIAgentID: AGENT_ID,
                },
                ada,
            );
            Assert(adaExplanations.length === 1, 'ExplainScope returned 1 explanation for Ada');
            const adaScopeExp = adaExplanations[0];
            const adaSpaceDim = adaScopeExp.Dimensions.find((d) => d.Name === 'SpaceID');
            Assert(!!adaSpaceDim && adaSpaceDim.Value !== null, 'SpaceID dimension is explained for Ada');
            if (!adaSpaceDim || adaSpaceDim.Value === null) throw new Error('SpaceID dimension missing for Ada');
            Assert(adaSpaceDim.Provenance === 'ServerDerived', 'Ada SpaceID provenance is ServerDerived');
            const adaRawVal = adaSpaceDim.Value;
            const adaResolvedSpaceIds = (Array.isArray(adaRawVal) ? adaRawVal : [adaRawVal]).map((id) => String(id).toLowerCase());
            const adaExplainedSet = new Set(adaResolvedSpaceIds);

            // Parity: resolveSpaceAgentRetrieval for Ada in Northwind
            const adaRetrieval = await resolveSpaceAgentRetrieval(ctx.Provider, ada, NORTHWIND_SPACE_ID);
            const adaRetrievalSearchedSet = new Set(adaRetrieval.searchedSpaceIds.map((s) => s.toLowerCase()));

            // Assert both implementations against the world's own answer: Northwind, Discovery, Field notes, Closed this month, Closed indefinite, Sealed child
            Assert(
                adaExplainedSet.size === EXPECTED_ADA_NORTHWIND_SPACES.size &&
                    [...adaExplainedSet].every((id) => EXPECTED_ADA_NORTHWIND_SPACES.has(id)),
                `ExplainScope for Ada in Northwind must match expected world answer: query=${[...adaExplainedSet].sort().join(',')} expected=${[...EXPECTED_ADA_NORTHWIND_SPACES].sort().join(',')}`,
            );
            Assert(
                adaRetrievalSearchedSet.size === EXPECTED_ADA_NORTHWIND_SPACES.size &&
                    [...adaRetrievalSearchedSet].every((id) => EXPECTED_ADA_NORTHWIND_SPACES.has(id)),
                `resolveSpaceAgentRetrieval for Ada in Northwind must match expected world answer: retrieval=${[...adaRetrievalSearchedSet].sort().join(',')} expected=${[...EXPECTED_ADA_NORTHWIND_SPACES].sort().join(',')}`,
            );

            // Assert exact bidirectional set equality between both implementations
            Assert(
                adaExplainedSet.size === adaRetrievalSearchedSet.size &&
                    [...adaRetrievalSearchedSet].every((id) => adaExplainedSet.has(id)),
                `Ada in Northwind searched space sets must match exactly: query=${[...adaExplainedSet].sort().join(',')} retrieval=${[...adaRetrievalSearchedSet].sort().join(',')}`,
            );
            for (const item of adaRetrieval.quotedItems) {
                Assert(adaExplainedSet.has(item.SpaceID.toLowerCase()), `Ada quoted item ${item.Name} space ${item.SpaceID} must be in expansion query scope`);
            }
        },
    },
    {
        Id: 'agent.AG2',
        Name: 'AG2 — Client asks in Discovery: retrieves only Discovery Shared material, never Team',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');

            const retrieval = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID);

            Assert(retrieval.spaceId.toLowerCase() === DISCOVERY_SPACE_ID.toLowerCase(), 'Retrieval scoped to Discovery');
            Assert(retrieval.callerCanSeeTeam === false, 'Client Bea cannot see Team band');

            // Discovery has:
            // - site-photo.png (Shared, uploader bea)
            // - discovery-brief.pdf (Team, uploader ada)
            const quotedNames = retrieval.quotedItems.map((item) => item.Name);
            Assert(quotedNames.includes('site-photo.png'), 'Shared site-photo.png is quoted');
            Assert(!quotedNames.includes('discovery-brief.pdf'), 'Team discovery-brief.pdf is NEVER quoted for client Bea');

            // Verify decisions array explains each outcome
            const photoDecision = retrieval.decisions.find((d) => d.item.Name === 'site-photo.png');
            Assert(photoDecision?.allowed === true, 'site-photo.png decision is allowed');
            const briefDecision = retrieval.decisions.find((d) => d.item.Name === 'discovery-brief.pdf');
            Assert(briefDecision === undefined || briefDecision.allowed === false, 'discovery-brief.pdf decision is refused or omitted');
        },
    },
    {
        Id: 'agent.AG3',
        Name: 'AG3 — Asked from child space stays inside child space (no parent or sibling leak)',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');

            const retrieval = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID);
            const quotedItems = retrieval.quotedItems;

            Assert(quotedItems.some((item) => item.Name === 'site-photo.png'), 'Must quote site-photo.png inside child space');

            // Every quoted item must have SpaceID == DISCOVERY_SPACE_ID or sub-spaces
            for (const item of quotedItems) {
                Assert(
                    item.SpaceID.toLowerCase() !== NORTHWIND_SPACE_ID.toLowerCase(),
                    'Parent space (Northwind) items are not quoted when asked from child space (Discovery)',
                );
                Assert(
                    item.SpaceID.toLowerCase() !== DELIVERY_SPACE_ID.toLowerCase(),
                    'Sibling space (Delivery) items are not quoted',
                );
            }
        },
    },
    {
        Id: 'agent.AG4',
        Name: 'AG4 — Staff owner asks in Discovery: can quote Team items',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');

            const retrieval = await resolveSpaceAgentRetrieval(ctx.Provider, ada, DISCOVERY_SPACE_ID);
            Assert(retrieval.callerCanSeeTeam === true, 'Staff owner Ada can see Team band');

            const quotedNames = retrieval.quotedItems.map((item) => item.Name);
            Assert(quotedNames.includes('site-photo.png'), 'Ada quotes Shared site-photo.png');
            Assert(quotedNames.includes('discovery-brief.pdf'), 'Ada quotes Team discovery-brief.pdf in Discovery');
        },
    },
    {
        Id: 'agent.AG5',
        Name: 'AG5 — Parent-to-child retrieval honors ExcludedFromParentScope and ExcludedEntirely',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');

            // Asked from root space Northwind:
            // Delivery has AgentRetrieval: 'ExcludedFromParentScope'
            // Closed last year has AgentRetrieval: 'ExcludedEntirely'
            const retrieval = await resolveSpaceAgentRetrieval(ctx.Provider, ada, NORTHWIND_SPACE_ID);

            Assert(retrieval.quotedItems.some((item) => item.Name === 'site-photo.png'), 'Must quote site-photo.png in reachable subtree');

            for (const item of retrieval.quotedItems) {
                Assert(
                    item.SpaceID.toLowerCase() !== DELIVERY_SPACE_ID.toLowerCase(),
                    'Delivery items are excluded from parent scope (ExcludedFromParentScope)',
                );
                Assert(
                    item.SpaceID.toLowerCase() !== CLOSED_PAST_SPACE_ID.toLowerCase(),
                    'Closed past space items are excluded entirely (ExcludedEntirely)',
                );
            }
        },
    },
    {
        Id: 'agent.AG6',
        Name: 'AG6 — Server room agent execution via postSpaceMessage saves assistant detail with quotes',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');

            const startRes = await createSpaceConversation(ctx.Provider, ada, {
                SpaceID: DISCOVERY_SPACE_ID,
                Name: `discovery-ag6-${Date.now()}`,
                Kind: 'General',
            });
            Assert(startRes.ok === true && !!startRes.conversationId && !!startRes.spaceChatId, `Ada starts General conversation for AG6: ${startRes.message ?? ''}`);
            const convId = startRes.conversationId!;
            const chatId = startRes.spaceChatId!;

            try {
                const postRes = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: convId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} what shared materials are available in Discovery?`,
                });

                Assert(postRes.ok === true, 'postSpaceMessage succeeds');
                if (!postRes.ok) throw new Error(postRes.message);
                Assert(!!postRes.detailId, 'Human conversation detail was created');
                createdDetailIds.push(postRes.detailId);

                const result = await executeSpaceChatTurn(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: convId,
                    userMessageId: postRes.detailId,
                });

                Assert(result.ok === true, 'executeSpaceChatTurn succeeds');
                if (!result.ok) throw new Error(result.message);
                const assistantDetailId = result.replyDetailIds?.[0];
                Assert(!!assistantDetailId, 'Assistant conversation detail was created');
                if (assistantDetailId) createdDetailIds.push(assistantDetailId);

                Assert(result.quotedCount !== undefined && result.quotedCount > 0, 'Agent quoted at least 1 shared item');

                // Verify the assistant detail in the database
                const details = await FindRows<{ ID: string; Role: string; Message: string; HiddenToUser: boolean; AgentID?: string }>(
                    ctx,
                    CONVERSATION_DETAIL_ENTITY,
                    `ID = '${assistantDetailId}'`,
                    ['ID', 'Role', 'Message', 'HiddenToUser', 'AgentID'],
                );

                Assert(details.length === 1, 'Assistant conversation detail found');
                Assert(details[0].Role === 'AI', 'Detail Role is AI');
                Assert(details[0].HiddenToUser === false, 'Detail is visible to user');
                Assert(details[0].AgentID?.toLowerCase() === COLLABORATION_TEST_AGENT_ID.toLowerCase(), 'Assistant detail names the test agent');
                Assert(details[0].Message.includes('site-photo.png'), 'Assistant response quotes site-photo.png');
                Assert(!details[0].Message.includes('discovery-brief.pdf'), 'Assistant response never mentions discovery-brief.pdf');

                // Multi-party routing: 1) message addressed to a person (@{"type":"user",...}) is refused
                const personPost = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: convId,
                    text: `@{"type":"user","id":"${bea.ID}","name":"${bea.Name}"} thanks for asking!`,
                });
                Assert(personPost.ok === true && !!personPost.detailId, 'Human-addressed message posted');
                if (personPost.ok && personPost.detailId) {
                    createdDetailIds.push(personPost.detailId);
                    const personTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                        spaceId: DISCOVERY_SPACE_ID,
                        conversationId: convId,
                        userMessageId: personPost.detailId,
                        agentId: COLLABORATION_TEST_AGENT_ID,
                    });
                    Assert(!personTurn.ok, 'Turn on human-addressed message is refused');
                    if (!personTurn.ok) {
                        Assert(
                            personTurn.message === 'The message is addressed to a person and does not mention an agent.',
                            `Human-addressed refusal matches: ${personTurn.message}`,
                        );
                    }
                }

                // Multi-party routing: 2) untagged human-to-human remark with agentId is refused under MentionOnly even after the agent has replied
                const followUpPost = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: convId,
                    text: 'Hey Ada, I am grabbing coffee before our 2pm client call — do you want an iced latte?',
                });
                Assert(followUpPost.ok === true && !!followUpPost.detailId, 'Untagged human-to-human message posted');
                if (followUpPost.ok && followUpPost.detailId) {
                    createdDetailIds.push(followUpPost.detailId);
                    const followUpTurn = await executeSpaceChatTurn(ctx.Provider, bea, {
                        spaceId: DISCOVERY_SPACE_ID,
                        conversationId: convId,
                        userMessageId: followUpPost.detailId,
                        agentId: COLLABORATION_TEST_AGENT_ID,
                    });
                    Assert(!followUpTurn.ok, 'Untagged human-to-human remark under MentionOnly is refused by server');
                    if (!followUpTurn.ok) {
                        Assert(
                            followUpTurn.message === 'The message does not mention an agent.',
                            `Untagged human-to-human refusal matches: ${followUpTurn.message}`,
                        );
                    }
                }

                // Multi-party routing: 2b) when a Decision model is configured on the host, an untagged follow-up to the active agent is routed by the server
                if (isDecisionRoutingAvailable()) {
                    const routedFollowUpPost = await postSpaceMessage(ctx.Provider, ada, {
                        spaceId: DISCOVERY_SPACE_ID,
                        conversationId: convId,
                        text: 'Can you list the shared files you just found in Discovery again?',
                    });
                    Assert(routedFollowUpPost.ok === true && !!routedFollowUpPost.detailId, 'Untagged agent follow-up message posted');
                    if (routedFollowUpPost.ok && routedFollowUpPost.detailId) {
                        createdDetailIds.push(routedFollowUpPost.detailId);
                        const routedTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                            spaceId: DISCOVERY_SPACE_ID,
                            conversationId: convId,
                            userMessageId: routedFollowUpPost.detailId,
                        });
                        Assert(routedTurn.ok === true, `Server decision routing accepted untagged follow-up to active agent: ${routedTurn.ok ? '' : routedTurn.message}`);
                        if (routedTurn.ok) {
                            createdDetailIds.push(...routedTurn.replyDetailIds);
                            Assert(routedTurn.replyDetailIds.length > 0, 'Decision-routed turn created assistant reply');
                        }
                    }
                }

                // Multi-party routing: 3) thread reply (ParentID pointing to assistant reply) routes without @mention
                const threadReplyPost = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: convId,
                    text: 'Can you confirm the shared items in this thread?',
                    parentDetailId: assistantDetailId,
                });
                Assert(threadReplyPost.ok === true && !!threadReplyPost.detailId, 'Thread reply message posted');
                if (threadReplyPost.ok && threadReplyPost.detailId) {
                    createdDetailIds.push(threadReplyPost.detailId);
                    const [savedUserThreadMsg] = await FindRows<{ ID: string; ParentID: string | null }>(
                        ctx,
                        CONVERSATION_DETAIL_ENTITY,
                        `ID = '${threadReplyPost.detailId}'`,
                        ['ID', 'ParentID'],
                    );
                    Assert(
                        savedUserThreadMsg?.ParentID?.toLowerCase() === assistantDetailId!.toLowerCase(),
                        'postSpaceMessage persisted ParentID on user thread reply',
                    );
                    const threadTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                        spaceId: DISCOVERY_SPACE_ID,
                        conversationId: convId,
                        userMessageId: threadReplyPost.detailId,
                    });
                    Assert(threadTurn.ok === true, `Thread reply turn succeeds without @mention: ${threadTurn.ok ? '' : threadTurn.message}`);
                    if (threadTurn.ok) {
                        createdDetailIds.push(...threadTurn.replyDetailIds);
                        Assert(threadTurn.replyDetailIds.length > 0, 'Thread reply turn created assistant reply');
                    }
                }
            } finally {
                await cleanupConversation(ctx.Provider, ctx.User, convId, chatId);
            }
        },
    },
    {
        Id: 'agent.AG7',
        Name: 'AG7 — Agent turns bound by conversation kind: General excludes Team items, Private includes discovery-brief.pdf',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');

            const genStart = await createSpaceConversation(ctx.Provider, ada, {
                SpaceID: DISCOVERY_SPACE_ID,
                Name: `discovery-ag7-gen-${Date.now()}`,
                Kind: 'General',
            });
            Assert(genStart.ok === true && !!genStart.conversationId && !!genStart.spaceChatId, `Ada starts General conversation for AG7: ${genStart.message ?? ''}`);
            const genConvId = genStart.conversationId!;
            const genChatId = genStart.spaceChatId!;

            const privStart = await createSpaceConversation(ctx.Provider, ada, {
                SpaceID: DISCOVERY_SPACE_ID,
                Name: `discovery-ag7-priv-${Date.now()}`,
                Kind: 'Private',
            });
            Assert(privStart.ok === true && !!privStart.conversationId && !!privStart.spaceChatId, `Ada starts Private conversation for AG7: ${privStart.message ?? ''}`);
            const privConvId = privStart.conversationId!;
            const privChatId = privStart.spaceChatId!;

            try {
                // 1. Ada posts in General conversation tagging agent
                const adaGenMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} summarize available documents`,
                });
                if (!adaGenMsg.ok) {
                    throw new Error(`Ada posted tagged message in General failed: ${adaGenMsg.message}`);
                }
                Assert(adaGenMsg.ok === true && !!adaGenMsg.detailId, 'Ada posted tagged message in General');
                createdDetailIds.push(adaGenMsg.detailId);

                const genTurnRes = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: adaGenMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!genTurnRes.ok) {
                    throw new Error(`Agent turn in General failed: ${genTurnRes.message}`);
                }
                Assert(genTurnRes.ok === true, 'Agent turn in General succeeded');
                createdDetailIds.push(...genTurnRes.replyDetailIds);
                Assert(genTurnRes.allowedItemNames !== undefined, 'General turn returned allowedItemNames');
                Assert(genTurnRes.allowedItemNames!.includes('site-photo.png'), 'General turn MUST allow Shared file site-photo.png');
                Assert(!genTurnRes.allowedItemNames!.includes('discovery-brief.pdf'), 'General turn must NOT allow Team file discovery-brief.pdf');

                // ExplainScope dry-run: assert that the search lane filter for General conversation is strictly bounded to Band IN ('Shared')
                if (!isClientTransport(ctx)) {
                    await SearchEngine.Instance.Config({}, ada);
                    const genScopeExp = await SearchEngine.Instance.ExplainScope(
                        {
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: {
                                PrimaryScopeRecordID: genChatId,
                            },
                            AIAgentID: AGENT_ID,
                        },
                        ada,
                    );
                    Assert(genScopeExp.length === 1, 'General scope explanation returned');
                    const itemsLane = genScopeExp[0].Lanes.find((l) => l.Target.includes('Space Items'));
                    Assert(!!itemsLane && itemsLane.Status === 'Active', 'Space Items lane is Active in General chat');
                    Assert(
                        !!itemsLane?.RenderedFilter && itemsLane.RenderedFilter.includes("Band IN ('Shared')"),
                        `General chat search lane filter MUST restrict to Band IN ('Shared') (got: ${itemsLane?.RenderedFilter})`
                    );
                }

                // Bea (client with Shared-only visibility) can view the General conversation assistant reply
                const beaView = RunView.FromMetadataProvider(ctx.Provider);
                const beaReplies = await beaView.RunView<{ ID: string; Role: string; Message: string }>({
                    EntityName: CONVERSATION_DETAIL_ENTITY,
                    ExtraFilter: `ConversationID = '${genConvId}' AND Role = 'AI'`,
                    Fields: ['ID', 'Role', 'Message'],
                    ResultType: 'simple',
                }, bea);
                Assert(beaReplies.Success === true && (beaReplies.Results?.length ?? 0) >= 1, 'Bea can read assistant reply in General conversation');
                const beaSeenReply = beaReplies.Results![0].Message;
                Assert(beaSeenReply.includes('site-photo.png'), 'Bea reads assistant reply quoting site-photo.png');
                Assert(!beaSeenReply.includes('discovery-brief.pdf'), 'Bea never sees discovery-brief.pdf in General reply');

                // 2. Ada posts in Private conversation tagging agent
                const adaPrivMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} summarize available documents`,
                });
                if (!adaPrivMsg.ok) {
                    throw new Error(`Ada posted tagged message in Private failed: ${adaPrivMsg.message}`);
                }
                Assert(adaPrivMsg.ok === true && !!adaPrivMsg.detailId, 'Ada posted tagged message in Private');
                createdDetailIds.push(adaPrivMsg.detailId);

                const privTurnRes = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privConvId,
                    userMessageId: adaPrivMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!privTurnRes.ok) {
                    throw new Error(`Agent turn in Private failed: ${privTurnRes.message}`);
                }
                Assert(privTurnRes.ok === true, 'Agent turn in Private succeeded');
                createdDetailIds.push(...privTurnRes.replyDetailIds);
                Assert(privTurnRes.allowedItemNames !== undefined, 'Private turn returned allowedItemNames');
                Assert(privTurnRes.allowedItemNames!.includes('site-photo.png'), 'Private turn MUST allow Shared file site-photo.png');
                Assert(privTurnRes.allowedItemNames!.includes('discovery-brief.pdf'), 'Private turn MUST allow Team file discovery-brief.pdf');

                // ExplainScope dry-run: assert that Private conversation includes both Shared and Team
                if (!isClientTransport(ctx)) {
                    const privScopeExp = await SearchEngine.Instance.ExplainScope(
                        {
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: {
                                PrimaryScopeRecordID: privChatId,
                            },
                            AIAgentID: AGENT_ID,
                        },
                        ada,
                    );
                    Assert(privScopeExp.length === 1, 'Private scope explanation returned');
                    const privItemsLane = privScopeExp[0].Lanes.find((l) => l.Target.includes('Space Items'));
                    Assert(!!privItemsLane && privItemsLane.Status === 'Active', 'Space Items lane is Active in Private chat');
                    Assert(
                        !!privItemsLane?.RenderedFilter &&
                            privItemsLane.RenderedFilter.includes('Shared') &&
                            privItemsLane.RenderedFilter.includes('Team'),
                        `Private chat search lane filter allows both Shared and Team (got: ${privItemsLane?.RenderedFilter})`
                    );
                }

                // 3. Test Item 6: Untagged message with AgentID under MentionOnly is refused turn
                const untaggedMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: 'Untagged message asking for turn',
                });
                if (!untaggedMsg.ok) {
                    throw new Error(`Ada posted untagged message failed: ${untaggedMsg.message}`);
                }
                Assert(untaggedMsg.ok === true && !!untaggedMsg.detailId, 'Ada posted untagged message');
                createdDetailIds.push(untaggedMsg.detailId);

                const untaggedTurnRes = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: untaggedMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                Assert(!untaggedTurnRes.ok, 'Untagged message with AgentID under MentionOnly must be refused a turn');
                if (untaggedTurnRes.ok) throw new Error('Expected untagged turn to fail');
                Assert(untaggedTurnRes.message === 'The message does not mention an agent.', `Untagged refusal matches: ${untaggedTurnRes.message}`);

                // 4. Test Item 5 & 22: Second turn on same userMessageId is refused
                const secondTurnRes = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: adaGenMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                Assert(!secondTurnRes.ok, 'Second turn on already-processed userMessageId must be refused');
                if (secondTurnRes.ok) throw new Error('Expected second turn to fail');
                Assert(secondTurnRes.message === 'This message has already been processed by an agent turn.', `Second turn refusal matches: ${secondTurnRes.message}`);
            } finally {
                await cleanupConversation(ctx.Provider, ctx.User, genConvId, genChatId);
                await cleanupConversation(ctx.Provider, ctx.User, privConvId, privChatId);
            }
        },
    },
    {
        Id: 'agent.AG8',
        Name: "AG8 — A conversation's kind bounds the search itself: its lane filter, run on the real tables, returns Shared for General and Shared plus Team for Private",
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');

            // A space item points at a record: the two files the world seeds in Discovery, one Shared and one Team.
            const files = await FindRows<{ ID: string; Name: string }>(
                ctx,
                FILE_ENTITY,
                `Name IN ('site-photo.png', 'discovery-brief.pdf')`,
                ['ID', 'Name'],
            );
            const photoFileId = files.find((f) => f.Name === 'site-photo.png')?.ID;
            const briefFileId = files.find((f) => f.Name === 'discovery-brief.pdf')?.ID;
            Assert(!!photoFileId && !!briefFileId, 'The world seeds site-photo.png and discovery-brief.pdf');
            const reaches = (rows: readonly { RecordID: string }[], fileId: string | undefined): boolean =>
                !!fileId && rows.some((r) => r.RecordID.toLowerCase().endsWith(fileId.toLowerCase()));

            // The negative control: Discovery holds a Shared item and a Team item, so a missing item below is the filter's doing
            const discoveryItems = await FindRows<{ RecordID: string; Band: string }>(
                ctx,
                SPACE_ITEM_ENTITY,
                `SpaceID = '${DISCOVERY_SPACE_ID}'`,
                ['RecordID', 'Band'],
            );
            Assert(
                reaches(discoveryItems.filter((i) => i.Band === 'Shared'), photoFileId) &&
                    reaches(discoveryItems.filter((i) => i.Band === 'Team'), briefFileId),
                'Discovery holds a Shared item (site-photo.png) and a Team item (discovery-brief.pdf), so the filters below have something to exclude',
            );

            const general = await createSpaceConversation(ctx.Provider, ada, {
                SpaceID: DISCOVERY_SPACE_ID,
                Name: `discovery-ag8-gen-${Date.now()}`,
                Kind: 'General',
            });
            Assert(general.ok === true && !!general.conversationId && !!general.spaceChatId, `Ada starts General conversation for AG8: ${general.message ?? ''}`);
            const generalConvId = general.conversationId!;
            const generalChatId = general.spaceChatId!;
            let privateConvId: string | undefined;
            let privateChatId: string | undefined;

            try {
                const priv = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag8-priv-${Date.now()}`,
                    Kind: 'Private',
                });
                Assert(priv.ok === true && !!priv.conversationId && !!priv.spaceChatId, `Ada starts Private conversation for AG8: ${priv.message ?? ''}`);
                privateConvId = priv.conversationId;
                privateChatId = priv.spaceChatId;

                await SearchEngine.Instance.Config({}, ada);
                const laneFilters = async (chatId: string, asUser: UserInfo = ada): Promise<{ items: string; tasks: string }> => {
                    const explained = await SearchEngine.Instance.ExplainScope(
                        {
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: { PrimaryScopeRecordID: chatId },
                            AIAgentID: AGENT_ID,
                        },
                        asUser,
                    );
                    Assert(explained.length === 1, 'One scope explanation');
                    Assert(explained[0].Entitlement?.Allowed === true, `${asUser.Name} may search this scope (saw ${JSON.stringify(explained[0].Entitlement)})`);
                    const items = explained[0].Lanes.find((l) => l.Target.includes('Space Items'));
                    const tasks = explained[0].Lanes.find((l) => l.Target.includes('Tasks'));
                    Assert(!!items?.RenderedFilter && items.Status === 'Active', `Space Items lane is Active with a rendered filter (saw ${items?.Status})`);
                    Assert(!!tasks?.RenderedFilter && tasks.Status === 'Active', `Tasks lane is Active with a rendered filter (saw ${tasks?.Status})`);
                    return { items: items!.RenderedFilter!, tasks: tasks!.RenderedFilter! };
                };
                // What the Space Items lane reaches: its own filter, run on the real table by the system user,
                // so the filter is the only thing between a row and the result.
                const laneRows = (filter: string) =>
                    FindRows<{ RecordID: string; Band: string; SpaceID: string }>(ctx, SPACE_ITEM_ENTITY, filter, ['RecordID', 'Band', 'SpaceID']);

                // The Tasks lane, on the real Tasks table: the world files a Shared and a Team root task in Discovery
                const taskEntity = ctx.Provider.EntityByName(TASK_ENTITY);
                Assert(!!taskEntity, 'Task entity found');
                const taskItems = await FindRows<{ RecordID: string; Band: string }>(
                    ctx,
                    SPACE_ITEM_ENTITY,
                    `SpaceID = '${DISCOVERY_SPACE_ID}' AND EntityID = '${taskEntity?.ID}'`,
                    ['RecordID', 'Band'],
                );
                const rootId = (recordId: string): string => (recordId.toLowerCase().startsWith('id|') ? recordId.slice(3) : recordId).toLowerCase();
                const sharedRoots = new Set(taskItems.filter((t) => t.Band === 'Shared').map((t) => rootId(t.RecordID)));
                const teamRoots = new Set(taskItems.filter((t) => t.Band === 'Team').map((t) => rootId(t.RecordID)));
                Assert(sharedRoots.size > 0 && teamRoots.size > 0, 'Discovery holds a Shared and a Team root task, so the Tasks lane has something to exclude');
                const laneTasks = (filter: string) => FindRows<{ ID: string; RootParentID: string | null }>(ctx, TASK_ENTITY, filter, ['ID', 'RootParentID']);
                const rootOf = (t: { ID: string; RootParentID: string | null }): string => (t.RootParentID ?? t.ID).toLowerCase();

                const generalLanes = await laneFilters(generalChatId);
                const generalTasks = await laneTasks(generalLanes.tasks);
                Assert(generalTasks.length > 0 && generalTasks.every((t) => sharedRoots.has(rootOf(t))), 'General Tasks lane reaches only tasks under a Shared root');
                Assert(!generalTasks.some((t) => teamRoots.has(rootOf(t))), 'General Tasks lane never reaches a task under a Team root');

                // Bea, a client, gets the same General lane, and MemberJunction lets her search: the agent, its scope
                // assignment and the scope's permission rows are the three things it reads as her
                const beaGeneralLanes = await laneFilters(generalChatId, bea);
                Assert(beaGeneralLanes.items === generalLanes.items && beaGeneralLanes.tasks === generalLanes.tasks, "Bea's General lanes are Ada's General lanes");
                const generalRows = await laneRows(generalLanes.items);
                Assert(generalRows.length > 0, 'General lane reaches at least one item');
                Assert(reaches(generalRows, photoFileId), 'General lane reaches the Shared site-photo.png');
                Assert(!reaches(generalRows, briefFileId), 'General lane never reaches the Team discovery-brief.pdf');
                Assert(generalRows.every((r) => r.Band === 'Shared'), `General lane reaches only the Shared band (saw ${[...new Set(generalRows.map((r) => r.Band))].join(',')})`);
                Assert(
                    generalRows.every((r) => EXPECTED_BEA_DISCOVERY_SPACES.has(r.SpaceID.toLowerCase())),
                    'General lane stays inside Discovery and its child',
                );
                Assert(generalLanes.tasks.includes("Band IN ('Shared')") && !generalLanes.tasks.includes("'Team'"), `General Tasks lane is bounded to the Shared band (got: ${generalLanes.tasks})`);

                // A real search as Bea, on a General chat: the Tasks lane finds a Shared task by name and never a Team one
                const nameOf = async (root: string) => (await FindRows<{ Name: string }>(ctx, TASK_ENTITY, `ID = '${root}'`, ['Name']))[0]?.Name;
                const sharedName = await nameOf([...sharedRoots][0]);
                const teamName = await nameOf([...teamRoots][0]);
                Assert(!!sharedName && !!teamName, 'The seeded Shared and Team root tasks have names');
                const searchAs = async (user: UserInfo, chatId: string, query: string) =>
                    SearchEngine.Instance.Search(
                        { Query: query, ScopeIDs: [SEARCH_SCOPE_ID], SearchContext: { PrimaryScopeRecordID: chatId }, AIAgentID: AGENT_ID, MaxResults: 100, Mode: 'preview' },
                        user,
                    );
                const found = (result: Awaited<ReturnType<typeof searchAs>>, root: string): boolean =>
                    result.Results.some((r) => r.RecordID.toLowerCase().endsWith(root.toLowerCase()));
                const sharedRoot = [...sharedRoots][0];
                const teamRoot = [...teamRoots][0];
                const sharedHits = await searchAs(bea, generalChatId, sharedName!);
                Assert(sharedHits.Success === true && found(sharedHits, sharedRoot), `Bea's search in a General chat finds the Shared task "${sharedName}"`);
                const teamHitsAsBea = await searchAs(bea, generalChatId, teamName!);
                Assert(teamHitsAsBea.Success === true && !found(teamHitsAsBea, teamRoot), `Bea's search in a General chat never finds the Team task "${teamName}"`);
                // Ada in the same General chat doesn't find the Team task either: the chat's audience bounds the search, not who asks
                const teamHitsAsAdaGeneral = await searchAs(ada, generalChatId, teamName!);
                Assert(teamHitsAsAdaGeneral.Success === true && !found(teamHitsAsAdaGeneral, teamRoot), `Ada's search in a General chat never finds the Team task "${teamName}" either`);
                // The negative control: the same words find the Team task when the chat is Internal Only and the asker sees Team
                const teamHitsAsAda = await searchAs(ada, privateChatId!, teamName!);
                Assert(teamHitsAsAda.Success === true && found(teamHitsAsAda, teamRoot), `Ada's search in a Private chat finds the Team task "${teamName}", so its absence above is the audience's doing`);

                const privateLanes = await laneFilters(privateChatId!);
                const privateRows = await laneRows(privateLanes.items);
                Assert(reaches(privateRows, photoFileId), 'Private lane reaches the Shared site-photo.png');
                Assert(reaches(privateRows, briefFileId), 'Private lane reaches the Team discovery-brief.pdf');
                Assert(privateRows.every((r) => r.Band === 'Shared' || r.Band === 'Team'), 'Private lane reaches Shared and Team, and no other band');
                const privateTasks = await laneTasks(privateLanes.tasks);
                Assert(privateTasks.some((t) => sharedRoots.has(rootOf(t))) && privateTasks.some((t) => teamRoots.has(rootOf(t))), 'Private Tasks lane reaches tasks under a Shared root and under a Team root');
                Assert(privateTasks.every((t) => sharedRoots.has(rootOf(t)) || teamRoots.has(rootOf(t))), 'Private Tasks lane stays inside the Discovery roots');
            } finally {
                await cleanupConversation(ctx.Provider, ctx.User, generalConvId, generalChatId);
                if (privateConvId) await cleanupConversation(ctx.Provider, ctx.User, privateConvId, privateChatId);
            }
        },
    },
    {
        Id: 'agent.AG9',
        Name: "AG9 — A client's agent reads stay narrow: no other user's permission row, no agent outside the spaces they reach",
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');
            const view = View(ctx);
            const beaRoleIds = new Set(bea.UserRoles.map((r) => r.RoleID.toLowerCase()));
            Assert(beaRoleIds.size > 0, 'Bea holds a role');

            // Scope permission rows: only ones that name Bea or a role she holds
            const scopePerms = await view.RunView<{ ID: string; UserID: string | null; RoleID: string | null }>(
                { EntityName: SEARCH_SCOPE_PERMISSION_ENTITY, Fields: ['ID', 'UserID', 'RoleID'], ResultType: 'simple' },
                bea,
            );
            Assert(scopePerms.Success === true, `Bea reads Search Scope Permissions: ${scopePerms.ErrorMessage ?? ''}`);
            const permRows = scopePerms.Results ?? [];
            Assert(permRows.length > 0, 'Bea reads at least the permission row her own role holds');
            Assert(
                permRows.every((r) => (r.UserID && SameID(r.UserID, bea.ID)) || (r.RoleID && beaRoleIds.has(r.RoleID.toLowerCase()))),
                'Every Search Scope Permissions row Bea reads names her or a role she holds',
            );
            const allPerms = await FindRows<{ ID: string }>(ctx, SEARCH_SCOPE_PERMISSION_ENTITY, '1=1', ['ID']);
            Assert(allPerms.length > permRows.length, 'The scope has permission rows for other roles that Bea does not read');

            // Agent permission rows: no grant at all
            const agentPerms = await view.RunView<{ ID: string }>(
                { EntityName: AI_AGENT_PERMISSION_ENTITY, Fields: ['ID'], ResultType: 'simple' },
                bea,
            );
            Assert(!agentPerms.Success || (agentPerms.Results?.length ?? 0) === 0, 'Bea reads no AI Agent Permissions row');

            // Agents: the shipped agent; the test agent, which the bundle attaches to Northwind, an ancestor of Discovery (so Bea may run it
            // there); and no agent that only a space she does not reach runs
            // BypassCache: the server replays a small unfiltered read for a few seconds, and an attachment doesn't clear it
            const readAgentIds = async (): Promise<string[]> => {
                const res = await view.RunView<{ ID: string }>({ EntityName: AI_AGENT_ENTITY, Fields: ['ID'], ResultType: 'simple', BypassCache: true }, bea);
                Assert(res.Success === true, `Bea reads AI Agents: ${res.ErrorMessage ?? ''}`);
                return (res.Results ?? []).map((a) => a.ID.toLowerCase());
            };
            const before = await readAgentIds();
            Assert(before.includes(AGENT_ID.toLowerCase()), 'Bea reads the shipped space agent');
            Assert(before.includes(COLLABORATION_TEST_AGENT_ID.toLowerCase()), "Bea reads the test agent, attached to Northwind, an ancestor of Discovery, which she reaches");

            const others = await FindRows<{ ID: string }>(
                ctx,
                AI_AGENT_ENTITY,
                `ID NOT IN ('${AGENT_ID}', '${COLLABORATION_TEST_AGENT_ID}') AND Status = 'Active'`,
                ['ID'],
            );
            const elsewhere = others.find((a) => !before.includes(a.ID.toLowerCase()))?.ID;
            Assert(!!elsewhere, 'The host has an active agent that no space of Bea\'s runs');

            // The negative: attached to Harbor, which Bea does not reach, the agent is still not one she reads
            const harbor = await attachAgentToSpace(ctx, elsewhere!, HARBOR_SPACE_ID);
            try {
                const during = await readAgentIds();
                Assert(!during.includes(elsewhere!.toLowerCase()), 'Attached to Harbor, which Bea does not reach, the agent is still not one she reads');
            } finally {
                await detachTestAgent(ctx, harbor);
            }

            // The positive control: attached to Discovery, which she reaches, the same read now returns it, so the negative above could fail
            const discovery = await attachAgentToSpace(ctx, elsewhere!, DISCOVERY_SPACE_ID);
            try {
                const during = await readAgentIds();
                Assert(during.includes(elsewhere!.toLowerCase()), 'Attached to Discovery, which Bea reaches, the agent is one she reads');
            } finally {
                await detachTestAgent(ctx, discovery);
            }
            const after = await readAgentIds();
            Assert(!after.includes(elsewhere!.toLowerCase()), 'Once detached, the agent is not one she reads again');
        },
    },
    {
        Id: 'agent.AG10',
        Name: 'AG10 — No Space Participant grant still uses the retired "Collaboration: Agent Catalog" filter',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const filters = await FindRows<{ ID: string }>(ctx, ROW_LEVEL_SECURITY_FILTER_ENTITY, `Name = 'Collaboration: Agent Catalog'`, ['ID']);
            Assert(
                filters.length === 0,
                'The retired "Collaboration: Agent Catalog" row filter (1 = 1) is still in this database. It lets a client read every agent and scope permission. Clean it up as docs/building-the-database.md says.',
            );
            const grants = await FindRows<{ ID: string }>(
                ctx,
                ENTITY_PERMISSION_ENTITY,
                `ReadRLSFilterID IN (SELECT ID FROM [${ctx.Schema}].[vwRowLevelSecurityFilters] WHERE Name = 'Collaboration: Agent Catalog')`,
                ['ID'],
            );
            Assert(grants.length === 0, `${grants.length} entity permission(s) still use the retired "Collaboration: Agent Catalog" filter. Clean them up as docs/reviewing-the-data.md says.`);
        },
    },
    {
        Id: 'agent.AG11',
        Name: 'AG11 — End-to-end retrieval (resolveSpaceAgentRetrieval, executeSpaceChatTurn, and SearchEngine ExplainScope lane) works across a variety of documents uploaded into spaces (.pdf, .docx, .xlsx, .csv, .md, .json, .html, .txt, .png), Space Notes turned into documents, and polymorphic Tasks, enforcing band, audience, query, and subtree scoping',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            await ensureLocalStorageAccount(ctx.Provider, ctx.User, worldStorageRoot());
            const store = collaborationFileStore(ctx.Provider, COLLABORATION_STORAGE_ACCOUNT_ID);
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');
            const stamp = Date.now();

            const workshopNoteTitle = `AG11 Kickoff Workshop Synthesis ${stamp}`;
            const workshopNoteDoc = noteDocument({
                Title: workshopNoteTitle,
                Body: 'Agreed on EDI 856 ASN feed and webhook milestones.',
            });
            const privateNoteTitle = `AG11 Private Margin Memo ${stamp}`;

            const uploadedDocs: Array<{
                spaceId: string;
                fileName: string;
                mimeType: string;
                expectedStoredMime: string;
                band: 'Shared' | 'Team';
                folder: string;
                content: Buffer;
            }> = [
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-roadmap-${stamp}.pdf`,
                    mimeType: 'application/pdf',
                    expectedStoredMime: 'application/pdf',
                    band: 'Shared',
                    folder: 'Briefs',
                    content: Buffer.from('%PDF-1.4\n% Q4 client roadmap\n%%EOF\n'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-agreement-${stamp}.docx`,
                    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    expectedStoredMime: 'application/octet-stream',
                    band: 'Shared',
                    folder: 'Contracts',
                    content: Buffer.from('PK\x03\x04 master services agreement docx'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-pricing-model-${stamp}.xlsx`,
                    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    expectedStoredMime: 'application/octet-stream',
                    band: 'Team',
                    folder: 'Models',
                    content: Buffer.from('PK\x03\x04 internal pricing and margin workbook xlsx'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-warehouse-dwell-${stamp}.csv`,
                    mimeType: 'text/csv',
                    expectedStoredMime: 'text/plain',
                    band: 'Shared',
                    folder: 'Data',
                    content: Buffer.from('facility,dwell_hours,otif_pct\nChicago,3.8,94.2\n'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-architecture-${stamp}.md`,
                    mimeType: 'text/markdown',
                    expectedStoredMime: 'text/plain',
                    band: 'Shared',
                    folder: 'Engineering',
                    content: Buffer.from('# ADR-01 Event Bus\nUse GraphQL subscriptions and RLS.\n'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: workshopNoteDoc.fileName,
                    mimeType: workshopNoteDoc.mimeType,
                    expectedStoredMime: 'text/plain',
                    band: 'Shared',
                    folder: 'Notes',
                    content: Buffer.from(workshopNoteDoc.content, 'utf8'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-webhook-schema-${stamp}.json`,
                    mimeType: 'application/json',
                    expectedStoredMime: 'application/octet-stream',
                    band: 'Shared',
                    folder: 'Engineering',
                    content: Buffer.from(JSON.stringify({ openapi: '3.1.0', info: { title: 'Fulfillment Webhook' } })),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-portal-snapshot-${stamp}.html`,
                    mimeType: 'text/html',
                    expectedStoredMime: 'text/plain',
                    band: 'Shared',
                    folder: 'Snapshots',
                    content: Buffer.from('<!doctype html><html><body><h1>Onboarding Portal</h1></body></html>'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-redline-playbook-${stamp}.txt`,
                    mimeType: 'text/plain',
                    expectedStoredMime: 'text/plain',
                    band: 'Team',
                    folder: 'Notes',
                    content: Buffer.from('Internal negotiation playbook: hold 18% margin floor.'),
                },
                {
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag11-bay-layout-${stamp}.png`,
                    mimeType: 'image/png',
                    expectedStoredMime: 'image/png',
                    band: 'Shared',
                    folder: 'Diagrams',
                    content: Buffer.from('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR'),
                },
                {
                    spaceId: DELIVERY_SPACE_ID,
                    fileName: `ag11-delivery-cutover-${stamp}.md`,
                    mimeType: 'text/markdown',
                    expectedStoredMime: 'text/plain',
                    band: 'Shared',
                    folder: 'Runbooks',
                    content: Buffer.from('# Delivery Cutover Checklist (ExcludedFromParentScope)\n'),
                },
            ];

            const uploadedItemIds: string[] = [];
            const uploadedFileIds: string[] = [];
            const fileIdByName = new Map<string, string>();
            let privateNoteId: string | null = null;
            let genConvId: string | null = null;
            let genChatId: string | null = null;
            let privConvId: string | null = null;
            let privChatId: string | null = null;

            try {
                // Create a raw Private Space Note in Discovery (must NEVER be quoted)
                const privateNote = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceNoteEntity>(
                    'MJ_BizApps_Collaboration: Space Notes',
                    ada,
                );
                privateNote.NewRecord();
                privateNote.SpaceID = DISCOVERY_SPACE_ID;
                privateNote.Title = privateNoteTitle;
                privateNote.Body = 'Confidential margin floor discussion.';
                privateNote.Visibility = 'Private';
                Assert(await privateNote.Save(), `Ada saves private note for AG11: ${privateNote.LatestResult?.CompleteMessage ?? ''}`);
                privateNoteId = privateNote.ID;

                for (const doc of uploadedDocs) {
                    const outcome = await uploadSpaceFile({
                        user: ada,
                        storageUser: ctx.User,
                        provider: ctx.Provider,
                        store,
                        spaceId: doc.spaceId,
                        folder: doc.folder,
                        fileName: doc.fileName,
                        mimeType: doc.mimeType,
                        content: doc.content,
                        gate: () => decideUploadBand(ctx.Provider, ada, doc.spaceId, doc.band),
                    });
                    Assert(outcome.ok, `AG11 upload must succeed for ${doc.fileName}: ${outcome.ok ? '' : outcome.message}`);
                    if (!outcome.ok) throw new Error(outcome.message);
                    uploadedItemIds.push(outcome.itemId);
                    uploadedFileIds.push(outcome.fileId);
                    fileIdByName.set(doc.fileName, outcome.fileId);
                    if (doc.fileName === `ag11-webhook-schema-${stamp}.json`) {
                        const fileEntity = await ctx.Provider.GetEntityObject(FILE_ENTITY, ctx.User);
                        Assert(await fileEntity.InnerLoad( new (await import('@memberjunction/core')).CompositeKey([{ FieldName: 'ID', Value: outcome.fileId }])), 'Load uploaded JSON file record');
                        fileEntity.Set('Description', `Fulfillment OpenAPI 3.1 contract ${stamp}`);
                        Assert(await fileEntity.Save(), `Save Description on uploaded JSON file: ${fileEntity.LatestResult?.CompleteMessage ?? ''}`);
                    }
                }

                const discoverySharedNames = uploadedDocs
                    .filter((d) => d.spaceId === DISCOVERY_SPACE_ID && d.band === 'Shared')
                    .map((d) => d.fileName);
                const discoveryTeamNames = uploadedDocs
                    .filter((d) => d.spaceId === DISCOVERY_SPACE_ID && d.band === 'Team')
                    .map((d) => d.fileName);
                const deliveryCutoverName = `ag11-delivery-cutover-${stamp}.md`;

                // 1. Direct resolveSpaceAgentRetrieval as Client Bea in Discovery
                const beaRetrieval = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID);
                const beaQuotedNames = beaRetrieval.quotedItems.map((i) => i.Name);
                for (const name of discoverySharedNames) {
                    const item = beaRetrieval.quotedItems.find((i) => i.Name === name);
                    Assert(!!item, `Client Bea retrieves Shared uploaded document ${name}`);
                    const spec = uploadedDocs.find((d) => d.fileName === name)!;
                    Assert(
                        item?.StoredContentType === spec.expectedStoredMime,
                        `StoredContentType for ${name} expected ${spec.expectedStoredMime}, saw ${item?.StoredContentType}`,
                    );
                }
                for (const teamName of discoveryTeamNames) {
                    Assert(!beaQuotedNames.includes(teamName), `Client Bea NEVER retrieves Team uploaded document ${teamName}`);
                }
                Assert(!beaQuotedNames.includes(privateNoteTitle), 'Client Bea NEVER retrieves raw Private Space Note');
                Assert(!beaQuotedNames.includes(deliveryCutoverName), 'Client Bea in Discovery does not retrieve sibling Delivery document');
                Assert(beaQuotedNames.includes('Discovery plan'), 'Client Bea also retrieves polymorphic Shared Task "Discovery plan" alongside uploaded documents');

                // 2. Direct resolveSpaceAgentRetrieval as Staff Ada in Discovery (Private context)
                const adaRetrieval = await resolveSpaceAgentRetrieval(ctx.Provider, ada, DISCOVERY_SPACE_ID, {
                    conversationKind: 'Private',
                });
                const adaQuotedNames = adaRetrieval.quotedItems.map((i) => i.Name);
                for (const name of [...discoverySharedNames, ...discoveryTeamNames]) {
                    Assert(adaQuotedNames.includes(name), `Staff Ada (Private) in Discovery retrieves uploaded document ${name}`);
                }
                Assert(!adaQuotedNames.includes(privateNoteTitle), 'Staff Ada NEVER retrieves raw Private Space Note as a Space Item');
                Assert(!adaQuotedNames.includes(deliveryCutoverName), 'Staff Ada in Discovery does not leak sibling Delivery document');

                // 3. Query filtering (options.query) against uploaded documents (by Name and by Description)
                const csvQuery = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                    query: `ag11-warehouse-dwell-${stamp}`,
                });
                Assert(
                    csvQuery.quotedItems.length === 1 && csvQuery.quotedItems[0].Name === `ag11-warehouse-dwell-${stamp}.csv`,
                    'Query filter isolates matching Shared CSV for Bea',
                );
                const xlsxAsAda = await resolveSpaceAgentRetrieval(ctx.Provider, ada, DISCOVERY_SPACE_ID, {
                    query: `ag11-pricing-model-${stamp}`,
                });
                Assert(
                    xlsxAsAda.quotedItems.length === 1 && xlsxAsAda.quotedItems[0].Name === `ag11-pricing-model-${stamp}.xlsx`,
                    'Query filter isolates matching Team XLSX for Ada',
                );
                const xlsxAsBea = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                    query: `ag11-pricing-model-${stamp}`,
                });
                Assert(xlsxAsBea.quotedItems.length === 0, 'Query filter returns 0 items for Team XLSX when asked by Bea');
                const descQuery = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                    query: `Fulfillment OpenAPI 3.1 contract ${stamp}`,
                });
                Assert(
                    descQuery.quotedItems.length === 1 && descQuery.quotedItems[0].Name === `ag11-webhook-schema-${stamp}.json`,
                    'Query filter matches uploaded JSON document by its Description',
                );

                // 4. Parent-to-child retrieval from Northwind reaches Discovery's uploaded docs and excludes Delivery (ExcludedFromParentScope)
                const northwindRetrieval = await resolveSpaceAgentRetrieval(ctx.Provider, ada, NORTHWIND_SPACE_ID);
                const northwindNames = northwindRetrieval.quotedItems.map((i) => i.Name);
                for (const name of [...discoverySharedNames, ...discoveryTeamNames]) {
                    Assert(northwindNames.includes(name), `Parent Northwind retrieval reaches child Discovery uploaded doc ${name}`);
                }
                Assert(
                    !northwindNames.includes(deliveryCutoverName),
                    'Parent Northwind retrieval excludes Delivery uploaded doc (ExcludedFromParentScope)',
                );

                // 5. End-to-end executeSpaceChatTurn, reply verification, and SearchEngine ExplainScope lane verification in General vs Private conversations
                const genStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag11-gen-${stamp}`,
                    Kind: 'General',
                });
                Assert(genStart.ok === true && !!genStart.conversationId && !!genStart.spaceChatId, `Ada creates General conversation for AG11: ${genStart.ok ? '' : genStart.message}`);
                if (!genStart.ok || !genStart.conversationId || !genStart.spaceChatId) throw new Error('General conversation creation failed');
                genConvId = genStart.conversationId;
                genChatId = genStart.spaceChatId;

                const genMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} summarize all uploaded documents in Discovery`,
                });
                if (!genMsg.ok) throw new Error(genMsg.message);
                Assert(genMsg.ok === true && !!genMsg.detailId, 'Ada posts in General conversation');
                createdDetailIds.push(genMsg.detailId);

                const genTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: genMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!genTurn.ok) throw new Error(genTurn.message);
                Assert(genTurn.ok === true && genTurn.replyDetailIds.length > 0, 'General turn succeeded');
                createdDetailIds.push(...genTurn.replyDetailIds);
                const [genReply] = await FindRows<{ Message: string }>(
                    ctx,
                    CONVERSATION_DETAIL_ENTITY,
                    `ID = '${genTurn.replyDetailIds[0]}'`,
                    ['Message'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(!!genReply?.Message, 'General turn persisted assistant reply message');
                for (const sharedDoc of discoverySharedNames) {
                    Assert(
                        genTurn.allowedItemNames?.includes(sharedDoc) === true,
                        `General turn allowedItemNames includes Shared uploaded doc ${sharedDoc}`,
                    );
                    Assert(
                        genReply.Message.includes(sharedDoc),
                        `General turn assistant reply quotes Shared uploaded doc ${sharedDoc}`,
                    );
                }
                for (const teamDoc of discoveryTeamNames) {
                    Assert(
                        !genTurn.allowedItemNames?.includes(teamDoc),
                        `General turn allowedItemNames excludes Team uploaded doc ${teamDoc}`,
                    );
                    Assert(
                        !genReply.Message.includes(teamDoc),
                        `General turn assistant reply NEVER quotes Team uploaded doc ${teamDoc}`,
                    );
                }
                Assert(!genReply.Message.includes(privateNoteTitle), 'General turn assistant reply NEVER mentions Private note');

                const privStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag11-priv-${stamp}`,
                    Kind: 'Private',
                });
                Assert(privStart.ok === true && !!privStart.conversationId && !!privStart.spaceChatId, `Ada creates Private conversation for AG11: ${privStart.ok ? '' : privStart.message}`);
                if (!privStart.ok || !privStart.conversationId || !privStart.spaceChatId) throw new Error('Private conversation creation failed');
                privConvId = privStart.conversationId;
                privChatId = privStart.spaceChatId;

                const privMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} summarize all uploaded documents including internal models`,
                });
                if (!privMsg.ok) throw new Error(privMsg.message);
                Assert(privMsg.ok === true && !!privMsg.detailId, 'Ada posts in Private conversation');
                createdDetailIds.push(privMsg.detailId);

                const privTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privConvId,
                    userMessageId: privMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!privTurn.ok) throw new Error(privTurn.message);
                Assert(privTurn.ok === true && privTurn.replyDetailIds.length > 0, 'Private turn succeeded');
                createdDetailIds.push(...privTurn.replyDetailIds);
                const [privReply] = await FindRows<{ Message: string }>(
                    ctx,
                    CONVERSATION_DETAIL_ENTITY,
                    `ID = '${privTurn.replyDetailIds[0]}'`,
                    ['Message'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(!!privReply?.Message, 'Private turn persisted assistant reply message');
                for (const docName of [...discoverySharedNames, ...discoveryTeamNames]) {
                    Assert(
                        privTurn.allowedItemNames?.includes(docName) === true,
                        `Private turn allowedItemNames includes uploaded doc ${docName}`,
                    );
                    Assert(
                        privReply.Message.includes(docName),
                        `Private turn assistant reply quotes uploaded doc ${docName}`,
                    );
                }
                Assert(!privReply.Message.includes(privateNoteTitle), 'Private turn assistant reply NEVER mentions raw Private note');

                // 6. Verify SearchEngine.ExplainScope Space Items lane filter against the uploaded documents (server harness)
                if (!isClientTransport(ctx)) {
                    await SearchEngine.Instance.Config({}, ada);
                    const reachesFile = (rows: readonly { RecordID: string }[], fileId: string | undefined): boolean =>
                        !!fileId && rows.some((r) => r.RecordID.toLowerCase().endsWith(fileId.toLowerCase()));

                    const genExplained = await SearchEngine.Instance.ExplainScope(
                        {
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: { PrimaryScopeRecordID: genChatId },
                            AIAgentID: AGENT_ID,
                        },
                        bea,
                    );
                    const genItemsFilter = genExplained[0]?.Lanes.find((l) => l.Target.includes('Space Items'))?.RenderedFilter;
                    Assert(!!genItemsFilter, 'General conversation renders Space Items lane filter');
                    const genLaneRows = await FindRows<{ RecordID: string; Band: string }>(
                        ctx,
                        SPACE_ITEM_ENTITY,
                        genItemsFilter!,
                        ['RecordID', 'Band'],
                    );
                    for (const sharedDoc of discoverySharedNames) {
                        Assert(
                            reachesFile(genLaneRows, fileIdByName.get(sharedDoc)),
                            `General Space Items lane reaches Shared uploaded doc ${sharedDoc}`,
                        );
                    }
                    for (const teamDoc of discoveryTeamNames) {
                        Assert(
                            !reachesFile(genLaneRows, fileIdByName.get(teamDoc)),
                            `General Space Items lane NEVER reaches Team uploaded doc ${teamDoc}`,
                        );
                    }
                    Assert(
                        !reachesFile(genLaneRows, fileIdByName.get(deliveryCutoverName)),
                        'General Space Items lane NEVER reaches sibling Delivery doc',
                    );

                    const privExplained = await SearchEngine.Instance.ExplainScope(
                        {
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: { PrimaryScopeRecordID: privChatId },
                            AIAgentID: AGENT_ID,
                        },
                        ada,
                    );
                    const privItemsFilter = privExplained[0]?.Lanes.find((l) => l.Target.includes('Space Items'))?.RenderedFilter;
                    Assert(!!privItemsFilter, 'Private conversation renders Space Items lane filter');
                    const privLaneRows = await FindRows<{ RecordID: string; Band: string }>(
                        ctx,
                        SPACE_ITEM_ENTITY,
                        privItemsFilter!,
                        ['RecordID', 'Band'],
                    );
                    for (const docName of [...discoverySharedNames, ...discoveryTeamNames]) {
                        Assert(
                            reachesFile(privLaneRows, fileIdByName.get(docName)),
                            `Private Space Items lane reaches uploaded doc ${docName}`,
                        );
                    }
                    Assert(
                        !reachesFile(privLaneRows, fileIdByName.get(deliveryCutoverName)),
                        'Private Space Items lane NEVER reaches sibling Delivery doc',
                    );
                }
            } finally {
                if (genConvId && genChatId) await cleanupConversation(ctx.Provider, ctx.User, genConvId, genChatId);
                if (privConvId && privChatId) await cleanupConversation(ctx.Provider, ctx.User, privConvId, privChatId);
                await runAllSteps([
                    ...(privateNoteId
                        ? [
                              () =>
                                  deleteRowAndConfirm(
                                      ctx.Provider,
                                      ada,
                                      'MJ_BizApps_Collaboration: Space Notes',
                                      privateNoteId!,
                                      'an AG11 private space note',
                                  ),
                          ]
                        : []),
                    ...uploadedItemIds.reverse().map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_ITEM_ENTITY, id, 'an AG11 uploaded space item')),
                    ...uploadedFileIds.reverse().map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, FILE_ENTITY, id, 'an AG11 uploaded file')),
                    () => purgeTestSpaceItemPipelineRows(ctx.Provider, ctx.User, uploadedItemIds),
                ]);
            }
        },
    },
    {
        Id: 'agent.AG12',
        Name: 'AG12 — Content Pipeline extracts uploaded space files into Content Item Chunks, Assistant quotes extracted phrases bounded by space and band, promotion from Team to Shared reaches outside clients without re-indexing, deletion removes chunks and tombstones Content Items, and every file-types.ts format is handled cleanly',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            await ensureLocalStorageAccount(ctx.Provider, ctx.User, worldStorageRoot());
            const store = collaborationFileStore(ctx.Provider, COLLABORATION_STORAGE_ACCOUNT_ID);
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');
            const stamp = Date.now();

            const sharedPdfPhrase = `OrchidQuantumLedger${stamp}`;
            const sharedPdfPostDeletePhrase = `PostDeleteOrchid${stamp}`;
            const teamPdfPhrase = `CobaltMarginCeiling${stamp}`;
            const teamPdfPostPromotePhrase = `PostPromoteCobalt${stamp}`;
            const siblingPdfPhrase = `VermilionCutoverRunbook${stamp}`;

            const trackedItemIds: string[] = [];
            const deletedItemIds = new Set<string>();
            let genConvId: string | null = null;
            let genChatId: string | null = null;

            const upload = async (spec: {
                spaceId: string;
                fileName: string;
                mimeType: string;
                band: 'Shared' | 'Team';
                content: Buffer;
            }): Promise<{ itemId: string; fileId: string }> => {
                const outcome = await uploadSpaceFile({
                    user: ada,
                    storageUser: ctx.User,
                    provider: ctx.Provider,
                    store,
                    spaceId: spec.spaceId,
                    folder: 'Pipeline',
                    fileName: spec.fileName,
                    mimeType: spec.mimeType,
                    content: spec.content,
                    gate: () => decideUploadBand(ctx.Provider, ada, spec.spaceId, spec.band),
                });
                Assert(outcome.ok, `AG12 upload must succeed for ${spec.fileName}: ${outcome.ok ? '' : outcome.message}`);
                if (!outcome.ok) throw new Error(outcome.message);
                trackedItemIds.push(outcome.itemId);
                return { itemId: outcome.itemId, fileId: outcome.fileId };
            };

            try {
                // 1. Staff member (Ada) uploads a Shared PDF with a unique phrase into Discovery,
                //    a Team PDF with a unique phrase into Discovery, and a Shared PDF into sibling Delivery.
                const sharedPdf = await upload({
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag12-shared-brief-${stamp}.pdf`,
                    mimeType: 'application/pdf',
                    band: 'Shared',
                    content: makePdf(`Discovery Shared Executive Brief: ${sharedPdfPhrase} ${sharedPdfPostDeletePhrase}`),
                });

                const teamPdf = await upload({
                    spaceId: DISCOVERY_SPACE_ID,
                    fileName: `ag12-team-brief-${stamp}.pdf`,
                    mimeType: 'application/pdf',
                    band: 'Team',
                    content: makePdf(`Internal Team Pricing Floor: ${teamPdfPhrase} ${teamPdfPostPromotePhrase}`),
                });

                const siblingPdf = await upload({
                    spaceId: DELIVERY_SPACE_ID,
                    fileName: `ag12-delivery-sibling-${stamp}.pdf`,
                    mimeType: 'application/pdf',
                    band: 'Shared',
                    content: makePdf(`Sibling Delivery Cutover: ${siblingPdfPhrase}`),
                });

                const sharedPipeline = await waitForSpaceItemPipeline(ctx.Provider, ctx.User, sharedPdf.itemId);
                const teamPipeline = await waitForSpaceItemPipeline(ctx.Provider, ctx.User, teamPdf.itemId);
                const siblingPipeline = await waitForSpaceItemPipeline(ctx.Provider, ctx.User, siblingPdf.itemId);

                Assert(
                    sharedPipeline.extractionStatus === 'Complete' &&
                        sharedPipeline.chunks.some((c) => c.Text.includes(sharedPdfPhrase)),
                    `Shared PDF extracted and segmented with unique phrase ${sharedPdfPhrase}`,
                );
                Assert(
                    teamPipeline.extractionStatus === 'Complete' &&
                        teamPipeline.chunks.some((c) => c.Text.includes(teamPdfPhrase)),
                    `Team PDF extracted and segmented with unique phrase ${teamPdfPhrase}`,
                );
                Assert(
                    siblingPipeline.extractionStatus === 'Complete' &&
                        siblingPipeline.chunks.some((c) => c.Text.includes(siblingPdfPhrase)),
                    `Sibling Delivery PDF extracted and segmented with unique phrase ${siblingPdfPhrase}`,
                );

                // Create a General conversation in Discovery
                const genStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag12-gen-${stamp}`,
                    Kind: 'General',
                });
                Assert(
                    genStart.ok === true && !!genStart.conversationId && !!genStart.spaceChatId,
                    `Ada creates General conversation for AG12: ${genStart.ok ? '' : genStart.message}`,
                );
                if (!genStart.ok || !genStart.conversationId || !genStart.spaceChatId) {
                    throw new Error('General conversation creation failed');
                }
                genConvId = genStart.conversationId;
                genChatId = genStart.spaceChatId;

                // Scenario 1 & 3: Staff member (Ada, who can open both Discovery and Delivery) asks the Assistant in Discovery;
                // Assistant quotes the Shared PDF's phrase within a minute and NEVER quotes the sibling Delivery PDF's phrase.
                const adaMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} quote the uploaded executive brief in Discovery`,
                });
                if (!adaMsg.ok) throw new Error(adaMsg.message);
                createdDetailIds.push(adaMsg.detailId);

                const adaTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: adaMsg.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!adaTurn.ok) throw new Error(adaTurn.message);
                createdDetailIds.push(...adaTurn.replyDetailIds);

                const [adaReply] = await FindRows<{ Message: string }>(
                    ctx,
                    CONVERSATION_DETAIL_ENTITY,
                    `ID = '${adaTurn.replyDetailIds[0]}'`,
                    ['Message'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(
                    !!adaReply?.Message && adaReply.Message.includes(sharedPdfPhrase),
                    `Assistant in Discovery quotes the Shared PDF phrase "${sharedPdfPhrase}" (got: ${adaReply?.Message})`,
                );
                Assert(
                    !adaReply.Message.includes(siblingPdfPhrase),
                    `Assistant asked in Discovery NEVER quotes sibling Delivery phrase "${siblingPdfPhrase}"`,
                );
                Assert(
                    !adaReply.Message.includes(teamPdfPhrase),
                    `Assistant in General conversation NEVER quotes Team PDF phrase "${teamPdfPhrase}"`,
                );

                // Scenario 2: Outside client (Bea) in a General chat asks for the Team document's phrase and doesn't get it
                const beaMsg1 = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} what is ${teamPdfPhrase}?`,
                });
                if (!beaMsg1.ok) throw new Error(beaMsg1.message);
                createdDetailIds.push(beaMsg1.detailId);

                const beaTurn1 = await executeSpaceChatTurn(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: beaMsg1.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!beaTurn1.ok) throw new Error(beaTurn1.message);
                createdDetailIds.push(...beaTurn1.replyDetailIds);

                const [beaReply1] = await FindRows<{ Message: string }>(
                    ctx,
                    CONVERSATION_DETAIL_ENTITY,
                    `ID = '${beaTurn1.replyDetailIds[0]}'`,
                    ['Message'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(
                    !!beaReply1?.Message && !beaReply1.Message.includes(teamPdfPhrase),
                    `Outside client Bea in General chat does NOT get Team PDF phrase "${teamPdfPhrase}"`,
                );
                Assert(
                    !beaReply1.Message.includes(siblingPdfPhrase),
                    `Outside client Bea in Discovery does NOT get sibling Delivery phrase "${siblingPdfPhrase}"`,
                );

                const beaQueryTeamBefore = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                    conversationKind: 'General',
                    query: teamPdfPhrase,
                });
                Assert(
                    beaQueryTeamBefore.quotedItems.length === 0,
                    'resolveSpaceAgentRetrieval query for Team phrase as Bea returns 0 items before promotion',
                );

                // Also verify SearchEngine lexical search over the Content Item Chunks lane in Collaboration Space Scope
                if (!isClientTransport(ctx)) {
                    await SearchEngine.Instance.Config({}, ada);
                    const searchScope = async (asUser: UserInfo, primaryId: string, query: string) =>
                        SearchEngine.Instance.Search(
                            {
                                Query: query,
                                ScopeIDs: [SEARCH_SCOPE_ID],
                                SearchContext: { PrimaryScopeRecordID: primaryId },
                                AIAgentID: AGENT_ID,
                                MaxResults: 50,
                                Mode: 'preview',
                            },
                            asUser,
                        );

                    const sharedHits = await searchScope(bea, genChatId, sharedPdfPhrase);
                    Assert(
                        sharedHits.Success === true &&
                            sharedHits.Results.some((r) => r.RecordID.toLowerCase().endsWith(sharedPipeline.chunks[0].ID.toLowerCase())),
                        `Lexical search on Collaboration Space Scope finds Shared PDF chunk for "${sharedPdfPhrase}"`,
                    );

                    const teamHitsGeneral = await searchScope(bea, genChatId, teamPdfPhrase);
                    Assert(
                        teamHitsGeneral.Success === true &&
                            !teamHitsGeneral.Results.some((r) => r.RecordID.toLowerCase().endsWith(teamPipeline.chunks[0].ID.toLowerCase())),
                        `Lexical search on General chat NEVER returns Team PDF chunk for "${teamPdfPhrase}"`,
                    );

                    const siblingHitsFromDiscovery = await searchScope(ada, genChatId, siblingPdfPhrase);
                    Assert(
                        siblingHitsFromDiscovery.Success === true &&
                            !siblingHitsFromDiscovery.Results.some((r) =>
                                r.RecordID.toLowerCase().endsWith(siblingPipeline.chunks[0].ID.toLowerCase()),
                            ),
                        `Lexical search asked in Discovery NEVER returns sibling Delivery chunk for "${siblingPdfPhrase}"`,
                    );
                }

                // Scenario 5: Moving an item from Team to Shared makes its text reachable to outside members without re-indexing
                const teamChunkIdBefore = teamPipeline.chunks[0].ID;
                const teamContentItemIdBefore = teamPipeline.contentItemId;

                const teamItemEntity = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                    SPACE_ITEM_ENTITY,
                    ada,
                );
                Assert(await teamItemEntity.InnerLoad(CompositeKey.FromID(teamPdf.itemId)), 'Ada loads Team Space Item');
                teamItemEntity.Band = 'Shared';
                Assert(await teamItemEntity.Save(), `Ada promotes Space Item from Team to Shared: ${teamItemEntity.LatestResult?.CompleteMessage ?? ''}`);

                const beaQueryTeamAfter = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                    conversationKind: 'General',
                    query: teamPdfPhrase,
                });
                Assert(
                    beaQueryTeamAfter.quotedItems.length === 1 &&
                        beaQueryTeamAfter.quotedItems[0].ChunkTexts?.some((t) => t.includes(teamPdfPhrase)) === true,
                    'After moving item from Team to Shared, outside client Bea reaches its extracted text immediately',
                );

                const beaMsg2 = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} quote the newly shared brief`,
                });
                if (!beaMsg2.ok) throw new Error(beaMsg2.message);
                createdDetailIds.push(beaMsg2.detailId);

                const beaTurn2 = await executeSpaceChatTurn(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: beaMsg2.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                if (!beaTurn2.ok) throw new Error(beaTurn2.message);
                createdDetailIds.push(...beaTurn2.replyDetailIds);

                const [beaReply2] = await FindRows<{ Message: string }>(
                    ctx,
                    CONVERSATION_DETAIL_ENTITY,
                    `ID = '${beaTurn2.replyDetailIds[0]}'`,
                    ['Message'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(
                    !!beaReply2?.Message && beaReply2.Message.includes(teamPdfPhrase),
                    `After moving item from Team to Shared, Assistant quotes "${teamPdfPhrase}" to outside client Bea in General chat`,
                );

                const teamPipelineAfter = await waitForSpaceItemPipeline(ctx.Provider, ctx.User, teamPdf.itemId);
                Assert(
                    teamPipelineAfter.contentItemId.toLowerCase() === teamContentItemIdBefore.toLowerCase() &&
                        teamPipelineAfter.chunks[0].ID.toLowerCase() === teamChunkIdBefore.toLowerCase(),
                    'Promotion from Team to Shared keeps the exact same ContentItem and ContentItemChunk IDs without re-indexing',
                );

                if (!isClientTransport(ctx)) {
                    const promotedHits = await SearchEngine.Instance.Search(
                        {
                            Query: teamPdfPostPromotePhrase,
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: { PrimaryScopeRecordID: genChatId },
                            AIAgentID: AGENT_ID,
                            MaxResults: 50,
                            Mode: 'preview',
                        },
                        bea,
                    );
                    Assert(
                        promotedHits.Success === true &&
                            promotedHits.Results.some((r) => r.RecordID.toLowerCase().endsWith(teamChunkIdBefore.toLowerCase())),
                        `After moving item from Team to Shared, lexical search as Bea in General chat finds "${teamPdfPostPromotePhrase}" without re-indexing`,
                    );
                }

                // Scenario 4: After the item is deleted, the phrase is no longer found and its chunks and vectors are gone
                await deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_ITEM_ENTITY, sharedPdf.itemId, 'the AG12 Shared PDF space item');
                deletedItemIds.add(sharedPdf.itemId);

                for (let attempt = 0; attempt < 100; attempt++) {
                    const chunks = await FindRows<{ ID: string }>(
                        ctx,
                        'MJ: Content Item Chunks',
                        `ContentItemID = '${sharedPipeline.contentItemId}'`,
                        ['ID'],
                        undefined,
                        { BypassCache: true },
                    );
                    const [ci] = await FindRows<{ ID: string; DeleteStatus: string }>(
                        ctx,
                        'MJ: Content Items',
                        `ID = '${sharedPipeline.contentItemId}'`,
                        ['ID', 'DeleteStatus'],
                        undefined,
                        { BypassCache: true },
                    );
                    if (chunks.length === 0 && ci?.DeleteStatus === 'Deleted') {
                        break;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 100));
                }

                const afterDeleteQuery = await resolveSpaceAgentRetrieval(ctx.Provider, ada, DISCOVERY_SPACE_ID, {
                    query: sharedPdfPhrase,
                });
                Assert(afterDeleteQuery.quotedItems.length === 0, 'Deleted item phrase is no longer returned by resolveSpaceAgentRetrieval');

                const remainingChunks = await FindRows<{ ID: string }>(
                    ctx,
                    'MJ: Content Item Chunks',
                    `ContentItemID = '${sharedPipeline.contentItemId}'`,
                    ['ID'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(remainingChunks.length === 0, 'All MJ: Content Item Chunks rows for deleted item are gone');

                const [tombstoneCi] = await FindRows<{ ID: string; DeleteStatus: string }>(
                    ctx,
                    'MJ: Content Items',
                    `ID = '${sharedPipeline.contentItemId}'`,
                    ['ID', 'DeleteStatus'],
                    undefined,
                    { BypassCache: true },
                );
                Assert(
                    tombstoneCi?.DeleteStatus === 'Deleted',
                    `Deleted item's MJ: Content Items row is marked Deleted (saw DeleteStatus=${tombstoneCi?.DeleteStatus})`,
                );

                if (!isClientTransport(ctx)) {
                    const deletedHits = await SearchEngine.Instance.Search(
                        {
                            Query: sharedPdfPostDeletePhrase,
                            ScopeIDs: [SEARCH_SCOPE_ID],
                            SearchContext: { PrimaryScopeRecordID: genChatId },
                            AIAgentID: AGENT_ID,
                            MaxResults: 50,
                            Mode: 'preview',
                        },
                        ada,
                    );
                    Assert(
                        deletedHits.Success === true && deletedHits.Results.length === 0,
                        `Lexical search no longer finds "${sharedPdfPostDeletePhrase}" after item deletion`,
                    );
                }

                // Scenario 6: Every text format in packages/Core/src/file-types.ts extracts;
                // images, audio, and video are skipped or take MJ's media path, and never fail the upload.
                const textFormatSpecs: Array<{
                    ext: string;
                    fileName: string;
                    mimeType: string;
                    phrase: string;
                    content: Buffer;
                }> = [
                    {
                        ext: 'docx',
                        fileName: `ag12-format-${stamp}.docx`,
                        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        phrase: `DocxExtractToken${stamp}`,
                        content: makeDocx(`Word contract clause DocxExtractToken${stamp}`),
                    },
                    {
                        ext: 'xlsx',
                        fileName: `ag12-format-${stamp}.xlsx`,
                        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        phrase: `XlsxExtractToken${stamp}`,
                        content: makeXlsx(`XlsxExtractToken${stamp}`),
                    },
                    {
                        ext: 'csv',
                        fileName: `ag12-format-${stamp}.csv`,
                        mimeType: 'text/csv',
                        phrase: `CsvExtractToken${stamp}`,
                        content: Buffer.from(`metric,token\notif,CsvExtractToken${stamp}\n`, 'utf8'),
                    },
                    {
                        ext: 'txt',
                        fileName: `ag12-format-${stamp}.txt`,
                        mimeType: 'text/plain',
                        phrase: `TxtExtractToken${stamp}`,
                        content: Buffer.from(`Plain text field notes TxtExtractToken${stamp}`, 'utf8'),
                    },
                    {
                        ext: 'md',
                        fileName: `ag12-format-${stamp}.md`,
                        mimeType: 'text/markdown',
                        phrase: `MdExtractToken${stamp}`,
                        content: Buffer.from(`# Architecture Decision\nMdExtractToken${stamp}\n`, 'utf8'),
                    },
                    {
                        ext: 'json',
                        fileName: `ag12-format-${stamp}.json`,
                        mimeType: 'application/json',
                        phrase: `JsonExtractToken${stamp}`,
                        content: Buffer.from(JSON.stringify({ schema: 'v1', token: `JsonExtractToken${stamp}` }), 'utf8'),
                    },
                    {
                        ext: 'xml',
                        fileName: `ag12-format-${stamp}.xml`,
                        mimeType: 'application/xml',
                        phrase: `XmlExtractToken${stamp}`,
                        content: Buffer.from(`<?xml version="1.0"?><manifest><token>XmlExtractToken${stamp}</token></manifest>`, 'utf8'),
                    },
                    {
                        ext: 'html',
                        fileName: `ag12-format-${stamp}.html`,
                        mimeType: 'text/html',
                        phrase: `HtmlExtractToken${stamp}`,
                        content: Buffer.from(`<!doctype html><html><body><p>HtmlExtractToken${stamp}</p></body></html>`, 'utf8'),
                    },
                    {
                        ext: 'zip',
                        fileName: `ag12-format-${stamp}.zip`,
                        mimeType: 'application/zip',
                        phrase: `ZipExtractToken${stamp}`,
                        content: makeZip([{ name: 'bundle-readme.txt', data: Buffer.from(`Archive member ZipExtractToken${stamp}`, 'utf8') }]),
                    },
                    {
                        ext: 'gz',
                        fileName: `ag12-format-${stamp}.txt.gz`,
                        mimeType: 'application/gzip',
                        phrase: `GzExtractToken${stamp}`,
                        content: makeGzip(`Gzipped log entry GzExtractToken${stamp}`),
                    },
                ];

                const uploadedTextFormats: Array<{ itemId: string; ext: string; phrase: string; fileName: string }> = [];
                for (const spec of textFormatSpecs) {
                    const up = await upload({
                        spaceId: DISCOVERY_SPACE_ID,
                        fileName: spec.fileName,
                        mimeType: spec.mimeType,
                        band: 'Shared',
                        content: spec.content,
                    });
                    uploadedTextFormats.push({ itemId: up.itemId, ext: spec.ext, phrase: spec.phrase, fileName: spec.fileName });
                }

                for (const tf of uploadedTextFormats) {
                    const pipeline = await waitForSpaceItemPipeline(ctx.Provider, ctx.User, tf.itemId);
                    Assert(
                        pipeline.chunks.some((c) => c.Text.includes(tf.phrase)),
                        `Format .${tf.ext} (${tf.fileName}) extracted phrase "${tf.phrase}" into Content Item Chunks`,
                    );
                    const byPhrase = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                        query: tf.phrase,
                    });
                    Assert(
                        byPhrase.quotedItems.some((i) => i.ID.toLowerCase() === tf.itemId.toLowerCase()),
                        `resolveSpaceAgentRetrieval finds .${tf.ext} Space Item by extracted phrase "${tf.phrase}"`,
                    );
                }

                const mediaFormatSpecs: Array<{ ext: string; fileName: string; mimeType: string; content: Buffer }> = [
                    { ext: 'png', fileName: `ag12-media-${stamp}.png`, mimeType: 'image/png', content: Buffer.from('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') },
                    { ext: 'jpg', fileName: `ag12-media-${stamp}.jpg`, mimeType: 'image/jpeg', content: Buffer.from('\xff\xd8\xff\xe0\x00\x10JFIF\x00') },
                    { ext: 'gif', fileName: `ag12-media-${stamp}.gif`, mimeType: 'image/gif', content: Buffer.from('GIF89a\x01\x00\x01\x00') },
                    { ext: 'webp', fileName: `ag12-media-${stamp}.webp`, mimeType: 'image/webp', content: Buffer.from('RIFF\x14\x00\x00\x00WEBPVP8 ') },
                    { ext: 'svg', fileName: `ag12-media-${stamp}.svg`, mimeType: 'image/svg+xml', content: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>') },
                    { ext: 'mp4', fileName: `ag12-media-${stamp}.mp4`, mimeType: 'video/mp4', content: Buffer.from('\x00\x00\x00\x18ftypmp42') },
                    { ext: 'mp3', fileName: `ag12-media-${stamp}.mp3`, mimeType: 'audio/mpeg', content: Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00') },
                    { ext: 'wav', fileName: `ag12-media-${stamp}.wav`, mimeType: 'audio/wav', content: Buffer.from('RIFF$\x00\x00\x00WAVEfmt ') },
                ];

                const uploadedMediaIds: string[] = [];
                for (const media of mediaFormatSpecs) {
                    const up = await upload({
                        spaceId: DISCOVERY_SPACE_ID,
                        fileName: media.fileName,
                        mimeType: media.mimeType,
                        band: 'Shared',
                        content: media.content,
                    });
                    uploadedMediaIds.push(up.itemId);
                }

                for (let idx = 0; idx < uploadedMediaIds.length; idx++) {
                    const mediaPipeline = await waitForSpaceItemPipeline(ctx.Provider, ctx.User, uploadedMediaIds[idx]);
                    Assert(
                        mediaPipeline.extractionStatus === 'Skipped' || mediaPipeline.extractionStatus === 'Complete',
                        `Media format .${mediaFormatSpecs[idx].ext} completes pipeline cleanly without failing upload (status=${mediaPipeline.extractionStatus})`,
                    );
                }
            } finally {
                if (genConvId && genChatId) await cleanupConversation(ctx.Provider, ctx.User, genConvId, genChatId);
                const remainingToDelete = trackedItemIds.filter((id) => !deletedItemIds.has(id));
                await runAllSteps([
                    ...remainingToDelete
                        .slice()
                        .reverse()
                        .map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_ITEM_ENTITY, id, 'an AG12 uploaded space item')),
                    () => purgeTestSpaceItemPipelineRows(ctx.Provider, ctx.User, trackedItemIds),
                ]);
            }
        },
    },
    {
        Id: 'agent.AG13',
        Name: "AG13 — Any agent the space runs can search the space: the turn hands it the space scope, which stands in for the agent's own SearchScopeAccess and stays bounded to the chat's space and audience",
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            if (isClientTransport(ctx)) {
                // Turn tools and an action's run scope are server-side; covered on the server harness
                return;
            }
            const ada = await GetPersonaUser(ctx, 'ada');
            // An MJ agent that ships with SearchScopeAccess 'None' and no scope rows: nothing of its own lets it search
            const research = await FindRows<{ ID: string; SearchScopeAccess: string }>(ctx, AI_AGENT_ENTITY, `Name = 'Research Agent'`, ['ID', 'SearchScopeAccess']);
            Assert(research.length === 1, 'MJ ships Research Agent');
            Assert(research[0].SearchScopeAccess === 'None', `Research Agent ships unable to search on its own (got ${research[0].SearchScopeAccess})`);
            const agentId = research[0].ID;

            // 1. Turn tools: the space search is Collaboration's own tool, given to whichever agent runs
            const { configuration } = await loadSpaceConfiguration(ctx.Provider, DISCOVERY_SPACE_ID);
            const audience = audienceOfConversationKind('General');
            for (const [label, id] of [['Research Agent', agentId], ['the shipped agent', AGENT_ID]] as const) {
                const tools = await resolveTurnTools(ctx.Provider, ctx.User, configuration, audience, id);
                Assert(tools.actionIds.some((a) => SameID(a, SCOPED_SEARCH_ACTION_ID)), `${label} is given Scoped Search for a space turn`);
                const removed = tools.actionChanges.filter((change) => change.mode === 'remove').flatMap((change) => change.actionIds);
                Assert(!removed.some((a) => SameID(a, SCOPED_SEARCH_ACTION_ID)), `Scoped Search is not removed for ${label}`);
            }

            // 2. The real action as Research Agent, under each chat's run scope as BaseAgent stamps it for a space turn
            LoadScopedSearchAction();
            const engine = ActionEngineServer.Instance;
            await engine.Config(false, ada, ctx.Provider);
            const action = engine.Actions.find((a) => SameID(a.ID, SCOPED_SEARCH_ACTION_ID));
            Assert(!!action, 'Scoped Search is registered');
            const scopedReg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseAction, '__Scoped_Search');
            Assert(
                scopedReg?.SubClass?.name === 'ScopedSearchAction',
                `__Scoped_Search resolves directly to core ScopedSearchAction without Collaboration override (got ${scopedReg?.SubClass?.name ?? 'none'})`,
            );
            const run = (chatId: string, query: string, hostScope: boolean) =>
                engine.RunAction({
                    Action: action!,
                    ContextUser: ada,
                    Params: [
                        { Name: 'Query', Type: 'Input', Value: query },
                        { Name: 'AgentID', Type: 'Input', Value: agentId },
                    ],
                    Filters: [],
                    Provider: ctx.Provider,
                    SkipActionLog: true,
                    RunScope: {
                        PrimaryScopeEntityName: 'MJ_BizApps_Collaboration: Space Chats',
                        PrimaryScopeRecordID: chatId,
                        SecondaryScopes: null,
                        ...(hostScope ? { SearchScopeIDs: [COLLABORATION_SPACE_SCOPE_ID] } : {}),
                    },
                });
            const search = async (chatId: string, query: string): Promise<Array<{ RecordID: string }>> => {
                const result = await run(chatId, query, true);
                Assert(result.Success === true, `Scoped Search as Research Agent runs in chat ${chatId}: ${result.Message ?? ''}`);
                return (result.Params?.find((p) => p.Name === 'Results')?.Value ?? []) as Array<{ RecordID: string }>;
            };
            const finds = (hits: Array<{ RecordID: string }>, root: string): boolean => hits.some((hit) => hit.RecordID.toLowerCase().endsWith(root));

            // Discovery files a Shared and a Team root task; the Tasks lane is the one a name search reaches (as in AG8)
            const taskEntity = ctx.Provider.EntityByName(TASK_ENTITY);
            const taskItems = await FindRows<{ RecordID: string; Band: string }>(ctx, SPACE_ITEM_ENTITY, `SpaceID = '${DISCOVERY_SPACE_ID}' AND EntityID = '${taskEntity?.ID}'`, ['RecordID', 'Band']);
            const rootOf = (recordId: string): string => (recordId.toLowerCase().startsWith('id|') ? recordId.slice(3) : recordId).toLowerCase();
            const sharedRoot = taskItems.find((t) => t.Band === 'Shared');
            const teamRoot = taskItems.find((t) => t.Band === 'Team');
            Assert(!!sharedRoot && !!teamRoot, 'Discovery holds a Shared and a Team root task');
            const nameOf = async (root: string) => (await FindRows<{ Name: string }>(ctx, TASK_ENTITY, `ID = '${root}'`, ['Name']))[0]?.Name;
            const sharedId = rootOf(sharedRoot!.RecordID);
            const teamId = rootOf(teamRoot!.RecordID);
            const sharedName = await nameOf(sharedId);
            const teamName = await nameOf(teamId);
            Assert(!!sharedName && !!teamName, 'The seeded Shared and Team root tasks have names');

            const general = await createSpaceConversation(ctx.Provider, ada, { SpaceID: DISCOVERY_SPACE_ID, Name: `discovery-ag13-gen-${Date.now()}`, Kind: 'General' });
            Assert(general.ok === true && !!general.conversationId && !!general.spaceChatId, `Ada starts a General conversation: ${general.message ?? ''}`);
            const privateChat = await createSpaceConversation(ctx.Provider, ada, { SpaceID: DISCOVERY_SPACE_ID, Name: `discovery-ag13-priv-${Date.now()}`, Kind: 'Private' });
            Assert(privateChat.ok === true && !!privateChat.conversationId && !!privateChat.spaceChatId, `Ada starts a Private conversation: ${privateChat.message ?? ''}`);
            try {
                // Without the space's scope the agent's own 'None' refuses: the stand-in comes only from the host
                const unhosted = await run(general.spaceChatId!, sharedName!, false);
                Assert(unhosted.Success === false && unhosted.Result?.ResultCode === 'ACCESS_DENIED', `Without the space's scope, Research Agent may not search (got ${unhosted.Result?.ResultCode ?? unhosted.Message})`);
                Assert(finds(await search(general.spaceChatId!, sharedName!), sharedId), `Research Agent in a General chat finds the Shared task "${sharedName}"`);
                Assert(!finds(await search(general.spaceChatId!, teamName!), teamId), `Research Agent in a General chat never finds the Team task "${teamName}"`);
                // Agents quote their searches; core ScopedSearchAction unquotes via NormalizeScopedSearchQuery and quoting widens nothing (CT-9)
                Assert(finds(await search(general.spaceChatId!, `"${sharedName}"`), sharedId), `A quoted search in a General chat finds the Shared task "${sharedName}"`);
                Assert(!finds(await search(general.spaceChatId!, `"${teamName}"`), teamId), `A quoted search in a General chat never finds the Team task "${teamName}"`);
                // The negative control: the same words find the Team task in a staff member's Private chat, so its absence above is the audience's doing
                Assert(finds(await search(privateChat.spaceChatId!, teamName!), teamId), `Research Agent in a Private chat finds the Team task "${teamName}"`);
            } finally {
                await cleanupConversation(ctx.Provider, ctx.User, general.conversationId!, general.spaceChatId!);
                await cleanupConversation(ctx.Provider, ctx.User, privateChat.conversationId!, privateChat.spaceChatId!);
            }
        },
    },
    {
        Id: 'agent.AG14',
        Name: "AG14 — An explicit ask (Route 'Redirect', the chat's \"Ask <Agent> to answer?\" prompt) answers an untagged message, but only for the message's author and only with an agent the space allows, and its reply records the ask",
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');
            const start = await createSpaceConversation(ctx.Provider, ada, { SpaceID: DISCOVERY_SPACE_ID, Name: `discovery-ag14-${Date.now()}`, Kind: 'General' });
            Assert(start.ok === true && !!start.conversationId && !!start.spaceChatId, `Ada starts a General conversation: ${start.message ?? ''}`);
            try {
                const post = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: start.conversationId!,
                    text: 'What shared materials are available in Discovery?',
                });
                Assert(post.ok === true && !!post.detailId, 'Bea posts an untagged question');
                if (!post.ok || !post.detailId) return;
                const messageId = post.detailId;
                createdDetailIds.push(messageId);
                const turn = (who: typeof ada, agentId: string, route?: string) =>
                    executeSpaceChatTurn(ctx.Provider, who, { spaceId: DISCOVERY_SPACE_ID, conversationId: start.conversationId!, userMessageId: messageId, agentId, route });

                // The control: without the explicit ask, an untagged message in a MentionOnly chat starts no turn
                const untagged = await turn(bea, COLLABORATION_TEST_AGENT_ID);
                Assert(!untagged.ok, 'Without the explicit ask, the untagged message starts no turn');

                const notAuthor = await turn(ada, COLLABORATION_TEST_AGENT_ID, 'Redirect');
                Assert(!notAuthor.ok && notAuthor.message === 'Only messages authored by the caller can initiate an agent turn.', `Only the author may ask: ${notAuthor.ok ? 'it ran' : notAuthor.message}`);

                const notAllowed = await turn(bea, '00000000-0000-4000-8000-0000000000a1', 'Redirect');
                Assert(!notAllowed.ok && /is not allowed in this space/.test(notAllowed.message), `Only an allowed agent may be asked: ${notAllowed.ok ? 'it ran' : notAllowed.message}`);

                const asked = await turn(bea, COLLABORATION_TEST_AGENT_ID, 'Redirect');
                Assert(asked.ok === true, `Bea's explicit ask runs the turn: ${asked.ok ? '' : asked.message}`);
                if (asked.ok) createdDetailIds.push(...(asked.replyDetailIds ?? []));

                // The ask is recorded on its reply; a tagged turn's reply carries no marker
                const marker = async (replyId: string | undefined) =>
                    (await FindRows<{ ExternalID: string | null }>(ctx, CONVERSATION_DETAIL_ENTITY, `ID = '${replyId}'`, ['ExternalID']))[0]?.ExternalID ?? null;
                Assert(asked.ok && (await marker(asked.replyDetailIds?.[0])) === EXPLICIT_ASK_MARKER, "The asked turn's reply records the explicit ask");
                const tagged = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: start.conversationId!,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} what shared materials are available in Discovery?`,
                });
                Assert(tagged.ok === true && !!tagged.detailId, 'Bea posts a tagged question');
                if (!tagged.ok || !tagged.detailId) return;
                createdDetailIds.push(tagged.detailId);
                const taggedTurn = await executeSpaceChatTurn(ctx.Provider, bea, { spaceId: DISCOVERY_SPACE_ID, conversationId: start.conversationId!, userMessageId: tagged.detailId });
                Assert(taggedTurn.ok === true, `The tagged turn runs: ${taggedTurn.ok ? '' : taggedTurn.message}`);
                if (taggedTurn.ok) createdDetailIds.push(...(taggedTurn.replyDetailIds ?? []));
                Assert(taggedTurn.ok && (await marker(taggedTurn.replyDetailIds?.[0])) === null, "The tagged turn's reply carries no ask marker");
            } finally {
                await cleanupConversation(ctx.Provider, ctx.User, start.conversationId!, start.spaceChatId!);
            }
        },
    },
    {
        Id: 'agent.AG15',
        Name: 'AG15 — Space Tasks ground agent turns with status, priority, due date, and resolved People/User assignees across Shared and Team audiences',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');
            const dev = await GetPersonaUser(ctx, 'dev');
            const ownerRoleId = (await FindRows<{ ID: string }>(ctx, SPACE_ROLE_TYPE_ENTITY, "Code = 'owner'", ['ID']))[0]?.ID;
            Assert(!!ownerRoleId, 'Owner space role type found');
            if (!ownerRoleId) return;
            const personEntity = ctx.Provider.EntityByName(PERSON_ENTITY);
            const userEntity = ctx.Provider.EntityByName(USER_ENTITY);
            Assert(!!personEntity && !!userEntity, 'People and Users entities exist');
            if (!personEntity || !userEntity) return;

            const personRows = await FindRows<{ ID: string; LinkedUserID: string }>(
                ctx,
                PERSON_ENTITY,
                `LinkedUserID IN ('${ada.ID}', '${bea.ID}')`,
                ['ID', 'LinkedUserID'],
            );
            const adaPersonId = personRows.find((r) => SameID(r.LinkedUserID, ada.ID))?.ID;
            const beaPersonId = personRows.find((r) => SameID(r.LinkedUserID, bea.ID))?.ID;
            Assert(!!adaPersonId && !!beaPersonId, 'Ada and Bea Person rows resolved');
            if (!adaPersonId || !beaPersonId) return;

            const stamp = Date.now();
            const sharedDue = new Date(stamp + 30 * 86_400_000);
            const teamDue = new Date(stamp + 45 * 86_400_000);
            const sharedDueIso = sharedDue.toISOString().slice(0, 10);
            const teamDueIso = teamDue.toISOString().slice(0, 10);

            const sharedOpenTitle = `AG15 shared open action item ${stamp}`;
            const sharedClosedTitle = `AG15 shared completed action item ${stamp}`;
            const teamInProgressTitle = `AG15 team internal action item ${stamp}`;

            const createdTaskIds: string[] = [];
            const createdItemIds: string[] = [];
            const createdAssignmentIds: string[] = [];
            let devSeatId: string | null = null;
            let genConvId: string | null = null;
            let genChatId: string | null = null;
            let privConvId: string | null = null;
            let privChatId: string | null = null;

            const fileTask = async (
                name: string,
                band: 'Shared' | 'Team',
                editor: UserInfo,
                updates: {
                    status?: mjBizAppsTasksTaskEntity['Status'];
                    priority?: mjBizAppsTasksTaskEntity['Priority'];
                    dueAt?: Date;
                },
            ): Promise<string> => {
                const filed = await createSpaceTask(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    name,
                    band,
                });
                Assert(filed.ok === true, `Filed ${band} task "${name}": ${filed.ok ? '' : filed.message}`);
                if (!filed.ok) throw new Error(filed.message);
                createdTaskIds.push(filed.taskId);
                createdItemIds.push(filed.itemId);

                const task = await ctx.Provider.GetEntityObject<mjBizAppsTasksTaskEntity>(TASK_ENTITY, editor);
                Assert(await task.Load(filed.taskId), `Loaded task ${filed.taskId} as ${editor.Name}`);
                if (updates.status) task.Status = updates.status;
                if (updates.priority) task.Priority = updates.priority;
                if (updates.dueAt) task.DueAt = updates.dueAt;
                Assert(await task.Save(), `Updated task "${name}": ${task.LatestResult?.CompleteMessage ?? ''}`);
                return filed.taskId;
            };

            const assignTask = async (
                taskId: string,
                editor: UserInfo,
                assigneeEntityId: string,
                assigneeRecordId: string,
                status: mjBizAppsTasksTaskAssignmentEntity['Status'],
            ): Promise<void> => {
                const assignment = await ctx.Provider.GetEntityObject<mjBizAppsTasksTaskAssignmentEntity>(TASK_ASSIGNMENT_ENTITY, editor);
                assignment.NewRecord();
                assignment.TaskID = taskId;
                assignment.AssigneeEntityID = assigneeEntityId;
                assignment.AssigneeRecordID = assigneeRecordId;
                assignment.Status = status;
                Assert(await assignment.Save(), `Saved assignment on ${taskId}: ${assignment.LatestResult?.CompleteMessage ?? ''}`);
                createdAssignmentIds.push(assignment.ID);
            };

            try {
                const seat = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>(SPACE_MEMBER_ENTITY, ada);
                seat.NewRecord();
                seat.SpaceID = DISCOVERY_SPACE_ID;
                seat.UserID = dev.ID;
                seat.SpaceRoleTypeID = ownerRoleId;
                seat.Band = 'Team';
                seat.Status = 'Active';
                Assert(await seat.Save(), `Ada seats Dev as a temporary Team owner on Discovery: ${seat.LatestResult?.CompleteMessage ?? ''}`);
                devSeatId = seat.ID;

                const sharedOpenId = await fileTask(sharedOpenTitle, 'Shared', bea, {
                    priority: 'High',
                    dueAt: sharedDue,
                });
                await assignTask(sharedOpenId, bea, personEntity.ID, beaPersonId, 'InProgress');
                await assignTask(sharedOpenId, bea, userEntity.ID, ada.ID, 'Pending');

                await fileTask(sharedClosedTitle, 'Shared', bea, {
                    status: 'Completed',
                    priority: 'Low',
                });

                const teamInProgressId = await fileTask(teamInProgressTitle, 'Team', dev, {
                    status: 'InProgress',
                    priority: 'Critical',
                    dueAt: teamDue,
                });
                await assignTask(teamInProgressId, dev, personEntity.ID, adaPersonId, 'InProgress');

                // 1. Direct retrieval as Space Participant Bea in General (Shared audience)
                const beaShared = await resolveSpaceAgentRetrieval(ctx.Provider, bea, DISCOVERY_SPACE_ID, {
                    conversationKind: 'General',
                });
                const beaOpen = beaShared.quotedItems.find((i) => i.Name === sharedOpenTitle);
                Assert(!!beaOpen, 'Bea receives Shared open task in General retrieval');
                Assert(beaOpen?.EntityName === TASK_ENTITY, `Shared open task sets EntityName=${TASK_ENTITY}`);
                Assert(beaOpen?.Status === 'Open', `Shared open task Status=Open (got ${beaOpen?.Status})`);
                Assert(beaOpen?.Priority === 'High', `Shared open task Priority=High (got ${beaOpen?.Priority})`);
                Assert(beaOpen?.DueAt === sharedDueIso, `Shared open task DueAt=${sharedDueIso} (got ${beaOpen?.DueAt})`);
                Assert(
                    JSON.stringify(beaOpen?.Assignees) === JSON.stringify(['Bea Member', 'Ada Owner']),
                    `Bea resolves both People and co-member User assignees in active-first order: ${JSON.stringify(beaOpen?.Assignees)}`,
                );

                const beaClosed = beaShared.quotedItems.find((i) => i.Name === sharedClosedTitle);
                Assert(!!beaClosed, 'Bea receives Shared completed task in General retrieval');
                Assert(beaClosed?.Status === 'Completed', `Shared completed task Status=Completed (got ${beaClosed?.Status})`);
                Assert(beaClosed?.Priority === 'Low', `Shared completed task Priority=Low (got ${beaClosed?.Priority})`);
                Assert(beaClosed?.PercentComplete === 100, `Shared completed task PercentComplete=100 (got ${beaClosed?.PercentComplete})`);
                Assert(Array.isArray(beaClosed?.Assignees) && beaClosed.Assignees.length === 0, 'Unassigned task has empty Assignees array');
                Assert(!beaShared.quotedItems.some((i) => i.Name === teamInProgressTitle), 'Bea never receives Team task in General retrieval');

                // 2. Staff Ada in General sees Team task decision allowed=false with all task metadata withheld and no query side-channel
                const adaSharedFiltered = await resolveSpaceAgentRetrieval(ctx.Provider, ada, DISCOVERY_SPACE_ID, {
                    conversationKind: 'General',
                    query: 'Critical',
                });
                Assert(
                    !adaSharedFiltered.quotedItems.some((i) => i.Name === teamInProgressTitle),
                    'Querying Team-only Priority in General does not leak disallowed Team task',
                );
                const adaSharedAll = await resolveSpaceAgentRetrieval(ctx.Provider, ada, DISCOVERY_SPACE_ID, {
                    conversationKind: 'General',
                });
                const withheldTeamDecision = adaSharedAll.decisions.find((d) => d.item.Name === teamInProgressTitle);
                Assert(!!withheldTeamDecision && withheldTeamDecision.allowed === false, 'Ada sees Team task as allowed=false in General decisions');
                Assert(
                    withheldTeamDecision?.item.Status === undefined &&
                        withheldTeamDecision?.item.Priority === undefined &&
                        withheldTeamDecision?.item.DueAt === undefined &&
                        withheldTeamDecision?.item.Assignees === undefined,
                    'Disallowed Team candidate withholds Status, Priority, DueAt, and Assignees',
                );

                // 3. End-to-end executeSpaceChatTurn in General (Bea) vs Private (Ada)
                const genStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag15-gen-${stamp}`,
                    Kind: 'General',
                });
                Assert(genStart.ok === true && !!genStart.conversationId && !!genStart.spaceChatId, `Started General conversation: ${genStart.message ?? ''}`);
                genConvId = genStart.conversationId!;
                genChatId = genStart.spaceChatId!;

                const privStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag15-priv-${stamp}`,
                    Kind: 'Private',
                });
                Assert(privStart.ok === true && !!privStart.conversationId && !!privStart.spaceChatId, `Started Private conversation: ${privStart.message ?? ''}`);
                privConvId = privStart.conversationId!;
                privChatId = privStart.spaceChatId!;

                const beaPost = await postSpaceMessage(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} What open action items does Discovery have, and who owns them?`,
                });
                Assert(beaPost.ok === true, `Bea posted question in General: ${beaPost.ok ? '' : beaPost.message}`);
                if (!beaPost.ok) return;
                createdDetailIds.push(beaPost.detailId);

                const genTurn = await executeSpaceChatTurn(ctx.Provider, bea, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genConvId,
                    userMessageId: beaPost.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                Assert(genTurn.ok === true, `General turn succeeded: ${genTurn.ok ? '' : genTurn.message}`);
                if (genTurn.ok) {
                    createdDetailIds.push(...genTurn.replyDetailIds);
                    const genReplies = await FindRows<{ ID: string; Message: string }>(
                        ctx,
                        CONVERSATION_DETAIL_ENTITY,
                        `ID = '${genTurn.replyDetailIds[0]}'`,
                        ['ID', 'Message'],
                        bea,
                        { BypassCache: true },
                    );
                    const genReplyText = genReplies[0]?.Message ?? '';
                    if (!genReplyText.includes(`- ${sharedOpenTitle} [Status: Open | Priority: High | Owner: Bea Member, Ada Owner | Due: ${sharedDueIso}]`)) {
                        const sysReplies = await FindRows<{ ID: string; Message: string }>(
                            ctx,
                            CONVERSATION_DETAIL_ENTITY,
                            `ID = '${genTurn.replyDetailIds[0]}'`,
                            ['ID', 'Message'],
                            undefined,
                            { BypassCache: true },
                        );
                        Assert(
                            false,
                            `General reply grounds Shared open task with status, priority, owners, and due date (beaRows=${genReplies.length}, beaMsg=${JSON.stringify(genReplyText)}, sysRows=${sysReplies.length}, sysMsg=${JSON.stringify(sysReplies[0]?.Message ?? '')})`,
                        );
                    }
                    Assert(
                        genReplyText.includes(`- ${sharedClosedTitle} [Status: Completed | Priority: Low | Owner: Unassigned]`),
                        `General reply grounds Shared completed unassigned task: ${genReplyText}`,
                    );
                    Assert(!genReplyText.includes(teamInProgressTitle), 'General reply omits Team task');
                }

                const adaPost = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privConvId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} What open action items does Discovery have, and who owns them?`,
                });
                Assert(adaPost.ok === true, `Ada posted question in Private: ${adaPost.ok ? '' : adaPost.message}`);
                if (!adaPost.ok) return;
                createdDetailIds.push(adaPost.detailId);

                const privTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privConvId,
                    userMessageId: adaPost.detailId,
                    agentId: COLLABORATION_TEST_AGENT_ID,
                });
                Assert(privTurn.ok === true, `Private turn succeeded: ${privTurn.ok ? '' : privTurn.message}`);
                if (privTurn.ok) {
                    createdDetailIds.push(...privTurn.replyDetailIds);
                    const privReplies = await FindRows<{ Message: string }>(
                        ctx,
                        CONVERSATION_DETAIL_ENTITY,
                        `ID = '${privTurn.replyDetailIds[0]}'`,
                        ['Message'],
                        ada,
                    );
                    const privReplyText = privReplies[0]?.Message ?? '';
                    Assert(
                        privReplyText.includes(`- ${sharedOpenTitle} [Status: Open | Priority: High | Owner: Bea Member, Ada Owner | Due: ${sharedDueIso}]`),
                        `Private reply grounds Shared open task: ${privReplyText}`,
                    );
                    Assert(
                        privReplyText.includes(`- ${teamInProgressTitle} [Status: InProgress | Priority: Critical | Owner: Ada Owner | Due: ${teamDueIso}]`),
                        `Private reply grounds Team in-progress task with owner and due date: ${privReplyText}`,
                    );
                }
            } finally {
                if (genConvId && genChatId) await cleanupConversation(ctx.Provider, ctx.User, genConvId, genChatId);
                if (privConvId && privChatId) await cleanupConversation(ctx.Provider, ctx.User, privConvId, privChatId);
                const taskInClause = createdTaskIds.map((id) => `'${id}'`).join(',');
                const linkRows = taskInClause
                    ? await FindRows<{ ID: string }>(ctx, TASK_LINK_ENTITY, `TaskID IN (${taskInClause})`, ['ID'])
                    : [];
                const activityRows = taskInClause
                    ? await FindRows<{ ID: string }>(ctx, TASK_ACTIVITY_ENTITY, `TaskID IN (${taskInClause})`, ['ID'])
                    : [];
                await runAllSteps([
                    ...createdAssignmentIds
                        .slice()
                        .reverse()
                        .map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, TASK_ASSIGNMENT_ENTITY, id, 'an AG15 task assignment')),
                    ...createdItemIds
                        .slice()
                        .reverse()
                        .map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_ITEM_ENTITY, id, 'an AG15 space item')),
                    () => purgeTestSpaceItemPipelineRows(ctx.Provider, ctx.User, createdItemIds),
                    ...linkRows.map((r) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, TASK_LINK_ENTITY, r.ID, 'an AG15 task link')),
                    ...activityRows.map((r) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, TASK_ACTIVITY_ENTITY, r.ID, 'an AG15 task activity')),
                    ...createdTaskIds
                        .slice()
                        .reverse()
                        .map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, TASK_ENTITY, id, 'an AG15 task')),
                    ...(devSeatId
                        ? [() => deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_MEMBER_ENTITY, devSeatId!, "AG15 Dev's temporary seat on Discovery")]
                        : []),
                ]);
            }
        },
    },
    {
        Id: 'agent.AG16',
        Name: 'AG16 — CS-1 fnCollaborationChatScope returns (SpaceID, Band) pairs via structural Audience reach across spaces/bands with out-of-audience isolation and O(1) cost regardless of audience cardinality',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            if (isClientTransport(ctx)) {
                return;
            }
            Assert(ctx.Provider instanceof DatabaseProviderBase, 'Server harness provider must extend DatabaseProviderBase');
            if (!(ctx.Provider instanceof DatabaseProviderBase)) {
                return;
            }
            const dbProvider = ctx.Provider;
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');
            const harper = await GetPersonaUser(ctx, 'harper');
            const remy = await GetPersonaUser(ctx, 'remy');
            const pat = await GetPersonaUser(ctx, 'pat');

            const stamp = Date.now();
            const createdChats: Array<{ convId: string; chatId: string }> = [];

            const measureSpaceMemberLogicalReads = async (
                tx: sql.Transaction,
                primaryId: string,
                userId: string,
            ): Promise<{ pairs: Array<{ SpaceID: string; Band: string }>; logicalReads: number }> => {
                const querySpec = buildStructuralChatScopeQuery('mssql', primaryId, userId);
                Assert(!!querySpec, 'buildStructuralChatScopeQuery returns valid SQL for AG16');
                if (!querySpec) return { pairs: [], logicalReads: 0 };
                const req = new sql.Request(tx);
                req.input('p0', sql.UniqueIdentifier, querySpec.parameters[0]);
                req.input('p1', sql.UniqueIdentifier, querySpec.parameters[1]);
                let spaceMemberReads = 0;
                req.on('info', (info: { message?: string }) => {
                    const msg = info.message ?? '';
                    const match = /Table 'SpaceMember'.*?logical reads (\d+)/i.exec(msg);
                    if (match) {
                        spaceMemberReads += Number(match[1]);
                    }
                });
                const res = await req.query<{ SpaceID: string; Band: string }>(`
                    SET STATISTICS IO ON;
                    ${querySpec.sql};
                    SET STATISTICS IO OFF;
                `);
                return { pairs: res.recordset ?? [], logicalReads: spaceMemberReads };
            };

            try {
                const nwGen = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: NORTHWIND_SPACE_ID,
                    Name: `ag16-nw-gen-${stamp}`,
                    Kind: 'General',
                });
                Assert(nwGen.ok && !!nwGen.conversationId && !!nwGen.spaceChatId, 'Ada opens Northwind General chat for AG16');
                if (!nwGen.ok || !nwGen.conversationId || !nwGen.spaceChatId) throw new Error('Northwind General creation failed');
                createdChats.push({ convId: nwGen.conversationId, chatId: nwGen.spaceChatId });

                const nwPriv = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: NORTHWIND_SPACE_ID,
                    Name: `ag16-nw-priv-${stamp}`,
                    Kind: 'Private',
                });
                Assert(nwPriv.ok && !!nwPriv.conversationId && !!nwPriv.spaceChatId, 'Ada opens Northwind Private chat for AG16');
                if (!nwPriv.ok || !nwPriv.conversationId || !nwPriv.spaceChatId) throw new Error('Northwind Private creation failed');
                createdChats.push({ convId: nwPriv.conversationId, chatId: nwPriv.spaceChatId });

                const discPriv = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `ag16-disc-priv-${stamp}`,
                    Kind: 'Private',
                });
                Assert(discPriv.ok && !!discPriv.conversationId && !!discPriv.spaceChatId, 'Ada opens Discovery Private chat for AG16');
                if (!discPriv.ok || !discPriv.conversationId || !discPriv.spaceChatId) throw new Error('Discovery Private creation failed');
                createdChats.push({ convId: discPriv.conversationId, chatId: discPriv.spaceChatId });

                const beaAsst = await createSpaceConversation(ctx.Provider, bea, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `ag16-bea-asst-${stamp}`,
                    Kind: 'Assistant',
                });
                Assert(beaAsst.ok && !!beaAsst.conversationId && !!beaAsst.spaceChatId, 'Bea opens Discovery Assistant chat for AG16');
                if (!beaAsst.ok || !beaAsst.conversationId || !beaAsst.spaceChatId) throw new Error('Bea Assistant creation failed');
                createdChats.push({ convId: beaAsst.conversationId, chatId: beaAsst.spaceChatId });

                // 1. General chat on Northwind for Ada: strictly Shared across expected subtree (never Team, Delivery, Closed-past, Harbor)
                const nwGenAda = await resolveStructuralChatScope({
                    provider: dbProvider,
                    primaryScopeRecordId: nwGen.spaceChatId,
                    userId: ada.ID,
                    contextUser: ada,
                });
                Assert(
                    nwGenAda.spaceIds.length === EXPECTED_ADA_NORTHWIND_SPACES.size &&
                        nwGenAda.spaceIds.every((id) => EXPECTED_ADA_NORTHWIND_SPACES.has(id)),
                    `Northwind General SpaceIDs match expected Ada subtree (${nwGenAda.spaceIds.join(',')})`,
                );
                Assert(
                    nwGenAda.pairs.every((p) => p.Band === 'Shared') && nwGenAda.pairs.length === EXPECTED_ADA_NORTHWIND_SPACES.size,
                    'Northwind General chat emits strictly Shared pairs even for Team owner Ada',
                );
                Assert(!hasStructuralChatScopeAccess(nwGenAda, DELIVERY_SPACE_ID, 'Shared'), 'Delivery (ExcludedFromParentScope) is excluded');
                Assert(!hasStructuralChatScopeAccess(nwGenAda, CLOSED_PAST_SPACE_ID, 'Shared'), 'Closed-past (ExcludedEntirely) is excluded');
                Assert(!hasStructuralChatScopeAccess(nwGenAda, HARBOR_SPACE_ID, 'Shared'), 'Sibling Harbor space is excluded');

                // 2. Private chat on Northwind for Ada: emits both Shared and Team pairs across reachable spaces
                const nwPrivAda = await resolveStructuralChatScope({
                    provider: dbProvider,
                    primaryScopeRecordId: nwPriv.spaceChatId,
                    userId: ada.ID,
                    contextUser: ada,
                });
                Assert(
                    nwPrivAda.pairs.length === EXPECTED_ADA_NORTHWIND_SPACES.size * 2,
                    `Northwind Private chat emits both Shared and Team pairs (${nwPrivAda.pairs.length} pairs)`,
                );
                Assert(hasStructuralChatScopeAccess(nwPrivAda, NORTHWIND_SPACE_ID, 'Team'), 'Northwind Private allows Team for Ada');
                Assert(hasStructuralChatScopeAccess(nwPrivAda, DISCOVERY_SPACE_ID, 'Team'), 'Discovery inherits Team in Northwind Private for Ada');
                Assert(hasStructuralChatScopeAccess(nwPrivAda, FIELD_NOTES_SPACE_ID, 'Team'), 'Field notes inherits Team in Northwind Private for Ada');

                // 3. Discovery Private chat for Shared-only client Bea -> empty reach (fail closed)
                const discPrivBea = await resolveStructuralChatScope({
                    provider: dbProvider,
                    primaryScopeRecordId: discPriv.spaceChatId,
                    userId: bea.ID,
                    contextUser: bea,
                });
                Assert(discPrivBea.pairs.length === 0, 'Shared-only Bea gets 0 pairs on Discovery Private chat');

                // 4. Discovery Assistant chat owned by Bea: Bea gets Shared on Discovery+Field notes; Ada (non-owner) gets 0 pairs
                const beaAsstBea = await resolveStructuralChatScope({
                    provider: dbProvider,
                    primaryScopeRecordId: beaAsst.spaceChatId,
                    userId: bea.ID,
                    contextUser: bea,
                });
                Assert(
                    beaAsstBea.pairs.length === EXPECTED_BEA_DISCOVERY_SPACES.size &&
                        beaAsstBea.pairs.every((p) => p.Band === 'Shared') &&
                        beaAsstBea.spaceIds.every((id) => EXPECTED_BEA_DISCOVERY_SPACES.has(id)),
                    'Bea Assistant chat resolves Shared reach across Discovery and Field notes',
                );
                const beaAsstAda = await resolveStructuralChatScope({
                    provider: dbProvider,
                    primaryScopeRecordId: beaAsst.spaceChatId,
                    userId: ada.ID,
                    contextUser: ada,
                });
                Assert(beaAsstAda.pairs.length === 0, 'Non-owner Ada gets 0 pairs on Bea Assistant chat');

                // 5. Out-of-audience / removed / invited / malformed isolation
                for (const [label, outsider] of [
                    ['Harper (Harbor outsider)', harper],
                    ['Remy (Removed)', remy],
                    ['Pat (Invited)', pat],
                ] as const) {
                    const outRes = await resolveStructuralChatScope({
                        provider: dbProvider,
                        primaryScopeRecordId: nwGen.spaceChatId,
                        userId: outsider.ID,
                        contextUser: outsider,
                    });
                    Assert(outRes.pairs.length === 0, `${label} gets 0 pairs on Northwind General chat`);
                }
                const invalidRes = await resolveStructuralChatScope({
                    provider: dbProvider,
                    primaryScopeRecordId: "' OR '1'='1",
                    userId: ada.ID,
                    contextUser: ada,
                });
                Assert(invalidRes.pairs.length === 0, 'Malformed PrimaryScopeRecordID fails closed with 0 pairs');

                // 6. Constant-cost O(1) verification regardless of audience member count (rolled-back transaction)
                const pool = ctx.Pool;
                Assert(!!pool, 'Server harness provides SQL connection pool for cardinality test');
                if (pool) {
                    const tx = new sql.Transaction(pool);
                    await tx.begin();
                    try {
                        const baseline = await measureSpaceMemberLogicalReads(tx, discPriv.spaceChatId, ada.ID);
                        Assert(baseline.pairs.length === 4, `Baseline Discovery Private Ada pairs = 4 (saw ${baseline.pairs.length})`);

                        await new sql.Request(tx)
                            .input('spaceId', sql.UniqueIdentifier, DISCOVERY_SPACE_ID)
                            .query(`
                                DECLARE @guestRole UNIQUEIDENTIFIER = (SELECT TOP 1 [ID] FROM [__mj_BizAppsCollaboration].[SpaceRoleType] WHERE [Code] = N'guest');
                                DECLARE @i INT = 1;
                                WHILE @i <= 250
                                BEGIN
                                    DECLARE @uid UNIQUEIDENTIFIER = NEWID();
                                    INSERT INTO [__mj].[User] ([ID], [Name], [Email], [Type], [IsActive])
                                    VALUES (@uid, N'AG16 Scale User ' + CAST(@i AS NVARCHAR(10)), N'ag16-scale-' + CAST(@i AS NVARCHAR(10)) + N'@example.invalid', N'User', 1);
                                    INSERT INTO [__mj_BizAppsCollaboration].[SpaceMember] ([SpaceID], [UserID], [SpaceRoleTypeID], [Band], [Status])
                                    VALUES (@spaceId, @uid, @guestRole, N'Shared', N'Active');
                                    SET @i = @i + 1;
                                END
                            `);

                        const scaled = await measureSpaceMemberLogicalReads(tx, discPriv.spaceChatId, ada.ID);
                        Assert(
                            JSON.stringify(scaled.pairs) === JSON.stringify(baseline.pairs),
                            'Adding 250 Discovery audience members produces identical (SpaceID, Band) pairs',
                        );
                        Assert(
                            scaled.logicalReads <= baseline.logicalReads + 4,
                            `SpaceMember logical reads stayed O(1) across +250 members (baseline=${baseline.logicalReads}, scaled=${scaled.logicalReads})`,
                        );
                    } finally {
                        await tx.rollback();
                    }
                }
            } finally {
                for (const chat of createdChats.reverse()) {
                    await cleanupConversation(ctx.Provider, ctx.User, chat.convId, chat.chatId);
                }
            }
        },
    },
    {
        Id: 'agent.AG17',
        Name: 'AG17 — CT-3 resolves granted extra knowledge scopes in space turns, excludes unauthorized/Team/revoked grants, and persists OriginatingScopeID and OriginatingScopeName on source receipts',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const ada = await GetPersonaUser(ctx, 'ada');
            const bea = await GetPersonaUser(ctx, 'bea');
            const stamp = Date.now();

            const createdChats: Array<{ convId: string; chatId: string }> = [];
            const createdGrantIds: string[] = [];
            const createdPermIds: string[] = [];
            const createdScopeIds: string[] = [];
            const createdContentSourceIds: string[] = [];

            const CONTENT_SOURCES_ENTITY = 'MJ: Content Sources';
            const CONTENT_TYPES_ENTITY = 'MJ: Content Types';
            const CONTENT_SOURCE_TYPES_ENTITY = 'MJ: Content Source Types';
            const CONTENT_FILE_TYPES_ENTITY = 'MJ: Content File Types';

            const sharedScopeName = `AG17 Organization Policy Scope ${stamp}`;
            const teamScopeName = `AG17 Team Operations Scope ${stamp}`;
            const deniedScopeName = `AG17 Denied Audience Scope ${stamp}`;
            const revokedScopeName = `AG17 Revoked Inherited Scope ${stamp}`;

            try {
                // Discover required FK lookup IDs from seeded Content Types/Source Types/File Types + Discovery effective audience (direct + inherited Northwind active seats)
                const [contentTypes, sourceTypes, fileTypes, discoveryMembers] = await Promise.all([
                    FindRows<{ ID: string }>(ctx, CONTENT_TYPES_ENTITY, '1=1', ['ID']),
                    FindRows<{ ID: string }>(ctx, CONTENT_SOURCE_TYPES_ENTITY, '1=1', ['ID']),
                    FindRows<{ ID: string }>(ctx, CONTENT_FILE_TYPES_ENTITY, '1=1', ['ID']),
                    FindRows<{ UserID: string | null }>(
                        ctx,
                        SPACE_MEMBER_ENTITY,
                        `SpaceID IN ('${DISCOVERY_SPACE_ID}', '${NORTHWIND_SPACE_ID}') AND Status = 'Active' AND UserID IS NOT NULL`,
                        ['UserID'],
                    ),
                ]);
                Assert(contentTypes.length > 0, 'Seeded MJ: Content Types row exists');
                Assert(sourceTypes.length > 0, 'Seeded MJ: Content Source Types row exists');
                Assert(fileTypes.length > 0, 'Seeded MJ: Content File Types row exists');

                const contentTypeId = contentTypes[0].ID;
                const sourceTypeId = sourceTypes[0].ID;
                const fileTypeId = fileTypes[0].ID;
                const csEntityId = ctx.Provider.EntityByName(CONTENT_SOURCES_ENTITY)?.ID;
                Assert(!!csEntityId, 'MJ: Content Sources entity metadata is loaded');
                if (!csEntityId) throw new Error('Missing MJ: Content Sources entity ID');

                const memberUserIds = Array.from(
                    new Set(
                        [ada.ID, bea.ID, ...discoveryMembers.map((m) => m.UserID).filter((v): v is string => !!v)].map((id) =>
                            id.toLowerCase(),
                        ),
                    ),
                );

                const createContentSource = async (name: string): Promise<string> => {
                    const cs = await ctx.Provider.GetEntityObject<MJContentSourceEntity>(CONTENT_SOURCES_ENTITY, ctx.User);
                    cs.NewRecord();
                    cs.Name = name;
                    cs.ContentTypeID = contentTypeId;
                    cs.ContentSourceTypeID = sourceTypeId;
                    cs.ContentFileTypeID = fileTypeId;
                    cs.URL = `https://knowledge.example.test/${encodeURIComponent(name.toLowerCase().replace(/\s+/g, '-'))}`;
                    cs.ForceDiscovery = false;
                    const saved = await cs.Save();
                    Assert(saved, `Create Content Source '${name}': ${cs.LatestResult?.CompleteMessage ?? 'save failed'}`);
                    createdContentSourceIds.push(cs.ID);
                    return cs.ID;
                };

                const createSearchScope = async (name: string, contentSourceId: string): Promise<string> => {
                    const scope = await ctx.Provider.GetEntityObject<MJSearchScopeEntity>(SEARCH_SCOPE_ENTITY, ctx.User);
                    scope.NewRecord();
                    scope.Name = name;
                    scope.Status = 'Active';
                    scope.IsGlobal = false;
                    scope.IsDefault = false;
                    scope.ScopeConfig = JSON.stringify({ ContentSourceID: contentSourceId });
                    const saved = await scope.Save();
                    Assert(saved, `Create Search Scope '${name}': ${scope.LatestResult?.CompleteMessage ?? 'save failed'}`);
                    createdScopeIds.push(scope.ID);
                    return scope.ID;
                };

                const createScopePermission = async (
                    scopeId: string,
                    userId: string,
                    level: MJSearchScopePermissionEntity['PermissionLevel'],
                ): Promise<string> => {
                    const perm = await ctx.Provider.GetEntityObject<MJSearchScopePermissionEntity>(SEARCH_SCOPE_PERMISSION_ENTITY, ctx.User);
                    perm.NewRecord();
                    perm.SearchScopeID = scopeId;
                    perm.UserID = userId;
                    perm.PermissionLevel = level;
                    const saved = await perm.Save();
                    Assert(saved, `Create Search Scope Permission (${level}): ${perm.LatestResult?.CompleteMessage ?? 'save failed'}`);
                    createdPermIds.push(perm.ID);
                    return perm.ID;
                };

                const createKnowledgeGrant = async (opts: {
                    spaceId: string;
                    contentSourceId: string;
                    scopeId: string;
                    band: mjBizAppsCollaborationSpaceGrantEntity['Band'];
                    mode: mjBizAppsCollaborationSpaceGrantEntity['Mode'];
                    label: string;
                    sequence: number;
                }): Promise<string> => {
                    const grant = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceGrantEntity>(AG_SPACE_GRANT_ENTITY, ctx.User);
                    grant.NewRecord();
                    grant.SpaceID = opts.spaceId;
                    grant.Kind = 'KnowledgeSource';
                    grant.Mode = opts.mode;
                    grant.TargetEntityID = csEntityId;
                    grant.TargetRecordID = opts.contentSourceId;
                    grant.Label = opts.label;
                    grant.Band = opts.band;
                    grant.IsDefault = false;
                    grant.Sequence = opts.sequence;
                    grant.Settings = JSON.stringify({ SearchScopeID: opts.scopeId });
                    const saved = await grant.Save();
                    Assert(saved, `Create KnowledgeSource grant '${opts.label}': ${grant.LatestResult?.CompleteMessage ?? 'save failed'}`);
                    createdGrantIds.push(grant.ID);
                    return grant.ID;
                };

                // 1. Seed 4 Content Sources, 4 Search Scopes, and explicit Search Scope Permissions
                const csSharedId = await createContentSource(`AG17 Shared Policy KB ${stamp}`);
                const csTeamId = await createContentSource(`AG17 Team Ops KB ${stamp}`);
                const csDeniedId = await createContentSource(`AG17 Denied Audience KB ${stamp}`);
                const csRevokedId = await createContentSource(`AG17 Revoked KB ${stamp}`);

                const scopeSharedId = await createSearchScope(sharedScopeName, csSharedId);
                const scopeTeamId = await createSearchScope(teamScopeName, csTeamId);
                const scopeDeniedId = await createSearchScope(deniedScopeName, csDeniedId);
                const scopeRevokedId = await createSearchScope(revokedScopeName, csRevokedId);

                for (const uid of memberUserIds) {
                    await createScopePermission(scopeSharedId, uid, 'Search');
                    await createScopePermission(scopeTeamId, uid, 'Search');
                    await createScopePermission(scopeRevokedId, uid, 'Search');
                    // Explicitly grant Ada Search on scopeDeniedId, while Bea gets None deny
                    await createScopePermission(scopeDeniedId, uid, SameID(uid, bea.ID) ? 'None' : 'Search');
                }

                // 2. Grant Shared, Team, Denied, and Parent+Remove Revoked KnowledgeSource grants
                await createKnowledgeGrant({
                    spaceId: DISCOVERY_SPACE_ID,
                    contentSourceId: csSharedId,
                    scopeId: scopeSharedId,
                    band: 'Shared',
                    mode: 'Extend',
                    label: `AG17 Policy Source ${stamp}`,
                    sequence: 10,
                });
                await createKnowledgeGrant({
                    spaceId: DISCOVERY_SPACE_ID,
                    contentSourceId: csTeamId,
                    scopeId: scopeTeamId,
                    band: 'Team',
                    mode: 'Extend',
                    label: `AG17 Team Ops Source ${stamp}`,
                    sequence: 20,
                });
                await createKnowledgeGrant({
                    spaceId: DISCOVERY_SPACE_ID,
                    contentSourceId: csDeniedId,
                    scopeId: scopeDeniedId,
                    band: 'Shared',
                    mode: 'Extend',
                    label: `AG17 Denied Audience Source ${stamp}`,
                    sequence: 30,
                });
                // Inherited on Northwind (Discovery's parent) and revoked with Mode='Remove' on Discovery
                await createKnowledgeGrant({
                    spaceId: NORTHWIND_SPACE_ID,
                    contentSourceId: csRevokedId,
                    scopeId: scopeRevokedId,
                    band: 'Shared',
                    mode: 'Extend',
                    label: `AG17 Parent Revocable Source ${stamp}`,
                    sequence: 40,
                });
                await createKnowledgeGrant({
                    spaceId: DISCOVERY_SPACE_ID,
                    contentSourceId: csRevokedId,
                    scopeId: scopeRevokedId,
                    band: 'Shared',
                    mode: 'Remove',
                    label: `AG17 Revoked on Discovery ${stamp}`,
                    sequence: 41,
                });

                // Verify direct batched resolveTurnKnowledgeScopes honors Extend + Remove + Audience permissions
                const { configuration: discConfig } = await loadSpaceConfiguration(ctx.Provider, DISCOVERY_SPACE_ID);
                const resolvedShared = await resolveTurnKnowledgeScopes({
                    provider: ctx.Provider,
                    systemUser: ctx.User,
                    contextUser: ada,
                    configuration: discConfig,
                    audience: 'Shared',
                    audienceUsers: [ada, bea],
                    primaryScopeRecordId: DISCOVERY_SPACE_ID,
                });
                Assert(
                    resolvedShared.searchScopeIds.some((id) => SameID(id, SEARCH_SCOPE_ID)) &&
                        resolvedShared.searchScopeIds.some((id) => SameID(id, scopeSharedId)) &&
                        !resolvedShared.searchScopeIds.some((id) => SameID(id, scopeTeamId)) &&
                        !resolvedShared.searchScopeIds.some((id) => SameID(id, scopeDeniedId)) &&
                        !resolvedShared.searchScopeIds.some((id) => SameID(id, scopeRevokedId)),
                    'AG17 resolveTurnKnowledgeScopes includes native + Shared scope and excludes Team, None-denied, and Mode=Remove revoked scopes',
                );

                // 3. Execute General (Shared) space turn in Discovery with multi-scope dispatch seam
                const genStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag17-gen-${stamp}`,
                    Kind: 'General',
                });
                Assert(genStart.ok === true && !!genStart.conversationId && !!genStart.spaceChatId, 'AG17 Ada creates General conversation in Discovery');
                if (!genStart.ok || !genStart.conversationId || !genStart.spaceChatId) {
                    throw new Error(`AG17 General conversation failed: ${genStart.message ?? 'unknown'}`);
                }
                createdChats.push({ convId: genStart.conversationId, chatId: genStart.spaceChatId });

                const genMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genStart.conversationId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} summarize granted knowledge scopes and Discovery items`,
                });
                Assert(genMsg.ok === true && !!genMsg.detailId, 'AG17 post General message succeeds');
                if (!genMsg.ok || !genMsg.detailId) throw new Error('AG17 General post failed');

                let capturedGenScopeIds: string[] = [];
                const genTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: genStart.conversationId,
                    userMessageId: genMsg.detailId,
                    multiScopeSearch: async (searchParams) => {
                        capturedGenScopeIds = [...(searchParams.ScopeIDs ?? [])];
                        return {
                            Success: true,
                            Results: [
                                {
                                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                                    RecordID: '00000000-0000-0000-0000-000000000000',
                                    Title: `AG17 Granted Policy Excerpt ${stamp}`,
                                    Snippet: 'Organization knowledge scope policy rule approved for shared space.',
                                    Score: 0.94,
                                    SourceType: 'vector',
                                    OriginatingScopeID: scopeSharedId,
                                    OriginatingScopeName: sharedScopeName,
                                    RawMetadata: JSON.stringify({ ContentSourceID: csSharedId }),
                                },
                                {
                                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                                    RecordID: '00000000-0000-0000-0000-000000000001',
                                    Title: `AG17 Denied Scope Leak ${stamp}`,
                                    Snippet: 'Should never pass fail-closed scope attribution.',
                                    Score: 0.99,
                                    SourceType: 'vector',
                                    OriginatingScopeID: scopeDeniedId,
                                    OriginatingScopeName: deniedScopeName,
                                    RawMetadata: JSON.stringify({ ContentSourceID: csDeniedId }),
                                },
                            ],
                        };
                    },
                });
                Assert(genTurn.ok === true, `AG17 General executeSpaceChatTurn succeeds: ${genTurn.ok ? '' : genTurn.message}`);
                if (!genTurn.ok) throw new Error(genTurn.message);
                Assert(
                    capturedGenScopeIds.some((id) => SameID(id, SEARCH_SCOPE_ID)) &&
                        capturedGenScopeIds.some((id) => SameID(id, scopeSharedId)) &&
                        !capturedGenScopeIds.some((id) => SameID(id, scopeTeamId)) &&
                        !capturedGenScopeIds.some((id) => SameID(id, scopeDeniedId)) &&
                        !capturedGenScopeIds.some((id) => SameID(id, scopeRevokedId)),
                    `AG17 General turn SearchScopeIDs strictly scoped to [native, shared], saw ${capturedGenScopeIds.join(',')}`,
                );

                const genReceipts = genTurn.sourceReceipts ?? [];
                Assert(
                    genReceipts.some((r) => SameID(r.contentSourceId, csSharedId) && r.originatingScopeName === sharedScopeName),
                    'AG17 General turn response receipts include granted KnowledgeSource with exact OriginatingScopeName',
                );
                Assert(
                    genReceipts.some((r) => r.sourceKind === 'SpaceItem' && r.originatingScopeName === COLLABORATION_SPACE_SCOPE_NAME),
                    'AG17 General turn response receipts include native SpaceItem with Collaboration Space Scope',
                );
                Assert(
                    !genReceipts.some((r) => SameID(r.contentSourceId, csDeniedId) || SameID(r.contentSourceId, csRevokedId)),
                    'AG17 General turn receipts exclude unauthorized and revoked ContentSources',
                );

                // Confirm persisted DB columns OriginatingScopeID & OriginatingScopeName in SpaceAgentSourceReceipt
                const persistedGenRows = await FindRows<{
                    ID: string;
                    SourceKind: string;
                    ContentSourceID: string | null;
                    OriginatingScopeID: string | null;
                    OriginatingScopeName: string | null;
                }>(
                    ctx,
                    SPACE_AGENT_SOURCE_RECEIPT_ENTITY,
                    `ConversationID = '${genStart.conversationId}'`,
                    ['ID', 'SourceKind', 'ContentSourceID', 'OriginatingScopeID', 'OriginatingScopeName'],
                    ctx.User,
                    { BypassCache: true },
                );
                const persistedShared = persistedGenRows.find((row) => SameID(row.ContentSourceID, csSharedId));
                Assert(
                    !!persistedShared &&
                        SameID(persistedShared.OriginatingScopeID, scopeSharedId) &&
                        persistedShared.OriginatingScopeName === sharedScopeName,
                    'AG17 Persisted SpaceAgentSourceReceipt records exact OriginatingScopeID and OriginatingScopeName for granted scope',
                );
                const persistedNative = persistedGenRows.find((row) => row.SourceKind === 'SpaceItem');
                Assert(
                    !!persistedNative &&
                        SameID(persistedNative.OriginatingScopeID, SEARCH_SCOPE_ID) &&
                        persistedNative.OriginatingScopeName === COLLABORATION_SPACE_SCOPE_NAME,
                    'AG17 Persisted SpaceAgentSourceReceipt records native Collaboration Space Scope provenance',
                );

                // 4. Execute Private (Team) space turn for Ada -> Team grant becomes authorized & readable by Ada, not Bea
                const privStart = await createSpaceConversation(ctx.Provider, ada, {
                    SpaceID: DISCOVERY_SPACE_ID,
                    Name: `discovery-ag17-priv-${stamp}`,
                    Kind: 'Private',
                });
                Assert(privStart.ok === true && !!privStart.conversationId && !!privStart.spaceChatId, 'AG17 Ada creates Private conversation in Discovery');
                if (!privStart.ok || !privStart.conversationId || !privStart.spaceChatId) {
                    throw new Error(`AG17 Private conversation failed: ${privStart.message ?? 'unknown'}`);
                }
                createdChats.push({ convId: privStart.conversationId, chatId: privStart.spaceChatId });

                const privMsg = await postSpaceMessage(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privStart.conversationId,
                    text: `@${COLLABORATION_TEST_AGENT_NAME} summarize team ops scope`,
                });
                Assert(privMsg.ok === true && !!privMsg.detailId, 'AG17 post Private message succeeds');
                if (!privMsg.ok || !privMsg.detailId) throw new Error('AG17 Private post failed');

                let capturedPrivScopeIds: string[] = [];
                const privTurn = await executeSpaceChatTurn(ctx.Provider, ada, {
                    spaceId: DISCOVERY_SPACE_ID,
                    conversationId: privStart.conversationId,
                    userMessageId: privMsg.detailId,
                    multiScopeSearch: async (searchParams) => {
                        capturedPrivScopeIds = [...(searchParams.ScopeIDs ?? [])];
                        return {
                            Success: true,
                            Results: [
                                {
                                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                                    RecordID: '00000000-0000-0000-0000-000000000002',
                                    Title: `AG17 Team Ops Excerpt ${stamp}`,
                                    Snippet: 'Internal Team Operations playbook.',
                                    Score: 0.91,
                                    SourceType: 'lexical',
                                    OriginatingScopeID: scopeTeamId,
                                    OriginatingScopeName: teamScopeName,
                                    RawMetadata: JSON.stringify({ ContentSourceID: csTeamId }),
                                },
                            ],
                        };
                    },
                });
                Assert(privTurn.ok === true, 'AG17 Private executeSpaceChatTurn succeeds');
                Assert(
                    capturedPrivScopeIds.some((id) => SameID(id, scopeTeamId)) &&
                        capturedPrivScopeIds.some((id) => SameID(id, scopeSharedId)) &&
                        !capturedPrivScopeIds.some((id) => SameID(id, scopeRevokedId)),
                    'AG17 Private turn SearchScopeIDs includes Team-band + Shared scopes and still excludes Mode=Remove revoked scope',
                );

                // Query persisted receipts via server provenance query API (Ada sees Team scope receipt; Shared-only reader does not)
                const adaBands = new Map<string, Set<'Team' | 'Shared'>>([
                    [DISCOVERY_SPACE_ID.toLowerCase(), new Set<'Team' | 'Shared'>(['Team', 'Shared'])],
                ]);
                const adaRead = await querySpaceAgentSourceReceipts({
                    provider: ctx.Provider,
                    user: ada,
                    conversationId: privStart.conversationId,
                    inReachSpaceBands: adaBands,
                    callerCanSeeTeam: true,
                });
                Assert(
                    adaRead.ok &&
                        adaRead.receipts.some((r) => SameID(r.ContentSourceID, csTeamId) && r.OriginatingScopeName === teamScopeName),
                    'AG17 querySpaceAgentSourceReceipts returns Team granted scope receipt with OriginatingScopeName for Ada',
                );

                const sharedOnlyBands = new Map<string, Set<'Team' | 'Shared'>>([
                    [DISCOVERY_SPACE_ID.toLowerCase(), new Set<'Team' | 'Shared'>(['Shared'])],
                ]);
                const restrictedRead = await querySpaceAgentSourceReceipts({
                    provider: ctx.Provider,
                    user: bea,
                    conversationId: privStart.conversationId,
                    inReachSpaceBands: sharedOnlyBands,
                    callerCanSeeTeam: false,
                });
                Assert(
                    !restrictedRead.receipts.some((r) => SameID(r.ContentSourceID, csTeamId)),
                    'AG17 Fail-closed receipt query never leaks Team-band granted scope receipt to Shared-only reader',
                );
            } finally {
                for (const chat of createdChats.reverse()) {
                    await cleanupConversation(ctx.Provider, ctx.User, chat.convId, chat.chatId);
                }
                for (const grantId of [...createdGrantIds].reverse()) {
                    await deleteRowAndConfirm(ctx.Provider, ctx.User, AG_SPACE_GRANT_ENTITY, grantId, 'AG17 SpaceGrant');
                }
                for (const permId of [...createdPermIds].reverse()) {
                    await deleteRowAndConfirm(ctx.Provider, ctx.User, SEARCH_SCOPE_PERMISSION_ENTITY, permId, 'AG17 SearchScopePermission');
                }
                if (createdScopeIds.length > 0) {
                    const scopeInClause = createdScopeIds.map((id) => `'${id}'`).join(',');
                    const leftoverPerms = await FindRows<{ ID: string }>(
                        ctx,
                        SEARCH_SCOPE_PERMISSION_ENTITY,
                        `SearchScopeID IN (${scopeInClause})`,
                        ['ID'],
                        ctx.User,
                        { BypassCache: true },
                    );
                    for (const perm of leftoverPerms) {
                        await deleteRowAndConfirm(ctx.Provider, ctx.User, SEARCH_SCOPE_PERMISSION_ENTITY, perm.ID, 'AG17 leftover SearchScopePermission');
                    }
                }
                for (const scopeId of [...createdScopeIds].reverse()) {
                    await deleteRowAndConfirm(ctx.Provider, ctx.User, SEARCH_SCOPE_ENTITY, scopeId, 'AG17 SearchScope');
                }
                for (const csId of [...createdContentSourceIds].reverse()) {
                    await deleteRowAndConfirm(ctx.Provider, ctx.User, CONTENT_SOURCES_ENTITY, csId, 'AG17 ContentSource');
                }
            }
        },
    },
];

registerChecks(checks);
IntegrationCheckRegistry.Instance.RegisterLifecycle('agent', {
    // The turn checks run on the harness's own test agent, attached to the Northwind root for the bundle; its children inherit it.
    Setup: async (ctx: IntegrationCheckContext) => {
        testAgentAttachmentId = await attachTestAgent(ctx, NORTHWIND_SPACE_ID);
    },
    Teardown: async (ctx: IntegrationCheckContext) =>
        runAllSteps([
            async () => {
                if (testAgentAttachmentId) {
                    const attachmentId = testAgentAttachmentId;
                    testAgentAttachmentId = null;
                    await detachTestAgent(ctx, attachmentId);
                }
            },
            ...createdDetailIds.splice(0).reverse().map((id) => () => deleteRowAndConfirm(ctx.Provider, ctx.User, CONVERSATION_DETAIL_ENTITY, id, 'a message a agent check posted')),
        ]),
});
