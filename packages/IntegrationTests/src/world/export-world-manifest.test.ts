import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { IMetadataProvider, RunViewResult, UserInfo } from '@memberjunction/core';
import { RunView } from '@memberjunction/core';
import type { IntegrationCheckContext } from '@memberjunction/testing-integration/registry';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    buildCollaborationWorldManifest,
    COLLABORATION_APP_SLUG,
    EXAMPLE_COMPONENT_GRANT_ID,
    EXAMPLE_COMPONENT_ID,
    exportWorldManifest,
    GIT_SHA_RE,
    isValidGitSha,
    isValidRfc4122Uuid,
    readAppVersion,
    resolveRepoRoot,
    resolveWorldVariables,
    serializeWorldManifest,
    validateWorldManifest,
    verifyAndEmitCollaborationWorldManifest,
    verifyLiveWorldIds,
    type WorldManifest,
} from './export-world-manifest.js';

const FIXED_VERSION = '7.2.0';
const FIXED_GIT_SHA = '0000000000000000000000000000000000000000';
const FIXED_GENERATED_AT = '2026-12-22T00:00:00.000Z';

const FIXTURES_DIR = resolve(
    resolveRepoRoot(),
    'packages/IntegrationTests/src/world/__fixtures__',
);
const SNAPSHOT_PATH = join(FIXTURES_DIR, 'world-manifest.collaboration.snapshot.json');
const COMMON_FIXTURE_PATH = join(FIXTURES_DIR, 'world-manifest.common.fixture.json');
const TASKS_FIXTURE_PATH = join(FIXTURES_DIR, 'world-manifest.tasks.fixture.json');

const MANIFEST_ENV_KEYS = [
    'CORE_MJ_WORLD_MANIFEST_PATH',
    'COMMON_WORLD_MANIFEST_PATH',
    'TASKS_WORLD_MANIFEST_PATH',
    'WORLD_MANIFEST_OUTPUT',
] as const;

const MJ_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MJ_VALID_OPS = new Set(['read', 'create', 'update', 'delete', 'execute']);

/**
 * Mirrors MemberJunction's `ValidateWorldManifest` (`@memberjunction/testing-engine`)
 * so tests catch any drift from the locked PascalCase contract immediately.
 */
function assertMatchesMjWorldManifestContract(manifest: WorldManifest): void {
    expect(manifest.SchemaVersion).toBe(1);
    expect(typeof manifest.GeneratedAt).toBe('string');
    expect(Number.isNaN(Date.parse(manifest.GeneratedAt))).toBe(false);

    const checkLayer = (layer: WorldManifest['Layer']): void => {
        expect(typeof layer.AppSlug).toBe('string');
        expect(layer.AppSlug.trim().length).toBeGreaterThan(0);
        expect(typeof layer.Version).toBe('string');
        expect(layer.Version.trim().length).toBeGreaterThan(0);
        expect(typeof layer.GitSha).toBe('string');
        expect(GIT_SHA_RE.test(layer.GitSha), `${layer.AppSlug}.GitSha must be 40-hex`).toBe(true);
        expect(typeof layer.HasNewCommitsSincePriorEdge).toBe('boolean');
        expect(Array.isArray(layer.DependsOn)).toBe(true);
        for (const dep of layer.DependsOn) {
            expect(typeof dep).toBe('string');
            expect(dep.trim().length).toBeGreaterThan(0);
        }
    };

    checkLayer(manifest.Layer);
    expect(Array.isArray(manifest.Layers)).toBe(true);
    for (const layer of manifest.Layers) {
        checkLayer(layer);
    }

    for (const [key, identity] of Object.entries(manifest.Identities)) {
        expect(typeof identity, `Identities.${key} must be an object`).toBe('object');
        expect(identity).not.toBeNull();
        expect(MJ_UUID_RE.test(identity.UserId), `Identities.${key}.UserId must be a UUID`).toBe(true);
        expect(identity.Email.trim().length, `Identities.${key}.Email must be non-empty`).toBeGreaterThan(0);
        expect(identity.AppSlug.trim().length, `Identities.${key}.AppSlug must be non-empty`).toBeGreaterThan(0);
        if (identity.RoleNames !== undefined) {
            expect(Array.isArray(identity.RoleNames)).toBe(true);
            for (const role of identity.RoleNames) {
                expect(role.trim().length).toBeGreaterThan(0);
            }
        }
    }

    for (const [key, record] of Object.entries(manifest.Records)) {
        expect(record.Entity.trim().length, `Records.${key}.Entity must be non-empty`).toBeGreaterThan(0);
        expect(record.Id.trim().length, `Records.${key}.Id must be non-empty`).toBeGreaterThan(0);
        expect(record.AppSlug.trim().length, `Records.${key}.AppSlug must be non-empty`).toBeGreaterThan(0);
    }

    for (const exp of manifest.SecurityExpectations) {
        expect(exp.Identity.trim().length).toBeGreaterThan(0);
        expect(exp.Entity.trim().length).toBeGreaterThan(0);
        expect(MJ_VALID_OPS.has(exp.Operation)).toBe(true);
        expect(exp.Expect === 'allow' || exp.Expect === 'deny').toBe(true);
    }

    for (const ui of manifest.UiCoverageMap) {
        expect(ui.AppName.trim().length).toBeGreaterThan(0);
        expect(Array.isArray(ui.RequiredTestIds)).toBe(true);
        for (const id of ui.RequiredTestIds) {
            expect(id.trim().length).toBeGreaterThan(0);
        }
    }
}

function withClearedManifestEnv<T>(fn: () => T): T {
    const saved = new Map<string, string | undefined>();
    for (const key of MANIFEST_ENV_KEYS) {
        saved.set(key, process.env[key]);
        delete process.env[key];
    }
    try {
        return fn();
    } finally {
        for (const [key, val] of saved) {
            if (val === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = val;
            }
        }
    }
}

function createRunViewsMock(omitIds: ReadonlySet<string> = new Set()) {
    return vi.fn(
        async (params: Array<{ EntityName: string; ExtraFilter?: string }>): Promise<Array<RunViewResult<{ ID: string }>>> =>
            params.map((p) => {
                const matches = [...(p.ExtraFilter ?? '').matchAll(/'([0-9A-Fa-f-]{36})'/g)]
                    .filter((m) => !omitIds.has(m[1].toUpperCase()))
                    .map((m) => ({ ID: m[1] }));
                return {
                    Success: true,
                    Results: matches,
                    UserViewRunID: 'mock-run-id',
                    RowCount: matches.length,
                    TotalRowCount: matches.length,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }),
    );
}

interface TestAuthBinding {
    domains?: string[];
    method?: {
        Type?: string;
        Key?: string;
        HeaderName?: string;
    };
}

interface TestJsonDoc {
    fields?: {
        InputDefinition?: {
            goal?: string;
            startUrl?: string;
            allowedDomains?: string[];
            auth?: {
                bindings?: TestAuthBinding[];
            };
        };
        ExpectedOutcomes?: {
            summary?: string;
            judgeValidationCriteria?: string[];
        };
        Configuration?: {
            oracles?: Array<{
                type: string;
                criteria?: string;
                maxErrors?: number;
                config?: {
                    criteria?: string[];
                };
            }>;
        };
    };
}

const tempDirs: string[] = [];

afterEach(() => {
    vi.restoreAllMocks();
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) {
            rmSync(dir, { recursive: true, force: true });
        }
    }
});

describe('export-world-manifest (mj-bizapps-collaboration)', () => {
    it('matches the committed byte-for-byte snapshot fixture with pinned version and cleared env', () => {
        const actual = withClearedManifestEnv(() => {
            const manifest = buildCollaborationWorldManifest({
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
            });
            assertMatchesMjWorldManifestContract(manifest);
            return serializeWorldManifest(manifest);
        });
        const expected = readFileSync(SNAPSHOT_PATH, 'utf8');
        expect(actual).toBe(expected);
    });

    it('emits strict PascalCase WorldManifest matching mj-app.json version, identity objects, and RFC-4122 UUIDs', () => {
        const manifest = withClearedManifestEnv(() =>
            buildCollaborationWorldManifest({
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
            }),
        );
        assertMatchesMjWorldManifestContract(manifest);
        expect(manifest.SchemaVersion).toBe(1);
        expect(manifest.Layer).toEqual({
            AppSlug: COLLABORATION_APP_SLUG,
            Version: readAppVersion(),
            GitSha: FIXED_GIT_SHA,
            HasNewCommitsSincePriorEdge: true,
            DependsOn: ['core-mj', 'mj-bizapps-common', 'mj-bizapps-tasks'],
        });
        expect(manifest.Layers).toEqual([manifest.Layer]);

        const identities = Object.entries(manifest.Identities);
        expect(identities.length).toBe(16);
        for (const [key, identity] of identities) {
            expect(isValidRfc4122Uuid(identity.UserId), `Identity ${key} must be valid RFC-4122 UUID`).toBe(true);
            expect(identity.Email).toContain('@collab-world.example');
            expect(identity.AppSlug).toBe(COLLABORATION_APP_SLUG);
            expect(identity.RoleNames?.length).toBe(1);
        }
        expect(manifest.Identities.ada).toEqual({
            UserId: 'D2000001-0000-4000-8000-000000000001',
            Email: 'ada.owner@collab-world.example',
            AppSlug: COLLABORATION_APP_SLUG,
            Description: 'Ada Owner (staff)',
            RoleNames: ['UI'],
        });

        const records = Object.entries(manifest.Records);
        expect(records.length).toBeGreaterThanOrEqual(39);
        for (const [key, record] of records) {
            expect(key.startsWith(`${COLLABORATION_APP_SLUG}.`), `Record key ${key} must use app prefix`).toBe(true);
            expect(record.AppSlug).toBe(COLLABORATION_APP_SLUG);
            expect(isValidRfc4122Uuid(record.Id), `Record ${key} must be valid RFC-4122 UUID`).toBe(true);
            expect(record.Entity.length).toBeGreaterThan(0);
            expect(typeof record.KeyFields.Name).toBe('string');
        }

        const loadWorldSource = readFileSync(
            resolve(resolveRepoRoot(), 'packages/IntegrationTests/src/world/load-world.ts'),
            'utf8',
        );
        expect(loadWorldSource).toContain(EXAMPLE_COMPONENT_ID);
        expect(loadWorldSource).toContain(EXAMPLE_COMPONENT_GRANT_ID);
    });

    it('merges the real RF-COMMON-1 and RF-TASKS-1 upstream fixtures cleanly via config paths', () => {
        const dir = mkdtempSync(join(tmpdir(), 'rf-collab-manifest-'));
        tempDirs.push(dir);
        const outPath = join(dir, 'world-manifest.collaboration.json');

        const { manifest, outputPath } = withClearedManifestEnv(() =>
            exportWorldManifest({
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
                outputPath: outPath,
                config: {
                    commonManifestPath: COMMON_FIXTURE_PATH,
                    tasksManifestPath: TASKS_FIXTURE_PATH,
                },
            }),
        );

        assertMatchesMjWorldManifestContract(manifest);
        expect(outputPath).toBe(outPath);
        expect(manifest.Layers.map((l) => l.AppSlug)).toEqual([
            'mj-bizapps-common',
            'mj-bizapps-tasks',
            'mj-bizapps-collaboration',
        ]);
        // Real camelCase keys from mj-bizapps-common and mj-bizapps-tasks fixtures
        expect(manifest.Records['mj-bizapps-common.addressLinks.bcp-hq']?.Id).toBe('F597E0D6-C85C-4EA1-9381-84E999D63C03');
        expect(manifest.Records['mj-bizapps-tasks.meetingAttendees.q4-executive-alignment-syncsarah-connortask-world-test']?.Id).toBe(
            '9DC22DD7-9BCE-47AC-807C-84D856035243',
        );
        expect(manifest.Records['mj-bizapps-collaboration.spaces.northwind']?.Id).toBe('C1000001-0000-4000-8000-000000000001');
        expect(manifest.Identities.ada?.UserId).toBe('D2000001-0000-4000-8000-000000000001');
        expect(manifest.UiCoverageMap.some((u) => u.AppName === 'Common')).toBe(true);
        expect(manifest.UiCoverageMap.some((u) => u.AppName === 'Tasks')).toBe(true);
        expect(manifest.UiCoverageMap.some((u) => u.AppName === 'Collaboration')).toBe(true);
    });

    it('accepts upstream execute security expectations, non-UUID record IDs, and identity objects while keeping strict UUID rules for collab', () => {
        const coreMjUpstream: WorldManifest = {
            SchemaVersion: 1,
            GeneratedAt: FIXED_GENERATED_AT,
            Layer: {
                AppSlug: 'core-mj',
                Version: '6.3.0',
                GitSha: '3333333333333333333333333333333333333333',
                HasNewCommitsSincePriorEdge: false,
                DependsOn: [],
            },
            Layers: [
                {
                    AppSlug: 'core-mj',
                    Version: '6.3.0',
                    GitSha: '3333333333333333333333333333333333333333',
                    HasNewCommitsSincePriorEdge: false,
                    DependsOn: [],
                },
            ],
            Identities: {
                systemOwner: {
                    UserId: 'ECAFCCEC-6A37-EF11-86D4-000D3A4E707E',
                    Email: 'owner@core-mj.test',
                    AppSlug: 'core-mj',
                    RoleNames: ['Developer'],
                    TenantKey: 'default',
                },
            },
            Records: {
                'world.mj.queries.revenueByRegion': {
                    Entity: 'MJ: Queries',
                    Id: 'revenue-by-region-slug',
                    AppSlug: 'core-mj',
                    KeyFields: { Name: 'Revenue By Region' },
                },
            },
            SecurityExpectations: [
                { Identity: 'systemOwner', Entity: 'MJ: Actions', Operation: 'execute', Expect: 'allow' },
            ],
            UiCoverageMap: [
                { AppName: 'Explorer', RequiredTestIds: ['T001'] },
            ],
        };

        const composed = withClearedManifestEnv(() =>
            buildCollaborationWorldManifest({
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
                upstreamManifests: [coreMjUpstream],
            }),
        );
        assertMatchesMjWorldManifestContract(composed);
        expect(composed.Records['world.mj.queries.revenueByRegion']?.Id).toBe('revenue-by-region-slug');
        expect(composed.Identities.systemOwner?.UserId).toBe('ECAFCCEC-6A37-EF11-86D4-000D3A4E707E');
        expect(composed.SecurityExpectations.some((s) => s.Operation === 'execute')).toBe(true);
    });

    it('rejects nil UUIDs, duplicate collab IDs per entity, and conflicting upstream identities', () => {
        const invalidNil = buildCollaborationWorldManifest({
            version: FIXED_VERSION,
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        invalidNil.Identities.ada.UserId = '00000000-0000-0000-0000-000000000000';
        expect(validateWorldManifest(invalidNil).valid).toBe(false);

        const duplicateEntityId = buildCollaborationWorldManifest({
            version: FIXED_VERSION,
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        duplicateEntityId.Records['mj-bizapps-collaboration.spaces.discovery'].Id =
            duplicateEntityId.Records['mj-bizapps-collaboration.spaces.northwind'].Id;
        const dupResult = validateWorldManifest(duplicateEntityId);
        expect(dupResult.valid).toBe(false);
        expect(dupResult.errors.some((e) => e.includes('Duplicate record UUID'))).toBe(true);

        const nonUuidCollabRecord = buildCollaborationWorldManifest({
            version: FIXED_VERSION,
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        nonUuidCollabRecord.Records['mj-bizapps-collaboration.spaces.northwind'].Id = 'not-a-uuid';
        expect(validateWorldManifest(nonUuidCollabRecord).valid).toBe(false);

        const conflictingUpstream: WorldManifest = {
            ...JSON.parse(readFileSync(COMMON_FIXTURE_PATH, 'utf8')) as WorldManifest,
            Identities: {
                ada: {
                    UserId: 'A9999999-0000-4000-8000-000000000099',
                    Email: 'ada.conflict@example.test',
                    AppSlug: 'mj-bizapps-common',
                },
            },
        };
        expect(() =>
            buildCollaborationWorldManifest({
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
                upstreamManifests: [conflictingUpstream],
            }),
        ).toThrow(/Conflicting identity UUID/);
    });

    it('enforces strict 40-hex GitSha across emitters, validators, and env vars', () => {
        const badShas = ['', 'unknown', 'abc1234', 'a'.repeat(39), 'a'.repeat(41), 'z'.repeat(40)];
        for (const badSha of badShas) {
            expect(isValidGitSha(badSha), `isValidGitSha("${badSha}")`).toBe(false);
            expect(() =>
                buildCollaborationWorldManifest({
                    version: FIXED_VERSION,
                    gitSha: badSha,
                    generatedAt: FIXED_GENERATED_AT,
                }),
            ).toThrow(/40-hex/);
        }

        const upperSha = 'ABCDEF0123456789ABCDEF0123456789ABCDEF01';
        expect(isValidGitSha(upperSha)).toBe(true);
        const upperManifest = buildCollaborationWorldManifest({
            version: FIXED_VERSION,
            gitSha: upperSha,
            generatedAt: FIXED_GENERATED_AT,
        });
        expect(upperManifest.Layer.GitSha).toBe(upperSha);

        const badLayerManifest = buildCollaborationWorldManifest({
            version: FIXED_VERSION,
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        badLayerManifest.Layer.GitSha = 'unknown';
        expect(validateWorldManifest(badLayerManifest).valid).toBe(false);

        const badLayersEntry = buildCollaborationWorldManifest({
            version: FIXED_VERSION,
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        badLayersEntry.Layers[0].GitSha = 'deadbeef';
        expect(validateWorldManifest(badLayersEntry).valid).toBe(false);

        const previousSha = process.env.GIT_SHA;
        try {
            process.env.GIT_SHA = 'not-a-40-hex-sha';
            expect(() =>
                buildCollaborationWorldManifest({
                    version: FIXED_VERSION,
                    generatedAt: FIXED_GENERATED_AT,
                }),
            ).toThrow(/40-hex/);

            delete process.env.GIT_SHA;
            const resolvedManifest = buildCollaborationWorldManifest({
                version: FIXED_VERSION,
                generatedAt: FIXED_GENERATED_AT,
            });
            expect(resolvedManifest.Layer.GitSha).toMatch(GIT_SHA_RE);
            expect(resolvedManifest.Layer.HasNewCommitsSincePriorEdge).toBe(true);
        } finally {
            if (previousSha !== undefined) {
                process.env.GIT_SHA = previousSha;
            } else {
                delete process.env.GIT_SHA;
            }
        }
    });

    it('declares canonical AppSlug and certification metadata in mj-app.json with zero stale short slugs in snapshot', () => {
        const repoRoot = resolveRepoRoot();
        const mjAppRaw = readFileSync(join(repoRoot, 'mj-app.json'), 'utf8');
        const mjApp = JSON.parse(mjAppRaw) as {
            name: string;
            dependencies?: Record<string, { version: string; repository: string }>;
            certification?: {
                suiteNames?: string[];
                testMetadataDirs?: string[];
                worldSeedScript?: string;
                worldManifestPath?: string;
                regressionSuiteName?: string;
                uiRegressionEnabled?: boolean;
            };
        };
        expect(mjApp.name).toBe('mj-bizapps-collaboration');
        expect(COLLABORATION_APP_SLUG).toBe(mjApp.name);
        expect(Object.keys(mjApp.dependencies ?? {})).toEqual(['mj-bizapps-common', 'mj-bizapps-tasks']);
        expect(mjApp.certification).toEqual({
            suiteNames: [
                'BizApps Collaboration Integration',
                'BizApps Collaboration Release Fortress Integration',
            ],
            testMetadataDirs: [
                'metadata-optional/integration-test',
                'metadata-optional/regression-test',
            ],
            worldSeedScript: 'test-harnesses/seed-world.mjs',
            worldManifestPath: 'world-manifest.collaboration.json',
            regressionSuiteName: 'BizApps Collaboration Regression',
            uiRegressionEnabled: true,
        });

        const cert = mjApp.certification!;
        // metadata-tests depends on __mj_BizAppsCollabExamples and must be pushed by
        // worldSeedScript after migrating that schema — never prematurely via testMetadataDirs.
        expect(cert.testMetadataDirs).not.toContain('metadata-tests');
        const seedScriptPath = resolve(repoRoot, cert.worldSeedScript!);
        expect(existsSync(seedScriptPath)).toBe(true);

        const isolatedRoot = mkdtempSync(join(tmpdir(), 'rf-collab-seed-missing-'));
        tempDirs.push(isolatedRoot);
        const isolatedHarnessDir = join(isolatedRoot, 'test-harnesses');
        mkdirSync(isolatedHarnessDir, { recursive: true });
        const isolatedWrapper = join(isolatedHarnessDir, 'seed-world.mjs');
        copyFileSync(seedScriptPath, isolatedWrapper);
        const missingDistRun = spawnSync(process.execPath, [isolatedWrapper], {
            cwd: isolatedRoot,
            encoding: 'utf8',
        });
        expect(missingDistRun.status).toBe(1);
        expect(missingDistRun.stderr).toContain('Missing compiled world loader');

        const suitesByName = new Map<string, { dir: string; testNames: string[]; primaryKeys: string[] }>();
        // Validate suites across both estate-certify testMetadataDirs and metadata-tests
        // (pushed by seed-world.mjs after provisioning __mj_BizAppsCollabExamples).
        const allSuiteMetadataDirs = [...(cert.testMetadataDirs ?? []), 'metadata-tests'];
        for (const relDir of allSuiteMetadataDirs) {
            const absDir = join(repoRoot, relDir);
            expect(existsSync(absDir)).toBe(true);
            const syncCfg = JSON.parse(readFileSync(join(absDir, '.mj-sync.json'), 'utf8')) as {
                directoryOrder?: string[];
            };
            const order = syncCfg.directoryOrder ?? [];
            const testsIdx = order.indexOf('tests');
            const suitesIdx = order.indexOf('test-suites');
            expect(testsIdx).toBeGreaterThanOrEqual(0);
            expect(suitesIdx).toBeGreaterThan(testsIdx);

            const localTestNames = new Set<string>();
            const testsDir = join(absDir, 'tests');
            for (const file of readdirSync(testsDir)) {
                if (!file.endsWith('.json') || file === '.mj-sync.json') continue;
                const rec = JSON.parse(readFileSync(join(testsDir, file), 'utf8')) as {
                    fields?: { Name?: string };
                };
                if (rec.fields?.Name) {
                    localTestNames.add(rec.fields.Name);
                }
            }

            const suitesDir = join(absDir, 'test-suites');
            for (const file of readdirSync(suitesDir)) {
                if (!file.endsWith('.json') || file === '.mj-sync.json') continue;
                const parsed = JSON.parse(readFileSync(join(suitesDir, file), 'utf8')) as Array<{
                    primaryKey?: { ID?: string };
                    fields?: { Name?: string };
                    relatedEntities?: {
                        'MJ: Test Suite Tests'?: Array<{
                            primaryKey?: { ID?: string };
                            fields?: { TestID?: string };
                        }>;
                    };
                }>;
                for (const suite of parsed) {
                    const suiteName = suite.fields?.Name ?? '';
                    const suitePk = suite.primaryKey?.ID ?? '';
                    expect(isValidRfc4122Uuid(suitePk)).toBe(true);
                    const children = suite.relatedEntities?.['MJ: Test Suite Tests'] ?? [];
                    const primaryKeys = [suitePk];
                    const testNames: string[] = [];
                    for (const child of children) {
                        const childPk = child.primaryKey?.ID ?? '';
                        expect(isValidRfc4122Uuid(childPk)).toBe(true);
                        primaryKeys.push(childPk);
                        const lookup = child.fields?.TestID ?? '';
                        const prefix = '@lookup:MJ: Tests.Name=';
                        expect(lookup.startsWith(prefix)).toBe(true);
                        const targetName = lookup.slice(prefix.length);
                        expect(localTestNames.has(targetName)).toBe(true);
                        testNames.push(targetName);
                    }
                    expect(suitesByName.has(suiteName)).toBe(false);
                    suitesByName.set(suiteName, { dir: relDir, testNames, primaryKeys });
                }
            }
        }

        const integrationTestNames = new Set<string>();
        for (const name of cert.suiteNames ?? []) {
            const suite = suitesByName.get(name);
            expect(suite).toBeDefined();
            for (const testName of suite?.testNames ?? []) {
                integrationTestNames.add(testName);
            }
        }
        expect([...integrationTestNames].some((n) => n.startsWith('IT-COLLAB-0001 '))).toBe(true);
        expect([...integrationTestNames].some((n) => n.startsWith('IT-COLLAB-0002 '))).toBe(true);

        const regressionSuite = suitesByName.get(cert.regressionSuiteName ?? '');
        expect(regressionSuite).toBeDefined();
        expect(regressionSuite?.testNames.some((n) => n.startsWith('REG-COLLAB-0001 '))).toBe(true);
        expect(regressionSuite?.testNames.some((n) => n.startsWith('REG-COLLAB-0002 '))).toBe(true);

        const snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as WorldManifest;
        expect(snapshot.Layer.AppSlug).toBe(mjApp.name);
        expect(snapshot.Layers.every((l) => l.AppSlug === mjApp.name)).toBe(true);
        expect(snapshot.Layer.DependsOn).toEqual(['core-mj', 'mj-bizapps-common', 'mj-bizapps-tasks']);
        expect(Object.keys(snapshot.Records).every((k) => k.startsWith(`${mjApp.name}.`))).toBe(true);
        expect(Object.values(snapshot.Records).every((r) => r.AppSlug === mjApp.name)).toBe(true);
        expect(Object.values(snapshot.Identities).every((i) => i.AppSlug === mjApp.name)).toBe(true);
    });

    it('verifies live database IDs via a single batched RunViews call and skips non-collab upstream entries', async () => {
        const manifest = withClearedManifestEnv(() =>
            buildCollaborationWorldManifest({
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
                upstreamManifestPaths: [COMMON_FIXTURE_PATH, TASKS_FIXTURE_PATH],
            }),
        );

        const runViewsMock = createRunViewsMock();
        const stubView = Object.assign(new RunView(), { RunViews: runViewsMock });
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(stubView);

        const fakeProvider = {} as IMetadataProvider;
        const fakeUser = { ID: 'D2000001-0000-4000-8000-000000000001' } as UserInfo;

        await expect(verifyLiveWorldIds(fakeProvider, fakeUser, manifest)).resolves.toBeUndefined();
        expect(runViewsMock).toHaveBeenCalledOnce();

        const failMock = createRunViewsMock(new Set(['C1000001-0000-4000-8000-000000000001']));
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(
            Object.assign(new RunView(), { RunViews: failMock }),
        );
        await expect(verifyLiveWorldIds(fakeProvider, fakeUser, manifest)).rejects.toThrow(/Live ID mismatch.*northwind/);
    });

    it('verifies live IDs and emits world-manifest.collaboration.json via verifyAndEmitCollaborationWorldManifest(ctx)', async () => {
        const dir = mkdtempSync(join(tmpdir(), 'rf-collab-cw5-'));
        tempDirs.push(dir);
        const outPath = join(dir, 'world-manifest.collaboration.json');
        const runViewsMock = createRunViewsMock();
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(
            Object.assign(new RunView(), { RunViews: runViewsMock }),
        );

        const ctx: IntegrationCheckContext = {
            Provider: {} as IMetadataProvider,
            User: { ID: 'D2000001-0000-4000-8000-000000000001' } as UserInfo,
            Storage: {} as IntegrationCheckContext['Storage'],
            Config: {
                worldManifestOutput: outPath,
                commonManifestPath: COMMON_FIXTURE_PATH,
                tasksManifestPath: TASKS_FIXTURE_PATH,
                coreMjManifestPath: join(dir, 'missing-core.json'),
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
            },
        };

        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const result = await verifyAndEmitCollaborationWorldManifest(ctx);
        expect(result.outputPath).toBe(outPath);
        expect(existsSync(outPath)).toBe(true);
        expect(runViewsMock).toHaveBeenCalledOnce();
        expect(warnSpy).toHaveBeenCalled();
        expect(result.manifest.Layers.map((l) => l.AppSlug)).toEqual([
            'mj-bizapps-common',
            'mj-bizapps-tasks',
            'mj-bizapps-collaboration',
        ]);

        const written = JSON.parse(readFileSync(outPath, 'utf8')) as WorldManifest;
        assertMatchesMjWorldManifestContract(written);

        const strictCtx = {
            ...ctx,
            Config: {
                ...ctx.Config,
                requireUpstreamManifests: true,
            },
        } as IntegrationCheckContext;
        await expect(verifyAndEmitCollaborationWorldManifest(strictCtx)).rejects.toThrow(
            /Required upstream WorldManifest not found/,
        );

        const invalidShaCtx = {
            ...ctx,
            Config: {
                ...ctx.Config,
                gitSha: 'unknown',
            },
        } as IntegrationCheckContext;
        await expect(verifyAndEmitCollaborationWorldManifest(invalidShaCtx)).rejects.toThrow(/40-hex/);

        const emptyShaCtx = {
            ...ctx,
            Config: {
                ...ctx.Config,
                gitSha: '',
            },
        } as IntegrationCheckContext;
        await expect(verifyAndEmitCollaborationWorldManifest(emptyShaCtx)).rejects.toThrow(/40-hex/);
    });

    it('resolves {{world.identities.*}} and {{world.records.*}} placeholders and validates REG-COLLAB oracles', () => {
        const manifest = withClearedManifestEnv(() =>
            buildCollaborationWorldManifest({
                version: FIXED_VERSION,
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
            }),
        );
        const repoRoot = resolveRepoRoot();
        const authKeys = new Set<string>();
        const expectedAuthKeys: Record<string, string> = {
            'REG-COLLAB-0001.json': 'cu-reg-collab-0001@regression.test',
            'REG-COLLAB-0002.json': 'cu-reg-collab-0002@regression.test',
        };
        for (const filename of ['REG-COLLAB-0001.json', 'REG-COLLAB-0002.json']) {
            const raw = readFileSync(join(repoRoot, 'metadata-optional/regression-test/tests', filename), 'utf8');
            const parsed = JSON.parse(raw) as TestJsonDoc;
            const oracles = parsed.fields?.Configuration?.oracles ?? [];
            expect(oracles.some((o) => o.type === 'no-console-errors')).toBe(true);
            expect(oracles.some((o) => o.type === 'console-errors')).toBe(false);
            for (const oracle of oracles) {
                expect(oracle.maxErrors).toBeUndefined();
                expect(oracle.criteria).toBeUndefined();
                if (oracle.type === 'llm-judge') {
                    expect(Array.isArray(oracle.config?.criteria)).toBe(true);
                    expect((oracle.config?.criteria?.length ?? 0)).toBeGreaterThan(0);
                }
            }
            const inputDef = parsed.fields?.InputDefinition;
            expect(inputDef?.allowedDomains).toContain('localhost');
            const bindings = inputDef?.auth?.bindings ?? [];
            expect(bindings.length).toBe(1);
            expect(bindings[0]?.domains).toContain('localhost');
            expect(bindings[0]?.method?.Type).toBe('APIKey');
            expect(bindings[0]?.method?.HeaderName).toBe('X-MJ-Dev-User');
            expect(bindings[0]?.method?.Key).toBe(expectedAuthKeys[filename]);
            expect(bindings[0]?.method?.Key).toMatch(/@regression\.test$/);
            authKeys.add(bindings[0]?.method?.Key ?? '');

            const texts: string[] = [
                inputDef?.goal ?? '',
                inputDef?.startUrl ?? '',
                parsed.fields?.ExpectedOutcomes?.summary ?? '',
                ...(parsed.fields?.ExpectedOutcomes?.judgeValidationCriteria ?? []),
                ...oracles.flatMap((o) => o.config?.criteria ?? []),
            ];
            for (const text of texts) {
                const resolved = resolveWorldVariables(text, manifest);
                expect(resolved).not.toMatch(/\{\{world\./);
            }

            if (filename === 'REG-COLLAB-0001.json') {
                const resolvedStartUrl = resolveWorldVariables(inputDef?.startUrl ?? '', manifest);
                const parsedUrl = new URL(resolvedStartUrl.replace('{{baseUrl}}', 'http://localhost:4200'));
                expect(parsedUrl.pathname).toBe('/app/collaboration/Spaces');
            }
            if (filename === 'REG-COLLAB-0002.json') {
                const discoveryId = manifest.Records['mj-bizapps-collaboration.spaces.discovery']?.Id;
                const resolvedStartUrl = resolveWorldVariables(inputDef?.startUrl ?? '', manifest);
                expect(resolvedStartUrl).toBe(
                    `{{baseUrl}}/app/collaboration/Spaces?view=space&space=${discoveryId}`,
                );
                const parsedUrl = new URL(resolvedStartUrl.replace('{{baseUrl}}', 'http://localhost:4200'));
                expect(parsedUrl.pathname).toBe('/app/collaboration/Spaces');
                expect(parsedUrl.searchParams.get('view')).toBe('space');
                expect(parsedUrl.searchParams.get('space')).toBe(discoveryId);
            }
        }
        expect(authKeys.size).toBe(2);

        expect(resolveWorldVariables('{{world.identities.ada}}', manifest)).toBe('D2000001-0000-4000-8000-000000000001');
        expect(resolveWorldVariables('{{world.identities.ada.Email}}', manifest)).toBe('ada.owner@collab-world.example');
        expect(
            resolveWorldVariables('{{world.records.mj-bizapps-collaboration.spaces.northwind}}', manifest),
        ).toBe('C1000001-0000-4000-8000-000000000001');
        expect(
            resolveWorldVariables('{{world.records.mj-bizapps-collaboration.spaces.northwind.KeyFields.Name}}', manifest),
        ).toBe('Northwind relationship');
        expect(() =>
            resolveWorldVariables('{{world.records.mj-bizapps-collaboration.spaces.does-not-exist}}', manifest),
        ).toThrow(/Unknown WorldManifest record placeholder/);
    });

    it('aligns REG-COLLAB-0002 Shared-only visibility criteria with data/files.csv Band column', () => {
        const repoRoot = resolveRepoRoot();
        const csvLines = readFileSync(
            join(repoRoot, 'packages/IntegrationTests/src/world/data/files.csv'),
            'utf8',
        )
            .trim()
            .split(/\r?\n/);
        const header = csvLines[0]?.split(',') ?? [];
        const spaceIdx = header.indexOf('Space');
        const fileNameIdx = header.indexOf('FileName');
        const bandIdx = header.indexOf('Band');
        expect(spaceIdx).toBeGreaterThanOrEqual(0);
        expect(fileNameIdx).toBeGreaterThanOrEqual(0);
        expect(bandIdx).toBeGreaterThanOrEqual(0);

        const filesBySpaceAndBand = (space: string, band: 'Shared' | 'Team'): string[] =>
            csvLines
                .slice(1)
                .map((line) => line.split(','))
                .filter((cols) => cols[spaceIdx] === space && cols[bandIdx] === band)
                .map((cols) => cols[fileNameIdx]);

        const discoveryShared = filesBySpaceAndBand('discovery', 'Shared');
        const discoveryTeam = filesBySpaceAndBand('discovery', 'Team');
        const committeeShared = filesBySpaceAndBand('committee', 'Shared');
        const committeeTeam = filesBySpaceAndBand('committee', 'Team');

        expect(discoveryShared).toEqual(['site-photo.png']);
        expect(discoveryTeam).toEqual(['discovery-brief.pdf']);
        expect(committeeShared).toEqual([]);
        expect(committeeTeam).toEqual([
            'audit-committee-charter.pdf',
            'q3-audit-findings.pdf',
            'sox-compliance-checklist.txt',
        ]);

        const raw = readFileSync(
            join(repoRoot, 'metadata-optional/regression-test/tests/REG-COLLAB-0002.json'),
            'utf8',
        );
        const parsed = JSON.parse(raw) as TestJsonDoc;
        const goal = parsed.fields?.InputDefinition?.goal ?? '';
        const summary = parsed.fields?.ExpectedOutcomes?.summary ?? '';
        const judgeCriteria = (parsed.fields?.ExpectedOutcomes?.judgeValidationCriteria ?? []).join(' ');
        const oracleCriteria = (parsed.fields?.Configuration?.oracles ?? [])
            .filter((o) => o.type === 'llm-judge')
            .flatMap((o) => o.config?.criteria ?? [])
            .join(' ');

        const surfaces = [
            { name: 'InputDefinition.goal', text: goal },
            { name: 'ExpectedOutcomes.summary', text: summary },
            { name: 'ExpectedOutcomes.judgeValidationCriteria', text: judgeCriteria },
            { name: 'oracles[llm-judge].config.criteria', text: oracleCriteria },
        ];
        const expectedMentionedFiles = [...discoveryShared, ...discoveryTeam, ...committeeTeam];

        for (const { name, text } of surfaces) {
            for (const fileName of expectedMentionedFiles) {
                expect(text, `${name} must mention ${fileName}`).toContain(fileName);
            }
            expect(text, `${name} must not require band indicators`).not.toMatch(/band indicators/i);
            expect(text, `${name} must not require committee library content`).not.toMatch(/library content/i);
        }

        // Verify visible vs hidden polarity in judge and oracle criteria
        expect(judgeCriteria).toMatch(/shows\s+site-photo\.png.*NOT\s+showing\s+discovery-brief\.pdf/i);
        expect(judgeCriteria).toMatch(/NOT\s+list\s+audit-committee-charter\.pdf,\s*q3-audit-findings\.pdf,\s*or\s*sox-compliance-checklist\.txt/i);
        expect(judgeCriteria).toMatch(/empty\s+library/i);
        expect(oracleCriteria).toMatch(/site-photo\.png\s+is\s+visible.*discovery-brief\.pdf\s+is\s+NOT\s+visible/i);
        expect(oracleCriteria).toMatch(/none\s+of\s+the\s+Team-band\s+files\s+\(audit-committee-charter\.pdf,\s*q3-audit-findings\.pdf,\s*sox-compliance-checklist\.txt\)/i);
        expect(oracleCriteria).toMatch(/empty\s+committee\s+library/i);
    });
});
