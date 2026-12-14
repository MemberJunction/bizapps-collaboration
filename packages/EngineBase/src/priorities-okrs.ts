/**
 * Priorities, OKRs & KPI Scorecard `BaseRemotableOperation` RPCs:
 * - `Collaboration.GetSpacePrioritiesAndKpis`
 * - `Collaboration.SaveSpacePriorityOrKpi`
 *
 * Enforces strict server-side `Team` vs `Shared` band isolation on every read and write:
 * - `Shared`-band items are persisted in `Space.Configuration.prioritiesOkrs`, and
 *   `Space.ObjectiveSummary` / `Space.KpiTargetSummary` are derived strictly from `Shared` items.
 * - `Team`-band items are persisted exclusively in `MJ: User Settings` under the `System` user
 *   (`Collaboration.SpaceTeamPriorities.v1.<SPACE_ID>`) so RLS prevents Shared participants from
 *   ever reading Team OKRs or KPIs through GraphQL or `RunView`.
 */

import {
    BaseRemotableOperation,
    type IMetadataProvider,
    type IRemoteOperationProvider,
    LogError,
    type RemoteOpServerContext,
    RemoteOperationError,
    RunView,
    ServerOperationScopeManager,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import type { MJUserSettingEntity } from '@memberjunction/core-entities';
import { MJGlobal, NormalizeUUID, RegisterClass, UUIDSet } from '@memberjunction/global';
import {
    filterPrioritiesAndMetricsForViewer,
    normalizeNoticeUuid,
    normalizeSpaceKpiMetric,
    normalizeSpacePriorityOkr,
    parseSpacePrioritiesFromConfiguration,
    PRIORITIES_OKRS_CONFIG_KEY,
    type SpaceKpiMetric,
    type SpacePrioritiesPayload,
    type SpacePriorityOkr,
    summarizeSharedPrioritiesAndKpis,
} from '@mj-biz-apps/collaboration-core';
import type {
    mjBizAppsCollaborationSpaceEntity,
    mjBizAppsCollaborationSpaceEntityType,
} from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngineBase } from './CollaborationEngineBase.js';
import { USER_SETTINGS_ENTITY } from './notifications.js';
import {
    buildStringEqualsFilter,
    buildUuidEqualsFilter,
    detectAuditSqlDialect,
    extractRecordUuid,
    readEverySimpleRow,
    type SqlDialect,
} from './security-audit-types.js';
import { resolveCollaborationSpaceAccess } from './share-check.js';

const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_ITEMS_ENTITY = 'MJ_BizApps_Collaboration: Space Items';

/** Prefix for server-only System user settings storing Team-band OKRs/KPIs (`Collaboration.SpaceTeamPriorities.v1.<SPACE_ID>`). */
export const SPACE_TEAM_PRIORITIES_SETTING_PREFIX = 'Collaboration.SpaceTeamPriorities.v1.';

export function buildSpaceTeamPrioritiesSettingKey(spaceId: string): string {
    return `${SPACE_TEAM_PRIORITIES_SETTING_PREFIX}${NormalizeUUID(spaceId)}`;
}

export const GET_SPACE_PRIORITIES_OPERATION_KEY = 'Collaboration.GetSpacePrioritiesAndKpis';
export const SAVE_SPACE_PRIORITY_OPERATION_KEY = 'Collaboration.SaveSpacePriorityOrKpi';

export type SpacePriorityLevel = mjBizAppsCollaborationSpaceEntityType['PriorityLevel'];

export interface CollaborationSpaceKpiMetric extends SpaceKpiMetric {
    description?: string;
    ownerName?: string;
    dueDate?: string;
    metricPrefix?: string;
}

export interface CollaborationSpacePriorityOkr extends SpacePriorityOkr {
    description?: string;
    ownerName?: string;
    dueDate?: string;
    metricPrefix?: string;
}

export interface CollaborationSpacePrioritiesPayload {
    metrics: CollaborationSpaceKpiMetric[];
    priorities: CollaborationSpacePriorityOkr[];
}

export interface GetSpacePrioritiesAndKpisInput {
    SpaceID: string;
}

export interface GetSpacePrioritiesAndKpisResult {
    Success: boolean;
    SpaceID: string;
    PriorityLevel: SpacePriorityLevel;
    ObjectiveSummary: string | null;
    KpiTargetSummary: string | null;
    Payload: CollaborationSpacePrioritiesPayload;
    CanSeeTeamBand: boolean;
}

export type SaveSpacePriorityAction =
    | 'upsert-metric'
    | 'delete-metric'
    | 'upsert-priority'
    | 'delete-priority'
    | 'replace-all';

export interface SaveSpacePriorityOrKpiInput {
    SpaceID: string;
    Action: SaveSpacePriorityAction;
    Metric?: CollaborationSpaceKpiMetric;
    MetricID?: string;
    Priority?: CollaborationSpacePriorityOkr;
    PriorityID?: string;
    Payload?: CollaborationSpacePrioritiesPayload;
    PriorityLevel?: SpacePriorityLevel;
}

export interface SaveSpacePriorityOrKpiResult {
    Success: boolean;
    SpaceID: string;
    PriorityLevel: SpacePriorityLevel;
    ObjectiveSummary: string | null;
    KpiTargetSummary: string | null;
    Payload: CollaborationSpacePrioritiesPayload;
    CanSeeTeamBand: boolean;
}

interface SimpleSpaceConfigRow {
    ID: string;
    Configuration: string | null;
    PriorityLevel: SpacePriorityLevel;
    ObjectiveSummary: string | null;
    KpiTargetSummary: string | null;
}

interface SimpleTeamItemRow {
    ID: string;
    RecordID: string;
}

interface SimpleUserSettingRow {
    ID: string;
    UserID: string;
    Setting: string;
    Value: string | null;
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
interface JsonObject {
    [key: string]: JsonValue | undefined;
}

function isRemoteOperationCapableProvider(
    provider: IMetadataProvider | undefined,
): provider is IMetadataProvider & IRemoteOperationProvider {
    return Boolean(provider && 'RouteOperation' in provider && typeof provider.RouteOperation === 'function');
}

function validateAuthenticatedCaller(
    user: UserInfo | undefined,
): { ok: true; userId: string } | { ok: false; reason: string } {
    if (!user) {
        return { ok: false, reason: 'Authentication required: no acting user context.' };
    }
    if (user.IsMagicLinkAnonymous === true) {
        return { ok: false, reason: 'Anonymous magic-link sessions cannot access or modify space priorities.' };
    }
    const cleanId = normalizeNoticeUuid(user.ID);
    if (!cleanId) {
        return { ok: false, reason: 'Authenticated user context does not carry a valid user ID.' };
    }
    return { ok: true, userId: cleanId };
}

async function resolvePrivilegedContextUser(
    provider: IMetadataProvider,
    fallbackUser: UserInfo,
): Promise<UserInfo> {
    try {
        const system = await WellKnownUserSource.Instance.GetSystemUser(provider);
        return system ?? fallbackUser;
    } catch {
        return fallbackUser;
    }
}

async function requireSystemUserForTeamPriorities(provider: IMetadataProvider): Promise<UserInfo> {
    let system: UserInfo | null = null;
    try {
        system = await WellKnownUserSource.Instance.GetSystemUser(provider);
    } catch (err) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `System user context unavailable for Team priorities storage: ${err instanceof Error ? err.message : String(err)}`,
        );
    }
    if (!system || !normalizeNoticeUuid(system.ID)) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            'System user context is required to read or write Team-band priorities in MJ: User Settings.',
        );
    }
    return system;
}

function isValidPriorityLevel(value: string | undefined): value is SpacePriorityLevel {
    return value === 'Low' || value === 'Normal' || value === 'High' || value === 'Critical';
}

function parseConfigurationObject(raw: string | null | undefined): JsonObject {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
        return {};
    }
    try {
        const parsed = JSON.parse(raw) as JsonValue;
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return { ...parsed };
        }
        return {};
    } catch {
        return {};
    }
}

function normalizeOptionalString(value: string | null | undefined): string | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeMetricWithExtras(input: Partial<CollaborationSpaceKpiMetric>): CollaborationSpaceKpiMetric | null {
    const base = normalizeSpaceKpiMetric(input);
    if (!base) {
        return null;
    }
    const result: CollaborationSpaceKpiMetric = { ...base };
    const description = normalizeOptionalString(input.description);
    if (description !== undefined) {
        result.description = description;
    }
    const ownerName = normalizeOptionalString(input.ownerName);
    if (ownerName !== undefined) {
        result.ownerName = ownerName;
    }
    const dueDate = normalizeOptionalString(input.dueDate);
    if (dueDate !== undefined) {
        result.dueDate = dueDate;
    }
    const metricPrefix = normalizeOptionalString(input.metricPrefix);
    if (metricPrefix !== undefined) {
        result.metricPrefix = metricPrefix;
        if (!result.prefix) {
            result.prefix = metricPrefix;
        }
    }
    return result;
}

function normalizePriorityWithExtras(input: Partial<CollaborationSpacePriorityOkr>): CollaborationSpacePriorityOkr | null {
    const base = normalizeSpacePriorityOkr(input);
    if (!base) {
        return null;
    }
    const result: CollaborationSpacePriorityOkr = {
        ...base,
        linkedTaskIds: [...base.linkedTaskIds],
    };
    const description = normalizeOptionalString(input.description);
    if (description !== undefined) {
        result.description = description;
    }
    const ownerName = normalizeOptionalString(input.ownerName);
    if (ownerName !== undefined) {
        result.ownerName = ownerName;
    }
    const dueDate = normalizeOptionalString(input.dueDate);
    if (dueDate !== undefined) {
        result.dueDate = dueDate;
    }
    const metricPrefix = normalizeOptionalString(input.metricPrefix);
    if (metricPrefix !== undefined) {
        result.metricPrefix = metricPrefix;
    }
    return result;
}

function metricToJsonObject(m: CollaborationSpaceKpiMetric): JsonObject {
    const obj: JsonObject = {
        id: m.id,
        title: m.title,
        group: m.group,
        current: m.current,
        target: m.target,
        prefix: m.prefix,
        suffix: m.suffix,
        band: m.band,
        updatedAtIso: m.updatedAtIso,
    };
    if (m.description !== undefined) {
        obj.description = m.description;
    }
    if (m.ownerName !== undefined) {
        obj.ownerName = m.ownerName;
    }
    if (m.dueDate !== undefined) {
        obj.dueDate = m.dueDate;
    }
    if (m.metricPrefix !== undefined) {
        obj.metricPrefix = m.metricPrefix;
    }
    return obj;
}

function priorityToJsonObject(p: CollaborationSpacePriorityOkr): JsonObject {
    const obj: JsonObject = {
        id: p.id,
        title: p.title,
        group: p.group,
        band: p.band,
        rollupMode: p.rollupMode,
        current: p.current,
        target: p.target,
        unit: p.unit,
        linkedTaskIds: [...p.linkedTaskIds],
    };
    if (p.description !== undefined) {
        obj.description = p.description;
    }
    if (p.ownerName !== undefined) {
        obj.ownerName = p.ownerName;
    }
    if (p.dueDate !== undefined) {
        obj.dueDate = p.dueDate;
    }
    if (p.metricPrefix !== undefined) {
        obj.metricPrefix = p.metricPrefix;
    }
    return obj;
}

function payloadToJsonObject(payload: CollaborationSpacePrioritiesPayload, version?: number): JsonObject {
    const obj: JsonObject = {
        metrics: payload.metrics.map(metricToJsonObject),
        priorities: payload.priorities.map(priorityToJsonObject),
    };
    if (version !== undefined) {
        obj.version = version;
    }
    return obj;
}

function parseRawPrioritiesSection(
    rawSection: JsonValue | undefined,
    requiredBand?: 'Shared' | 'Team',
): { payload: CollaborationSpacePrioritiesPayload; hadOtherBand: boolean } {
    if (!rawSection || typeof rawSection !== 'object' || Array.isArray(rawSection)) {
        return { payload: { metrics: [], priorities: [] }, hadOtherBand: false };
    }
    const record = rawSection as { metrics?: JsonValue; priorities?: JsonValue };
    const metrics: CollaborationSpaceKpiMetric[] = [];
    const priorities: CollaborationSpacePriorityOkr[] = [];
    let hadOtherBand = false;

    if (Array.isArray(record.metrics)) {
        for (const item of record.metrics) {
            if (item && typeof item === 'object' && !Array.isArray(item)) {
                const normalized = normalizeMetricWithExtras(item as Partial<CollaborationSpaceKpiMetric>);
                if (normalized) {
                    if (requiredBand && normalized.band !== requiredBand) {
                        hadOtherBand = true;
                    } else {
                        metrics.push(normalized);
                    }
                }
            }
        }
    }
    if (Array.isArray(record.priorities)) {
        for (const item of record.priorities) {
            if (item && typeof item === 'object' && !Array.isArray(item)) {
                const normalized = normalizePriorityWithExtras(item as Partial<CollaborationSpacePriorityOkr>);
                if (normalized) {
                    if (requiredBand && normalized.band !== requiredBand) {
                        hadOtherBand = true;
                    } else {
                        priorities.push(normalized);
                    }
                }
            }
        }
    }
    return { payload: { metrics, priorities }, hadOtherBand };
}

function extractBandsFromConfiguration(rawConfig: string | null | undefined): {
    sharedPayload: CollaborationSpacePrioritiesPayload;
    legacyTeamPayload: CollaborationSpacePrioritiesPayload;
    hadLegacyTeamItems: boolean;
} {
    const configObj = parseConfigurationObject(rawConfig);
    const section = configObj[PRIORITIES_OKRS_CONFIG_KEY];
    const parsedFromJson = parseRawPrioritiesSection(section);
    // Also cross-check Collaboration Core's canonical parser for backwards-compatible shapes.
    const coreParsed = parseSpacePrioritiesFromConfiguration(rawConfig);

    const sourcePayload: CollaborationSpacePrioritiesPayload =
        parsedFromJson.payload.metrics.length > 0 || parsedFromJson.payload.priorities.length > 0
            ? parsedFromJson.payload
            : {
                  metrics: coreParsed.metrics.map((m) => ({ ...m })),
                  priorities: coreParsed.priorities.map((p) => ({
                      ...p,
                      linkedTaskIds: [...p.linkedTaskIds],
                  })),
              };

    const sharedPayload: CollaborationSpacePrioritiesPayload = {
        metrics: sourcePayload.metrics.filter((m) => m.band === 'Shared'),
        priorities: sourcePayload.priorities.filter((p) => p.band === 'Shared'),
    };
    const legacyTeamPayload: CollaborationSpacePrioritiesPayload = {
        metrics: sourcePayload.metrics.filter((m) => m.band === 'Team'),
        priorities: sourcePayload.priorities.filter((p) => p.band === 'Team'),
    };
    const hadLegacyTeamItems =
        legacyTeamPayload.metrics.length > 0 || legacyTeamPayload.priorities.length > 0;

    return { sharedPayload, legacyTeamPayload, hadLegacyTeamItems };
}

function mergeTeamPayloadWithLegacy(
    teamPayload: CollaborationSpacePrioritiesPayload,
    legacyTeamPayload: CollaborationSpacePrioritiesPayload,
): { merged: CollaborationSpacePrioritiesPayload; migratedAny: boolean } {
    const metrics = teamPayload.metrics.map((m) => ({ ...m }));
    const priorities = teamPayload.priorities.map((p) => ({
        ...p,
        linkedTaskIds: [...p.linkedTaskIds],
    }));
    const metricIds = new Set(metrics.map((m) => m.id));
    const priorityIds = new Set(priorities.map((p) => p.id));
    let migratedAny = false;

    for (const metric of legacyTeamPayload.metrics) {
        if (!metricIds.has(metric.id)) {
            metricIds.add(metric.id);
            metrics.push({ ...metric });
            migratedAny = true;
        }
    }
    for (const priority of legacyTeamPayload.priorities) {
        if (!priorityIds.has(priority.id)) {
            priorityIds.add(priority.id);
            priorities.push({ ...priority, linkedTaskIds: [...priority.linkedTaskIds] });
            migratedAny = true;
        }
    }
    return { merged: { metrics, priorities }, migratedAny };
}

function stripTeamTaskIdsFromSharedPriorities(
    priorities: readonly CollaborationSpacePriorityOkr[],
    teamTaskIds: UUIDSet,
): CollaborationSpacePriorityOkr[] {
    if (teamTaskIds.Size === 0) {
        return priorities.map((p) => ({ ...p, linkedTaskIds: [...p.linkedTaskIds] }));
    }
    return priorities.map((p) => ({
        ...p,
        linkedTaskIds: p.linkedTaskIds.filter((rawId) => {
            const extracted = extractRecordUuid(rawId);
            if (extracted && teamTaskIds.Has(extracted)) {
                return false;
            }
            return !teamTaskIds.Has(rawId);
        }),
    }));
}

function parseTeamPayloadFromSettingValue(rawValue: string | null | undefined): CollaborationSpacePrioritiesPayload {
    if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
        return { metrics: [], priorities: [] };
    }
    try {
        const parsed = JSON.parse(rawValue) as JsonValue;
        return parseRawPrioritiesSection(parsed, 'Team').payload;
    } catch {
        return { metrics: [], priorities: [] };
    }
}

async function loadTeamPrioritiesSetting(
    rv: RunView,
    spaceId: string,
    teamSystemUser: UserInfo,
    dialect: SqlDialect,
): Promise<{ settingId: string | null; payload: CollaborationSpacePrioritiesPayload }> {
    const settingKey = buildSpaceTeamPrioritiesSettingKey(spaceId);
    const res = await rv.RunView<SimpleUserSettingRow>(
        {
            EntityName: USER_SETTINGS_ENTITY,
            ExtraFilter: `${buildUuidEqualsFilter('UserID', teamSystemUser.ID, dialect)} AND ${buildStringEqualsFilter('Setting', settingKey, dialect)}`,
            Fields: ['ID', 'UserID', 'Setting', 'Value'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        teamSystemUser,
    );
    if (!res.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load Team priorities setting for space ${spaceId}: ${res.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const row = res.Results?.[0];
    if (!row) {
        return { settingId: null, payload: { metrics: [], priorities: [] } };
    }
    return {
        settingId: row.ID,
        payload: parseTeamPayloadFromSettingValue(row.Value),
    };
}

async function saveTeamPrioritiesSetting(
    provider: IMetadataProvider,
    spaceId: string,
    existingSettingId: string | null,
    teamSystemUser: UserInfo,
    teamPayload: CollaborationSpacePrioritiesPayload,
): Promise<string | null> {
    const settingKey = buildSpaceTeamPrioritiesSettingKey(spaceId);
    return ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: SAVE_SPACE_PRIORITY_OPERATION_KEY,
            source: 'ServerEngine',
            allowedEntities: [USER_SETTINGS_ENTITY],
            userId: teamSystemUser.ID,
        },
        async () => {
            const entity = await provider.GetEntityObject<MJUserSettingEntity>(USER_SETTINGS_ENTITY, teamSystemUser);
            if (existingSettingId) {
                const loaded = await entity.Load(existingSettingId);
                if (!loaded) {
                    entity.NewRecord();
                    entity.UserID = teamSystemUser.ID;
                    entity.Setting = settingKey;
                }
            } else {
                entity.NewRecord();
                entity.UserID = teamSystemUser.ID;
                entity.Setting = settingKey;
            }
            entity.Value = JSON.stringify(
                payloadToJsonObject(
                    {
                        metrics: teamPayload.metrics.filter((m) => m.band === 'Team'),
                        priorities: teamPayload.priorities.filter((p) => p.band === 'Team'),
                    },
                    1,
                ),
            );
            const saved = await entity.Save();
            if (!saved) {
                const detail = entity.LatestResult?.CompleteMessage || entity.LatestResult?.Message || 'Save failed';
                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to persist Team priorities setting: ${detail}`);
            }
            return entity.ID || existingSettingId || null;
        },
    );
}

async function rollbackTeamPrioritiesSettingBestEffort(
    provider: IMetadataProvider,
    spaceId: string,
    previousSettingId: string | null,
    previousPayload: CollaborationSpacePrioritiesPayload,
    savedSettingId: string | null,
    teamSystemUser: UserInfo,
): Promise<void> {
    try {
        if (previousSettingId) {
            await saveTeamPrioritiesSetting(provider, spaceId, previousSettingId, teamSystemUser, previousPayload);
            return;
        }
        if (savedSettingId) {
            await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: SAVE_SPACE_PRIORITY_OPERATION_KEY,
                    source: 'ServerEngine',
                    allowedEntities: [USER_SETTINGS_ENTITY],
                    userId: teamSystemUser.ID,
                },
                async () => {
                    const entity = await provider.GetEntityObject<MJUserSettingEntity>(
                        USER_SETTINGS_ENTITY,
                        teamSystemUser,
                    );
                    if ((await entity.Load(savedSettingId)) && typeof entity.Delete === 'function') {
                        await entity.Delete();
                    }
                },
            );
        }
    } catch (rollbackErr) {
        LogError(
            `Failed to compensate Team priorities setting after Space save error: ${rollbackErr instanceof Error ? rollbackErr.message : String(rollbackErr)}`,
        );
    }
}

function stableSharedPayloadKey(payload: CollaborationSpacePrioritiesPayload): string {
    return JSON.stringify(payloadToJsonObject(payload));
}

async function loadTeamTaskIdsForSpace(
    rv: RunView,
    spaceId: string,
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<UUIDSet> {
    const teamTaskIds = new UUIDSet();
    const res = await readEverySimpleRow<SimpleTeamItemRow>(
        rv,
        {
            EntityName: SPACE_ITEMS_ENTITY,
            ExtraFilter: `${buildUuidEqualsFilter('SpaceID', spaceId, dialect)} AND ${buildStringEqualsFilter('Band', 'Team', dialect)}`,
            Fields: ['ID', 'RecordID'],
        },
        privilegedUser,
    );
    if (!res.ok) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to verify Team-band items for space ${spaceId}: ${res.error}`,
        );
    }
    for (const row of res.rows) {
        const clean = extractRecordUuid(row.RecordID);
        if (clean) {
            teamTaskIds.Add(clean);
        }
    }
    return teamTaskIds;
}

export async function runGetSpacePrioritiesAndKpis(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: GetSpacePrioritiesAndKpisInput,
): Promise<GetSpacePrioritiesAndKpisResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const spaceId = normalizeNoticeUuid(input?.SpaceID);
    if (!spaceId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceID must be a valid UUID.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const access = await resolveCollaborationSpaceAccess(provider, privilegedUser, actingUser, spaceId, dialect, {
        throwIfNotFound: true,
    });
    if (!access.hasReach && !access.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', `Caller does not have active reach to space ${spaceId}.`);
    }

    const canSeeTeamBand = access.isAdmin || access.isOwner || access.canSeeTeamBand;
    const rv = RunView.FromMetadataProvider(provider);
    const spaceRes = await rv.RunView<SimpleSpaceConfigRow>(
        {
            EntityName: SPACES_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', spaceId, dialect),
            Fields: ['ID', 'Configuration', 'PriorityLevel', 'ObjectiveSummary', 'KpiTargetSummary'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!spaceRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load space ${spaceId}: ${spaceRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const spaceRow = spaceRes.Results?.[0];
    if (!spaceRow) {
        throw new RemoteOperationError('NOT_FOUND', `Space ${spaceId} was not found.`);
    }

    const { sharedPayload, legacyTeamPayload, hadLegacyTeamItems } = extractBandsFromConfiguration(spaceRow.Configuration);
    const sharedSummaries = summarizeSharedPrioritiesAndKpis(sharedPayload);

    if (!canSeeTeamBand) {
        const teamTaskIds = await loadTeamTaskIdsForSpace(rv, spaceId, privilegedUser, dialect);
        const filteredShared = filterPrioritiesAndMetricsForViewer(sharedPayload, {
            canSeeTeamBand: false,
            teamTaskIds: [...teamTaskIds],
        }) as CollaborationSpacePrioritiesPayload;

        return {
            Success: true,
            SpaceID: NormalizeUUID(spaceId),
            PriorityLevel: isValidPriorityLevel(spaceRow.PriorityLevel) ? spaceRow.PriorityLevel : 'Normal',
            ObjectiveSummary: sharedSummaries.objectiveSummary,
            KpiTargetSummary: sharedSummaries.kpiTargetSummary,
            Payload: filteredShared,
            CanSeeTeamBand: false,
        };
    }

    const teamSystemUser = await requireSystemUserForTeamPriorities(provider);
    const teamSetting = await loadTeamPrioritiesSetting(rv, spaceId, teamSystemUser, dialect);
    const effectiveTeamPayload = hadLegacyTeamItems
        ? mergeTeamPayloadWithLegacy(teamSetting.payload, legacyTeamPayload).merged
        : teamSetting.payload;
    const mergedPayload: CollaborationSpacePrioritiesPayload = {
        metrics: [...sharedPayload.metrics, ...effectiveTeamPayload.metrics],
        priorities: [...sharedPayload.priorities, ...effectiveTeamPayload.priorities],
    };

    return {
        Success: true,
        SpaceID: NormalizeUUID(spaceId),
        PriorityLevel: isValidPriorityLevel(spaceRow.PriorityLevel) ? spaceRow.PriorityLevel : 'Normal',
        ObjectiveSummary: spaceRow.ObjectiveSummary ?? sharedSummaries.objectiveSummary,
        KpiTargetSummary: spaceRow.KpiTargetSummary ?? sharedSummaries.kpiTargetSummary,
        Payload: mergedPayload,
        CanSeeTeamBand: true,
    };
}

export async function runSaveSpacePriorityOrKpi(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: SaveSpacePriorityOrKpiInput,
): Promise<SaveSpacePriorityOrKpiResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const spaceId = normalizeNoticeUuid(input?.SpaceID);
    if (!spaceId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceID must be a valid UUID.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const access = await resolveCollaborationSpaceAccess(provider, privilegedUser, actingUser, spaceId, dialect, {
        throwIfNotFound: true,
    });
    if (!access.hasReach && !access.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', `Caller does not have active reach to space ${spaceId}.`);
    }
    if (access.isReadOnlyStatus && !access.isOwner && !access.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }

    const isSpaceManager = access.isOwner || access.isAdmin;
    const canSeeTeamBand = isSpaceManager || access.canSeeTeamBand;
    const canWriteShared = isSpaceManager || (access.canSeeTeamBand && access.canPromoteBand);
    const canWriteTeam = isSpaceManager || (access.canSeeTeamBand && access.canContribute);

    if (input.PriorityLevel !== undefined) {
        if (!canWriteShared) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                'PriorityLevel updates require Space Owner, Admin, or CanPromoteBand permission.',
            );
        }
        if (!isValidPriorityLevel(input.PriorityLevel)) {
            throw new RemoteOperationError(
                'VALIDATION_ERROR',
                'PriorityLevel must be Low, Normal, High, or Critical.',
            );
        }
    }

    const rv = RunView.FromMetadataProvider(provider);
    const spaceRes = await rv.RunView<SimpleSpaceConfigRow>(
        {
            EntityName: SPACES_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', spaceId, dialect),
            Fields: ['ID', 'Configuration', 'PriorityLevel', 'ObjectiveSummary', 'KpiTargetSummary'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!spaceRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load space ${spaceId}: ${spaceRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const spaceRow = spaceRes.Results?.[0];
    if (!spaceRow) {
        throw new RemoteOperationError('NOT_FOUND', `Space ${spaceId} was not found.`);
    }

    const {
        sharedPayload: currentShared,
        legacyTeamPayload,
        hadLegacyTeamItems,
    } = extractBandsFromConfiguration(spaceRow.Configuration);

    const needsTeamSettingAccess = canWriteTeam || hadLegacyTeamItems;
    const teamSystemUser = needsTeamSettingAccess ? await requireSystemUserForTeamPriorities(provider) : null;
    const teamSetting =
        needsTeamSettingAccess && teamSystemUser
            ? await loadTeamPrioritiesSetting(rv, spaceId, teamSystemUser, dialect)
            : { settingId: null, payload: { metrics: [], priorities: [] } };

    const nextSharedMetrics = currentShared.metrics.map((m) => ({ ...m }));
    const nextSharedPriorities = currentShared.priorities.map((p) => ({
        ...p,
        linkedTaskIds: [...p.linkedTaskIds],
    }));

    const initialTeamMerge = hadLegacyTeamItems
        ? mergeTeamPayloadWithLegacy(teamSetting.payload, legacyTeamPayload)
        : {
              merged: {
                  metrics: teamSetting.payload.metrics.map((m) => ({ ...m })),
                  priorities: teamSetting.payload.priorities.map((p) => ({
                      ...p,
                      linkedTaskIds: [...p.linkedTaskIds],
                  })),
              },
              migratedAny: false,
          };
    const nextTeamMetrics = initialTeamMerge.merged.metrics;
    const nextTeamPriorities = initialTeamMerge.merged.priorities;

    let teamChanged = initialTeamMerge.migratedAny;
    let sharedChanged = false;

    switch (input.Action) {
        case 'upsert-metric': {
            if (!input.Metric) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'Metric payload is required for upsert-metric.');
            }
            const normalized = normalizeMetricWithExtras(input.Metric);
            if (!normalized) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'Metric requires non-empty id and title.');
            }
            const existingSharedIdx = nextSharedMetrics.findIndex((m) => m.id === normalized.id);
            const existingTeamIdx = nextTeamMetrics.findIndex((m) => m.id === normalized.id);

            if (normalized.band === 'Team') {
                if (!canWriteTeam) {
                    throw new RemoteOperationError('FORBIDDEN', 'Caller cannot write Team-band KPI metrics.');
                }
                if (existingSharedIdx >= 0) {
                    if (!canWriteShared) {
                        throw new RemoteOperationError('FORBIDDEN', 'Caller lacks permission to move Shared-band KPI metrics to Team.');
                    }
                    nextSharedMetrics.splice(existingSharedIdx, 1);
                    sharedChanged = true;
                }
                if (existingTeamIdx >= 0) {
                    nextTeamMetrics[existingTeamIdx] = normalized;
                } else {
                    nextTeamMetrics.push(normalized);
                }
                teamChanged = true;
            } else {
                if (!canWriteShared) {
                    throw new RemoteOperationError(
                        'FORBIDDEN',
                        'Writing Shared-band KPI metrics requires Space Owner, Admin, or CanPromoteBand permission.',
                    );
                }
                if (existingTeamIdx >= 0) {
                    if (!canWriteTeam) {
                        throw new RemoteOperationError('FORBIDDEN', 'Caller cannot move Team-band KPI metrics.');
                    }
                    nextTeamMetrics.splice(existingTeamIdx, 1);
                    teamChanged = true;
                }
                if (existingSharedIdx >= 0) {
                    nextSharedMetrics[existingSharedIdx] = normalized;
                } else {
                    nextSharedMetrics.push(normalized);
                }
                sharedChanged = true;
            }
            break;
        }
        case 'delete-metric': {
            const targetId = input.MetricID?.trim() ?? '';
            if (!targetId) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'MetricID is required for delete-metric.');
            }
            if (!canWriteShared && !canWriteTeam) {
                throw new RemoteOperationError('FORBIDDEN', 'Caller lacks permission to delete KPI metrics.');
            }
            const existingSharedIdx = nextSharedMetrics.findIndex((m) => m.id === targetId);
            const existingTeamIdx = nextTeamMetrics.findIndex((m) => m.id === targetId);
            if (existingSharedIdx >= 0) {
                if (!canWriteShared) {
                    throw new RemoteOperationError(
                        'FORBIDDEN',
                        'Deleting Shared-band KPI metrics requires Space Owner, Admin, or CanPromoteBand permission.',
                    );
                }
                nextSharedMetrics.splice(existingSharedIdx, 1);
                sharedChanged = true;
            }
            if (existingTeamIdx >= 0) {
                if (!canWriteTeam) {
                    throw new RemoteOperationError('FORBIDDEN', 'Caller cannot delete Team-band KPI metrics.');
                }
                nextTeamMetrics.splice(existingTeamIdx, 1);
                teamChanged = true;
            }
            break;
        }
        case 'upsert-priority': {
            if (!input.Priority) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'Priority payload is required for upsert-priority.');
            }
            const normalized = normalizePriorityWithExtras(input.Priority);
            if (!normalized) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'Priority requires non-empty id and title.');
            }
            const existingSharedIdx = nextSharedPriorities.findIndex((p) => p.id === normalized.id);
            const existingTeamIdx = nextTeamPriorities.findIndex((p) => p.id === normalized.id);

            if (normalized.band === 'Team') {
                if (!canWriteTeam) {
                    throw new RemoteOperationError('FORBIDDEN', 'Caller cannot write Team-band priorities.');
                }
                if (existingSharedIdx >= 0) {
                    if (!canWriteShared) {
                        throw new RemoteOperationError('FORBIDDEN', 'Caller lacks permission to move Shared-band priorities to Team.');
                    }
                    nextSharedPriorities.splice(existingSharedIdx, 1);
                    sharedChanged = true;
                }
                if (existingTeamIdx >= 0) {
                    nextTeamPriorities[existingTeamIdx] = normalized;
                } else {
                    nextTeamPriorities.push(normalized);
                }
                teamChanged = true;
            } else {
                if (!canWriteShared) {
                    throw new RemoteOperationError(
                        'FORBIDDEN',
                        'Writing Shared-band priorities requires Space Owner, Admin, or CanPromoteBand permission.',
                    );
                }
                if (existingTeamIdx >= 0) {
                    if (!canWriteTeam) {
                        throw new RemoteOperationError('FORBIDDEN', 'Caller cannot move Team-band priorities.');
                    }
                    nextTeamPriorities.splice(existingTeamIdx, 1);
                    teamChanged = true;
                }
                if (existingSharedIdx >= 0) {
                    nextSharedPriorities[existingSharedIdx] = normalized;
                } else {
                    nextSharedPriorities.push(normalized);
                }
                sharedChanged = true;
            }
            break;
        }
        case 'delete-priority': {
            const targetId = input.PriorityID?.trim() ?? '';
            if (!targetId) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'PriorityID is required for delete-priority.');
            }
            if (!canWriteShared && !canWriteTeam) {
                throw new RemoteOperationError('FORBIDDEN', 'Caller lacks permission to delete priorities.');
            }
            const existingSharedIdx = nextSharedPriorities.findIndex((p) => p.id === targetId);
            const existingTeamIdx = nextTeamPriorities.findIndex((p) => p.id === targetId);
            if (existingSharedIdx >= 0) {
                if (!canWriteShared) {
                    throw new RemoteOperationError(
                        'FORBIDDEN',
                        'Deleting Shared-band priorities requires Space Owner, Admin, or CanPromoteBand permission.',
                    );
                }
                nextSharedPriorities.splice(existingSharedIdx, 1);
                sharedChanged = true;
            }
            if (existingTeamIdx >= 0) {
                if (!canWriteTeam) {
                    throw new RemoteOperationError('FORBIDDEN', 'Caller cannot delete Team-band priorities.');
                }
                nextTeamPriorities.splice(existingTeamIdx, 1);
                teamChanged = true;
            }
            break;
        }
        case 'replace-all': {
            if (!input.Payload || typeof input.Payload !== 'object' || Array.isArray(input.Payload)) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'Payload is required for replace-all.');
            }
            if (!Array.isArray(input.Payload.metrics) || !Array.isArray(input.Payload.priorities)) {
                throw new RemoteOperationError(
                    'VALIDATION_ERROR',
                    'Payload.metrics and Payload.priorities must both be arrays for replace-all.',
                );
            }
            if (!canWriteShared && !canWriteTeam) {
                throw new RemoteOperationError('FORBIDDEN', 'Caller lacks permission to modify space priorities or KPIs.');
            }
            const incomingMetrics = input.Payload.metrics
                .map((m) => normalizeMetricWithExtras(m))
                .filter((m): m is CollaborationSpaceKpiMetric => m !== null);
            const incomingPriorities = input.Payload.priorities
                .map((p) => normalizePriorityWithExtras(p))
                .filter((p): p is CollaborationSpacePriorityOkr => p !== null);

            const incomingSharedPayload: CollaborationSpacePrioritiesPayload = {
                metrics: incomingMetrics.filter((m) => m.band === 'Shared'),
                priorities: incomingPriorities.filter((p) => p.band === 'Shared'),
            };
            const incomingTeamPayload: CollaborationSpacePrioritiesPayload = {
                metrics: incomingMetrics.filter((m) => m.band === 'Team'),
                priorities: incomingPriorities.filter((p) => p.band === 'Team'),
            };

            if (!canWriteTeam && (incomingTeamPayload.metrics.length > 0 || incomingTeamPayload.priorities.length > 0)) {
                throw new RemoteOperationError('FORBIDDEN', 'Shared-band callers cannot write Team-band priorities or KPIs.');
            }
            if (!canWriteShared && stableSharedPayloadKey(incomingSharedPayload) !== stableSharedPayloadKey(currentShared)) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Updating Shared-band priorities or KPIs requires Space Owner, Admin, or CanPromoteBand permission.',
                );
            }

            if (canWriteShared) {
                nextSharedMetrics.splice(0, nextSharedMetrics.length, ...incomingSharedPayload.metrics);
                nextSharedPriorities.splice(0, nextSharedPriorities.length, ...incomingSharedPayload.priorities);
                sharedChanged = true;
            }
            if (canWriteTeam) {
                nextTeamMetrics.splice(0, nextTeamMetrics.length, ...incomingTeamPayload.metrics);
                nextTeamPriorities.splice(0, nextTeamPriorities.length, ...incomingTeamPayload.priorities);
                teamChanged = true;
            }
            break;
        }
        default: {
            throw new RemoteOperationError('VALIDATION_ERROR', `Unsupported save action '${String(input.Action)}'.`);
        }
    }

    const shouldSaveSpace = sharedChanged || input.PriorityLevel !== undefined || hadLegacyTeamItems;
    const teamTaskIds =
        shouldSaveSpace || !canSeeTeamBand
            ? await loadTeamTaskIdsForSpace(rv, spaceId, privilegedUser, dialect)
            : new UUIDSet();

    // CRITICAL BAND ISOLATION (REQ #6): NEVER persist Team-band linkedTaskIds into Space.Configuration.
    const sanitizedSharedPriorities = shouldSaveSpace
        ? stripTeamTaskIdsFromSharedPriorities(nextSharedPriorities, teamTaskIds)
        : nextSharedPriorities;
    const updatedSharedPayload: CollaborationSpacePrioritiesPayload = {
        metrics: nextSharedMetrics,
        priorities: sanitizedSharedPriorities,
    };
    const updatedTeamPayload: CollaborationSpacePrioritiesPayload = {
        metrics: nextTeamMetrics,
        priorities: nextTeamPriorities,
    };

    const summaries = summarizeSharedPrioritiesAndKpis(updatedSharedPayload);

    let resultPriorityLevel: SpacePriorityLevel = isValidPriorityLevel(spaceRow.PriorityLevel)
        ? spaceRow.PriorityLevel
        : 'Normal';
    let resultObjectiveSummary: string | null = spaceRow.ObjectiveSummary ?? summaries.objectiveSummary;
    let resultKpiTargetSummary: string | null = spaceRow.KpiTargetSummary ?? summaries.kpiTargetSummary;

    // Save Team MJ: User Settings cleanly BEFORE mutating Space.Configuration so cross-band moves or
    // legacy Team migrations never drop Team items if System user settings fail.
    let savedTeamSettingId: string | null = null;
    if (teamChanged) {
        const systemForTeamSave = teamSystemUser ?? (await requireSystemUserForTeamPriorities(provider));
        savedTeamSettingId = await saveTeamPrioritiesSetting(
            provider,
            spaceId,
            teamSetting.settingId,
            systemForTeamSave,
            updatedTeamPayload,
        );
    }

    if (shouldSaveSpace) {
        const spacesEntityInfo = typeof provider.EntityByName === 'function' ? provider.EntityByName(SPACES_ENTITY) : undefined;
        const canDirectUpdateSpace = spacesEntityInfo
            ? Boolean(spacesEntityInfo.GetUserPermisions(actingUser)?.CanUpdate)
            : true;
        const spaceSaveUser = canDirectUpdateSpace ? actingUser : privilegedUser;

        try {
            const savedSpace = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: SAVE_SPACE_PRIORITY_OPERATION_KEY,
                    source: 'ServerEngine',
                    allowedEntities: [SPACES_ENTITY],
                    userId: spaceSaveUser.ID,
                },
                async () => {
                    const spaceEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceEntity>(
                        SPACES_ENTITY,
                        spaceSaveUser,
                    );
                    const loaded = await spaceEntity.Load(spaceId);
                    if (!loaded) {
                        throw new RemoteOperationError('NOT_FOUND', `Space ${spaceId} was not found.`);
                    }
                    // Build nextConfigObj from freshly loaded spaceEntity.Configuration to preserve concurrent edits.
                    const nextConfigObj = parseConfigurationObject(spaceEntity.Configuration);
                    // CRITICAL BAND ISOLATION (B-P0-2): Space.Configuration.prioritiesOkrs stores ONLY Shared-band items.
                    nextConfigObj[PRIORITIES_OKRS_CONFIG_KEY] = payloadToJsonObject(updatedSharedPayload);
                    spaceEntity.Configuration = JSON.stringify(nextConfigObj);
                    spaceEntity.ObjectiveSummary = summaries.objectiveSummary;
                    spaceEntity.KpiTargetSummary = summaries.kpiTargetSummary;
                    if (input.PriorityLevel !== undefined) {
                        spaceEntity.PriorityLevel = input.PriorityLevel;
                    }
                    const saved = await spaceEntity.Save();
                    if (!saved) {
                        const detail =
                            spaceEntity.LatestResult?.CompleteMessage ||
                            spaceEntity.LatestResult?.Message ||
                            'Failed to save space priorities and KPIs.';
                        throw new RemoteOperationError('EXECUTION_ERROR', detail);
                    }
                    return spaceEntity;
                },
            );

            resultPriorityLevel = isValidPriorityLevel(savedSpace.PriorityLevel) ? savedSpace.PriorityLevel : 'Normal';
            resultObjectiveSummary = savedSpace.ObjectiveSummary ?? null;
            resultKpiTargetSummary = savedSpace.KpiTargetSummary ?? null;
        } catch (spaceSaveErr) {
            if (teamChanged && teamSystemUser) {
                await rollbackTeamPrioritiesSettingBestEffort(
                    provider,
                    spaceId,
                    teamSetting.settingId,
                    teamSetting.payload,
                    savedTeamSettingId,
                    teamSystemUser,
                );
            }
            throw spaceSaveErr;
        }
    }

    const resultPayload: CollaborationSpacePrioritiesPayload = canSeeTeamBand
        ? {
              metrics: [...updatedSharedPayload.metrics, ...updatedTeamPayload.metrics],
              priorities: [...updatedSharedPayload.priorities, ...updatedTeamPayload.priorities],
          }
        : (filterPrioritiesAndMetricsForViewer(updatedSharedPayload, {
              canSeeTeamBand: false,
              teamTaskIds: [...teamTaskIds],
          }) as CollaborationSpacePrioritiesPayload);

    return {
        Success: true,
        SpaceID: NormalizeUUID(spaceId),
        PriorityLevel: resultPriorityLevel,
        ObjectiveSummary: resultObjectiveSummary,
        KpiTargetSummary: resultKpiTargetSummary,
        Payload: resultPayload,
        CanSeeTeamBand: canSeeTeamBand,
    };
}

export async function invokeCollaborationPrioritiesOperation<TInput, TOutput>(
    operationKey: string,
    input: TInput,
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<TOutput> {
    LoadCollaborationPrioritiesOperations();
    const op = MJGlobal.Instance.ClassFactory.CreateInstance<BaseRemotableOperation<TInput, TOutput>>(
        BaseRemotableOperation,
        operationKey,
    );
    if (!op) {
        throw new RemoteOperationError('EXECUTION_ERROR', `Operation '${operationKey}' is not registered.`);
    }
    const result = isRemoteOperationCapableProvider(provider)
        ? await op.Execute(input, { provider, user })
        : await op.ExecuteServer(input, { provider, user, emitProgress: () => {} });
    if (!result.Success || result.Output === undefined) {
        throw new RemoteOperationError(
            result.ResultCode ?? 'EXECUTION_ERROR',
            result.ErrorMessage ?? `Operation '${operationKey}' failed.`,
        );
    }
    return result.Output;
}

@RegisterClass(BaseRemotableOperation, GET_SPACE_PRIORITIES_OPERATION_KEY)
export class GetSpacePrioritiesAndKpisOperation extends BaseRemotableOperation<
    GetSpacePrioritiesAndKpisInput,
    GetSpacePrioritiesAndKpisResult
> {
    public override readonly OperationKey = GET_SPACE_PRIORITIES_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return false;
    }

    protected override async Authorize(
        _input: GetSpacePrioritiesAndKpisInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: GetSpacePrioritiesAndKpisInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<GetSpacePrioritiesAndKpisResult> {
        return runGetSpacePrioritiesAndKpis(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, SAVE_SPACE_PRIORITY_OPERATION_KEY)
export class SaveSpacePriorityOrKpiOperation extends BaseRemotableOperation<
    SaveSpacePriorityOrKpiInput,
    SaveSpacePriorityOrKpiResult
> {
    public override readonly OperationKey = SAVE_SPACE_PRIORITY_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [SPACES_ENTITY, USER_SETTINGS_ENTITY] as const;

    protected override async Authorize(
        _input: SaveSpacePriorityOrKpiInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: SaveSpacePriorityOrKpiInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<SaveSpacePriorityOrKpiResult> {
        return runSaveSpacePriorityOrKpi(provider, user, input);
    }
}

export function LoadCollaborationPrioritiesOperations(): void {
    void GetSpacePrioritiesAndKpisOperation;
    void SaveSpacePriorityOrKpiOperation;
}
