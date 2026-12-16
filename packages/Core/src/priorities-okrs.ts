/**
 * Pure Priorities, OKRs & KPI Scorecard domain calculations and viewer-band filtering.
 *
 * Zero MemberJunction or database imports so progress percentages, score tones,
 * task rollups, and Team-band stripping run identically across browser, server, and `node:test`.
 */

import { normalizeNoticeUuid } from './space-notices.ts';

export const PRIORITIES_OKRS_CONFIG_KEY = 'prioritiesOkrs';

export type SpaceScoreTone = 'ok' | 'warn' | 'danger';
export type SpacePriorityBand = 'Shared' | 'Team';
export type SpacePriorityRollupMode = 'tasks' | 'metric';
export type SpaceOutcomeStatus = 'Not started' | 'On track' | 'At risk' | 'Achieved';
export type SpaceOutcomeKind = 'metric' | 'tasks' | 'milestone';

export interface SpaceOutcomeCheckin {
    id: string;
    whenLabel: string;
    by: string;
    value?: number | null;
    status: SpaceOutcomeStatus;
    note: string;
}

export interface SpaceKeyRoleAssignment {
    roleId: string;
    personId: string | null;
    /** Custom or configured display label for this key contact's role (e.g. "Launch Lead", "Client POC"). */
    label?: string | null;
    /** Optional audience hint: true when the contact is from an outside organization. */
    isClientRole?: boolean;
}

export interface SpaceSubTeam {
    id: string;
    name: string;
    memberUserIds: string[];
}

export type SpaceTaskSignOffState = 'requested' | 'approved' | 'changes';

export interface SpaceTaskSignOff {
    taskId: string;
    state: SpaceTaskSignOffState;
    byUserId?: string | null;
    byName: string;
    band?: SpacePriorityBand;
    updatedAtIso?: string;
}

export interface SpaceKpiMetric {
    id: string;
    title: string;
    group: string;
    current: number;
    target: number;
    prefix: string;
    suffix: string;
    band: SpacePriorityBand;
    updatedAtIso: string;
    description?: string;
    ownerName?: string;
    dueDate?: string;
    metricPrefix?: string;
}

export type SpacePriorityMetric = SpaceKpiMetric;

export interface SpacePriorityOkr {
    id: string;
    title: string;
    group: string;
    band: SpacePriorityBand;
    rollupMode: SpacePriorityRollupMode;
    current: number;
    target: number;
    unit: string;
    linkedTaskIds: string[];
    description?: string;
    ownerName?: string;
    dueDate?: string;
    metricPrefix?: string;
    status?: SpaceOutcomeStatus;
    outcomeKind?: SpaceOutcomeKind;
    ownerId?: string | null;
    base?: number;
    done?: boolean;
    checkins?: SpaceOutcomeCheckin[];
    evidenceFileIds?: string[];
}

export interface SpacePrioritiesPayload {
    metrics: SpaceKpiMetric[];
    priorities: SpacePriorityOkr[];
    keyRoles?: SpaceKeyRoleAssignment[];
    pinnedConversationIds?: string[];
    customFolders?: string[];
    subTeams?: SpaceSubTeam[];
    taskSignOffs?: SpaceTaskSignOff[];
}

export interface LinkedTaskProgressSnapshot {
    id: string;
    completed: boolean;
    band?: SpacePriorityBand;
}

export interface FilterPrioritiesForViewerOptions {
    canSeeTeamBand: boolean;
    teamTaskIds?: ReadonlySet<string> | ReadonlyArray<string>;
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
interface JsonObject {
    [key: string]: JsonValue | undefined;
}

const OK_THRESHOLD_PERCENT = 70;
const WARN_THRESHOLD_PERCENT = 40;
const MAX_SUMMARY_LENGTH = 500;

function normalizeTaskId(raw: string | null | undefined): string | null {
    if (typeof raw !== 'string') {
        return null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }
    return normalizeNoticeUuid(trimmed) ?? trimmed.toLowerCase();
}

function normalizeBand(value: string | null | undefined): SpacePriorityBand {
    return value === 'Team' ? 'Team' : 'Shared';
}

function normalizeRollupMode(value: string | null | undefined): SpacePriorityRollupMode {
    return value === 'tasks' ? 'tasks' : 'metric';
}

function normalizeFiniteNumber(value: number | null | undefined, fallback: number = 0): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function createEmptySpacePrioritiesPayload(): SpacePrioritiesPayload {
    return {
        metrics: [],
        priorities: [],
    };
}

/**
 * Computes bounded integer progress percentage `[0, 100]` from `current / target`.
 * Returns `0` when inputs are non-finite or `target <= 0`.
 */
export function computePercentProgress(current: number, target: number): number {
    if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) {
        return 0;
    }
    const raw = (current / target) * 100;
    const clamped = Math.min(100, Math.max(0, raw));
    return Math.round(clamped);
}

/**
 * Classifies a percentage progress score into a semantic UI tone:
 * - `'ok'`: `>= 70%`
 * - `'warn'`: `40%`–`69%`
 * - `'danger'`: `< 40%` (or non-finite)
 */
export function classifyScoreTone(percent: number): SpaceScoreTone {
    if (!Number.isFinite(percent)) {
        return 'danger';
    }
    if (percent >= OK_THRESHOLD_PERCENT) {
        return 'ok';
    }
    if (percent >= WARN_THRESHOLD_PERCENT) {
        return 'warn';
    }
    return 'danger';
}

/**
 * Computes priority rollup progress from either linked task completion ratio (`rollupMode: 'tasks'`)
 * or direct numeric progress (`rollupMode: 'metric'`).
 */
export function computePriorityRollupPercent(
    priority: Pick<SpacePriorityOkr, 'rollupMode' | 'current' | 'target' | 'linkedTaskIds'>,
    tasks?: ReadonlyArray<LinkedTaskProgressSnapshot>,
): number {
    if (priority.rollupMode === 'metric') {
        return computePercentProgress(priority.current, priority.target);
    }

    const linkedSet = new Set<string>();
    for (const rawId of priority.linkedTaskIds ?? []) {
        const clean = normalizeTaskId(rawId);
        if (clean) {
            linkedSet.add(clean);
        }
    }
    if (linkedSet.size === 0 || !tasks || tasks.length === 0) {
        return 0;
    }

    let matchedCount = 0;
    let completedCount = 0;
    const counted = new Set<string>();
    for (const task of tasks) {
        const clean = normalizeTaskId(task.id);
        if (!clean || !linkedSet.has(clean) || counted.has(clean)) {
            continue;
        }
        counted.add(clean);
        matchedCount += 1;
        if (task.completed) {
            completedCount += 1;
        }
    }

    if (matchedCount === 0) {
        return 0;
    }
    return computePercentProgress(completedCount, matchedCount);
}

function normalizeOptionalString(value: string | null | undefined): string | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeSpaceKpiMetric(input: Partial<SpaceKpiMetric>): SpaceKpiMetric | null {
    const id = typeof input.id === 'string' ? input.id.trim() : '';
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!id || !title) {
        return null;
    }
    const updatedAtIso =
        typeof input.updatedAtIso === 'string' && Number.isFinite(Date.parse(input.updatedAtIso))
            ? new Date(Date.parse(input.updatedAtIso)).toISOString()
            : new Date(0).toISOString();
    const metricPrefix = normalizeOptionalString(input.metricPrefix);
    const prefix =
        typeof input.prefix === 'string' && input.prefix.length > 0
            ? input.prefix
            : metricPrefix ?? '';

    const normalized: SpaceKpiMetric = {
        id,
        title,
        group: typeof input.group === 'string' ? input.group.trim() : '',
        current: normalizeFiniteNumber(input.current, 0),
        target: normalizeFiniteNumber(input.target, 0),
        prefix,
        suffix: typeof input.suffix === 'string' ? input.suffix : '',
        band: normalizeBand(input.band),
        updatedAtIso,
    };
    const description = normalizeOptionalString(input.description);
    if (description !== undefined) {
        normalized.description = description;
    }
    const ownerName = normalizeOptionalString(input.ownerName);
    if (ownerName !== undefined) {
        normalized.ownerName = ownerName;
    }
    const dueDate = normalizeOptionalString(input.dueDate);
    if (dueDate !== undefined) {
        normalized.dueDate = dueDate;
    }
    if (metricPrefix !== undefined) {
        normalized.metricPrefix = metricPrefix;
    }
    return normalized;
}

function normalizeOutcomeStatus(value: string | null | undefined): SpaceOutcomeStatus | undefined {
    if (value === 'Not started' || value === 'On track' || value === 'At risk' || value === 'Achieved') {
        return value;
    }
    return undefined;
}

function normalizeOutcomeKind(value: string | null | undefined): SpaceOutcomeKind | undefined {
    if (value === 'metric' || value === 'tasks' || value === 'milestone') {
        return value;
    }
    return undefined;
}

const MAX_OUTCOME_CHECKINS = 100; // Bound per-outcome check-in history stored in Space.Configuration JSON
const MAX_OUTCOME_EVIDENCE_FILES = 50; // Bound per-outcome linked evidence file IDs stored in Space.Configuration JSON
const MAX_KEY_ROLE_ASSIGNMENTS = 32; // Bound per-space key engagement contact role slots
const MAX_CHECKIN_NOTE_LENGTH = 2000; // Prevent oversized single check-in notes in JSON config
const MAX_SHORT_LABEL_LENGTH = 200; // Bound short labels (whenLabel, by, roleId, ownerId)

export function normalizeSpaceOutcomeCheckins(
    raw: ReadonlyArray<Partial<SpaceOutcomeCheckin>> | null | undefined,
): SpaceOutcomeCheckin[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const out: SpaceOutcomeCheckin[] = [];
    const seenIds = new Set<string>();
    for (const item of raw) {
        if (out.length >= MAX_OUTCOME_CHECKINS) break;
        if (!item || typeof item !== 'object') continue;
        const id = typeof item.id === 'string' ? item.id.trim().slice(0, MAX_SHORT_LABEL_LENGTH) : '';
        const whenLabel = typeof item.whenLabel === 'string' ? item.whenLabel.trim().slice(0, MAX_SHORT_LABEL_LENGTH) : '';
        const by = typeof item.by === 'string' ? item.by.trim().slice(0, MAX_SHORT_LABEL_LENGTH) : '';
        const status = normalizeOutcomeStatus(item.status) ?? 'On track';
        const note = typeof item.note === 'string' ? item.note.trim().slice(0, MAX_CHECKIN_NOTE_LENGTH) : '';
        if (!id && !note) continue;
        const effectiveId = id || `ci-${out.length + 1}`;
        const idKey = effectiveId.toLowerCase();
        if (seenIds.has(idKey)) continue;
        seenIds.add(idKey);
        const entry: SpaceOutcomeCheckin = {
            id: effectiveId,
            whenLabel: whenLabel || 'Today',
            by: by || 'Team member',
            status,
            note,
        };
        if (typeof item.value === 'number' && Number.isFinite(item.value)) {
            entry.value = item.value;
        } else if (item.value === null) {
            entry.value = null;
        }
        out.push(entry);
    }
    return out;
}

export function normalizeSpaceKeyRoles(
    raw: ReadonlyArray<Partial<SpaceKeyRoleAssignment>> | null | undefined,
): SpaceKeyRoleAssignment[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const out: SpaceKeyRoleAssignment[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
        if (out.length >= MAX_KEY_ROLE_ASSIGNMENTS) break;
        if (!item || typeof item !== 'object') continue;
        const roleId = typeof item.roleId === 'string' ? item.roleId.trim().toLowerCase().slice(0, MAX_SHORT_LABEL_LENGTH) : '';
        if (!roleId || seen.has(roleId)) continue;
        seen.add(roleId);
        const personId = typeof item.personId === 'string' && item.personId.trim().length > 0
            ? item.personId.trim().slice(0, MAX_SHORT_LABEL_LENGTH)
            : null;
        const label = typeof item.label === 'string' && item.label.trim().length > 0
            ? item.label.trim().slice(0, MAX_SHORT_LABEL_LENGTH)
            : undefined;
        const isClientRole = typeof item.isClientRole === 'boolean' ? item.isClientRole : undefined;
        out.push({
            roleId,
            personId,
            ...(label !== undefined ? { label } : {}),
            ...(isClientRole !== undefined ? { isClientRole } : {}),
        });
    }
    return out;
}

const MAX_PINNED_CONVERSATIONS = 50;
const MAX_CUSTOM_FOLDERS = 100;
const MAX_SUB_TEAMS = 50;
const MAX_SUB_TEAM_MEMBERS = 200;
const MAX_TASK_SIGNOFFS = 500;
const MAX_FOLDER_NAME_LENGTH = 100;
const MAX_SUB_TEAM_NAME_LENGTH = 60;

export function normalizePinnedConversationIds(
    raw: ReadonlyArray<string> | null | undefined,
): string[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
        if (out.length >= MAX_PINNED_CONVERSATIONS) break;
        if (typeof item !== 'string') continue;
        const trimmed = item.trim();
        if (!trimmed) continue;
        const norm = normalizeNoticeUuid(trimmed) ?? trimmed.toLowerCase();
        if (seen.has(norm)) continue;
        seen.add(norm);
        out.push(trimmed);
    }
    return out;
}

export function normalizeSpaceCustomFolders(
    raw: ReadonlyArray<string> | null | undefined,
): string[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
        if (out.length >= MAX_CUSTOM_FOLDERS) break;
        if (typeof item !== 'string') continue;
        const trimmed = item.trim().slice(0, MAX_FOLDER_NAME_LENGTH);
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(trimmed);
    }
    return out;
}

export function normalizeSpaceSubTeams(
    raw: ReadonlyArray<Partial<SpaceSubTeam>> | null | undefined,
): SpaceSubTeam[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const out: SpaceSubTeam[] = [];
    const seenIds = new Set<string>();
    for (const item of raw) {
        if (out.length >= MAX_SUB_TEAMS) break;
        if (!item || typeof item !== 'object') continue;
        const id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : '';
        const name = typeof item.name === 'string' ? item.name.trim().slice(0, MAX_SUB_TEAM_NAME_LENGTH) : '';
        if (!id || !name) continue;
        const idKey = id.toLowerCase();
        if (seenIds.has(idKey)) continue;
        seenIds.add(idKey);
        const memberUserIds: string[] = [];
        const seenMembers = new Set<string>();
        for (const uid of item.memberUserIds ?? []) {
            if (memberUserIds.length >= MAX_SUB_TEAM_MEMBERS) break;
            if (typeof uid !== 'string') continue;
            const cleanUid = uid.trim();
            if (!cleanUid) continue;
            const normUid = normalizeNoticeUuid(cleanUid) ?? cleanUid.toLowerCase();
            if (seenMembers.has(normUid)) continue;
            seenMembers.add(normUid);
            memberUserIds.push(cleanUid);
        }
        out.push({ id, name, memberUserIds });
    }
    return out;
}

export function normalizeSpaceTaskSignOffs(
    raw: ReadonlyArray<Partial<SpaceTaskSignOff>> | null | undefined,
): SpaceTaskSignOff[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const out: SpaceTaskSignOff[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
        if (out.length >= MAX_TASK_SIGNOFFS) break;
        if (!item || typeof item !== 'object') continue;
        const taskId = typeof item.taskId === 'string' ? item.taskId.trim() : '';
        const byName = typeof item.byName === 'string' ? item.byName.trim().slice(0, 120) : '';
        if (!taskId || !byName) continue;
        const key = normalizeTaskId(taskId);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const state: SpaceTaskSignOffState =
            item.state === 'approved' || item.state === 'changes' ? item.state : 'requested';
        const entry: SpaceTaskSignOff = {
            taskId,
            state,
            byName,
            band: normalizeBand(item.band),
        };
        if (typeof item.byUserId === 'string' && item.byUserId.trim().length > 0) {
            entry.byUserId = item.byUserId.trim();
        } else if (item.byUserId === null) {
            entry.byUserId = null;
        }
        if (typeof item.updatedAtIso === 'string' && item.updatedAtIso.trim().length > 0) {
            entry.updatedAtIso = item.updatedAtIso.trim().slice(0, 40);
        }
        out.push(entry);
    }
    return out;
}

export function normalizeSpacePriorityOkr(input: Partial<SpacePriorityOkr>): SpacePriorityOkr | null {
    const id = typeof input.id === 'string' ? input.id.trim() : '';
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!id || !title) {
        return null;
    }

    const linkedTaskIds: string[] = [];
    const seen = new Set<string>();
    for (const rawId of input.linkedTaskIds ?? []) {
        if (typeof rawId !== 'string') continue;
        const trimmed = rawId.trim();
        const key = normalizeTaskId(trimmed);
        if (trimmed && key && !seen.has(key)) {
            seen.add(key);
            linkedTaskIds.push(trimmed);
        }
    }

    const normalized: SpacePriorityOkr = {
        id,
        title,
        group: typeof input.group === 'string' ? input.group.trim() : '',
        band: normalizeBand(input.band),
        rollupMode: normalizeRollupMode(input.rollupMode),
        current: normalizeFiniteNumber(input.current, 0),
        target: normalizeFiniteNumber(input.target, 0),
        unit: typeof input.unit === 'string' ? input.unit.trim() : '',
        linkedTaskIds,
    };
    const description = normalizeOptionalString(input.description);
    if (description !== undefined) {
        normalized.description = description;
    }
    const ownerName = normalizeOptionalString(input.ownerName);
    if (ownerName !== undefined) {
        normalized.ownerName = ownerName;
    }
    const dueDate = normalizeOptionalString(input.dueDate);
    if (dueDate !== undefined) {
        normalized.dueDate = dueDate;
    }
    const metricPrefix = normalizeOptionalString(input.metricPrefix);
    if (metricPrefix !== undefined) {
        normalized.metricPrefix = metricPrefix;
    }
    const status = normalizeOutcomeStatus(input.status);
    if (status !== undefined) {
        normalized.status = status;
    }
    const outcomeKind = normalizeOutcomeKind(input.outcomeKind);
    if (outcomeKind !== undefined) {
        normalized.outcomeKind = outcomeKind;
    }
    if (typeof input.ownerId === 'string' && input.ownerId.trim().length > 0) {
        normalized.ownerId = input.ownerId.trim();
    } else if (input.ownerId === null) {
        normalized.ownerId = null;
    }
    if (typeof input.base === 'number' && Number.isFinite(input.base)) {
        normalized.base = input.base;
    }
    if (typeof input.done === 'boolean') {
        normalized.done = input.done;
    }
    const checkins = normalizeSpaceOutcomeCheckins(input.checkins);
    if (checkins !== undefined) {
        normalized.checkins = checkins;
    }
    if (Array.isArray(input.evidenceFileIds)) {
        const evidenceIds: string[] = [];
        const seenEv = new Set<string>();
        for (const rawEv of input.evidenceFileIds) {
            if (evidenceIds.length >= MAX_OUTCOME_EVIDENCE_FILES) break;
            if (typeof rawEv !== 'string') continue;
            const cleanEv = rawEv.trim();
            const key = normalizeTaskId(cleanEv);
            if (cleanEv && key && !seenEv.has(key)) {
                seenEv.add(key);
                evidenceIds.push(cleanEv);
            }
        }
        normalized.evidenceFileIds = evidenceIds;
    }
    return normalized;
}

function asJsonObject(value: JsonValue | undefined): JsonObject | null {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        return value;
    }
    return null;
}

/**
 * Extracts and normalizes `SpacePrioritiesPayload` from either a `Space.Configuration` JSON string,
 * a parsed `Space.Configuration` object containing `prioritiesOkrs`, or a direct payload object.
 */
export function parseSpacePrioritiesFromConfiguration(
    rawConfig: string | object | null | undefined,
): SpacePrioritiesPayload {
    if (!rawConfig) {
        return createEmptySpacePrioritiesPayload();
    }
    let parsed: JsonValue;
    if (typeof rawConfig === 'string') {
        if (rawConfig.trim().length === 0) {
            return createEmptySpacePrioritiesPayload();
        }
        try {
            parsed = JSON.parse(rawConfig) as JsonValue;
        } catch {
            return createEmptySpacePrioritiesPayload();
        }
    } else {
        parsed = rawConfig as JsonValue;
    }

    const root = asJsonObject(parsed);
    if (!root) {
        return createEmptySpacePrioritiesPayload();
    }
    const container = asJsonObject(root[PRIORITIES_OKRS_CONFIG_KEY]) ?? root;

    const metrics: SpaceKpiMetric[] = [];
    const rawMetrics = container['metrics'];
    if (Array.isArray(rawMetrics)) {
        for (const entry of rawMetrics) {
            const obj = asJsonObject(entry);
            if (!obj) continue;
            const normalized = normalizeSpaceKpiMetric({
                id: typeof obj['id'] === 'string' ? obj['id'] : '',
                title: typeof obj['title'] === 'string' ? obj['title'] : '',
                group: typeof obj['group'] === 'string' ? obj['group'] : '',
                current: typeof obj['current'] === 'number' ? obj['current'] : 0,
                target: typeof obj['target'] === 'number' ? obj['target'] : 0,
                prefix: typeof obj['prefix'] === 'string' ? obj['prefix'] : '',
                suffix: typeof obj['suffix'] === 'string' ? obj['suffix'] : '',
                band: obj['band'] === 'Team' ? 'Team' : 'Shared',
                updatedAtIso: typeof obj['updatedAtIso'] === 'string' ? obj['updatedAtIso'] : '',
                description: typeof obj['description'] === 'string' ? obj['description'] : undefined,
                ownerName: typeof obj['ownerName'] === 'string' ? obj['ownerName'] : undefined,
                dueDate: typeof obj['dueDate'] === 'string' ? obj['dueDate'] : undefined,
                metricPrefix: typeof obj['metricPrefix'] === 'string' ? obj['metricPrefix'] : undefined,
            });
            if (normalized) {
                metrics.push(normalized);
            }
        }
    }

    const priorities: SpacePriorityOkr[] = [];
    const rawPriorities = container['priorities'];
    if (Array.isArray(rawPriorities)) {
        for (const entry of rawPriorities) {
            const obj = asJsonObject(entry);
            if (!obj) continue;
            const rawLinked = Array.isArray(obj['linkedTaskIds'])
                ? obj['linkedTaskIds'].filter((item): item is string => typeof item === 'string')
                : [];
            const rawEvidence = Array.isArray(obj['evidenceFileIds'])
                ? obj['evidenceFileIds'].filter((item): item is string => typeof item === 'string')
                : undefined;
            const rawCheckins = Array.isArray(obj['checkins'])
                ? (obj['checkins'] as Array<Partial<SpaceOutcomeCheckin>>)
                : undefined;
            const normalized = normalizeSpacePriorityOkr({
                id: typeof obj['id'] === 'string' ? obj['id'] : '',
                title: typeof obj['title'] === 'string' ? obj['title'] : '',
                group: typeof obj['group'] === 'string' ? obj['group'] : '',
                band: obj['band'] === 'Team' ? 'Team' : 'Shared',
                rollupMode: obj['rollupMode'] === 'tasks' ? 'tasks' : 'metric',
                current: typeof obj['current'] === 'number' ? obj['current'] : 0,
                target: typeof obj['target'] === 'number' ? obj['target'] : 0,
                unit: typeof obj['unit'] === 'string' ? obj['unit'] : '',
                linkedTaskIds: rawLinked,
                description: typeof obj['description'] === 'string' ? obj['description'] : undefined,
                ownerName: typeof obj['ownerName'] === 'string' ? obj['ownerName'] : undefined,
                dueDate: typeof obj['dueDate'] === 'string' ? obj['dueDate'] : undefined,
                metricPrefix: typeof obj['metricPrefix'] === 'string' ? obj['metricPrefix'] : undefined,
                status: typeof obj['status'] === 'string' ? (obj['status'] as SpaceOutcomeStatus) : undefined,
                outcomeKind: typeof obj['outcomeKind'] === 'string' ? (obj['outcomeKind'] as SpaceOutcomeKind) : undefined,
                ownerId: typeof obj['ownerId'] === 'string' ? obj['ownerId'] : obj['ownerId'] === null ? null : undefined,
                base: typeof obj['base'] === 'number' ? obj['base'] : undefined,
                done: typeof obj['done'] === 'boolean' ? obj['done'] : undefined,
                checkins: normalizeSpaceOutcomeCheckins(rawCheckins),
                evidenceFileIds: rawEvidence,
            });
            if (normalized) {
                priorities.push(normalized);
            }
        }
    }

    const keyRoles = Array.isArray(container['keyRoles'])
        ? normalizeSpaceKeyRoles(container['keyRoles'] as Array<Partial<SpaceKeyRoleAssignment>>)
        : undefined;
    const pinnedConversationIds = Array.isArray(container['pinnedConversationIds'])
        ? normalizePinnedConversationIds(container['pinnedConversationIds'] as string[])
        : undefined;
    const customFolders = Array.isArray(container['customFolders'])
        ? normalizeSpaceCustomFolders(container['customFolders'] as string[])
        : undefined;
    const subTeams = Array.isArray(container['subTeams'])
        ? normalizeSpaceSubTeams(container['subTeams'] as Array<Partial<SpaceSubTeam>>)
        : undefined;
    const taskSignOffs = Array.isArray(container['taskSignOffs'])
        ? normalizeSpaceTaskSignOffs(container['taskSignOffs'] as Array<Partial<SpaceTaskSignOff>>)
        : undefined;

    return {
        metrics,
        priorities,
        ...(keyRoles !== undefined ? { keyRoles } : {}),
        ...(pinnedConversationIds !== undefined ? { pinnedConversationIds } : {}),
        ...(customFolders !== undefined ? { customFolders } : {}),
        ...(subTeams !== undefined ? { subTeams } : {}),
        ...(taskSignOffs !== undefined ? { taskSignOffs } : {}),
    };
}

/**
 * Strips `Team`-band metrics, `Team`-band priorities, and any `Team`-band linked task IDs
 * for viewers who lack `CanSeeTeamBand` clearance.
 */
export function filterPrioritiesAndMetricsForViewer(
    payload: SpacePrioritiesPayload,
    options: FilterPrioritiesForViewerOptions,
): SpacePrioritiesPayload {
    const teamTaskSet = new Set<string>();
    if (options.teamTaskIds) {
        for (const id of options.teamTaskIds) {
            const clean = normalizeTaskId(id);
            if (clean) {
                teamTaskSet.add(clean);
            }
        }
    }

    if (options.canSeeTeamBand) {
        return {
            metrics: payload.metrics.map((m) => ({ ...m })),
            priorities: payload.priorities.map((p) => ({
                ...p,
                linkedTaskIds: [...p.linkedTaskIds],
                ...(p.checkins ? { checkins: p.checkins.map((c) => ({ ...c })) } : {}),
                ...(p.evidenceFileIds ? { evidenceFileIds: [...p.evidenceFileIds] } : {}),
            })),
            ...(payload.keyRoles ? { keyRoles: payload.keyRoles.map((r) => ({ ...r })) } : {}),
            ...(payload.pinnedConversationIds ? { pinnedConversationIds: [...payload.pinnedConversationIds] } : {}),
            ...(payload.customFolders ? { customFolders: [...payload.customFolders] } : {}),
            ...(payload.subTeams ? { subTeams: payload.subTeams.map((g) => ({ ...g, memberUserIds: [...g.memberUserIds] })) } : {}),
            ...(payload.taskSignOffs ? { taskSignOffs: payload.taskSignOffs.map((s) => ({ ...s })) } : {}),
        };
    }

    const sharedMetrics = payload.metrics
        .filter((m) => m.band === 'Shared')
        .map((m) => ({ ...m }));

    const sharedPriorities = payload.priorities
        .filter((p) => p.band === 'Shared')
        .map((p) => ({
            ...p,
            linkedTaskIds: p.linkedTaskIds.filter((taskId) => {
                const clean = normalizeTaskId(taskId);
                return clean !== null && !teamTaskSet.has(clean);
            }),
            ...(p.checkins ? { checkins: p.checkins.map((c) => ({ ...c })) } : {}),
            ...(p.evidenceFileIds
                ? {
                      evidenceFileIds: p.evidenceFileIds.filter((fileId) => {
                          const clean = normalizeTaskId(fileId);
                          return clean !== null && !teamTaskSet.has(clean);
                      }),
                  }
                : {}),
        }));

    const sharedSignOffs = payload.taskSignOffs
        ? payload.taskSignOffs
              .filter((s) => {
                  if (s.band === 'Team') return false;
                  const clean = normalizeTaskId(s.taskId);
                  return clean !== null && !teamTaskSet.has(clean);
              })
              .map((s) => ({ ...s }))
        : undefined;

    return {
        metrics: sharedMetrics,
        priorities: sharedPriorities,
        ...(payload.keyRoles ? { keyRoles: payload.keyRoles.map((r) => ({ ...r })) } : {}),
        ...(payload.pinnedConversationIds ? { pinnedConversationIds: [...payload.pinnedConversationIds] } : {}),
        ...(payload.customFolders ? { customFolders: [...payload.customFolders] } : {}),
        // subTeams are strictly internal mailing groups — never exposed to Shared-only viewers.
        ...(sharedSignOffs !== undefined ? { taskSignOffs: sharedSignOffs } : {}),
    };
}

function truncateSummary(text: string): string {
    if (text.length <= MAX_SUMMARY_LENGTH) {
        return text;
    }
    return `${text.slice(0, MAX_SUMMARY_LENGTH - 1).trimEnd()}…`;
}

/**
 * Produces concise summaries for `Space.ObjectiveSummary` and `Space.KpiTargetSummary`.
 *
 * Security invariant: summarizes ONLY `Shared`-band priorities and metrics because
 * `Space.ObjectiveSummary` and `Space.KpiTargetSummary` reside on the `Spaces` row,
 * which Shared-band participants can read. Team-band items are strictly excluded.
 */
export function summarizeSharedPrioritiesAndKpis(payload: SpacePrioritiesPayload): {
    objectiveSummary: string | null;
    kpiTargetSummary: string | null;
} {
    const sharedPriorities = payload.priorities.filter((p) => p.band === 'Shared');
    const sharedMetrics = payload.metrics.filter((m) => m.band === 'Shared');

    const objectiveSummary =
        sharedPriorities.length > 0
            ? truncateSummary(sharedPriorities.map((p) => p.title).join(' · '))
            : null;

    const kpiTargetSummary =
        sharedMetrics.length > 0
            ? truncateSummary(
                  sharedMetrics
                      .map((m) => `${m.title}: ${m.prefix}${m.current}${m.suffix} / ${m.prefix}${m.target}${m.suffix}`)
                      .join(' · '),
              )
            : null;

    return { objectiveSummary, kpiTargetSummary };
}

export function parseSpacePrioritiesStore(
    rawConfig: string | object | null | undefined,
): SpacePrioritiesPayload {
    return parseSpacePrioritiesFromConfiguration(rawConfig);
}

function kpiMetricToJsonObject(metric: SpaceKpiMetric): JsonObject {
    const obj: JsonObject = {
        id: metric.id,
        title: metric.title,
        group: metric.group,
        current: metric.current,
        target: metric.target,
        prefix: metric.prefix,
        suffix: metric.suffix,
        band: metric.band,
        updatedAtIso: metric.updatedAtIso,
    };
    if (metric.description !== undefined) {
        obj['description'] = metric.description;
    }
    if (metric.ownerName !== undefined) {
        obj['ownerName'] = metric.ownerName;
    }
    if (metric.dueDate !== undefined) {
        obj['dueDate'] = metric.dueDate;
    }
    if (metric.metricPrefix !== undefined) {
        obj['metricPrefix'] = metric.metricPrefix;
    }
    return obj;
}

function priorityOkrToJsonObject(priority: SpacePriorityOkr): JsonObject {
    const obj: JsonObject = {
        id: priority.id,
        title: priority.title,
        group: priority.group,
        band: priority.band,
        rollupMode: priority.rollupMode,
        current: priority.current,
        target: priority.target,
        unit: priority.unit,
        linkedTaskIds: [...priority.linkedTaskIds],
    };
    if (priority.description !== undefined) {
        obj['description'] = priority.description;
    }
    if (priority.ownerName !== undefined) {
        obj['ownerName'] = priority.ownerName;
    }
    if (priority.dueDate !== undefined) {
        obj['dueDate'] = priority.dueDate;
    }
    if (priority.metricPrefix !== undefined) {
        obj['metricPrefix'] = priority.metricPrefix;
    }
    if (priority.status !== undefined) {
        obj['status'] = priority.status;
    }
    if (priority.outcomeKind !== undefined) {
        obj['outcomeKind'] = priority.outcomeKind;
    }
    if (priority.ownerId !== undefined) {
        obj['ownerId'] = priority.ownerId;
    }
    if (priority.base !== undefined) {
        obj['base'] = priority.base;
    }
    if (priority.done !== undefined) {
        obj['done'] = priority.done;
    }
    if (priority.checkins !== undefined) {
        obj['checkins'] = priority.checkins.map((c) => {
            const co: JsonObject = {
                id: c.id,
                whenLabel: c.whenLabel,
                by: c.by,
                status: c.status,
                note: c.note,
            };
            if (c.value !== undefined) {
                co['value'] = c.value;
            }
            return co;
        });
    }
    if (priority.evidenceFileIds !== undefined) {
        obj['evidenceFileIds'] = [...priority.evidenceFileIds];
    }
    return obj;
}

export function serializeSpacePrioritiesStore(
    existingConfig: string | object | null | undefined,
    payload: SpacePrioritiesPayload,
): string {
    let root: JsonObject = {};
    if (typeof existingConfig === 'string' && existingConfig.trim().length > 0) {
        try {
            const parsed = JSON.parse(existingConfig) as JsonValue;
            const obj = asJsonObject(parsed);
            if (obj) {
                root = { ...obj };
            }
        } catch {
            root = {};
        }
    } else if (existingConfig && typeof existingConfig === 'object' && !Array.isArray(existingConfig)) {
        root = { ...(existingConfig as JsonObject) };
    }

    const metrics = payload.metrics
        .map((m) => normalizeSpaceKpiMetric(m))
        .filter((m): m is SpaceKpiMetric => m !== null);
    const priorities = payload.priorities
        .map((p) => normalizeSpacePriorityOkr(p))
        .filter((p): p is SpacePriorityOkr => p !== null);

    const section: JsonObject = {
        metrics: metrics.map((m) => kpiMetricToJsonObject(m)),
        priorities: priorities.map((p) => priorityOkrToJsonObject(p)),
    };
    const keyRoles = normalizeSpaceKeyRoles(payload.keyRoles);
    if (keyRoles !== undefined) {
        section['keyRoles'] = keyRoles.map((r) => ({
            roleId: r.roleId,
            personId: r.personId,
            ...(r.label ? { label: r.label } : {}),
            ...(r.isClientRole !== undefined ? { isClientRole: r.isClientRole } : {}),
        }));
    }
    const pinnedConversationIds = normalizePinnedConversationIds(payload.pinnedConversationIds);
    if (pinnedConversationIds !== undefined) {
        section['pinnedConversationIds'] = pinnedConversationIds;
    }
    const customFolders = normalizeSpaceCustomFolders(payload.customFolders);
    if (customFolders !== undefined) {
        section['customFolders'] = customFolders;
    }
    const subTeams = normalizeSpaceSubTeams(payload.subTeams);
    if (subTeams !== undefined) {
        section['subTeams'] = subTeams.map((g) => ({
            id: g.id,
            name: g.name,
            memberUserIds: [...g.memberUserIds],
        }));
    }
    const taskSignOffs = normalizeSpaceTaskSignOffs(payload.taskSignOffs);
    if (taskSignOffs !== undefined) {
        section['taskSignOffs'] = taskSignOffs.map((s) => ({
            taskId: s.taskId,
            state: s.state,
            byName: s.byName,
            band: s.band ?? 'Shared',
            ...(s.byUserId !== undefined ? { byUserId: s.byUserId } : {}),
            ...(s.updatedAtIso !== undefined ? { updatedAtIso: s.updatedAtIso } : {}),
        }));
    }
    root[PRIORITIES_OKRS_CONFIG_KEY] = section;
    return JSON.stringify(root);
}

export function upsertSpacePriority(
    payload: SpacePrioritiesPayload,
    input: Partial<SpacePriorityOkr>,
): SpacePrioritiesPayload {
    const normalized = normalizeSpacePriorityOkr(input);
    const nextMetrics = payload.metrics.map((m) => ({ ...m }));
    const nextPriorities = payload.priorities.map((p) => ({
        ...p,
        linkedTaskIds: [...p.linkedTaskIds],
    }));
    if (!normalized) {
        return { metrics: nextMetrics, priorities: nextPriorities };
    }
    const existingIdx = nextPriorities.findIndex((p) => p.id === normalized.id);
    if (existingIdx >= 0) {
        nextPriorities[existingIdx] = normalized;
    } else {
        nextPriorities.push(normalized);
    }
    return { metrics: nextMetrics, priorities: nextPriorities };
}

export function upsertSpacePriorityMetric(
    payload: SpacePrioritiesPayload,
    input: Partial<SpaceKpiMetric>,
): SpacePrioritiesPayload {
    const normalized = normalizeSpaceKpiMetric(input);
    const nextMetrics = payload.metrics.map((m) => ({ ...m }));
    const nextPriorities = payload.priorities.map((p) => ({
        ...p,
        linkedTaskIds: [...p.linkedTaskIds],
    }));
    if (!normalized) {
        return { metrics: nextMetrics, priorities: nextPriorities };
    }
    const existingIdx = nextMetrics.findIndex((m) => m.id === normalized.id);
    if (existingIdx >= 0) {
        nextMetrics[existingIdx] = normalized;
    } else {
        nextMetrics.push(normalized);
    }
    return { metrics: nextMetrics, priorities: nextPriorities };
}
