/**
 * Server consumption helpers for the CS-1 dual-dialect structural chat scope query
 * backed natively by `__mj.RecordAccessGrant`, `__mj.vwUserEffectivePrincipals`, and
 * `__mj.RecordHierarchyClosure` across SQL Server and PostgreSQL (replacing the retired
 * `fnCollaborationChatScope` TVF in Record Access Slice 5).
 */

import { DatabaseProviderBase, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import {
    parseStructuralChatScopeRows,
    type RawStructuralChatScopeRow,
    type StructuralChatScopeResolution,
} from '@mj-biz-apps/collaboration-core';
import { COLLABORATION_SPACES_ENTITY_ID } from './collaboration-record-access-projector.js';
import { parseUuid } from './uuid.js';

export const COLLABORATION_SCHEMA_TSQL = '__mj_BizAppsCollaboration';
export const COLLABORATION_SCHEMA_PG = '__mj_bizappscollaboration';

export type StructuralChatScopeDialect = 'mssql' | 'postgresql';

export type StructuralChatScopeSqlParam = string | number | boolean | null;

export interface StructuralChatScopeExecuteOptions {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    description?: string;
    readOnlyTransaction?: boolean;
}

export interface StructuralChatScopeExecutableProvider {
    PlatformKey?: string;
    ExecuteSQL?: (
        query: string,
        parameters?: StructuralChatScopeSqlParam[],
        options?: StructuralChatScopeExecuteOptions,
        contextUser?: UserInfo,
    ) => Promise<RawStructuralChatScopeRow[]>;
}

export interface ResolveStructuralChatScopeParams {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    provider: DatabaseProviderBase | (IMetadataProvider & StructuralChatScopeExecutableProvider);
    primaryScopeRecordId: string;
    userId: string;
    contextUser?: UserInfo;
    dialect?: StructuralChatScopeDialect;
}

export interface BuiltStructuralChatScopeQuery {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    dialect: StructuralChatScopeDialect;
    sql: string;
    parameters: [string, string];
}

/**
 * Determines the SQL dialect to target from an explicit override or provider `PlatformKey`.
 */
export function detectStructuralChatScopeDialect(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    provider: Pick<StructuralChatScopeExecutableProvider, 'PlatformKey'>,
    explicitDialect?: StructuralChatScopeDialect,
): StructuralChatScopeDialect {
    if (explicitDialect) {
        return explicitDialect;
    }
    return provider.PlatformKey?.trim().toLowerCase() === 'postgresql' ? 'postgresql' : 'mssql';
}

/**
 * Builds a parameterized read-only SQL query resolving `(SpaceID, Band)` reach via
 * `__mj.RecordAccessGrant`, `__mj.vwUserEffectivePrincipals`, and `__mj.RecordHierarchyClosure`.
 * Returns `null` if either UUID argument is invalid (fail closed).
 */
export function buildStructuralChatScopeQuery(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    dialect: StructuralChatScopeDialect,
    primaryScopeRecordId: string,
    userId: string,
): BuiltStructuralChatScopeQuery | null {
    const cleanPrimaryId = parseUuid(primaryScopeRecordId);
    const cleanUserId = parseUuid(userId);
    if (!cleanPrimaryId || !cleanUserId) {
        return null;
    }

    if (dialect === 'postgresql') {
        const sql = [
            'WITH RECURSIVE effective_status AS (',
            '    SELECT s."ID" AS space_id,',
            '           COALESCE(named."Visible", derived."Visible", TRUE) AS visible,',
            '           COALESCE(named."AgentRetrieval", derived."AgentRetrieval", TRUE) AS agent_retrieval',
            `    FROM ${COLLABORATION_SCHEMA_PG}."Space" AS s`,
            `    LEFT JOIN ${COLLABORATION_SCHEMA_PG}."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"`,
            '    LEFT JOIN LATERAL (',
            '        SELECT d."Visible", d."AgentRetrieval"',
            `        FROM ${COLLABORATION_SCHEMA_PG}."SpaceTypeStatus" AS d`,
            '        WHERE d."SpaceTypeID" = s."SpaceTypeID"',
            '          AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))',
            '        ORDER BY d."Sequence" ASC',
            '        LIMIT 1',
            '    ) AS derived ON TRUE',
            '),',
            'user_reach AS (',
            '    SELECT rag."RecordUUID" AS space_id, MIN(uep."MaxVisibilityTier") AS min_tier',
            '    FROM __mj."RecordAccessGrant" AS rag',
            '    INNER JOIN __mj."vwUserEffectivePrincipals" AS uep',
            '        ON uep."PrincipalType" = rag."PrincipalType"',
            '       AND uep."PrincipalID" = rag."PrincipalID"',
            `    WHERE rag."EntityID" = '${COLLABORATION_SPACES_ENTITY_ID}'::uuid`,
            '      AND rag."RecordUUID" IS NOT NULL',
            '      AND uep."UserID" = $2::uuid',
            '      AND rag."CanRead" = TRUE',
            '      AND uep."MaxVisibilityTier" <= rag."MaxVisibilityTier"',
            '      AND (rag."InheritUpHierarchy" = TRUE OR uep."ViaHierarchy" = FALSE)',
            '      AND (rag."ExpiresAt" IS NULL OR rag."ExpiresAt" > NOW())',
            '    GROUP BY rag."RecordUUID"',
            '),',
            'anchor_scope AS (',
            '    SELECT sc."SpaceID" AS anchor_space_id,',
            '           ((sc."Kind" = \'Private\' AND ur.min_tier <= 1) OR (sc."Kind" = \'Assistant\' AND sc."OwnerUserID" = $2::uuid AND ur.min_tier <= 1)) AS allows_team',
            `    FROM ${COLLABORATION_SCHEMA_PG}."SpaceChat" AS sc`,
            '    INNER JOIN user_reach AS ur ON ur.space_id = sc."SpaceID"',
            '    WHERE (sc."ID" = $1::uuid OR sc."ConversationID" = $1::uuid)',
            '      AND (sc."Kind" <> \'Assistant\' OR sc."OwnerUserID" = $2::uuid)',
            '      AND (sc."Kind" <> \'Private\' OR ur.min_tier <= 1)',
            '    UNION ALL',
            '    SELECT s."ID" AS anchor_space_id, FALSE AS allows_team',
            `    FROM ${COLLABORATION_SCHEMA_PG}."Space" AS s`,
            '    INNER JOIN user_reach AS ur ON ur.space_id = s."ID"',
            '    WHERE s."ID" = $1::uuid',
            `      AND NOT EXISTS (SELECT 1 FROM ${COLLABORATION_SCHEMA_PG}."SpaceChat" AS sc WHERE sc."ID" = $1::uuid OR sc."ConversationID" = $1::uuid)`,
            '),',
            'ancestor_check AS (',
            '    SELECT s."ID" AS id, s."ParentID" AS parent_id, s."AgentRetrieval" AS agent_retrieval,',
            '           es.agent_retrieval AS status_agent_retrieval, 0 AS steps, ARRAY[s."ID"] AS visited',
            `    FROM ${COLLABORATION_SCHEMA_PG}."Space" AS s`,
            '    INNER JOIN anchor_scope AS anc ON anc.anchor_space_id = s."ID"',
            '    INNER JOIN effective_status AS es ON es.space_id = s."ID"',
            '    UNION ALL',
            '    SELECT p."ID", p."ParentID", p."AgentRetrieval", pes.agent_retrieval, ac.steps + 1, ac.visited || p."ID"',
            `    FROM ${COLLABORATION_SCHEMA_PG}."Space" AS p`,
            '    INNER JOIN effective_status AS pes ON pes.space_id = p."ID"',
            '    INNER JOIN ancestor_check AS ac ON p."ID" = ac.parent_id',
            '    WHERE ac.steps < 32 AND NOT (p."ID" = ANY(ac.visited))',
            '),',
            'subtree AS (',
            '    SELECT s."ID" AS space_id, anc.allows_team, 0 AS steps, ARRAY[s."ID"] AS visited',
            `    FROM ${COLLABORATION_SCHEMA_PG}."Space" AS s`,
            '    INNER JOIN anchor_scope AS anc ON anc.anchor_space_id = s."ID"',
            '    INNER JOIN effective_status AS es ON es.space_id = s."ID"',
            '    WHERE es.agent_retrieval = TRUE',
            '      AND NOT EXISTS (',
            '          SELECT 1 FROM ancestor_check AS ac',
            '          WHERE ac.agent_retrieval = \'ExcludedEntirely\' OR ac.status_agent_retrieval = FALSE',
            '      )',
            '    UNION ALL',
            '    SELECT c."ID", p.allows_team, p.steps + 1, p.visited || c."ID"',
            `    FROM ${COLLABORATION_SCHEMA_PG}."Space" AS c`,
            '    INNER JOIN effective_status AS ces ON ces.space_id = c."ID"',
            '    INNER JOIN subtree AS p ON c."ParentID" = p.space_id',
            '    WHERE c."AgentRetrieval" NOT IN (\'ExcludedEntirely\', \'ExcludedFromParentScope\')',
            '      AND ces.agent_retrieval = TRUE',
            '      AND p.steps < 32 AND NOT (c."ID" = ANY(p.visited))',
            ')',
            'SELECT DISTINCT sub.space_id::text AS "SpaceID", b.band AS "Band"',
            'FROM subtree AS sub',
            'INNER JOIN user_reach AS ur ON ur.space_id = sub.space_id',
            'CROSS JOIN LATERAL (',
            '    SELECT \'Shared\'::varchar(20) AS band',
            '    UNION ALL',
            '    SELECT \'Team\'::varchar(20) AS band WHERE sub.allows_team AND ur.min_tier <= 1',
            ') AS b',
            'ORDER BY "SpaceID" ASC, "Band" ASC',
        ].join('\n');
        return {
            dialect,
            sql,
            parameters: [cleanPrimaryId, cleanUserId],
        };
    }

    const sql = [
        'WITH EffectiveStatus AS (',
        '    SELECT s.[ID] AS SpaceID,',
        '           CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT) AS Visible,',
        '           CAST(COALESCE(named.[AgentRetrieval], derived.[AgentRetrieval], 1) AS BIT) AS AgentRetrieval',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[Space] AS s`,
        `    LEFT JOIN [${COLLABORATION_SCHEMA_TSQL}].[SpaceTypeStatus] AS named ON named.[ID] = s.[StatusID]`,
        '    OUTER APPLY (',
        '        SELECT TOP 1 d.[Visible], d.[AgentRetrieval]',
        `        FROM [${COLLABORATION_SCHEMA_TSQL}].[SpaceTypeStatus] AS d`,
        '        WHERE d.[SpaceTypeID] = s.[SpaceTypeID]',
        '          AND ((s.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (s.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))',
        '        ORDER BY d.[Sequence] ASC',
        '    ) AS derived',
        '),',
        'UserReach AS (',
        '    SELECT rag.[RecordUUID] AS SpaceID, MIN(uep.[MaxVisibilityTier]) AS MinTier',
        '    FROM [__mj].[RecordAccessGrant] AS rag',
        '    INNER JOIN [__mj].[vwUserEffectivePrincipals] AS uep',
        '        ON uep.[PrincipalType] = rag.[PrincipalType]',
        '       AND uep.[PrincipalID] = rag.[PrincipalID]',
        `    WHERE rag.[EntityID] = '${COLLABORATION_SPACES_ENTITY_ID}'`,
        '      AND rag.[RecordUUID] IS NOT NULL',
        '      AND uep.[UserID] = @p1',
        '      AND rag.[CanRead] = 1',
        '      AND uep.[MaxVisibilityTier] <= rag.[MaxVisibilityTier]',
        '      AND (rag.[InheritUpHierarchy] = 1 OR uep.[ViaHierarchy] = 0)',
        '      AND (rag.[ExpiresAt] IS NULL OR rag.[ExpiresAt] > GETUTCDATE())',
        '    GROUP BY rag.[RecordUUID]',
        '),',
        'AnchorScope AS (',
        '    SELECT sc.[SpaceID] AS AnchorSpaceID,',
        '           CASE WHEN (sc.[Kind] = N\'Private\' AND ur.MinTier <= 1) OR (sc.[Kind] = N\'Assistant\' AND sc.[OwnerUserID] = @p1 AND ur.MinTier <= 1) THEN 1 ELSE 0 END AS AllowsTeam',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[SpaceChat] AS sc`,
        '    INNER JOIN UserReach AS ur ON ur.SpaceID = sc.[SpaceID]',
        '    WHERE (sc.[ID] = @p0 OR sc.[ConversationID] = @p0)',
        '      AND (sc.[Kind] <> N\'Assistant\' OR sc.[OwnerUserID] = @p1)',
        '      AND (sc.[Kind] <> N\'Private\' OR ur.MinTier <= 1)',
        '    UNION ALL',
        '    SELECT s.[ID] AS AnchorSpaceID, 0 AS AllowsTeam',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[Space] AS s`,
        '    INNER JOIN UserReach AS ur ON ur.SpaceID = s.[ID]',
        '    WHERE s.[ID] = @p0',
        `      AND NOT EXISTS (SELECT 1 FROM [${COLLABORATION_SCHEMA_TSQL}].[SpaceChat] AS sc WHERE sc.[ID] = @p0 OR sc.[ConversationID] = @p0)`,
        '),',
        'AncestorCheck AS (',
        '    SELECT s.[ID], s.[ParentID], s.[AgentRetrieval], es.AgentRetrieval AS StatusAgentRetrieval,',
        '           0 AS Steps, CAST(CONVERT(VARCHAR(36), s.[ID]) AS VARCHAR(MAX)) AS Path',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[Space] AS s`,
        '    INNER JOIN AnchorScope AS anc ON anc.AnchorSpaceID = s.[ID]',
        '    INNER JOIN EffectiveStatus AS es ON es.SpaceID = s.[ID]',
        '    UNION ALL',
        '    SELECT p.[ID], p.[ParentID], p.[AgentRetrieval], pes.AgentRetrieval,',
        '           ac.Steps + 1, ac.Path + \'/\' + CONVERT(VARCHAR(36), p.[ID])',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[Space] AS p`,
        '    INNER JOIN EffectiveStatus AS pes ON pes.SpaceID = p.[ID]',
        '    INNER JOIN AncestorCheck AS ac ON p.[ID] = ac.[ParentID]',
        '    WHERE ac.Steps < 32 AND ac.Path NOT LIKE \'%\' + CONVERT(VARCHAR(36), p.[ID]) + \'%\'',
        '),',
        'Subtree AS (',
        '    SELECT s.[ID] AS SpaceID, anc.AllowsTeam, 0 AS Steps, CAST(CONVERT(VARCHAR(36), s.[ID]) AS VARCHAR(MAX)) AS Path',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[Space] AS s`,
        '    INNER JOIN AnchorScope AS anc ON anc.AnchorSpaceID = s.[ID]',
        '    INNER JOIN EffectiveStatus AS es ON es.SpaceID = s.[ID]',
        '    WHERE es.AgentRetrieval = 1',
        '      AND NOT EXISTS (',
        '          SELECT 1 FROM AncestorCheck AS ac',
        '          WHERE ac.[AgentRetrieval] = N\'ExcludedEntirely\' OR ac.StatusAgentRetrieval = 0',
        '      )',
        '    UNION ALL',
        '    SELECT c.[ID], p.AllowsTeam, p.Steps + 1, p.Path + \'/\' + CONVERT(VARCHAR(36), c.[ID])',
        `    FROM [${COLLABORATION_SCHEMA_TSQL}].[Space] AS c`,
        '    INNER JOIN EffectiveStatus AS ces ON ces.SpaceID = c.[ID]',
        '    INNER JOIN Subtree AS p ON c.[ParentID] = p.SpaceID',
        '    WHERE c.[AgentRetrieval] NOT IN (N\'ExcludedEntirely\', N\'ExcludedFromParentScope\')',
        '      AND ces.AgentRetrieval = 1',
        '      AND p.Steps < 32 AND p.Path NOT LIKE \'%\' + CONVERT(VARCHAR(36), c.[ID]) + \'%\'',
        ')',
        'SELECT DISTINCT CONVERT(NVARCHAR(36), sub.SpaceID) AS [SpaceID], b.[Band]',
        'FROM Subtree AS sub',
        'INNER JOIN UserReach AS ur ON ur.SpaceID = sub.SpaceID',
        'CROSS APPLY (',
        '    SELECT N\'Shared\' AS [Band]',
        '    UNION ALL',
        '    SELECT N\'Team\' AS [Band] WHERE sub.AllowsTeam = 1 AND ur.MinTier <= 1',
        ') AS b',
        'ORDER BY [SpaceID] ASC, [Band] ASC',
        'OPTION (MAXRECURSION 32)',
    ].join('\n');
    return {
        dialect,
        sql,
        parameters: [cleanPrimaryId, cleanUserId],
    };
}

/**
 * Resolves structural chat scope via the active database provider and returns strictly typed,
 * deduplicated `(SpaceID, Band)` reach pairs. Fails closed to an empty reach when either UUID is invalid.
 */
export async function resolveStructuralChatScope(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    params: ResolveStructuralChatScopeParams,
): Promise<StructuralChatScopeResolution> {
    const dialect = detectStructuralChatScopeDialect(params.provider, params.dialect);
    const querySpec = buildStructuralChatScopeQuery(dialect, params.primaryScopeRecordId, params.userId);
    if (!querySpec) {
        return parseStructuralChatScopeRows([]);
    }

    if (params.provider instanceof DatabaseProviderBase) {
        const rows = await params.provider.ExecuteSQL<RawStructuralChatScopeRow>(
            querySpec.sql,
            querySpec.parameters,
            {
                description: 'Collaboration structural chat scope (CS-1)',
                readOnlyTransaction: true,
            },
            params.contextUser,
        );
        return parseStructuralChatScopeRows(Array.isArray(rows) ? rows : []);
    }

    if (typeof params.provider.ExecuteSQL !== 'function') {
        throw new Error('Structural chat scope resolution requires a provider implementing ExecuteSQL.');
    }

    const rows = await params.provider.ExecuteSQL(
        querySpec.sql,
        querySpec.parameters,
        {
            description: 'Collaboration structural chat scope (CS-1)',
            readOnlyTransaction: true,
        },
        params.contextUser,
    );
    return parseStructuralChatScopeRows(Array.isArray(rows) ? rows : []);
}
