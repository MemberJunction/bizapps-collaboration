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
import { MJGlobal, NormalizeUUID, RegisterClass, UUIDSet, UUIDsEqual } from '@memberjunction/global';
import {
    filterPrioritiesAndMetricsForViewer,
    normalizeNoticeUuid,
    normalizePinnedConversationIds,
    normalizeSpaceCustomFolders,
    normalizeSpaceKeyRoles,
    normalizeSpaceKpiMetric,
    normalizeSpacePriorityOkr,
    normalizeSpaceSubTeams,
    normalizeSpaceTaskSignOffs,
    parseSpacePrioritiesFromConfiguration,
    PRIORITIES_OKRS_CONFIG_KEY,
    type SpaceKeyRoleAssignment,
    type SpaceKpiMetric,
    type SpacePrioritiesPayload,
    type SpacePriorityOkr,
    type SpaceSubTeam,
    type SpaceTaskSignOff,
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
const SPACE_CHATS_ENTITY = 'MJ_BizApps_Collaboration: Space Chats';
const TASKS_ENTITY = 'MJ_BizApps_Tasks: Tasks';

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
    keyRoles?: SpaceKeyRoleAssignment[];
    pinnedConversationIds?: string[];
    customFolders?: string[];
    subTeams?: SpaceSubTeam[];
    taskSignOffs?: SpaceTaskSignOff[];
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
    | 'save-key-roles'
    | 'save-pinned-conversations'
    | 'save-custom-folders'
    | 'save-sub-teams'
    | 'save-task-signoff'
    | 'replace-all';

export interface SaveSpacePriorityOrKpiInput {
    SpaceID: string;
    Action: SaveSpacePriorityAction;
    Metric?: CollaborationSpaceKpiMetric;
    MetricID?: string;
    Priority?: CollaborationSpacePriorityOkr;
    PriorityID?: string;
    KeyRoles?: SpaceKeyRoleAssignment[];
    PinnedConversationIds?: string[];
    CustomFolders?: string[];
    SubTeams?: SpaceSubTeam[];
    TaskSignOff?: SpaceTaskSignOff;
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
    EntityID?: string;
    RecordID: string;
    Band?: 'Shared' | 'Team';
}

interface SimpleSpaceChatRow {
    ID: string;
    ConversationID: string | null;
    Kind: string | null;
    Status: string | null;
}

interface SimpleTaskRootRow {
    ID: string;
    RootParentID: string | null;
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
            const safe: JsonObject = {};
            for (const [key, val] of Object.entries(parsed)) {
                if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
                safe[key] = val;
            }
            return safe;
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
    if (p.status !== undefined) {
        obj.status = p.status;
    }
    if (p.outcomeKind !== undefined) {
        obj.outcomeKind = p.outcomeKind;
    }
    if (p.ownerId !== undefined) {
        obj.ownerId = p.ownerId;
    }
    if (p.base !== undefined) {
        obj.base = p.base;
    }
    if (p.done !== undefined) {
        obj.done = p.done;
    }
    if (p.checkins !== undefined) {
        obj.checkins = p.checkins.map((c) => {
            const co: JsonObject = {
                id: c.id,
                whenLabel: c.whenLabel,
                by: c.by,
                status: c.status,
                note: c.note,
            };
            if (c.value !== undefined) {
                co.value = c.value;
            }
            return co;
        });
    }
    if (p.evidenceFileIds !== undefined) {
        obj.evidenceFileIds = [...p.evidenceFileIds];
    }
    return obj;
}

function payloadToJsonObject(payload: CollaborationSpacePrioritiesPayload, version?: number): JsonObject {
    const obj: JsonObject = {
        metrics: payload.metrics.map(metricToJsonObject),
        priorities: payload.priorities.map(priorityToJsonObject),
    };
    if (payload.keyRoles !== undefined) {
        obj.keyRoles = payload.keyRoles.map((r) => {
            const roleObj: JsonObject = {
                roleId: r.roleId,
                personId: r.personId,
            };
            if (r.label !== undefined) {
                roleObj.label = r.label;
            }
            if (r.isClientRole !== undefined) {
                roleObj.isClientRole = r.isClientRole;
            }
            return roleObj;
        });
    }
    if (payload.pinnedConversationIds !== undefined) {
        obj.pinnedConversationIds = [...payload.pinnedConversationIds];
    }
    if (payload.customFolders !== undefined) {
        obj.customFolders = [...payload.customFolders];
    }
    if (payload.subTeams !== undefined) {
        obj.subTeams = payload.subTeams.map((g) => ({
            id: g.id,
            name: g.name,
            memberUserIds: [...g.memberUserIds],
        }));
    }
    if (payload.taskSignOffs !== undefined) {
        obj.taskSignOffs = payload.taskSignOffs.map((s) => {
            const so: JsonObject = {
                taskId: s.taskId,
                state: s.state,
                byName: s.byName,
                band: s.band ?? 'Shared',
            };
            if (s.byUserId !== undefined) so.byUserId = s.byUserId;
            if (s.updatedAtIso !== undefined) so.updatedAtIso = s.updatedAtIso;
            return so;
        });
    }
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
    const record = rawSection as {
        metrics?: JsonValue;
        priorities?: JsonValue;
        keyRoles?: JsonValue;
        pinnedConversationIds?: JsonValue;
        customFolders?: JsonValue;
        subTeams?: JsonValue;
        taskSignOffs?: JsonValue;
    };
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
    const keyRoles = Array.isArray(record.keyRoles)
        ? normalizeSpaceKeyRoles(record.keyRoles as Array<Partial<SpaceKeyRoleAssignment>>)
        : undefined;
    const pinnedConversationIds = Array.isArray(record.pinnedConversationIds)
        ? normalizePinnedConversationIds(record.pinnedConversationIds as string[])
        : undefined;
    const customFolders = Array.isArray(record.customFolders)
        ? normalizeSpaceCustomFolders(record.customFolders as string[])
        : undefined;
    const subTeams = Array.isArray(record.subTeams)
        ? normalizeSpaceSubTeams(record.subTeams as Array<Partial<SpaceSubTeam>>)
        : undefined;
    const rawSignOffs = Array.isArray(record.taskSignOffs)
        ? normalizeSpaceTaskSignOffs(record.taskSignOffs as Array<Partial<SpaceTaskSignOff>>)
        : undefined;
    const taskSignOffs =
        rawSignOffs !== undefined
            ? requiredBand
                ? rawSignOffs.filter((s) => (s.band ?? 'Shared') === requiredBand)
                : rawSignOffs
            : undefined;

    return {
        payload: {
            metrics,
            priorities,
            ...(keyRoles !== undefined ? { keyRoles } : {}),
            ...(pinnedConversationIds !== undefined ? { pinnedConversationIds } : {}),
            ...(customFolders !== undefined ? { customFolders } : {}),
            ...(subTeams !== undefined ? { subTeams } : {}),
            ...(taskSignOffs !== undefined ? { taskSignOffs } : {}),
        },
        hadOtherBand,
    };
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
        parsedFromJson.payload.metrics.length > 0 ||
        parsedFromJson.payload.priorities.length > 0 ||
        parsedFromJson.payload.keyRoles !== undefined ||
        parsedFromJson.payload.pinnedConversationIds !== undefined ||
        parsedFromJson.payload.customFolders !== undefined ||
        parsedFromJson.payload.subTeams !== undefined ||
        parsedFromJson.payload.taskSignOffs !== undefined
            ? parsedFromJson.payload
            : {
                  metrics: coreParsed.metrics.map((m) => ({ ...m })),
                  priorities: coreParsed.priorities.map((p) => ({
                      ...p,
                      linkedTaskIds: [...p.linkedTaskIds],
                  })),
                  ...(coreParsed.keyRoles ? { keyRoles: coreParsed.keyRoles.map((r) => ({ ...r })) } : {}),
                  ...(coreParsed.pinnedConversationIds ? { pinnedConversationIds: [...coreParsed.pinnedConversationIds] } : {}),
                  ...(coreParsed.customFolders ? { customFolders: [...coreParsed.customFolders] } : {}),
                  ...(coreParsed.subTeams ? { subTeams: coreParsed.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) } : {}),
                  ...(coreParsed.taskSignOffs ? { taskSignOffs: coreParsed.taskSignOffs.map((s) => ({ ...s })) } : {}),
              };

    const sharedSignOffs = sourcePayload.taskSignOffs?.filter((s) => (s.band ?? 'Shared') === 'Shared');
    const legacyTeamSignOffs = sourcePayload.taskSignOffs?.filter((s) => s.band === 'Team');

    const sharedPayload: CollaborationSpacePrioritiesPayload = {
        metrics: sourcePayload.metrics.filter((m) => m.band === 'Shared'),
        priorities: sourcePayload.priorities.filter((p) => p.band === 'Shared'),
        ...(sourcePayload.keyRoles !== undefined ? { keyRoles: sourcePayload.keyRoles.map((r) => ({ ...r })) } : {}),
        ...(sourcePayload.pinnedConversationIds !== undefined ? { pinnedConversationIds: [...sourcePayload.pinnedConversationIds] } : {}),
        ...(sourcePayload.customFolders !== undefined ? { customFolders: [...sourcePayload.customFolders] } : {}),
        ...(sharedSignOffs && sharedSignOffs.length > 0 ? { taskSignOffs: sharedSignOffs.map((s) => ({ ...s })) } : {}),
    };
    const legacyTeamPayload: CollaborationSpacePrioritiesPayload = {
        metrics: sourcePayload.metrics.filter((m) => m.band === 'Team'),
        priorities: sourcePayload.priorities.filter((p) => p.band === 'Team'),
        ...(sourcePayload.subTeams && sourcePayload.subTeams.length > 0
            ? { subTeams: sourcePayload.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) }
            : {}),
        ...(legacyTeamSignOffs && legacyTeamSignOffs.length > 0 ? { taskSignOffs: legacyTeamSignOffs.map((s) => ({ ...s })) } : {}),
    };
    const hadLegacyTeamItems =
        legacyTeamPayload.metrics.length > 0 ||
        legacyTeamPayload.priorities.length > 0 ||
        (legacyTeamPayload.subTeams?.length ?? 0) > 0 ||
        (legacyTeamPayload.taskSignOffs?.length ?? 0) > 0;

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
    const subTeams = teamPayload.subTeams ? teamPayload.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) : [];
    const subTeamIds = new Set(subTeams.map((g) => g.id.toLowerCase()));
    for (const g of legacyTeamPayload.subTeams ?? []) {
        if (!subTeamIds.has(g.id.toLowerCase())) {
            subTeamIds.add(g.id.toLowerCase());
            subTeams.push({ ...g, memberUserIds: [...g.memberUserIds] });
            migratedAny = true;
        }
    }
    const taskSignOffs = teamPayload.taskSignOffs ? teamPayload.taskSignOffs.map((s) => ({ ...s })) : [];
    const signOffIds = new Set(taskSignOffs.map((s) => s.taskId.toLowerCase()));
    for (const s of legacyTeamPayload.taskSignOffs ?? []) {
        if (!signOffIds.has(s.taskId.toLowerCase())) {
            signOffIds.add(s.taskId.toLowerCase());
            taskSignOffs.push({ ...s });
            migratedAny = true;
        }
    }
    return {
        merged: {
            metrics,
            priorities,
            ...(teamPayload.subTeams !== undefined || subTeams.length > 0 ? { subTeams } : {}),
            ...(teamPayload.taskSignOffs !== undefined || taskSignOffs.length > 0 ? { taskSignOffs } : {}),
        },
        migratedAny,
    };
}

function stripTeamTaskIdsFromSharedPriorities(
    priorities: readonly CollaborationSpacePriorityOkr[],
    teamTaskIds: UUIDSet,
): CollaborationSpacePriorityOkr[] {
    const isTeamId = (rawId: string): boolean => {
        const extracted = extractRecordUuid(rawId);
        if (extracted && teamTaskIds.Has(extracted)) {
            return true;
        }
        return teamTaskIds.Has(rawId);
    };
    return priorities.map((p) => ({
        ...p,
        linkedTaskIds: teamTaskIds.Size === 0 ? [...p.linkedTaskIds] : p.linkedTaskIds.filter((rawId) => !isTeamId(rawId)),
        ...(p.checkins ? { checkins: p.checkins.map((c) => ({ ...c })) } : {}),
        ...(p.evidenceFileIds
            ? {
                  evidenceFileIds:
                      teamTaskIds.Size === 0
                          ? [...p.evidenceFileIds]
                          : p.evidenceFileIds.filter((rawId) => !isTeamId(rawId)),
              }
            : {}),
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
            const teamSignOffs = teamPayload.taskSignOffs?.filter((s) => (s.band ?? 'Shared') === 'Team');
            entity.Value = JSON.stringify(
                payloadToJsonObject(
                    {
                        metrics: teamPayload.metrics.filter((m) => m.band === 'Team'),
                        priorities: teamPayload.priorities.filter((p) => p.band === 'Team'),
                        ...(teamPayload.subTeams !== undefined ? { subTeams: teamPayload.subTeams } : {}),
                        ...(teamSignOffs && teamSignOffs.length > 0 ? { taskSignOffs: teamSignOffs } : {}),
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

async function validatePinnedConversationsForSpace(
    rv: RunView,
    spaceId: string,
    rawIds: readonly string[],
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<string[]> {
    for (const rawId of rawIds) {
        if (typeof rawId !== 'string' || !normalizeNoticeUuid(rawId)) {
            throw new RemoteOperationError('VALIDATION_ERROR', 'PinnedConversationIds entries must be valid UUIDs.');
        }
    }
    const normalizedPinned = normalizePinnedConversationIds(rawIds) ?? [];
    if (normalizedPinned.length === 0) {
        return normalizedPinned;
    }
    const chatsRes = await readEverySimpleRow<SimpleSpaceChatRow>(
        rv,
        {
            EntityName: SPACE_CHATS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('SpaceID', spaceId, dialect),
            Fields: ['ID', 'ConversationID', 'Kind', 'Status'],
        },
        privilegedUser,
    );
    if (!chatsRes.ok) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to verify conversations for space ${spaceId}: ${chatsRes.error}`,
        );
    }
    const allowedIds = new UUIDSet();
    for (const chat of chatsRes.rows) {
        if (chat.Status !== 'Active') continue;
        if (chat.Kind !== 'General' && chat.Kind !== 'Topic') continue;
        const convId = normalizeNoticeUuid(chat.ConversationID);
        if (convId) allowedIds.Add(convId);
        const chatId = normalizeNoticeUuid(chat.ID);
        if (chatId) allowedIds.Add(chatId);
    }
    for (const pinnedId of normalizedPinned) {
        if (!allowedIds.Has(pinnedId)) {
            throw new RemoteOperationError(
                'VALIDATION_ERROR',
                `Pinned conversation '${pinnedId}' is not an active General or Topic conversation in this space.`,
            );
        }
    }
    return normalizedPinned;
}

async function resolveSpaceTaskFilingBand(
    provider: IMetadataProvider,
    rv: RunView,
    spaceId: string,
    rawTaskId: string,
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<'Shared' | 'Team' | null> {
    const taskUuid = extractRecordUuid(rawTaskId);
    if (!taskUuid) {
        return null;
    }
    const tasksEntityId =
        typeof provider.EntityByName === 'function' ? normalizeNoticeUuid(provider.EntityByName(TASKS_ENTITY)?.ID) : null;
    const itemsRes = await readEverySimpleRow<SimpleTeamItemRow>(
        rv,
        {
            EntityName: SPACE_ITEMS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('SpaceID', spaceId, dialect),
            Fields: ['ID', 'EntityID', 'RecordID', 'Band'],
        },
        privilegedUser,
    );
    if (!itemsRes.ok) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to verify task membership for space ${spaceId}: ${itemsRes.error}`,
        );
    }
    const itemMatchBand = (targetUuid: string): 'Shared' | 'Team' | null => {
        for (const row of itemsRes.rows) {
            if (tasksEntityId && row.EntityID && !UUIDsEqual(row.EntityID, tasksEntityId)) {
                continue;
            }
            const recordUuid = extractRecordUuid(row.RecordID);
            if ((recordUuid && UUIDsEqual(recordUuid, targetUuid)) || UUIDsEqual(row.ID, targetUuid)) {
                return row.Band === 'Team' ? 'Team' : 'Shared';
            }
        }
        return null;
    };
    const directBand = itemMatchBand(taskUuid);
    if (directBand) {
        return directBand;
    }
    if (tasksEntityId) {
        const taskRes = await rv.RunView<SimpleTaskRootRow>(
            {
                EntityName: TASKS_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('ID', taskUuid, dialect),
                Fields: ['ID', 'RootParentID'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            privilegedUser,
        );
        if (!taskRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to verify task parent for space ${spaceId}: ${taskRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const rootUuid = normalizeNoticeUuid(taskRes.Results?.[0]?.RootParentID);
        if (rootUuid) {
            return itemMatchBand(rootUuid);
        }
    }
    return null;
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
        const rowId = normalizeNoticeUuid(row.ID);
        if (rowId) {
            teamTaskIds.Add(rowId);
        }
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
    const combinedSignOffs = [
        ...(sharedPayload.taskSignOffs ?? []),
        ...(effectiveTeamPayload.taskSignOffs ?? []),
    ];
    const mergedPayload: CollaborationSpacePrioritiesPayload = {
        metrics: [...sharedPayload.metrics, ...effectiveTeamPayload.metrics],
        priorities: [...sharedPayload.priorities, ...effectiveTeamPayload.priorities],
        ...(sharedPayload.keyRoles !== undefined ? { keyRoles: sharedPayload.keyRoles.map((r) => ({ ...r })) } : {}),
        ...(sharedPayload.pinnedConversationIds !== undefined
            ? { pinnedConversationIds: [...sharedPayload.pinnedConversationIds] }
            : {}),
        ...(sharedPayload.customFolders !== undefined ? { customFolders: [...sharedPayload.customFolders] } : {}),
        ...(effectiveTeamPayload.subTeams !== undefined
            ? { subTeams: effectiveTeamPayload.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) }
            : {}),
        ...(combinedSignOffs.length > 0 ? { taskSignOffs: combinedSignOffs.map((s) => ({ ...s })) } : {}),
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
    let nextKeyRoles: SpaceKeyRoleAssignment[] | undefined = currentShared.keyRoles
        ? currentShared.keyRoles.map((r) => ({ ...r }))
        : undefined;
    let nextPinnedConversationIds: string[] | undefined = currentShared.pinnedConversationIds
        ? [...currentShared.pinnedConversationIds]
        : undefined;
    let nextCustomFolders: string[] | undefined = currentShared.customFolders
        ? [...currentShared.customFolders]
        : undefined;
    const nextSharedSignOffs: SpaceTaskSignOff[] = currentShared.taskSignOffs
        ? currentShared.taskSignOffs.map((s) => ({ ...s }))
        : [];

    const initialTeamMerge = hadLegacyTeamItems
        ? mergeTeamPayloadWithLegacy(teamSetting.payload, legacyTeamPayload)
        : {
              merged: {
                  metrics: teamSetting.payload.metrics.map((m) => ({ ...m })),
                  priorities: teamSetting.payload.priorities.map((p) => ({
                      ...p,
                      linkedTaskIds: [...p.linkedTaskIds],
                  })),
                  ...(teamSetting.payload.subTeams !== undefined
                      ? { subTeams: teamSetting.payload.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) }
                      : {}),
                  ...(teamSetting.payload.taskSignOffs !== undefined
                      ? { taskSignOffs: teamSetting.payload.taskSignOffs.map((s) => ({ ...s })) }
                      : {}),
              },
              migratedAny: false,
          };
    const nextTeamMetrics = initialTeamMerge.merged.metrics;
    const nextTeamPriorities = initialTeamMerge.merged.priorities;
    let nextSubTeams: SpaceSubTeam[] | undefined = initialTeamMerge.merged.subTeams;
    const nextTeamSignOffs: SpaceTaskSignOff[] = initialTeamMerge.merged.taskSignOffs
        ? initialTeamMerge.merged.taskSignOffs.map((s) => ({ ...s }))
        : [];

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
        case 'save-key-roles': {
            if (!canWriteShared) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Updating key contact roles requires Space Owner, Admin, or CanPromoteBand permission.',
                );
            }
            if (!Array.isArray(input.KeyRoles)) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'KeyRoles array is required for save-key-roles.');
            }
            nextKeyRoles = normalizeSpaceKeyRoles(input.KeyRoles) ?? [];
            sharedChanged = true;
            break;
        }
        case 'save-pinned-conversations': {
            if (!canWriteTeam) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Pinning conversations for everyone requires staff contributor permission.',
                );
            }
            if (!Array.isArray(input.PinnedConversationIds)) {
                throw new RemoteOperationError(
                    'VALIDATION_ERROR',
                    'PinnedConversationIds array is required for save-pinned-conversations.',
                );
            }
            nextPinnedConversationIds = await validatePinnedConversationsForSpace(
                rv,
                spaceId,
                input.PinnedConversationIds,
                privilegedUser,
                dialect,
            );
            sharedChanged = true;
            break;
        }
        case 'save-custom-folders': {
            if (!access.canContribute && !isSpaceManager) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Managing folders requires contributor permission in this space.',
                );
            }
            if (!Array.isArray(input.CustomFolders)) {
                throw new RemoteOperationError(
                    'VALIDATION_ERROR',
                    'CustomFolders array is required for save-custom-folders.',
                );
            }
            nextCustomFolders = normalizeSpaceCustomFolders(input.CustomFolders) ?? [];
            sharedChanged = true;
            break;
        }
        case 'save-sub-teams': {
            if (!canWriteTeam) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Managing sub-teams requires staff contributor permission.',
                );
            }
            if (!Array.isArray(input.SubTeams)) {
                throw new RemoteOperationError('VALIDATION_ERROR', 'SubTeams array is required for save-sub-teams.');
            }
            nextSubTeams = normalizeSpaceSubTeams(input.SubTeams) ?? [];
            teamChanged = true;
            break;
        }
        case 'save-task-signoff': {
            if (!access.canContribute && !isSpaceManager) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Updating deliverable sign-off requires contributor permission in this space.',
                );
            }
            const rawTaskId = typeof input.TaskSignOff?.taskId === 'string' ? input.TaskSignOff.taskId.trim() : '';
            if (!input.TaskSignOff || !extractRecordUuid(rawTaskId)) {
                throw new RemoteOperationError(
                    'VALIDATION_ERROR',
                    'TaskSignOff with a valid taskId UUID is required for save-task-signoff.',
                );
            }
            const filingBand = await resolveSpaceTaskFilingBand(
                provider,
                rv,
                spaceId,
                rawTaskId,
                privilegedUser,
                dialect,
            );
            if (!filingBand) {
                throw new RemoteOperationError(
                    'VALIDATION_ERROR',
                    'TaskSignOff taskId must reference a task filed in this space.',
                );
            }
            const serverByName = (actingUser.FirstLast || actingUser.Name || '').trim() || 'User';
            const normalizedList = normalizeSpaceTaskSignOffs([
                {
                    ...input.TaskSignOff,
                    byUserId: auth.userId,
                    byName: serverByName,
                },
            ]);
            const signOff = normalizedList?.[0];
            if (!signOff) {
                throw new RemoteOperationError(
                    'VALIDATION_ERROR',
                    'TaskSignOff with valid taskId is required for save-task-signoff.',
                );
            }
            if (filingBand === 'Team' && signOff.band !== 'Team') {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Team-band deliverable sign-offs cannot be stored in the Shared band.',
                );
            }
            const key = signOff.taskId.toLowerCase();
            if (signOff.band === 'Team') {
                if (!canWriteTeam) {
                    throw new RemoteOperationError('FORBIDDEN', 'Shared-band callers cannot update Team-band sign-offs.');
                }
                const existingIdx = nextTeamSignOffs.findIndex((s) => s.taskId.toLowerCase() === key);
                if (existingIdx >= 0) nextTeamSignOffs[existingIdx] = signOff;
                else nextTeamSignOffs.push(signOff);
                const sharedIdx = nextSharedSignOffs.findIndex((s) => s.taskId.toLowerCase() === key);
                if (sharedIdx >= 0) {
                    nextSharedSignOffs.splice(sharedIdx, 1);
                    sharedChanged = true;
                }
                teamChanged = true;
            } else {
                const existingIdx = nextSharedSignOffs.findIndex((s) => s.taskId.toLowerCase() === key);
                if (existingIdx >= 0) nextSharedSignOffs[existingIdx] = signOff;
                else nextSharedSignOffs.push(signOff);
                if (canWriteTeam) {
                    const teamIdx = nextTeamSignOffs.findIndex((s) => s.taskId.toLowerCase() === key);
                    if (teamIdx >= 0) {
                        nextTeamSignOffs.splice(teamIdx, 1);
                        teamChanged = true;
                    }
                }
                sharedChanged = true;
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

            const incomingKeyRoles =
                input.Payload.keyRoles !== undefined
                    ? normalizeSpaceKeyRoles(input.Payload.keyRoles) ?? []
                    : currentShared.keyRoles;
            const incomingPinnedConversationIds =
                input.Payload.pinnedConversationIds !== undefined
                    ? normalizePinnedConversationIds(input.Payload.pinnedConversationIds) ?? []
                    : currentShared.pinnedConversationIds;
            const incomingCustomFolders =
                input.Payload.customFolders !== undefined
                    ? normalizeSpaceCustomFolders(input.Payload.customFolders) ?? []
                    : currentShared.customFolders;
            const incomingAllSignOffs =
                input.Payload.taskSignOffs !== undefined
                    ? normalizeSpaceTaskSignOffs(input.Payload.taskSignOffs) ?? []
                    : undefined;
            const incomingSharedSignOffs =
                incomingAllSignOffs !== undefined
                    ? incomingAllSignOffs.filter((s) => (s.band ?? 'Shared') === 'Shared')
                    : currentShared.taskSignOffs;
            const incomingTeamSignOffs =
                incomingAllSignOffs !== undefined
                    ? incomingAllSignOffs.filter((s) => s.band === 'Team')
                    : undefined;
            if (incomingAllSignOffs !== undefined) {
                const normalizeSignOffKey = (list: readonly SpaceTaskSignOff[] | undefined): string =>
                    JSON.stringify(
                        [...(list ?? [])]
                            .map((s) => ({
                                taskId: s.taskId.toLowerCase(),
                                state: s.state,
                                byUserId: s.byUserId?.toLowerCase() ?? null,
                                byName: s.byName,
                                band: s.band ?? 'Shared',
                                updatedAtIso: s.updatedAtIso ?? null,
                            }))
                            .sort((a, b) => a.taskId.localeCompare(b.taskId) || a.band.localeCompare(b.band)),
                    );
                const sharedSignOffsChanged =
                    normalizeSignOffKey(incomingSharedSignOffs) !== normalizeSignOffKey(currentShared.taskSignOffs);
                const teamSignOffsChanged =
                    canSeeTeamBand
                        ? normalizeSignOffKey(incomingTeamSignOffs) !== normalizeSignOffKey(nextTeamSignOffs)
                        : (incomingTeamSignOffs?.length ?? 0) > 0;
                if (sharedSignOffsChanged || teamSignOffsChanged) {
                    throw new RemoteOperationError(
                        'FORBIDDEN',
                        'Deliverable sign-offs must be updated via save-task-signoff so task membership and signer identity are verified server-side.',
                    );
                }
            }
            const incomingSubTeams =
                input.Payload.subTeams !== undefined
                    ? normalizeSpaceSubTeams(input.Payload.subTeams) ?? []
                    : undefined;

            const incomingSharedPayload: CollaborationSpacePrioritiesPayload = {
                metrics: incomingMetrics.filter((m) => m.band === 'Shared'),
                priorities: incomingPriorities.filter((p) => p.band === 'Shared'),
                ...(incomingKeyRoles !== undefined ? { keyRoles: incomingKeyRoles } : {}),
                ...(incomingPinnedConversationIds !== undefined
                    ? { pinnedConversationIds: incomingPinnedConversationIds }
                    : {}),
                ...(incomingCustomFolders !== undefined ? { customFolders: incomingCustomFolders } : {}),
                ...(incomingSharedSignOffs && incomingSharedSignOffs.length > 0
                    ? { taskSignOffs: incomingSharedSignOffs }
                    : {}),
            };
            const incomingTeamPayload: CollaborationSpacePrioritiesPayload = {
                metrics: incomingMetrics.filter((m) => m.band === 'Team'),
                priorities: incomingPriorities.filter((p) => p.band === 'Team'),
                ...(incomingSubTeams !== undefined ? { subTeams: incomingSubTeams } : {}),
                ...(incomingTeamSignOffs && incomingTeamSignOffs.length > 0
                    ? { taskSignOffs: incomingTeamSignOffs }
                    : {}),
            };

            if (
                !canWriteTeam &&
                (incomingTeamPayload.metrics.length > 0 ||
                    incomingTeamPayload.priorities.length > 0 ||
                    (incomingTeamPayload.subTeams?.length ?? 0) > 0 ||
                    (incomingTeamPayload.taskSignOffs?.length ?? 0) > 0)
            ) {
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
                if (input.Payload.keyRoles !== undefined) {
                    nextKeyRoles = incomingKeyRoles;
                }
                if (input.Payload.pinnedConversationIds !== undefined) {
                    const changedPinned =
                        JSON.stringify(incomingPinnedConversationIds ?? []) !==
                        JSON.stringify(currentShared.pinnedConversationIds ?? []);
                    if (changedPinned) {
                        if (!canWriteTeam) {
                            throw new RemoteOperationError(
                                'FORBIDDEN',
                                'Pinning conversations for everyone requires staff contributor permission.',
                            );
                        }
                        nextPinnedConversationIds = await validatePinnedConversationsForSpace(
                            rv,
                            spaceId,
                            input.Payload.pinnedConversationIds,
                            privilegedUser,
                            dialect,
                        );
                    } else {
                        nextPinnedConversationIds = incomingPinnedConversationIds;
                    }
                }
                if (input.Payload.customFolders !== undefined) {
                    nextCustomFolders = incomingCustomFolders;
                }
                sharedChanged = true;
            }
            if (canWriteTeam) {
                nextTeamMetrics.splice(0, nextTeamMetrics.length, ...incomingTeamPayload.metrics);
                nextTeamPriorities.splice(0, nextTeamPriorities.length, ...incomingTeamPayload.priorities);
                if (incomingSubTeams !== undefined) {
                    nextSubTeams = incomingSubTeams;
                }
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
    const sanitizedSharedSignOffs = shouldSaveSpace
        ? nextSharedSignOffs.filter((s) => {
              const extracted = extractRecordUuid(s.taskId);
              return !(extracted && teamTaskIds.Has(extracted)) && !teamTaskIds.Has(s.taskId);
          })
        : nextSharedSignOffs;
    const updatedSharedPayload: CollaborationSpacePrioritiesPayload = {
        metrics: nextSharedMetrics,
        priorities: sanitizedSharedPriorities,
        ...(nextKeyRoles !== undefined ? { keyRoles: nextKeyRoles } : {}),
        ...(nextPinnedConversationIds !== undefined ? { pinnedConversationIds: nextPinnedConversationIds } : {}),
        ...(nextCustomFolders !== undefined ? { customFolders: nextCustomFolders } : {}),
        ...(sanitizedSharedSignOffs.length > 0 ? { taskSignOffs: sanitizedSharedSignOffs } : {}),
    };
    const updatedTeamPayload: CollaborationSpacePrioritiesPayload = {
        metrics: nextTeamMetrics,
        priorities: nextTeamPriorities,
        ...(nextSubTeams !== undefined ? { subTeams: nextSubTeams } : {}),
        ...(nextTeamSignOffs.length > 0 ? { taskSignOffs: nextTeamSignOffs } : {}),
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

    const combinedResultSignOffs = [
        ...(updatedSharedPayload.taskSignOffs ?? []),
        ...(updatedTeamPayload.taskSignOffs ?? []),
    ];
    const resultPayload: CollaborationSpacePrioritiesPayload = canSeeTeamBand
        ? {
              metrics: [...updatedSharedPayload.metrics, ...updatedTeamPayload.metrics],
              priorities: [...updatedSharedPayload.priorities, ...updatedTeamPayload.priorities],
              ...(updatedSharedPayload.keyRoles !== undefined
                  ? { keyRoles: updatedSharedPayload.keyRoles.map((r) => ({ ...r })) }
                  : {}),
              ...(updatedSharedPayload.pinnedConversationIds !== undefined
                  ? { pinnedConversationIds: [...updatedSharedPayload.pinnedConversationIds] }
                  : {}),
              ...(updatedSharedPayload.customFolders !== undefined
                  ? { customFolders: [...updatedSharedPayload.customFolders] }
                  : {}),
              ...(updatedTeamPayload.subTeams !== undefined
                  ? { subTeams: updatedTeamPayload.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) }
                  : {}),
              ...(combinedResultSignOffs.length > 0
                  ? { taskSignOffs: combinedResultSignOffs.map((s) => ({ ...s })) }
                  : {}),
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
