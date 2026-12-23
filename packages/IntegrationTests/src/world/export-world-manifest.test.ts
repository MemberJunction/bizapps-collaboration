import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { IMetadataProvider, RunViewResult, UserInfo } from '@memberjunction/core';
import { RunView } from '@memberjunction/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    buildCollaborationWorldManifest,
    COLLABORATION_APP_SLUG,
    EXAMPLE_COMPONENT_GRANT_ID,
    EXAMPLE_COMPONENT_ID,
    exportWorldManifest,
    isValidRfc4122Uuid,
    readAppVersion,
    resolveRepoRoot,
    resolveWorldVariables,
    serializeWorldManifest,
    validateWorldManifest,
    verifyLiveWorldIds,
    type WorldManifest,
} from './export-world-manifest.js';

const FIXED_GIT_SHA = '0000000000000000000000000000000000000000';
const FIXED_GENERATED_AT = '2026-12-22T00:00:00.000Z';

const SNAPSHOT_PATH = resolve(
    resolveRepoRoot(),
    'packages/IntegrationTests/src/world/__fixtures__/world-manifest.collaboration.snapshot.json',
);

const EMBEDDED_COMMON_MANIFEST: WorldManifest = {
    SchemaVersion: 1,
    GeneratedAt: '2026-12-22T00:00:00.000Z',
    Layer: {
        AppSlug: 'bizapps-common',
        Version: '7.0.2',
        GitSha: '1111111111111111111111111111111111111111',
        HasNewCommitsSincePriorEdge: true,
        DependsOn: ['core-mj'],
    },
    Layers: [
        {
            AppSlug: 'bizapps-common',
            Version: '7.0.2',
            GitSha: '1111111111111111111111111111111111111111',
            HasNewCommitsSincePriorEdge: true,
            DependsOn: ['core-mj'],
        },
    ],
    Identities: {
        commonViewer: 'A1000001-0000-4000-8000-000000000001',
    },
    Records: {
        'bizapps-common.people.alice': {
            Entity: 'MJ_BizApps_Common: People',
            Id: 'A2000001-0000-4000-8000-000000000001',
            AppSlug: 'bizapps-common',
            KeyFields: { Name: 'Alice Example' },
        },
    },
    SecurityExpectations: [
        { Identity: 'commonViewer', Entity: 'MJ_BizApps_Common: People', Field: 'Phone', Operation: 'read', Expect: 'deny' },
    ],
    UiCoverageMap: [
        { AppName: 'Common', DashboardOrResource: 'People', RequiredTestIds: ['REG-COMMON-0001'] },
    ],
};

const EMBEDDED_TASKS_MANIFEST: WorldManifest = {
    SchemaVersion: 1,
    GeneratedAt: '2026-12-22T00:00:00.000Z',
    Layer: {
        AppSlug: 'bizapps-tasks',
        Version: '7.0.0',
        GitSha: '2222222222222222222222222222222222222222',
        HasNewCommitsSincePriorEdge: true,
        DependsOn: ['core-mj', 'bizapps-common'],
    },
    Layers: [
        {
            AppSlug: 'bizapps-tasks',
            Version: '7.0.0',
            GitSha: '2222222222222222222222222222222222222222',
            HasNewCommitsSincePriorEdge: true,
            DependsOn: ['core-mj', 'bizapps-common'],
        },
    ],
    Identities: {
        tasksAdmin: 'B1000001-0000-4000-8000-000000000001',
    },
    Records: {
        'bizapps-tasks.tasks.launch-plan': {
            Entity: 'MJ_BizApps_Tasks: Tasks',
            Id: 'B2000001-0000-4000-8000-000000000001',
            AppSlug: 'bizapps-tasks',
            KeyFields: { Name: 'Launch Plan' },
        },
    },
    SecurityExpectations: [
        { Identity: 'tasksAdmin', Entity: 'MJ_BizApps_Tasks: Tasks', Operation: 'read', Expect: 'allow' },
    ],
    UiCoverageMap: [
        { AppName: 'Tasks', DashboardOrResource: 'Tasks', RequiredTestIds: ['REG-TASKS-0001'] },
    ],
};

interface TestJsonDoc {
    fields?: {
        InputDefinition?: Record<string, string>;
        ExpectedOutcomes?: {
            summary?: string;
            judgeValidationCriteria?: string[];
        };
        Configuration?: {
            oracles?: Array<{ type: string; criteria?: string }>;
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

describe('export-world-manifest (bizapps-collaboration)', () => {
    it('matches the committed byte-for-byte snapshot fixture', () => {
        const manifest = buildCollaborationWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        const actual = serializeWorldManifest(manifest);
        const expected = readFileSync(SNAPSHOT_PATH, 'utf8');
        expect(actual).toBe(expected);
    });

    it('emits strict PascalCase WorldManifest matching mj-app.json version and RFC-4122 UUIDs', () => {
        const manifest = buildCollaborationWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        expect(manifest.SchemaVersion).toBe(1);
        expect(manifest.Layer).toEqual({
            AppSlug: COLLABORATION_APP_SLUG,
            Version: readAppVersion(),
            GitSha: FIXED_GIT_SHA,
            HasNewCommitsSincePriorEdge: true,
            DependsOn: ['core-mj', 'bizapps-common', 'bizapps-tasks'],
        });
        expect(manifest.Layers).toEqual([manifest.Layer]);

        const identities = Object.entries(manifest.Identities);
        expect(identities.length).toBe(16);
        for (const [key, id] of identities) {
            expect(isValidRfc4122Uuid(id), `Identity ${key} must be valid RFC-4122 UUID`).toBe(true);
        }

        const records = Object.entries(manifest.Records);
        expect(records.length).toBeGreaterThanOrEqual(39);
        for (const [key, record] of records) {
            expect(key.startsWith(`${COLLABORATION_APP_SLUG}.`), `Record key ${key} must use app prefix`).toBe(true);
            expect(record.AppSlug).toBe(COLLABORATION_APP_SLUG);
            expect(isValidRfc4122Uuid(record.Id), `Record ${key} must be valid RFC-4122 UUID`).toBe(true);
            expect(record.Entity.length).toBeGreaterThan(0);
            expect(typeof record.KeyFields.Name).toBe('string');
        }

        // Cross-check hardcoded example component IDs against load-world.ts
        const loadWorldSource = readFileSync(
            resolve(resolveRepoRoot(), 'packages/IntegrationTests/src/world/load-world.ts'),
            'utf8',
        );
        expect(loadWorldSource).toContain(EXAMPLE_COMPONENT_ID);
        expect(loadWorldSource).toContain(EXAMPLE_COMPONENT_GRANT_ID);
    });

    it('merges upstream bizapps-common and bizapps-tasks PascalCase manifests via config paths', () => {
        const dir = mkdtempSync(join(tmpdir(), 'rf-collab-manifest-'));
        tempDirs.push(dir);
        const commonPath = join(dir, 'world-manifest.common.json');
        const tasksPath = join(dir, 'world-manifest.tasks.json');
        const outPath = join(dir, 'world-manifest.collaboration.json');
        writeFileSync(commonPath, JSON.stringify(EMBEDDED_COMMON_MANIFEST, null, 2), 'utf8');
        writeFileSync(tasksPath, JSON.stringify(EMBEDDED_TASKS_MANIFEST, null, 2), 'utf8');

        const { manifest, outputPath } = exportWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
            outputPath: outPath,
            config: {
                commonManifestPath: commonPath,
                tasksManifestPath: tasksPath,
            },
        });

        expect(outputPath).toBe(outPath);
        expect(manifest.Layers.map((l) => l.AppSlug)).toEqual([
            'bizapps-common',
            'bizapps-tasks',
            'bizapps-collaboration',
        ]);
        expect(manifest.Identities.commonViewer).toBe('A1000001-0000-4000-8000-000000000001');
        expect(manifest.Identities.tasksAdmin).toBe('B1000001-0000-4000-8000-000000000001');
        expect(manifest.Identities.ada).toBe('D2000001-0000-4000-8000-000000000001');
        expect(manifest.Records['bizapps-common.people.alice']?.Id).toBe('A2000001-0000-4000-8000-000000000001');
        expect(manifest.Records['bizapps-tasks.tasks.launch-plan']?.Id).toBe('B2000001-0000-4000-8000-000000000001');
        expect(manifest.Records['bizapps-collaboration.spaces.northwind']?.Id).toBe('C1000001-0000-4000-8000-000000000001');
        expect(manifest.UiCoverageMap.map((u) => u.AppName)).toEqual(['Common', 'Tasks', 'Collaboration']);
        expect(manifest.SecurityExpectations.some((s) => s.Identity === 'commonViewer')).toBe(true);
        expect(manifest.SecurityExpectations.some((s) => s.Identity === 'tasksAdmin')).toBe(true);
        expect(manifest.SecurityExpectations.some((s) => s.Identity === 'bea')).toBe(true);
    });

    it('rejects nil UUIDs, duplicate IDs per entity, and conflicting upstream identities', () => {
        const invalidNil = buildCollaborationWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        invalidNil.Identities.ada = '00000000-0000-0000-0000-000000000000';
        expect(validateWorldManifest(invalidNil).valid).toBe(false);

        const duplicateEntityId = buildCollaborationWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        duplicateEntityId.Records['bizapps-collaboration.spaces.discovery'].Id =
            duplicateEntityId.Records['bizapps-collaboration.spaces.northwind'].Id;
        const dupResult = validateWorldManifest(duplicateEntityId);
        expect(dupResult.valid).toBe(false);
        expect(dupResult.errors.some((e) => e.includes('Duplicate record UUID'))).toBe(true);

        const conflictingUpstream: WorldManifest = {
            ...EMBEDDED_COMMON_MANIFEST,
            Identities: {
                ada: 'A9999999-0000-4000-8000-000000000099',
            },
        };
        expect(() =>
            buildCollaborationWorldManifest({
                gitSha: FIXED_GIT_SHA,
                generatedAt: FIXED_GENERATED_AT,
                upstreamManifests: [conflictingUpstream],
            }),
        ).toThrow(/Conflicting identity UUID/);
    });

    it('warns and defaults Layer.GitSha to "unknown" when GIT_SHA is unset', () => {
        const previousSha = process.env.GIT_SHA;
        delete process.env.GIT_SHA;
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        try {
            const manifest = buildCollaborationWorldManifest({
                generatedAt: FIXED_GENERATED_AT,
            });
            expect(manifest.Layer.GitSha).toBe('unknown');
            expect(manifest.Layer.HasNewCommitsSincePriorEdge).toBe(true);
            expect(warnSpy).toHaveBeenCalledOnce();
        } finally {
            if (previousSha !== undefined) {
                process.env.GIT_SHA = previousSha;
            }
        }
    });

    it('verifies live database IDs via a single batched RunViews call and fails on mismatch', async () => {
        const manifest = buildCollaborationWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });

        const runViewsMock = vi.fn(
            async (params: Array<{ EntityName: string; ExtraFilter?: string }>): Promise<Array<RunViewResult<{ ID: string }>>> =>
                params.map((p) => {
                    const matches = [...(p.ExtraFilter ?? '').matchAll(/'([0-9A-Fa-f-]{36})'/g)].map((m) => ({
                        ID: m[1],
                    }));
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

        const stubView = Object.assign(new RunView(), { RunViews: runViewsMock });
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(stubView);

        const fakeProvider = {} as IMetadataProvider;
        const fakeUser = { ID: 'D2000001-0000-4000-8000-000000000001' } as UserInfo;

        await expect(verifyLiveWorldIds(fakeProvider, fakeUser, manifest)).resolves.toBeUndefined();
        expect(runViewsMock).toHaveBeenCalledOnce();

        // Simulate missing/mismatched Northwind space row
        runViewsMock.mockImplementationOnce(
            async (params: Array<{ EntityName: string; ExtraFilter?: string }>): Promise<Array<RunViewResult<{ ID: string }>>> =>
                params.map((p) => {
                    const matches = [...(p.ExtraFilter ?? '').matchAll(/'([0-9A-Fa-f-]{36})'/g)]
                        .filter((m) => m[1].toUpperCase() !== 'C1000001-0000-4000-8000-000000000001')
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

        await expect(verifyLiveWorldIds(fakeProvider, fakeUser, manifest)).rejects.toThrow(/Live ID mismatch.*northwind/);
    });

    it('resolves every {{world.*}} placeholder in REG-COLLAB-0001.json and REG-COLLAB-0002.json', () => {
        const manifest = buildCollaborationWorldManifest({
            gitSha: FIXED_GIT_SHA,
            generatedAt: FIXED_GENERATED_AT,
        });
        const repoRoot = resolveRepoRoot();
        for (const filename of ['REG-COLLAB-0001.json', 'REG-COLLAB-0002.json']) {
            const raw = readFileSync(join(repoRoot, 'metadata-optional/regression-test/tests', filename), 'utf8');
            const parsed = JSON.parse(raw) as TestJsonDoc;
            const texts: string[] = [
                parsed.fields?.InputDefinition?.goal ?? '',
                parsed.fields?.InputDefinition?.startUrl ?? '',
                parsed.fields?.ExpectedOutcomes?.summary ?? '',
                ...(parsed.fields?.ExpectedOutcomes?.judgeValidationCriteria ?? []),
                ...(parsed.fields?.Configuration?.oracles?.map((o) => o.criteria ?? '') ?? []),
            ];
            for (const text of texts) {
                const resolved = resolveWorldVariables(text, manifest);
                expect(resolved).not.toMatch(/\{\{world\./);
            }
        }

        expect(
            resolveWorldVariables('{{world.records.bizapps-collaboration.spaces.northwind}}', manifest),
        ).toBe('C1000001-0000-4000-8000-000000000001');
        expect(
            resolveWorldVariables('{{world.records.bizapps-collaboration.spaces.northwind.KeyFields.Name}}', manifest),
        ).toBe('Northwind relationship');
        expect(() =>
            resolveWorldVariables('{{world.records.bizapps-collaboration.spaces.does-not-exist}}', manifest),
        ).toThrow(/Unknown WorldManifest record placeholder/);
    });
});
