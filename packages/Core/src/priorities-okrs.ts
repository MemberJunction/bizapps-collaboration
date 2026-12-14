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
}

export interface SpacePrioritiesPayload {
    metrics: SpaceKpiMetric[];
    priorities: SpacePriorityOkr[];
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
            });
            if (normalized) {
                priorities.push(normalized);
            }
        }
    }

    return { metrics, priorities };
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
            })),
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
        }));

    return {
        metrics: sharedMetrics,
        priorities: sharedPriorities,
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

    root[PRIORITIES_OKRS_CONFIG_KEY] = {
        metrics: metrics.map((m) => kpiMetricToJsonObject(m)),
        priorities: priorities.map((p) => priorityOkrToJsonObject(p)),
    };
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
