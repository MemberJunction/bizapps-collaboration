/**
 * Canonical PascalCase `WorldManifest` emitter, validator, upstream DAG merger,
 * and live-database UUID verifier for `mj-bizapps-collaboration`.
 *
 * Strictly conforms to MemberJunction's locked PascalCase `WorldManifest`
 * contract (`RF-MJ-1b` and `RF-COMMON-1` / `bizapps-common#574`):
 *   - `SchemaVersion: 1`
 *   - `GeneratedAt`
 *   - `Layer: { AppSlug, Version, GitSha, HasNewCommitsSincePriorEdge, DependsOn }`
 *   - `Layers: WorldManifestLayer[]`
 *   - `Identities: Record<string, WorldManifestIdentity>` (real `MJ: Users` UUID objects with Email, AppSlug, RoleNames, Description)
 *   - `Records: Record<string, WorldManifestRecord>` (flat map keyed by dotted identifier)
 *   - `SecurityExpectations: WorldManifestSecurityExpectation[]`
 *   - `UiCoverageMap: WorldManifestUiCoverageEntry[]`
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import type { IntegrationCheckContext } from '@memberjunction/testing-integration/registry';
import { readCsv } from './csv.js';
import {
    ENTERPRISE_ORG_NAMES,
    MERIDIAN_COMPANY_ID,
    MERIDIAN_ORG_ID,
    NORTHSTAR_COMPANY_ID,
    NORTHSTAR_ORG_ID,
    NORTHSTAR_PHASE1_TASK_ID,
    NORTHSTAR_PROGRAM_TASK_ID,
    NORTHSTAR_SIGNOFF_TASK_ID,
    SOLSTICE_CALIBRATION_TASK_ID,
    SOLSTICE_COMPANY_ID,
    SOLSTICE_ORG_ID,
    SOLSTICE_PROGRAM_TASK_ID,
} from './enterprise-ids.js';

export const COLLABORATION_APP_SLUG = 'mj-bizapps-collaboration';
export const COLLABORATION_DEPENDS_ON: readonly string[] = ['core-mj', 'mj-bizapps-common', 'mj-bizapps-tasks'];
export const DEFAULT_WORLD_MANIFEST_FILENAME = 'world-manifest.collaboration.json';
export const GIT_SHA_RE = /^[0-9a-fA-F]{40}$/;

/** Canonical fixed IDs from `load-world.ts` for the example chapter banner component & grant. */
export const EXAMPLE_COMPONENT_ID = 'C7B2A1E4-5D3F-4A6B-9C8D-1E2F3A4B5C6D';
export const EXAMPLE_COMPONENT_GRANT_ID = '5B7D9E2A-3C4F-4E6A-8B1D-7F2E9C4A6D18';

const USERS_ENTITY = 'MJ: Users';
const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_TYPES_ENTITY = 'MJ_BizApps_Collaboration: Space Types';
const SPACE_GRANTS_ENTITY = 'MJ_BizApps_Collaboration: Space Grants';
const EXAMPLE_CHAPTERS_ENTITY = 'MJ_BizApps_Collaboration_Examples: Example Chapters';
const EXAMPLE_CHAPTER_MEMBERS_ENTITY = 'MJ_BizApps_Collaboration_Examples: Example Chapter Members';
const COMPONENTS_ENTITY = 'MJ: Components';
const COMPANIES_ENTITY = 'MJ: Companies';
const ORGANIZATIONS_ENTITY = 'MJ_BizApps_Common: Organizations';
const TASKS_ENTITY = 'MJ_BizApps_Tasks: Tasks';

const RFC4122_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GENERAL_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NIL_UUID = '00000000-0000-0000-0000-000000000000';
const RECORD_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export type WorldManifestKeyValue = string | number | boolean | null;

export interface WorldManifestLayer {
    AppSlug: string;
    Version: string;
    GitSha: string;
    HasNewCommitsSincePriorEdge: boolean;
    DependsOn: string[];
}

export interface WorldManifestIdentity {
    UserId: string;
    Email: string;
    AppSlug: string;
    Description?: string;
    RoleNames?: string[];
    TenantKey?: string;
}

export interface WorldManifestRecord {
    Entity: string;
    Id: string;
    AppSlug: string;
    KeyFields: Record<string, WorldManifestKeyValue>;
    CreatedByTestId?: string;
    Scratch?: boolean;
}

export type WorldManifestOperation = 'read' | 'create' | 'update' | 'delete' | 'execute';

export interface WorldManifestSecurityExpectation {
    Identity: string;
    Entity: string;
    Field?: string;
    Operation: WorldManifestOperation;
    Expect: 'allow' | 'deny';
}

export interface WorldManifestUiCoverageEntry {
    AppName: string;
    DashboardOrResource?: string;
    RequiredTestIds: string[];
}

export interface WorldManifest {
    SchemaVersion: 1;
    GeneratedAt: string;
    Layer: WorldManifestLayer;
    Layers: WorldManifestLayer[];
    Identities: Record<string, WorldManifestIdentity>;
    Records: Record<string, WorldManifestRecord>;
    SecurityExpectations: WorldManifestSecurityExpectation[];
    UiCoverageMap: WorldManifestUiCoverageEntry[];
}

export interface WorldManifestConfig {
    upstreamManifestPaths?: readonly string[];
    coreMjManifestPath?: string;
    commonManifestPath?: string;
    tasksManifestPath?: string;
    worldManifestPath?: string;
}

export interface BuildManifestOptions {
    dataDir?: string;
    version?: string;
    gitSha?: string;
    generatedAt?: string;
    hasNewCommitsSincePriorEdge?: boolean;
    upstreamManifests?: readonly WorldManifest[];
    upstreamManifestPaths?: readonly string[];
    config?: WorldManifestConfig;
}

export interface ExportManifestOptions extends BuildManifestOptions {
    outputPath?: string;
}

export interface ValidationResult {
    valid: boolean;
    errors: string[];
    manifest?: WorldManifest;
}

interface LiveIdRow {
    ID: string;
}

interface MjAppJson {
    version?: string;
}

function isPlainObject(value: object | string | number | boolean | null | undefined): value is Record<string, object | string | number | boolean | null | undefined> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRecordValue(value: object | string | number | boolean | null | undefined): value is WorldManifestKeyValue {
    return value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

function normalizeUuid(value: string): string {
    return value.trim().toUpperCase();
}

function isGeneralUuid(value: string): boolean {
    return GENERAL_UUID_RE.test(value.trim());
}

function normalizeRecordId(value: string): string {
    const trimmed = value.trim();
    return isGeneralUuid(trimmed) ? trimmed.toUpperCase() : trimmed;
}

function recordIdsEqual(a: string, b: string): boolean {
    if (isGeneralUuid(a) && isGeneralUuid(b)) {
        return normalizeUuid(a) === normalizeUuid(b);
    }
    return a.trim() === b.trim();
}

function getCaseInsensitiveProp(obj: Record<string, object | string | number | boolean | string[] | null | undefined>, key: string): object | string | number | boolean | string[] | null | undefined {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
        return obj[key];
    }
    const lower = key.toLowerCase();
    const matched = Object.keys(obj).find((k) => k.toLowerCase() === lower);
    return matched !== undefined ? obj[matched] : undefined;
}

export function isValidRfc4122Uuid(value: string): boolean {
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === NIL_UUID) {
        return false;
    }
    return RFC4122_UUID_RE.test(trimmed);
}

export function assertValidRfc4122Uuid(value: string, label: string): string {
    if (!isValidRfc4122Uuid(value)) {
        throw new Error(`Invalid RFC-4122 UUID for ${label}: "${value}"`);
    }
    return normalizeUuid(value);
}

export function assertLiveIdMatchesCanonical(
    label: string,
    canonicalId: string,
    liveIds: ReadonlySet<string>,
): void {
    const normalizedCanonical = assertValidRfc4122Uuid(canonicalId, label).toLowerCase();
    if (!liveIds.has(normalizedCanonical)) {
        throw new Error(
            `Live ID mismatch for ${label}: expected canonical RFC-4122 UUID ${normalizeUuid(canonicalId)}, but row was not found in database.`,
        );
    }
}

export function resolveDataDir(): string {
    const here = dirname(fileURLToPath(import.meta.url));
    const beside = join(here, 'data');
    if (existsSync(join(beside, 'spaces.csv'))) {
        return beside;
    }
    return join(here, '..', '..', 'src', 'world', 'data');
}

export function resolveRepoRoot(): string {
    let current = dirname(fileURLToPath(import.meta.url));
    for (let depth = 0; depth < 8; depth += 1) {
        if (existsSync(join(current, 'mj-app.json'))) {
            return current;
        }
        const parent = dirname(current);
        if (parent === current) {
            break;
        }
        current = parent;
    }
    throw new Error('Could not locate repo root containing mj-app.json.');
}

export function readAppVersion(repoRoot?: string): string {
    const root = repoRoot ?? resolveRepoRoot();
    const mjAppPath = join(root, 'mj-app.json');
    const parsed = JSON.parse(readFileSync(mjAppPath, 'utf8')) as MjAppJson;
    const version = parsed.version?.trim();
    if (!version) {
        throw new Error(`Missing "version" field in ${mjAppPath}`);
    }
    return version;
}

export function isValidGitSha(value: string): boolean {
    return GIT_SHA_RE.test(value.trim());
}

export function assertValidGitSha(value: string, label: string): string {
    const trimmed = value.trim();
    if (!isValidGitSha(trimmed)) {
        throw new Error(
            `Invalid GitSha for ${label}: expected strict 40-hex commit SHA (/^[0-9a-fA-F]{40}$/), received "${value}".`,
        );
    }
    return trimmed;
}

function resolveGitSha(explicitGitSha?: string): string {
    if (explicitGitSha !== undefined) {
        return assertValidGitSha(explicitGitSha, 'Layer.GitSha');
    }
    const envSha = process.env.GIT_SHA;
    if (envSha !== undefined && envSha.trim().length > 0) {
        return assertValidGitSha(envSha, 'GIT_SHA');
    }
    try {
        const headSha = execFileSync('git', ['rev-parse', 'HEAD'], {
            cwd: resolveRepoRoot(),
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        return assertValidGitSha(headSha, 'git rev-parse HEAD');
    } catch {
        throw new Error(
            'Could not resolve a valid 40-hex Layer.GitSha. Pass gitSha explicitly or set GIT_SHA to a 40-character hexadecimal commit SHA.',
        );
    }
}

function slugifyMemberName(firstName: string, lastName: string): string {
    return `${firstName}-${lastName}`
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function sortObjectKeys<T>(record: Record<string, T>): Record<string, T> {
    const sorted: Record<string, T> = {};
    for (const key of Object.keys(record).sort((a, b) => a.localeCompare(b))) {
        sorted[key] = record[key];
    }
    return sorted;
}

function parseLayer(raw: object | string | number | boolean | null | undefined, label: string, errors: string[]): WorldManifestLayer | null {
    if (!isPlainObject(raw)) {
        errors.push(`${label} must be an object.`);
        return null;
    }
    const appSlug = raw.AppSlug;
    const version = raw.Version;
    const gitSha = raw.GitSha;
    const hasNew = raw.HasNewCommitsSincePriorEdge;
    const dependsOn = raw.DependsOn;

    if (typeof appSlug !== 'string' || !appSlug.trim()) {
        errors.push(`${label}.AppSlug must be a non-empty string.`);
    }
    if (typeof version !== 'string' || !version.trim()) {
        errors.push(`${label}.Version must be a non-empty string.`);
    }
    if (typeof gitSha !== 'string' || !isValidGitSha(gitSha)) {
        errors.push(`${label}.GitSha must be a strict 40-hex commit SHA (/^[0-9a-fA-F]{40}$/), received "${String(gitSha)}".`);
    }
    if (typeof hasNew !== 'boolean') {
        errors.push(`${label}.HasNewCommitsSincePriorEdge must be a boolean.`);
    }
    if (!Array.isArray(dependsOn) || !dependsOn.every((item): item is string => typeof item === 'string')) {
        errors.push(`${label}.DependsOn must be a string array.`);
    }
    if (
        typeof appSlug !== 'string' || !appSlug.trim() ||
        typeof version !== 'string' || !version.trim() ||
        typeof gitSha !== 'string' || !isValidGitSha(gitSha) ||
        typeof hasNew !== 'boolean' ||
        !Array.isArray(dependsOn) || !dependsOn.every((item): item is string => typeof item === 'string')
    ) {
        return null;
    }
    return {
        AppSlug: appSlug.trim(),
        Version: version.trim(),
        GitSha: gitSha.trim(),
        HasNewCommitsSincePriorEdge: hasNew,
        DependsOn: dependsOn.map((d) => d.trim()),
    };
}

function parseSecurityExpectation(
    raw: object | string | number | boolean | null | undefined,
    label: string,
    errors: string[],
): WorldManifestSecurityExpectation | null {
    if (!isPlainObject(raw)) {
        errors.push(`${label} must be an object.`);
        return null;
    }
    const identity = raw.Identity;
    const entity = raw.Entity;
    const field = raw.Field;
    const operation = raw.Operation;
    const expect = raw.Expect;

    if (typeof identity !== 'string' || !identity.trim()) {
        errors.push(`${label}.Identity must be a non-empty string.`);
        return null;
    }
    if (typeof entity !== 'string' || !entity.trim()) {
        errors.push(`${label}.Entity must be a non-empty string.`);
        return null;
    }
    if (field !== undefined && typeof field !== 'string') {
        errors.push(`${label}.Field must be a string when provided.`);
        return null;
    }
    if (operation !== 'read' && operation !== 'create' && operation !== 'update' && operation !== 'delete' && operation !== 'execute') {
        errors.push(`${label}.Operation must be one of read | create | update | delete | execute.`);
        return null;
    }
    if (expect !== 'allow' && expect !== 'deny') {
        errors.push(`${label}.Expect must be allow or deny.`);
        return null;
    }

    const entry: WorldManifestSecurityExpectation = {
        Identity: identity.trim(),
        Entity: entity.trim(),
        Operation: operation,
        Expect: expect,
    };
    if (typeof field === 'string' && field.trim()) {
        entry.Field = field.trim();
    }
    return entry;
}

function parseUiCoverageEntry(
    raw: object | string | number | boolean | null | undefined,
    label: string,
    errors: string[],
): WorldManifestUiCoverageEntry | null {
    if (!isPlainObject(raw)) {
        errors.push(`${label} must be an object.`);
        return null;
    }
    const appName = raw.AppName;
    const dashboardOrResource = raw.DashboardOrResource;
    const requiredTestIds = raw.RequiredTestIds;

    if (typeof appName !== 'string' || !appName.trim()) {
        errors.push(`${label}.AppName must be a non-empty string.`);
        return null;
    }
    if (dashboardOrResource !== undefined && typeof dashboardOrResource !== 'string') {
        errors.push(`${label}.DashboardOrResource must be a string when provided.`);
        return null;
    }
    if (!Array.isArray(requiredTestIds) || !requiredTestIds.every((id): id is string => typeof id === 'string' && id.trim().length > 0)) {
        errors.push(`${label}.RequiredTestIds must be an array of non-empty strings.`);
        return null;
    }

    const entry: WorldManifestUiCoverageEntry = {
        AppName: appName.trim(),
        RequiredTestIds: requiredTestIds.map((id) => id.trim()),
    };
    if (typeof dashboardOrResource === 'string' && dashboardOrResource.trim()) {
        entry.DashboardOrResource = dashboardOrResource.trim();
    }
    return entry;
}

export function validateWorldManifest(input: WorldManifest | object | string | number | boolean | null | undefined): ValidationResult {
    const errors: string[] = [];
    if (!isPlainObject(input)) {
        return { valid: false, errors: ['Manifest must be a JSON object.'] };
    }
    if (input.SchemaVersion !== 1) {
        errors.push(`SchemaVersion must be 1, received ${String(input.SchemaVersion)}.`);
    }
    if (typeof input.GeneratedAt !== 'string' || Number.isNaN(Date.parse(input.GeneratedAt))) {
        errors.push('GeneratedAt must be a valid ISO-8601 timestamp string.');
    }

    const layer = parseLayer(input.Layer, 'Layer', errors);
    const layers: WorldManifestLayer[] = [];
    if (Array.isArray(input.Layers)) {
        input.Layers.forEach((rawLayer, index) => {
            const parsed = parseLayer(rawLayer as object | string | number | boolean | null | undefined, `Layers[${index}]`, errors);
            if (parsed) {
                layers.push(parsed);
            }
        });
    } else if (input.Layers !== undefined) {
        errors.push('Layers must be an array when provided.');
    }

    const identities: Record<string, WorldManifestIdentity> = {};
    const seenCollabIdentityIds = new Map<string, string>();
    if (!isPlainObject(input.Identities)) {
        errors.push('Identities must be an object.');
    } else {
        for (const [key, rawIdentity] of Object.entries(input.Identities)) {
            const prefix = `Identities.${key}`;
            if (!isPlainObject(rawIdentity)) {
                errors.push(`${prefix} must be an object.`);
                continue;
            }
            const userId = rawIdentity.UserId;
            const email = rawIdentity.Email;
            const appSlug = rawIdentity.AppSlug;
            const roleNames = rawIdentity.RoleNames;
            const tenantKey = rawIdentity.TenantKey;
            const description = rawIdentity.Description;

            if (typeof appSlug !== 'string' || !appSlug.trim()) {
                errors.push(`${prefix}.AppSlug must be a non-empty string.`);
                continue;
            }
            const trimmedAppSlug = appSlug.trim();
            const isCollabOwned = trimmedAppSlug === COLLABORATION_APP_SLUG;

            if (typeof userId !== 'string' || !userId.trim()) {
                errors.push(`${prefix}.UserId must be a non-empty string.`);
                continue;
            }
            if (isCollabOwned ? !isValidRfc4122Uuid(userId) : !isGeneralUuid(userId)) {
                errors.push(
                    isCollabOwned
                        ? `${prefix}.UserId must be a valid non-nil RFC-4122 UUID, received "${userId}".`
                        : `${prefix}.UserId must be a valid UUID, received "${userId}".`,
                );
                continue;
            }
            if (typeof email !== 'string' || !email.trim()) {
                errors.push(`${prefix}.Email must be a non-empty string.`);
                continue;
            }
            if (roleNames !== undefined && (!Array.isArray(roleNames) || !roleNames.every((r): r is string => typeof r === 'string' && r.trim().length > 0))) {
                errors.push(`${prefix}.RoleNames must be an array of non-empty strings.`);
                continue;
            }
            if (tenantKey !== undefined && typeof tenantKey !== 'string') {
                errors.push(`${prefix}.TenantKey must be a string.`);
                continue;
            }
            if (description !== undefined && typeof description !== 'string') {
                errors.push(`${prefix}.Description must be a string.`);
                continue;
            }

            const normalizedUserId = normalizeUuid(userId);
            if (isCollabOwned) {
                const prevKey = seenCollabIdentityIds.get(normalizedUserId);
                if (prevKey) {
                    errors.push(`Duplicate identity UUID ${normalizedUserId} used by both "${prevKey}" and "${key}".`);
                    continue;
                }
                seenCollabIdentityIds.set(normalizedUserId, key);
            }

            const parsedIdentity: WorldManifestIdentity = {
                UserId: normalizedUserId,
                Email: email.trim(),
                AppSlug: trimmedAppSlug,
            };
            if (typeof description === 'string' && description.trim()) {
                parsedIdentity.Description = description.trim();
            }
            if (Array.isArray(roleNames)) {
                parsedIdentity.RoleNames = roleNames.map((r) => r.trim());
            }
            if (typeof tenantKey === 'string') {
                parsedIdentity.TenantKey = tenantKey;
            }
            identities[key] = parsedIdentity;
        }
    }

    const records: Record<string, WorldManifestRecord> = {};
    const seenIdsByEntity = new Map<string, Map<string, string>>();
    if (!isPlainObject(input.Records)) {
        errors.push('Records must be an object.');
    } else {
        for (const [key, rawRecord] of Object.entries(input.Records)) {
            if (!RECORD_KEY_RE.test(key)) {
                errors.push(`Records key "${key}" must be a non-empty dotted identifier.`);
            }
            if (!isPlainObject(rawRecord)) {
                errors.push(`Records["${key}"] must be an object.`);
                continue;
            }
            const entity = rawRecord.Entity;
            const id = rawRecord.Id;
            const appSlug = rawRecord.AppSlug;
            const rawKeyFields = rawRecord.KeyFields;
            if (typeof entity !== 'string' || !entity.trim()) {
                errors.push(`Records["${key}"].Entity must be a non-empty string.`);
                continue;
            }
            if (typeof appSlug !== 'string' || !appSlug.trim()) {
                errors.push(`Records["${key}"].AppSlug must be a non-empty string.`);
                continue;
            }
            const trimmedAppSlug = appSlug.trim();
            const isCollabOwned = trimmedAppSlug === COLLABORATION_APP_SLUG;
            if (typeof id !== 'string' || !id.trim()) {
                errors.push(`Records["${key}"].Id must be a non-empty string.`);
                continue;
            }
            if (isCollabOwned && !isValidRfc4122Uuid(id)) {
                errors.push(`Records["${key}"].Id must be a valid non-nil RFC-4122 UUID, received "${id}".`);
                continue;
            }
            const keyFields: Record<string, WorldManifestKeyValue> = {};
            if (rawKeyFields !== undefined) {
                if (!isPlainObject(rawKeyFields)) {
                    errors.push(`Records["${key}"].KeyFields must be an object.`);
                    continue;
                }
                for (const [kfKey, kfValue] of Object.entries(rawKeyFields)) {
                    if (!isRecordValue(kfValue)) {
                        errors.push(`Records["${key}"].KeyFields.${kfKey} must be a string, number, boolean, or null.`);
                        continue;
                    }
                    keyFields[kfKey] = kfValue;
                }
            }
            const normalizedId = normalizeRecordId(id);
            if (isCollabOwned) {
                const entityKey = entity.trim().toLowerCase();
                let entityMap = seenIdsByEntity.get(entityKey);
                if (!entityMap) {
                    entityMap = new Map<string, string>();
                    seenIdsByEntity.set(entityKey, entityMap);
                }
                const prevRecordKey = entityMap.get(normalizedId);
                if (prevRecordKey) {
                    errors.push(`Duplicate record UUID ${normalizedId} for entity "${entity.trim()}" on both "${prevRecordKey}" and "${key}".`);
                    continue;
                }
                entityMap.set(normalizedId, key);
            }

            const parsedRecord: WorldManifestRecord = {
                Entity: entity.trim(),
                Id: normalizedId,
                AppSlug: trimmedAppSlug,
                KeyFields: sortObjectKeys(keyFields),
            };
            if (typeof rawRecord.CreatedByTestId === 'string' && rawRecord.CreatedByTestId.trim()) {
                parsedRecord.CreatedByTestId = rawRecord.CreatedByTestId.trim();
            }
            if (typeof rawRecord.Scratch === 'boolean') {
                parsedRecord.Scratch = rawRecord.Scratch;
            }
            records[key] = parsedRecord;
        }
    }

    const securityExpectations: WorldManifestSecurityExpectation[] = [];
    if (!Array.isArray(input.SecurityExpectations)) {
        errors.push('SecurityExpectations must be an array.');
    } else {
        input.SecurityExpectations.forEach((rawExp, index) => {
            const parsed = parseSecurityExpectation(rawExp as object | string | number | boolean | null | undefined, `SecurityExpectations[${index}]`, errors);
            if (parsed) {
                securityExpectations.push(parsed);
            }
        });
    }

    const uiCoverageMap: WorldManifestUiCoverageEntry[] = [];
    if (!Array.isArray(input.UiCoverageMap)) {
        errors.push('UiCoverageMap must be an array.');
    } else {
        input.UiCoverageMap.forEach((rawUi, index) => {
            const parsed = parseUiCoverageEntry(rawUi as object | string | number | boolean | null | undefined, `UiCoverageMap[${index}]`, errors);
            if (parsed) {
                uiCoverageMap.push(parsed);
            }
        });
    }

    if (errors.length > 0 || !layer) {
        return { valid: false, errors };
    }

    const normalizedLayers = layers.length > 0 ? layers : [layer];
    return {
        valid: true,
        errors: [],
        manifest: {
            SchemaVersion: 1,
            GeneratedAt: String(input.GeneratedAt),
            Layer: layer,
            Layers: normalizedLayers,
            Identities: sortObjectKeys(identities),
            Records: sortObjectKeys(records),
            SecurityExpectations: securityExpectations,
            UiCoverageMap: uiCoverageMap,
        },
    };
}

export function loadWorldManifestFile(filePath: string): WorldManifest {
    const resolved = resolve(filePath);
    const raw = JSON.parse(readFileSync(resolved, 'utf8')) as object | string | number | boolean | null;
    const validation = validateWorldManifest(raw);
    if (!validation.valid || !validation.manifest) {
        throw new Error(`Invalid WorldManifest at ${resolved}:\n  - ${validation.errors.join('\n  - ')}`);
    }
    return validation.manifest;
}

export function resolveUpstreamManifestPaths(options: BuildManifestOptions): string[] {
    const collected: string[] = [];
    const seen = new Set<string>();
    const addPath = (candidate?: string): void => {
        const trimmed = candidate?.trim();
        if (!trimmed) {
            return;
        }
        const resolved = resolve(trimmed);
        if (!seen.has(resolved)) {
            seen.add(resolved);
            collected.push(resolved);
        }
    };

    for (const path of options.upstreamManifestPaths ?? []) {
        addPath(path);
    }
    for (const path of options.config?.upstreamManifestPaths ?? []) {
        addPath(path);
    }
    addPath(options.config?.coreMjManifestPath ?? process.env.CORE_MJ_WORLD_MANIFEST_PATH);
    addPath(options.config?.commonManifestPath ?? process.env.COMMON_WORLD_MANIFEST_PATH);
    addPath(options.config?.tasksManifestPath ?? process.env.TASKS_WORLD_MANIFEST_PATH);

    return collected;
}

function buildCanonicalCollaborationIdentities(dataDir: string): Record<string, WorldManifestIdentity> {
    const personas = readCsv(join(dataDir, 'personas.csv'));
    const identities: Record<string, WorldManifestIdentity> = {};
    for (const row of personas) {
        const key = row.Key?.trim();
        if (!key) {
            throw new Error('personas.csv contains a row with an empty Key.');
        }
        const email = row.Email?.trim();
        if (!email) {
            throw new Error(`personas.csv row "${key}" has an empty Email.`);
        }
        const userId = assertValidRfc4122Uuid(row.ID ?? '', `personas.${key}`);
        const firstName = row.FirstName?.trim() ?? '';
        const lastName = row.LastName?.trim() ?? '';
        const kind = row.Kind?.trim() ?? '';
        const mjRole = row.MjRole?.trim() ?? '';
        const identity: WorldManifestIdentity = {
            UserId: userId,
            Email: email,
            AppSlug: COLLABORATION_APP_SLUG,
        };
        const fullName = `${firstName} ${lastName}`.trim();
        if (fullName) {
            identity.Description = kind ? `${fullName} (${kind})` : fullName;
        }
        if (mjRole) {
            identity.RoleNames = [mjRole];
        }
        identities[key] = identity;
    }
    return sortObjectKeys(identities);
}

function buildCanonicalCollaborationRecords(dataDir: string): Record<string, WorldManifestRecord> {
    const records: Record<string, WorldManifestRecord> = {};

    const addRecord = (
        bucket: string,
        slug: string,
        entity: string,
        id: string,
        keyFields: Record<string, WorldManifestKeyValue>,
    ): void => {
        const key = `${COLLABORATION_APP_SLUG}.${bucket}.${slug}`;
        const normalizedId = assertValidRfc4122Uuid(id, key);
        if (records[key]) {
            throw new Error(`Duplicate canonical record key: ${key}`);
        }
        records[key] = {
            Entity: entity,
            Id: normalizedId,
            AppSlug: COLLABORATION_APP_SLUG,
            KeyFields: sortObjectKeys(keyFields),
        };
    };

    // 1. World-owned Space Types
    for (const row of readCsv(join(dataDir, 'types.csv'))) {
        addRecord('space-types', row.Key.trim(), SPACE_TYPES_ENTITY, row.ID, {
            Name: row.Name.trim(),
            Code: row.Code.trim(),
            InviteApproval: row.InviteApproval.trim(),
        });
    }

    // 2. Canonical Spaces
    for (const row of readCsv(join(dataDir, 'spaces.csv'))) {
        addRecord('spaces', row.Key.trim(), SPACES_ENTITY, row.ID, {
            Name: row.Name.trim(),
            SpaceType: row.Type.trim(),
            Parent: row.Parent?.trim() || null,
            Owner: row.Owner.trim(),
            AgentRetrieval: row.AgentRetrieval.trim(),
        });
    }

    // 3. Example Chapters
    for (const row of readCsv(join(dataDir, 'chapters.csv'))) {
        addRecord('example-chapters', row.Key.trim(), EXAMPLE_CHAPTERS_ENTITY, row.ID, {
            Name: row.Name.trim(),
            Region: row.Region.trim(),
            Status: row.Status.trim(),
        });
    }

    // 4. Example Chapter Members
    for (const row of readCsv(join(dataDir, 'chapter-members.csv'))) {
        const firstName = row.FirstName.trim();
        const lastName = row.LastName.trim();
        addRecord(
            'example-chapter-members',
            slugifyMemberName(firstName, lastName),
            EXAMPLE_CHAPTER_MEMBERS_ENTITY,
            row.ID,
            {
                Name: `${firstName} ${lastName}`,
                Chapter: row.Chapter.trim(),
                Email: row.Email.trim(),
                Status: row.Status.trim(),
            },
        );
    }

    // 5. Example Chapter Banner Component & Space Grant
    addRecord('components', 'example-chapter-banner', COMPONENTS_ENTITY, EXAMPLE_COMPONENT_ID, {
        Name: 'Example: Chapter Banner',
        Namespace: 'Collaboration/Examples',
        Version: '1.0.0',
    });
    addRecord('space-grants', 'example-chapter-banner', SPACE_GRANTS_ENTITY, EXAMPLE_COMPONENT_GRANT_ID, {
        Name: 'Chapter banner',
        Kind: 'Component',
        Band: 'Team',
    });

    // 6. Cross-Stack Enterprise Companies, Organizations & Tasks (from enterprise-ids.ts)
    addRecord('enterprise-companies', 'meridian', COMPANIES_ENTITY, MERIDIAN_COMPANY_ID, {
        Name: ENTERPRISE_ORG_NAMES.meridian.slice(0, 50),
    });
    addRecord('enterprise-companies', 'northstar', COMPANIES_ENTITY, NORTHSTAR_COMPANY_ID, {
        Name: ENTERPRISE_ORG_NAMES.northstar.slice(0, 50),
    });
    addRecord('enterprise-companies', 'solstice', COMPANIES_ENTITY, SOLSTICE_COMPANY_ID, {
        Name: ENTERPRISE_ORG_NAMES.solstice.slice(0, 50),
    });

    addRecord('enterprise-organizations', 'meridian', ORGANIZATIONS_ENTITY, MERIDIAN_ORG_ID, {
        Name: ENTERPRISE_ORG_NAMES.meridian,
    });
    addRecord('enterprise-organizations', 'northstar', ORGANIZATIONS_ENTITY, NORTHSTAR_ORG_ID, {
        Name: ENTERPRISE_ORG_NAMES.northstar,
    });
    addRecord('enterprise-organizations', 'solstice', ORGANIZATIONS_ENTITY, SOLSTICE_ORG_ID, {
        Name: ENTERPRISE_ORG_NAMES.solstice,
    });

    addRecord('enterprise-tasks', 'northstar-program', TASKS_ENTITY, NORTHSTAR_PROGRAM_TASK_ID, {
        Name: 'Northstar ERP Modernization Program',
        Organization: 'northstar',
    });
    addRecord('enterprise-tasks', 'northstar-phase1', TASKS_ENTITY, NORTHSTAR_PHASE1_TASK_ID, {
        Name: 'Northstar Phase 1 Cutover Readiness',
        Organization: 'northstar',
    });
    addRecord('enterprise-tasks', 'northstar-signoff', TASKS_ENTITY, NORTHSTAR_SIGNOFF_TASK_ID, {
        Name: 'Warehouse Integration Sign-Off',
        Organization: 'northstar',
    });
    addRecord('enterprise-tasks', 'solstice-program', TASKS_ENTITY, SOLSTICE_PROGRAM_TASK_ID, {
        Name: 'Solstice Fleet Telemetry Rollout',
        Organization: 'solstice',
    });
    addRecord('enterprise-tasks', 'solstice-calibration', TASKS_ENTITY, SOLSTICE_CALIBRATION_TASK_ID, {
        Name: 'Cold-Chain Sensor Calibration',
        Organization: 'solstice',
    });

    return sortObjectKeys(records);
}

const COLLABORATION_SECURITY_EXPECTATIONS: readonly WorldManifestSecurityExpectation[] = [
    { Identity: 'bea', Entity: 'MJ_BizApps_Common: People', Field: 'Email', Operation: 'read', Expect: 'allow' },
    { Identity: 'bea', Entity: 'MJ_BizApps_Common: People', Field: 'Phone', Operation: 'read', Expect: 'deny' },
    { Identity: 'bea', Entity: 'MJ_BizApps_Common: People', Field: 'DateOfBirth', Operation: 'read', Expect: 'deny' },
    { Identity: 'bea', Entity: 'MJ_BizApps_Collaboration: Spaces', Operation: 'read', Expect: 'allow' },
    { Identity: 'harper', Entity: 'MJ_BizApps_Collaboration: Spaces', Operation: 'read', Expect: 'allow' },
    { Identity: 'remy', Entity: 'MJ_BizApps_Collaboration: Space Items', Operation: 'read', Expect: 'deny' },
    { Identity: 'pat', Entity: 'MJ_BizApps_Collaboration: Space Items', Operation: 'read', Expect: 'deny' },
];

const COLLABORATION_UI_COVERAGE_MAP: readonly WorldManifestUiCoverageEntry[] = [
    {
        AppName: 'Collaboration',
        DashboardOrResource: 'Spaces',
        RequiredTestIds: ['REG-COLLAB-0001', 'REG-COLLAB-0002'],
    },
];

function mergeManifests(upstreams: readonly WorldManifest[], self: WorldManifest): WorldManifest {
    const mergedLayers: WorldManifestLayer[] = [];
    const seenLayers = new Map<string, WorldManifestLayer>();
    const mergedIdentities: Record<string, WorldManifestIdentity> = {};
    const mergedRecords: Record<string, WorldManifestRecord> = {};
    const mergedSecurity: WorldManifestSecurityExpectation[] = [];
    const seenSecurityKeys = new Set<string>();
    const mergedUi: WorldManifestUiCoverageEntry[] = [];
    const seenUiKeys = new Set<string>();

    const pushLayer = (layer: WorldManifestLayer): void => {
        const existing = seenLayers.get(layer.AppSlug);
        if (existing) {
            if (existing.Version !== layer.Version || existing.GitSha !== layer.GitSha) {
                throw new Error(
                    `Conflicting layer metadata for "${layer.AppSlug}": ` +
                    `${existing.Version}@${existing.GitSha} vs ${layer.Version}@${layer.GitSha}`,
                );
            }
            return;
        }
        seenLayers.set(layer.AppSlug, layer);
        mergedLayers.push(layer);
    };

    const mergeSecurityEntry = (entry: WorldManifestSecurityExpectation): void => {
        const key = `${entry.Identity}|${entry.Entity}|${entry.Field ?? ''}|${entry.Operation}|${entry.Expect}`;
        if (!seenSecurityKeys.has(key)) {
            seenSecurityKeys.add(key);
            mergedSecurity.push(entry);
        }
    };

    const mergeUiEntry = (entry: WorldManifestUiCoverageEntry): void => {
        const key = `${entry.AppName}|${entry.DashboardOrResource ?? ''}|${entry.RequiredTestIds.join(',')}`;
        if (!seenUiKeys.has(key)) {
            seenUiKeys.add(key);
            mergedUi.push(entry);
        }
    };

    for (const source of [...upstreams, self]) {
        const validated = validateWorldManifest(source);
        if (!validated.valid || !validated.manifest) {
            throw new Error(`Cannot merge invalid WorldManifest: ${validated.errors.join('; ')}`);
        }
        const manifest = validated.manifest;
        for (const layer of manifest.Layers) {
            pushLayer(layer);
        }
        pushLayer(manifest.Layer);

        for (const [identityKey, identity] of Object.entries(manifest.Identities)) {
            const existing = mergedIdentities[identityKey];
            if (existing && normalizeUuid(existing.UserId) !== normalizeUuid(identity.UserId)) {
                throw new Error(
                    `Conflicting identity UUID for "${identityKey}": upstream ${existing.UserId} vs ${manifest.Layer.AppSlug} ${identity.UserId}`,
                );
            }
            if (!existing) {
                mergedIdentities[identityKey] = {
                    ...identity,
                    ...(identity.RoleNames ? { RoleNames: [...identity.RoleNames] } : {}),
                };
            }
        }

        for (const [recordKey, record] of Object.entries(manifest.Records)) {
            const existing = mergedRecords[recordKey];
            if (existing && (existing.Entity !== record.Entity || !recordIdsEqual(existing.Id, record.Id))) {
                throw new Error(
                    `Conflicting record "${recordKey}": (${existing.Entity}, ${existing.Id}) vs (${record.Entity}, ${record.Id})`,
                );
            }
            if (!existing) {
                mergedRecords[recordKey] = {
                    ...record,
                    KeyFields: { ...record.KeyFields },
                };
            }
        }

        for (const expectation of manifest.SecurityExpectations) {
            mergeSecurityEntry(expectation);
        }
        for (const uiEntry of manifest.UiCoverageMap) {
            mergeUiEntry(uiEntry);
        }
    }

    const composed: WorldManifest = {
        SchemaVersion: 1,
        GeneratedAt: self.GeneratedAt,
        Layer: self.Layer,
        Layers: mergedLayers,
        Identities: sortObjectKeys(mergedIdentities),
        Records: sortObjectKeys(mergedRecords),
        SecurityExpectations: mergedSecurity,
        UiCoverageMap: mergedUi,
    };

    const finalCheck = validateWorldManifest(composed);
    if (!finalCheck.valid || !finalCheck.manifest) {
        throw new Error(`Composed WorldManifest failed validation:\n  - ${finalCheck.errors.join('\n  - ')}`);
    }
    return finalCheck.manifest;
}

export function buildCollaborationWorldManifest(options: BuildManifestOptions = {}): WorldManifest {
    const dataDir = options.dataDir ?? resolveDataDir();
    const version = options.version ?? readAppVersion();
    const gitSha = resolveGitSha(options.gitSha);
    const generatedAt = options.generatedAt ?? new Date().toISOString();
    const hasNewCommitsSincePriorEdge = options.hasNewCommitsSincePriorEdge ?? true;

    const upstreams: WorldManifest[] = [...(options.upstreamManifests ?? [])];
    for (const path of resolveUpstreamManifestPaths(options)) {
        upstreams.push(loadWorldManifestFile(path));
    }

    const layer: WorldManifestLayer = {
        AppSlug: COLLABORATION_APP_SLUG,
        Version: version,
        GitSha: gitSha,
        HasNewCommitsSincePriorEdge: hasNewCommitsSincePriorEdge,
        DependsOn: [...COLLABORATION_DEPENDS_ON],
    };

    const selfManifest: WorldManifest = {
        SchemaVersion: 1,
        GeneratedAt: generatedAt,
        Layer: layer,
        Layers: [layer],
        Identities: buildCanonicalCollaborationIdentities(dataDir),
        Records: buildCanonicalCollaborationRecords(dataDir),
        SecurityExpectations: COLLABORATION_SECURITY_EXPECTATIONS.map((e) => ({ ...e })),
        UiCoverageMap: COLLABORATION_UI_COVERAGE_MAP.map((u) => ({
            ...u,
            RequiredTestIds: [...u.RequiredTestIds],
        })),
    };

    return mergeManifests(upstreams, selfManifest);
}

/**
 * Verifies in a single batched `RunViews` round-trip that every canonical
 * `mj-bizapps-collaboration` identity (`MJ: Users`) and record exists in the live
 * database with its exact hardcoded RFC-4122 UUID.
 */
export async function verifyLiveWorldIds(
    provider: IMetadataProvider,
    user: UserInfo,
    manifest: WorldManifest,
): Promise<void> {
    const idsByEntity = new Map<string, Array<{ label: string; id: string }>>();
    const enqueue = (entityName: string, label: string, id: string): void => {
        let bucket = idsByEntity.get(entityName);
        if (!bucket) {
            bucket = [];
            idsByEntity.set(entityName, bucket);
        }
        bucket.push({ label, id: assertValidRfc4122Uuid(id, label) });
    };

    for (const [identityKey, identity] of Object.entries(manifest.Identities)) {
        if (identity.AppSlug !== COLLABORATION_APP_SLUG) {
            continue;
        }
        enqueue(USERS_ENTITY, `Identities.${identityKey}`, identity.UserId);
    }
    for (const [recordKey, record] of Object.entries(manifest.Records)) {
        if (record.AppSlug !== COLLABORATION_APP_SLUG) {
            continue;
        }
        enqueue(record.Entity, `Records.${recordKey}`, record.Id);
    }

    const entityEntries = [...idsByEntity.entries()];
    if (entityEntries.length === 0) {
        return;
    }

    const view = RunView.FromMetadataProvider(provider);
    const params = entityEntries.map(([entityName, items]) => ({
        EntityName: entityName,
        ExtraFilter: `ID IN (${items.map((item) => `'${item.id}'`).join(', ')})`,
        Fields: ['ID'],
        MaxRows: items.length + 10,
        ResultType: 'simple' as const,
        BypassCache: true,
    }));

    const results = await view.RunViews<LiveIdRow>(params, user);
    entityEntries.forEach(([entityName, items], index) => {
        const res = results[index];
        if (!res?.Success) {
            throw new Error(`Live WorldManifest verification failed for ${entityName}: ${res?.ErrorMessage ?? 'unknown error'}`);
        }
        const liveIds = new Set((res.Results ?? []).map((row) => row.ID.trim().toLowerCase()));
        for (const item of items) {
            assertLiveIdMatchesCanonical(item.label, item.id, liveIds);
        }
    });
}

export function resolveWorldVariables(template: string, manifest: WorldManifest): string {
    return template.replace(/\{\{(world\.[A-Za-z0-9_.-]+)\}\}/g, (_match, rawPath: string) => {
        if (rawPath === 'world.schemaVersion') {
            return String(manifest.SchemaVersion);
        }
        if (rawPath === 'world.generatedAt') {
            return manifest.GeneratedAt;
        }
        if (rawPath.startsWith('world.layer.')) {
            const prop = rawPath.slice('world.layer.'.length);
            switch (prop) {
                case 'AppSlug': return manifest.Layer.AppSlug;
                case 'Version': return manifest.Layer.Version;
                case 'GitSha': return manifest.Layer.GitSha;
                case 'HasNewCommitsSincePriorEdge': return String(manifest.Layer.HasNewCommitsSincePriorEdge);
                default:
                    throw new Error(`Unknown WorldManifest placeholder: {{${rawPath}}}`);
            }
        }
        if (rawPath.startsWith('world.identities.')) {
            const remainder = rawPath.slice('world.identities.'.length);
            const exact = manifest.Identities[remainder];
            if (exact) {
                return exact.UserId;
            }
            const lastDot = remainder.lastIndexOf('.');
            if (lastDot !== -1) {
                const identityKey = remainder.slice(0, lastDot);
                const fieldName = remainder.slice(lastDot + 1);
                const identity = manifest.Identities[identityKey];
                if (identity) {
                    const value = getCaseInsensitiveProp(
                        identity as object as Record<string, object | string | number | boolean | string[] | null | undefined>,
                        fieldName,
                    );
                    if (value !== undefined && value !== null) {
                        return Array.isArray(value) ? JSON.stringify(value) : String(value);
                    }
                }
            }
            throw new Error(`Unknown WorldManifest identity placeholder: {{${rawPath}}}`);
        }
        if (rawPath.startsWith('world.records.')) {
            const remainder = rawPath.slice('world.records.'.length);
            const exact = manifest.Records[remainder];
            if (exact) {
                return exact.Id;
            }
            const keyFieldsMarker = '.KeyFields.';
            const markerIndex = remainder.indexOf(keyFieldsMarker);
            if (markerIndex !== -1) {
                const recordKey = remainder.slice(0, markerIndex);
                const fieldName = remainder.slice(markerIndex + keyFieldsMarker.length);
                const record = manifest.Records[recordKey];
                if (!record || !(fieldName in record.KeyFields)) {
                    throw new Error(`Unknown WorldManifest record KeyField placeholder: {{${rawPath}}}`);
                }
                const fieldValue = record.KeyFields[fieldName];
                if (fieldValue === null) {
                    throw new Error(`WorldManifest record KeyField is null for placeholder: {{${rawPath}}}`);
                }
                return String(fieldValue);
            }
            const lastDot = remainder.lastIndexOf('.');
            if (lastDot !== -1) {
                const recordKey = remainder.slice(0, lastDot);
                const prop = remainder.slice(lastDot + 1);
                const record = manifest.Records[recordKey];
                if (record) {
                    if (prop === 'Id') return record.Id;
                    if (prop === 'Entity') return record.Entity;
                    if (prop === 'AppSlug') return record.AppSlug;
                }
            }
            throw new Error(`Unknown WorldManifest record placeholder: {{${rawPath}}}`);
        }
        throw new Error(`Unknown WorldManifest placeholder: {{${rawPath}}}`);
    });
}

export function serializeWorldManifest(manifest: WorldManifest): string {
    return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function writeWorldManifestFile(outputPath: string, manifest: WorldManifest): string {
    const resolved = resolve(outputPath);
    mkdirSync(dirname(resolved), { recursive: true });
    writeFileSync(resolved, serializeWorldManifest(manifest), 'utf8');
    return resolved;
}

export function exportWorldManifest(options: ExportManifestOptions = {}): {
    manifest: WorldManifest;
    outputPath: string;
} {
    const manifest = buildCollaborationWorldManifest(options);
    const outputPath = options.outputPath ?? options.config?.worldManifestPath ?? join(resolveRepoRoot(), DEFAULT_WORLD_MANIFEST_FILENAME);
    const writtenPath = writeWorldManifestFile(outputPath, manifest);
    return { manifest, outputPath: writtenPath };
}

function readConfigString(config: IntegrationCheckContext['Config'], key: string): string | undefined {
    const value = config?.[key];
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function readConfigBoolean(config: IntegrationCheckContext['Config'], key: string): boolean | undefined {
    const value = config?.[key];
    return typeof value === 'boolean' ? value : undefined;
}

function readConfigStringArray(config: IntegrationCheckContext['Config'], key: string): string[] {
    const value = config?.[key];
    if (!Array.isArray(value)) {
        return [];
    }
    return value
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim());
}

/**
 * Integration-check entry point (`collab-world.CW5`):
 * reads upstream and output manifest paths from `ctx.Config` (falling back to
 * `*_WORLD_MANIFEST_PATH` / `WORLD_MANIFEST_OUTPUT` env vars), builds the
 * composed PascalCase `WorldManifest`, verifies every canonical
 * `mj-bizapps-collaboration` identity and record UUID against the live database
 * in a single batched `RunViews` call, and writes the emitted JSON file.
 */
export async function verifyAndEmitCollaborationWorldManifest(
    ctx: IntegrationCheckContext,
): Promise<{ manifest: WorldManifest; outputPath: string }> {
    const requireUpstreams = readConfigBoolean(ctx.Config, 'requireUpstreamManifests') === true;
    const candidateUpstreamPaths: string[] = [];
    const seen = new Set<string>();
    const addCandidate = (rawPath?: string): void => {
        const trimmed = rawPath?.trim();
        if (!trimmed) {
            return;
        }
        const resolved = resolve(trimmed);
        if (!seen.has(resolved)) {
            seen.add(resolved);
            candidateUpstreamPaths.push(resolved);
        }
    };

    for (const path of readConfigStringArray(ctx.Config, 'upstreamManifestPaths')) {
        addCandidate(path);
    }
    addCandidate(readConfigString(ctx.Config, 'coreMjManifestPath') ?? process.env.CORE_MJ_WORLD_MANIFEST_PATH);
    addCandidate(readConfigString(ctx.Config, 'commonManifestPath') ?? process.env.COMMON_WORLD_MANIFEST_PATH);
    addCandidate(readConfigString(ctx.Config, 'tasksManifestPath') ?? process.env.TASKS_WORLD_MANIFEST_PATH);

    const existingUpstreamPaths: string[] = [];
    for (const candidate of candidateUpstreamPaths) {
        if (existsSync(candidate)) {
            existingUpstreamPaths.push(candidate);
        } else if (requireUpstreams) {
            throw new Error(`Required upstream WorldManifest not found at ${candidate}`);
        } else {
            console.warn(`[verifyAndEmitCollaborationWorldManifest] Optional upstream manifest not found; skipping: ${candidate}`);
        }
    }

    const version = readConfigString(ctx.Config, 'version') ?? readConfigString(ctx.Config, 'worldManifestVersion') ?? readAppVersion();
    const hasExplicitGitSha = ctx.Config !== undefined && Object.prototype.hasOwnProperty.call(ctx.Config, 'gitSha');
    const rawGitSha = hasExplicitGitSha ? ctx.Config?.gitSha : undefined;
    if (hasExplicitGitSha && typeof rawGitSha !== 'string') {
        throw new Error('Config.gitSha must be a 40-character hexadecimal string when provided.');
    }
    const gitSha = typeof rawGitSha === 'string' ? rawGitSha : undefined;
    const generatedAt = readConfigString(ctx.Config, 'generatedAt');
    const hasNewCommits = readConfigBoolean(ctx.Config, 'hasNewCommitsSincePriorEdge');
    const outputPath =
        readConfigString(ctx.Config, 'worldManifestOutput') ??
        readConfigString(ctx.Config, 'outputPath') ??
        readConfigString(ctx.Config, 'worldManifestPath') ??
        process.env.WORLD_MANIFEST_OUTPUT?.trim() ??
        join(resolveRepoRoot(), DEFAULT_WORLD_MANIFEST_FILENAME);

    const manifest = buildCollaborationWorldManifest({
        version,
        gitSha,
        generatedAt,
        hasNewCommitsSincePriorEdge: hasNewCommits,
        upstreamManifestPaths: existingUpstreamPaths,
    });

    await verifyLiveWorldIds(ctx.Provider, ctx.User, manifest);
    const writtenPath = writeWorldManifestFile(outputPath, manifest);
    return { manifest, outputPath: writtenPath };
}

function parseCliArgs(argv: readonly string[]): ExportManifestOptions {
    const opts: ExportManifestOptions = {};
    const upstreamPaths: string[] = [];
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = argv[i + 1];
        if (arg === '--out' && next) {
            opts.outputPath = next;
            i += 1;
        } else if (arg === '--git-sha' && next) {
            opts.gitSha = next;
            i += 1;
        } else if (arg === '--generated-at' && next) {
            opts.generatedAt = next;
            i += 1;
        } else if (arg === '--common-manifest' && next) {
            upstreamPaths.push(next);
            i += 1;
        } else if (arg === '--tasks-manifest' && next) {
            upstreamPaths.push(next);
            i += 1;
        } else if (arg === '--core-manifest' && next) {
            upstreamPaths.push(next);
            i += 1;
        } else if (arg === '--upstream' && next) {
            upstreamPaths.push(next);
            i += 1;
        }
    }
    if (upstreamPaths.length > 0) {
        opts.upstreamManifestPaths = upstreamPaths;
    }
    return opts;
}

const isMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isMain) {
    const opts = parseCliArgs(process.argv.slice(2));
    const { manifest, outputPath } = exportWorldManifest(opts);
    console.log(
        `Exported ${COLLABORATION_APP_SLUG} WorldManifest (${Object.keys(manifest.Identities).length} identities, ` +
        `${Object.keys(manifest.Records).length} records) -> ${outputPath}`,
    );
}
