/**
 * The tools of an agent turn, on the server (B20): Core's `turnToolsFor` decides from the one configuration and the audience;
 * this reads what the decision needs from the database (the targets' names, a query's parameters, the agent's own actions) and
 * shapes it for MJ's run: `actionChanges`, the per-turn data grants the model is told about, and the run's context for
 * *Run space data*. Everything is read as the system user: the caller never sees a target they could not reach, since the
 * grants were cut to the audience first.
 */
import { LogError, LogStatus, RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { UUIDsEqual } from '@memberjunction/global';
import type { ActionResultSimple, RunActionParams } from '@memberjunction/actions-base';
import type { ActionChange } from '@memberjunction/ai-core-plus';
import {
    agentGrantFor,
    agentRunSettingsFor,
    type AgentRunSettings,
    type BoundActionPromptCatalogItem,
    type ChatAudience,
    type EffectiveGrant,
    type EffectiveSpaceConfiguration,
    turnToolsFor,
    type TurnTools,
} from '@mj-biz-apps/collaboration-core';
import { type BoundActionParamsMap, CollaborationBoundActionGrantRegistry } from './bound-agent-action-grants.js';
import type { LoadedSpaceConfiguration } from './space-configuration.js';
import { parseUuid } from './uuid.js';

/** The shipped *Collaboration: Run Space Data* action, as `metadata/actions/` ships it. */
export const RUN_SPACE_DATA_ACTION_ID = 'EAE6CFED-E2EB-4B6E-816D-6CFE5156A5F5';
export const RUN_SPACE_DATA_ACTION_NAME = 'Collaboration: Run Space Data';

/** MJ's shipped *Scoped Search* action, as MJ's `metadata/actions/` ships it. */
export const SCOPED_SEARCH_ACTION_ID = '3671FCE1-E4A1-4AB2-83E8-552D19E80A4F';
/** The shipped *Collaboration Space Scope*: the space subtree and the chat's audience are derived on the server from the run's chat. */
export const COLLABORATION_SPACE_SCOPE_ID = '6E5187CF-7E5B-447F-893D-D291994083C0';

/** One query or view the turn may run through *Run space data*: what the model is told, and what the action checks against. */
export interface TurnSpaceDataGrant {
    GrantID: string;
    Kind: 'Query' | 'View';
    /** The name the model uses: the grant's label, else the target's own name. */
    Name: string;
    Description: string | null;
    /** The target's own parameters the model may set: a query's parameters less the bound ones; a view has none. */
    Parameters: string[];
}

/** Validated/raw source hit emitted by an in-turn search or knowledge tool for receipt tracking (CT-2 / CT-3). */
export interface TurnToolSourceHit {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    sourceKind: 'SpaceItem' | 'KnowledgeSource';
    spaceItemId?: string | null;
    contentSourceId?: string | null;
    entityName?: string | null;
    recordId?: string | null;
    title?: string | null;
    score?: number | null;
    rankingMode?: 'vector' | 'lexical' | 'grant' | 'none';
    originatingScopeId?: string | null;
    originatingScopeName?: string | null;
}

/** What *Run space data* reads from the run's context: the space, the conversation and the grants in force for this turn. */
export interface SpaceTurnContext {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    spaceId: string;
    conversationId: string;
    audience: ChatAudience;
    spaceData: TurnSpaceDataGrant[];
    /** Set once the run exists, so the action's log row names it (A2). */
    agentRunId?: string | null;
    /** Sources returned by in-turn search/knowledge tools so cited items outside initial top-k are receipted. */
    toolSourceHits?: TurnToolSourceHit[];
}

export interface ResolvedTurnTools {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    tools: TurnTools;
    spaceData: TurnSpaceDataGrant[];
    /** The action ids given to the agent, Run space data included when there is data to run. */
    actionIds: string[];
    actionChanges: ActionChange[];
    runSettings: AgentRunSettings;
    /** The agent grant the turn runs under, or null for the shipped stand-in. */
    agentGrant: EffectiveGrant | null;
    /** What was withheld and why, for the turn's result and the log. */
    withheld: string[];
    /** Server-bound action parameter map passed to ExecuteAgentParams.boundActionParams (CX-3). */
    boundActionParams?: BoundActionParamsMap;
    /** Redacted unbound parameter catalog exposed to space agents (CX-3). */
    boundActionCatalog?: BoundActionPromptCatalogItem[];
}

export interface ResolveTurnToolsOptions {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    includeBoundActions?: boolean;
    spaceId?: string;
    callerUser?: UserInfo;
    loadedConfiguration?: LoadedSpaceConfiguration;
}

const QUERIES = 'MJ: Queries';
const QUERY_PARAMETERS = 'MJ: Query Parameters';
const USER_VIEWS = 'MJ: User Views';
const AGENT_ACTIONS = 'MJ: AI Agent Actions';

const esc = (value: string): string => value.replace(/'/g, "''");
const idList = (ids: readonly string[]): string => ids.map((id) => `'${esc(id)}'`).join(', ');

/**
 * Resolves a turn's tools: the grants in force for the audience, the data grants described for the model, the action changes
 * that limit the agent to Collaboration's own action and the granted ones, and the run settings from the agent's grant.
 */
export async function resolveTurnTools(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    provider: IMetadataProvider,
    system: UserInfo,
    configuration: EffectiveSpaceConfiguration,
    audience: ChatAudience,
    targetAgentId: string,
    options?: ResolveTurnToolsOptions,
): Promise<ResolvedTurnTools> {
    const includeBoundActions =
        options?.includeBoundActions === true &&
        Boolean(options?.spaceId) &&
        Boolean(options?.callerUser) &&
        Boolean(options?.loadedConfiguration);
    const tools = turnToolsFor(configuration, audience, { includeBoundActions });
    const rv = RunView.FromMetadataProvider(provider);
    const withheld: string[] = [];
    for (const held of tools.WithheldActions) {
        withheld.push(`action grant ${held.grant.GrantID} binds ${held.boundNames.join(', ')} and waits for A16`);
    }
    for (const view of tools.WithheldViews) {
        withheld.push(`view grant ${view.GrantID} binds a property and waits for A14`);
    }

    const spaceData = await describeDataGrants(rv, system, tools.DataGrants);

    let boundActionParams: BoundActionParamsMap | undefined;
    let boundActionCatalog: BoundActionPromptCatalogItem[] | undefined;
    const given = new Set<string>();

    if (includeBoundActions && options?.spaceId && options?.callerUser && options?.loadedConfiguration) {
        const resolvedBound = await CollaborationBoundActionGrantRegistry.Instance.ResolveForTurn({
            provider,
            systemUser: system,
            spaceId: options.spaceId,
            audience,
            loadedConfiguration: options.loadedConfiguration,
            callerUser: options.callerUser,
        });
        for (const id of resolvedBound.actionIds) {
            given.add(id.trim().toUpperCase());
        }
        boundActionParams = resolvedBound.boundActionParams;
        boundActionCatalog = resolvedBound.promptCatalog;
        for (const reason of resolvedBound.withheldReasons) {
            withheld.push(reason);
        }
    } else {
        for (const grant of tools.Actions) {
            given.add(grant.TargetRecordID.trim().toUpperCase());
        }
    }

    // The agent's own configured actions: anything not granted here is removed for this run, so the agent holds only
    // Collaboration's action and the granted ones (B20, step 2)
    if (spaceData.length) given.add(RUN_SPACE_DATA_ACTION_ID);
    // The space's own search is Collaboration's too: the turn hands every agent the space scope (SearchScopeIDs), which
    // derives the space and the audience from the run's chat, so the model cannot widen it
    given.add(SCOPED_SEARCH_ACTION_ID);
    const own = await rv.RunView<{ ActionID: string }>({
        EntityName: AGENT_ACTIONS,
        ExtraFilter: `AgentID = '${esc(targetAgentId)}' AND Status = 'Active'`,
        Fields: ['ActionID'],
        ResultType: 'simple',
        MaxRows: 500, // row-cap-ok: agent action assignments per agent
    }, system);
    if (!own.Success) LogError(`resolveTurnTools: the agent's own actions could not be read, so none is removed: ${own.ErrorMessage ?? 'unknown error'}`);
    const ownIds = new Set<string>((own.Results ?? []).map((row) => row.ActionID.trim().toUpperCase()));
    const toRemove = [...ownIds].filter((id) => !given.has(id));
    const toAdd = [...given].filter((id) => !ownIds.has(id));

    const actionChanges: ActionChange[] = [];
    if (toRemove.length) actionChanges.push({ scope: 'root', mode: 'remove', actionIds: toRemove });
    if (toAdd.length) actionChanges.push({ scope: 'root', mode: 'add', actionIds: toAdd });

    const agentGrant = agentGrantFor(configuration, targetAgentId, audience);
    const runSettings = agentRunSettingsFor(agentGrant);
    for (const name of runSettings.closed) withheld.push(`agent grant ${agentGrant?.GrantID ?? ''} sets ${name}, which MJ's run takes no parameter for yet`);
    if (withheld.length) LogStatus(`resolveTurnTools: withheld this turn: ${withheld.join('; ')}`);

    return {
        tools,
        spaceData,
        actionIds: [...given],
        actionChanges,
        runSettings,
        agentGrant,
        withheld,
        ...(boundActionParams ? { boundActionParams } : {}),
        ...(boundActionCatalog ? { boundActionCatalog } : {}),
    };
}


/** The data grants as the model and the action see them: names, descriptions and the parameters the model may set. */
async function describeDataGrants(rv: RunView, system: UserInfo, grants: readonly EffectiveGrant[]): Promise<TurnSpaceDataGrant[]> {
    if (!grants.length) return [];
    const queryIds = grants.filter((g) => g.Kind === 'Query').map((g) => g.TargetRecordID);
    const viewIds = grants.filter((g) => g.Kind === 'View').map((g) => g.TargetRecordID);
    const names = new Map<string, { Name: string; Description: string | null }>();
    const parameters = new Map<string, string[]>();

    if (queryIds.length) {
        const queries = await rv.RunView<{ ID: string; Name: string; Description: string | null }>({ EntityName: QUERIES, ExtraFilter: `ID IN (${idList(queryIds)})`, Fields: ['ID', 'Name', 'Description'], ResultType: 'simple', MaxRows: 500 }, system);
        if (!queries.Success) throw new Error(`The granted queries could not be read: ${queries.ErrorMessage ?? 'unknown error'}`);
        for (const row of queries.Results ?? []) names.set(row.ID.toUpperCase(), { Name: row.Name, Description: row.Description ?? null });
        const params = await rv.RunView<{ QueryID: string; Name: string }>({ EntityName: QUERY_PARAMETERS, ExtraFilter: `QueryID IN (${idList(queryIds)})`, Fields: ['QueryID', 'Name'], OrderBy: 'Name', ResultType: 'simple', MaxRows: 2000 }, system);
        if (!params.Success) throw new Error(`The granted queries' parameters could not be read: ${params.ErrorMessage ?? 'unknown error'}`);
        for (const row of params.Results ?? []) {
            const list = parameters.get(row.QueryID.toUpperCase()) ?? [];
            list.push(row.Name);
            parameters.set(row.QueryID.toUpperCase(), list);
        }
    }
    if (viewIds.length) {
        const views = await rv.RunView<{ ID: string; Name: string; Description: string | null }>({ EntityName: USER_VIEWS, ExtraFilter: `ID IN (${idList(viewIds)})`, Fields: ['ID', 'Name', 'Description'], ResultType: 'simple', MaxRows: 500 }, system);
        if (!views.Success) throw new Error(`The granted views could not be read: ${views.ErrorMessage ?? 'unknown error'}`);
        for (const row of views.Results ?? []) names.set(row.ID.toUpperCase(), { Name: row.Name, Description: row.Description ?? null });
    }

    const out: TurnSpaceDataGrant[] = [];
    for (const grant of grants) {
        const target = names.get(grant.TargetRecordID.toUpperCase());
        if (!target) {
            // A grant whose target is gone was dropped by the resolver already; one the system user cannot read is left out here too
            LogError(`resolveTurnTools: the target of ${grant.Kind.toLowerCase()} grant ${grant.GrantID} could not be read; it is not offered this turn.`);
            continue;
        }
        const bound = new Set(Object.keys(grant.Bindings ?? {}).map((name) => name.toLowerCase()));
        const own = grant.Kind === 'Query' ? (parameters.get(grant.TargetRecordID.toUpperCase()) ?? []).filter((name) => !bound.has(name.toLowerCase())) : [];
        out.push({ GrantID: grant.GrantID, Kind: grant.Kind as 'Query' | 'View', Name: grant.Label?.trim() || target.Name, Description: target.Description, Parameters: own });
    }
    return out;
}

/** The grant a name points at, for *Run space data*: exact first, then case-insensitive, then by grant id. */
export function findSpaceDataGrant(spaceData: readonly TurnSpaceDataGrant[], name: string): TurnSpaceDataGrant | null {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const wanted = name.trim();
    return spaceData.find((g) => g.Name === wanted)
        ?? spaceData.find((g) => g.Name.toLowerCase() === wanted.toLowerCase())
        ?? spaceData.find((g) => g.GrantID.toLowerCase() === wanted.toLowerCase())
        ?? null;
}

interface ScopedSearchResultLike {
    EntityName?: string | null;
    RecordID?: string | null;
    Title?: string | null;
    RecordName?: string | null;
    Score?: number | null;
    SourceType?: string | null;
    OriginatingScopeID?: string | null;
    OriginatingScopeName?: string | null;
    RawMetadata?: string | Record<string, string | number | boolean | null> | null;
}

interface TurnContextWithToolHits {
    toolSourceHits?: TurnToolSourceHit[];
}

function readRawMetaContentSourceId(rawMeta: ScopedSearchResultLike['RawMetadata']): string | null {
    if (!rawMeta) return null;
    if (typeof rawMeta === 'string') {
        try {
            const parsed = JSON.parse(rawMeta) as Record<string, string | number | boolean | null>;
            return typeof parsed['ContentSourceID'] === 'string' ? parseUuid(parsed['ContentSourceID']) : null;
        } catch {
            return null;
        }
    }
    return typeof rawMeta['ContentSourceID'] === 'string' ? parseUuid(rawMeta['ContentSourceID']) : null;
}

/**
 * Appends scoped-search result hits onto a `SpaceTurnContext.toolSourceHits` buffer when the run carries
 * Collaboration's native space scope, preserving originating scope provenance for source receipt validation.
 */
export function recordScopedSearchHitsOnContext(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    params: Pick<RunActionParams, 'Context' | 'RunScope'>,
    result: ActionResultSimple,
): void {
    if (!result.Success || !params.RunScope?.SearchScopeIDs?.some((id) => UUIDsEqual(id, COLLABORATION_SPACE_SCOPE_ID))) {
        return;
    }
    const ctx = params.Context as TurnContextWithToolHits | undefined;
    if (!ctx || !Array.isArray(ctx.toolSourceHits)) {
        return;
    }
    const resultsParam = result.Params?.find((p) => p.Name.trim().toLowerCase() === 'results');
    if (!resultsParam || !Array.isArray(resultsParam.Value)) {
        return;
    }
    for (const rawItem of resultsParam.Value as ScopedSearchResultLike[]) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const entityName = typeof rawItem.EntityName === 'string' ? rawItem.EntityName.trim() : '';
        const recordId = typeof rawItem.RecordID === 'string' ? rawItem.RecordID.trim() : '';
        const title = (typeof rawItem.Title === 'string' && rawItem.Title.trim()) ||
            (typeof rawItem.RecordName === 'string' && rawItem.RecordName.trim()) ||
            null;
        const score = typeof rawItem.Score === 'number' && Number.isFinite(rawItem.Score) ? rawItem.Score : null;
        const rankingMode: TurnToolSourceHit['rankingMode'] = rawItem.SourceType === 'vector' ? 'vector' : 'lexical';
        const contentSourceId = readRawMetaContentSourceId(rawItem.RawMetadata);
        const originatingScopeId = typeof rawItem.OriginatingScopeID === 'string' ? parseUuid(rawItem.OriginatingScopeID) : null;
        const originatingScopeName =
            typeof rawItem.OriginatingScopeName === 'string' && rawItem.OriginatingScopeName.trim()
                ? rawItem.OriginatingScopeName.trim()
                : null;

        if (entityName === 'MJ: Content Sources' || (contentSourceId && !recordId)) {
            const cid = contentSourceId ?? parseUuid(recordId);
            if (cid) {
                ctx.toolSourceHits.push({
                    sourceKind: 'KnowledgeSource',
                    contentSourceId: cid,
                    entityName: 'MJ: Content Sources',
                    recordId: recordId || cid,
                    title,
                    score,
                    rankingMode: 'grant',
                    ...(originatingScopeId ? { originatingScopeId } : {}),
                    ...(originatingScopeName ? { originatingScopeName } : {}),
                });
            }
            continue;
        }

        if (recordId) {
            ctx.toolSourceHits.push({
                sourceKind: 'SpaceItem',
                ...(entityName === 'MJ_BizApps_Collaboration: Space Items' ? { spaceItemId: parseUuid(recordId) } : {}),
                ...(contentSourceId ? { contentSourceId } : {}),
                entityName: entityName || null,
                recordId,
                title,
                score,
                rankingMode,
                ...(originatingScopeId ? { originatingScopeId } : {}),
                ...(originatingScopeName ? { originatingScopeName } : {}),
            });
        }
    }
}
