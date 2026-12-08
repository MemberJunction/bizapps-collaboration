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

export interface StructuralChatScopeExecuteOptions {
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

export interface ResolveStructuralChatScopeParams {
    provider: DatabaseProviderBase | (IMetadataProvider & StructuralChatScopeExecutableProvider);
    primaryScopeRecordId: string;
    userId: string;
    contextUser?: UserInfo;
    dialect?: StructuralChatScopeDialect;
}

export interface BuiltStructuralChatScopeQuery {
    dialect: StructuralChatScopeDialect;
    sql: string;
    parameters: [string, string];
}

/**
 * Determines the SQL dialect to target from an explicit override or provider `PlatformKey`.
 */
export function detectStructuralChatScopeDialect(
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
export function buildStructuralChatScopeQuery(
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
            'WITH user_reach AS (',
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
            ')',
            'SELECT DISTINCT rhc."DescendantUUID"::text AS "SpaceID", b.band AS "Band"',
            'FROM anchor_scope AS a',
            'INNER JOIN __mj."RecordHierarchyClosure" AS rhc',
            `    ON rhc."EntityID" = '${COLLABORATION_SPACES_ENTITY_ID}'::uuid`,
            '   AND rhc."InheritanceScope" = \'Membership\'',
            '   AND rhc."AncestorUUID" = a.anchor_space_id',
            'INNER JOIN user_reach AS ur ON ur.space_id = rhc."DescendantUUID"',
            'CROSS JOIN LATERAL (',
            '    SELECT \'Shared\'::varchar(20) AS band',
            '    UNION ALL',
            '    SELECT \'Team\'::varchar(20) AS band WHERE a.allows_team AND ur.min_tier <= 1',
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
        'WITH UserReach AS (',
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
        ')',
        'SELECT DISTINCT CONVERT(NVARCHAR(36), rhc.[DescendantUUID]) AS [SpaceID], b.[Band]',
        'FROM AnchorScope AS a',
        'INNER JOIN [__mj].[RecordHierarchyClosure] AS rhc',
        `    ON rhc.[EntityID] = '${COLLABORATION_SPACES_ENTITY_ID}'`,
        '   AND rhc.[InheritanceScope] = N\'Membership\'',
        '   AND rhc.[AncestorUUID] = a.AnchorSpaceID',
        'INNER JOIN UserReach AS ur ON ur.SpaceID = rhc.[DescendantUUID]',
        'CROSS APPLY (',
        '    SELECT N\'Shared\' AS [Band]',
        '    UNION ALL',
        '    SELECT N\'Team\' AS [Band] WHERE a.AllowsTeam = 1 AND ur.MinTier <= 1',
        ') AS b',
        'ORDER BY [SpaceID] ASC, [Band] ASC',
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
export async function resolveStructuralChatScope(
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
