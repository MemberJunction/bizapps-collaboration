import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { resolveRepoRoot } from './export-world-manifest.js';

interface ProvisionStep {
    label: string;
    args: string[];
}

interface CommandInvocation {
    command: string;
    args: string[];
    cwd: string;
    env: NodeJS.ProcessEnv;
}

interface CommandResult {
    status: number | null;
    error?: Error;
}

interface SeedWorldModule {
    EXAMPLES_SCHEMA: string;
    EXAMPLES_MIGRATIONS_DIR: string;
    EXAMPLES_MIGRATIONS_PG_DIR: string;
    METADATA_TESTS_DIR: string;
    METADATA_TESTS_PUSH_PASSES: ReadonlyArray<string>;
    normalizeDbPlatform: (rawPlatform?: string) => 'sqlserver' | 'postgresql';
    resolveExampleMigrationsDir: (
        repoRoot: string,
        env?: NodeJS.ProcessEnv,
        existsFn?: (path: string) => boolean,
    ) => {
        dialect: 'sqlserver' | 'postgresql';
        relativeDir: string;
        absoluteDir: string;
    };
    resolveMjCli: (
        repoRoot: string,
        env?: NodeJS.ProcessEnv,
        existsFn?: (path: string) => boolean,
    ) => {
        command: string;
        prefixArgs: string[];
        source: 'env' | 'node_modules' | 'sibling-workspace' | 'path';
    };
    buildProvisionSteps: (
        repoRoot: string,
        env?: NodeJS.ProcessEnv,
        existsFn?: (path: string) => boolean,
    ) => {
        dialect: 'sqlserver' | 'postgresql';
        steps: ProvisionStep[];
    };
    provisionExampleSchemaAndTestMetadata: (options: {
        repoRoot: string;
        env?: NodeJS.ProcessEnv;
        existsFn?: (path: string) => boolean;
        runCommand?: (invocation: CommandInvocation) => CommandResult;
    }) => {
        dialect: 'sqlserver' | 'postgresql';
        steps: ProvisionStep[];
    };
    seedWorld: (options: {
        repoRoot: string;
        env?: NodeJS.ProcessEnv;
        existsFn?: (path: string) => boolean;
        runCommand?: (invocation: CommandInvocation) => CommandResult;
        loadWorldFn?: () => Promise<void>;
    }) => Promise<{
        dialect: 'sqlserver' | 'postgresql';
        steps: ProvisionStep[];
    }>;
}

const seedWorldUrl = pathToFileURL(resolve(resolveRepoRoot(), 'test-harnesses/seed-world.mjs')).href;
const seedWorldMod = (await import(seedWorldUrl)) as SeedWorldModule;

const tempDirs: string[] = [];

afterEach(() => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) {
            rmSync(dir, { recursive: true, force: true });
        }
    }
});

function makeTempRepo(options: { withPgMigrations?: boolean; withMetadataTests?: boolean } = {}): string {
    const root = mkdtempSync(join(tmpdir(), 'rf-collab-seed-world-'));
    tempDirs.push(root);
    mkdirSync(join(root, 'packages/ExampleSpaceTypes/migrations'), { recursive: true });
    if (options.withPgMigrations) {
        mkdirSync(join(root, 'packages/ExampleSpaceTypes/migrations-pg'), { recursive: true });
    }
    if (options.withMetadataTests !== false) {
        mkdirSync(join(root, 'metadata-tests'), { recursive: true });
    }
    return root;
}

describe('test-harnesses/seed-world.mjs', () => {
    it('normalizes DB_PLATFORM dialects and rejects unsupported platforms', () => {
        expect(seedWorldMod.normalizeDbPlatform(undefined)).toBe('sqlserver');
        expect(seedWorldMod.normalizeDbPlatform('')).toBe('sqlserver');
        expect(seedWorldMod.normalizeDbPlatform('sqlserver')).toBe('sqlserver');
        expect(seedWorldMod.normalizeDbPlatform('MSSQL')).toBe('sqlserver');
        expect(seedWorldMod.normalizeDbPlatform('tsql')).toBe('sqlserver');
        expect(seedWorldMod.normalizeDbPlatform('postgresql')).toBe('postgresql');
        expect(seedWorldMod.normalizeDbPlatform('Postgres')).toBe('postgresql');
        expect(seedWorldMod.normalizeDbPlatform(' pg ')).toBe('postgresql');
        expect(() => seedWorldMod.normalizeDbPlatform('oracle')).toThrow(/Unsupported DB_PLATFORM "oracle"/);
    });

    it('resolves SQL Server migrations by default and migrations-pg when DB_PLATFORM=postgresql and present', () => {
        const repoWithPg = makeTempRepo({ withPgMigrations: true });
        expect(seedWorldMod.resolveExampleMigrationsDir(repoWithPg, {})).toEqual({
            dialect: 'sqlserver',
            relativeDir: 'packages/ExampleSpaceTypes/migrations',
            absoluteDir: resolve(repoWithPg, 'packages/ExampleSpaceTypes/migrations'),
        });
        expect(seedWorldMod.resolveExampleMigrationsDir(repoWithPg, { DB_PLATFORM: 'sqlserver' }).relativeDir).toBe(
            'packages/ExampleSpaceTypes/migrations',
        );
        expect(seedWorldMod.resolveExampleMigrationsDir(repoWithPg, { DB_PLATFORM: 'postgresql' })).toEqual({
            dialect: 'postgresql',
            relativeDir: 'packages/ExampleSpaceTypes/migrations-pg',
            absoluteDir: resolve(repoWithPg, 'packages/ExampleSpaceTypes/migrations-pg'),
        });
    });

    it('fails closed when DB_PLATFORM=postgresql and migrations-pg directory is missing', () => {
        const repoWithoutPg = makeTempRepo({ withPgMigrations: false });
        expect(() =>
            seedWorldMod.resolveExampleMigrationsDir(repoWithoutPg, { DB_PLATFORM: 'postgresql' }),
        ).toThrow(/Cannot provision __mj_BizAppsCollabExamples for DB_PLATFORM=postgresql.*migrations-pg/);

        const realRepoRoot = resolveRepoRoot();
        const hasRealPg = existsSync(join(realRepoRoot, 'packages/ExampleSpaceTypes/migrations-pg'));
        if (!hasRealPg) {
            expect(() =>
                seedWorldMod.resolveExampleMigrationsDir(realRepoRoot, { DB_PLATFORM: 'postgresql' }),
            ).toThrow(/migrations-pg/);
        }
    });

    it('resolves MJ CLI in priority order: MJ_CLI env -> node_modules -> sibling MJ -> PATH', () => {
        const repoRoot = '/repo/bizapps-collaboration';
        const envCli = '/custom/mj/bin/run.js';
        const localCli = resolve(repoRoot, 'node_modules/@memberjunction/cli/bin/run.js');
        const siblingCli = resolve(repoRoot, '../MJ/packages/MJCLI/bin/run.js');

        expect(
            seedWorldMod.resolveMjCli(repoRoot, { MJ_CLI: envCli }, (p) => p === envCli || p === localCli),
        ).toEqual({ command: process.execPath, prefixArgs: [envCli], source: 'env' });

        expect(() =>
            seedWorldMod.resolveMjCli(repoRoot, { MJ_CLI: '/missing/run.js' }, () => false),
        ).toThrow(/Configured MJ_CLI not found/);

        expect(
            seedWorldMod.resolveMjCli(repoRoot, {}, (p) => p === localCli || p === siblingCli),
        ).toEqual({ command: process.execPath, prefixArgs: [localCli], source: 'node_modules' });

        expect(
            seedWorldMod.resolveMjCli(repoRoot, {}, (p) => p === siblingCli),
        ).toEqual({ command: process.execPath, prefixArgs: [siblingCli], source: 'sibling-workspace' });

        expect(
            seedWorldMod.resolveMjCli(repoRoot, {}, () => false),
        ).toEqual({ command: 'mj', prefixArgs: [], source: 'path' });
    });

    it('provisions __mj_BizAppsCollabExamples BEFORE pushing metadata-tests passes and BEFORE calling loadWorld()', async () => {
        const repoRoot = makeTempRepo({ withPgMigrations: false });
        const events: string[] = [];
        const invocations: CommandInvocation[] = [];
        const env: NodeJS.ProcessEnv = {
            DB_PLATFORM: 'sqlserver',
            DB_DATABASE: 'collab_cert_test',
            MJ_CLI: '/fake/mj-cli.js',
        };

        const result = await seedWorldMod.seedWorld({
            repoRoot,
            env,
            existsFn: (p) => p === '/fake/mj-cli.js' || existsSync(p),
            runCommand: (invocation) => {
                invocations.push(invocation);
                events.push(invocation.args.slice(1).join(' '));
                return { status: 0 };
            },
            loadWorldFn: async () => {
                events.push('loadWorld()');
            },
        });

        expect(result.dialect).toBe('sqlserver');
        expect(invocations).toHaveLength(4);
        for (const inv of invocations) {
            expect(inv.command).toBe(process.execPath);
            expect(inv.args[0]).toBe('/fake/mj-cli.js');
            expect(inv.cwd).toBe(repoRoot);
            expect(inv.env).toBe(env);
        }

        expect(events).toEqual([
            'migrate --schema __mj_BizAppsCollabExamples --dir packages/ExampleSpaceTypes/migrations',
            'sync push --dir=metadata-tests --include=row-level-security-filters,entity-permissions,entity-fields,entity-field-permissions,entities,queries,actions --ci',
            'sync push --dir=metadata-tests --include=agents,space-types,space-type-statuses,space-grants --ci',
            'sync push --dir=metadata-tests --include=tests,test-suites --ci',
            'loadWorld()',
        ]);
    });

    it('uses migrations-pg during seedWorld() when DB_PLATFORM=postgresql and migrations-pg exists', async () => {
        const repoRoot = makeTempRepo({ withPgMigrations: true });
        const invocations: CommandInvocation[] = [];
        let loadCalled = false;

        const result = await seedWorldMod.seedWorld({
            repoRoot,
            env: { DB_PLATFORM: 'postgresql', MJ_CLI: '/fake/mj-cli.js' },
            existsFn: (p) => p === '/fake/mj-cli.js' || existsSync(p),
            runCommand: (invocation) => {
                invocations.push(invocation);
                return { status: 0 };
            },
            loadWorldFn: async () => {
                loadCalled = true;
            },
        });

        expect(result.dialect).toBe('postgresql');
        expect(loadCalled).toBe(true);
        expect(invocations[0]?.args.slice(1)).toEqual([
            'migrate',
            '--schema',
            '__mj_BizAppsCollabExamples',
            '--dir',
            'packages/ExampleSpaceTypes/migrations-pg',
        ]);
    });

    it('aborts before metadata push and before loadWorld() if schema migration fails', async () => {
        const repoRoot = makeTempRepo();
        const calls: string[][] = [];
        let loadCalled = false;

        await expect(
            seedWorldMod.seedWorld({
                repoRoot,
                env: { MJ_CLI: '/fake/mj-cli.js' },
                existsFn: (p) => p === '/fake/mj-cli.js' || existsSync(p),
                runCommand: (invocation) => {
                    calls.push(invocation.args.slice(1));
                    return { status: 2 };
                },
                loadWorldFn: async () => {
                    loadCalled = true;
                },
            }),
        ).rejects.toThrow(/Failed during migrate __mj_BizAppsCollabExamples \(sqlserver\) \(exit code 2\)/);

        expect(calls).toHaveLength(1);
        expect(loadCalled).toBe(false);
    });

    it('aborts before loadWorld() if a metadata-tests sync push pass fails', async () => {
        const repoRoot = makeTempRepo();
        let callIndex = 0;
        let loadCalled = false;

        await expect(
            seedWorldMod.seedWorld({
                repoRoot,
                env: { MJ_CLI: '/fake/mj-cli.js' },
                existsFn: (p) => p === '/fake/mj-cli.js' || existsSync(p),
                runCommand: () => {
                    callIndex += 1;
                    return callIndex === 2 ? { status: 1 } : { status: 0 };
                },
                loadWorldFn: async () => {
                    loadCalled = true;
                },
            }),
        ).rejects.toThrow(/Failed during sync push metadata-tests pass 1\/3 \(exit code 1\)/);

        expect(callIndex).toBe(2);
        expect(loadCalled).toBe(false);
    });

    it('fails clearly if metadata-tests directory is missing', () => {
        const repoRoot = makeTempRepo({ withMetadataTests: false });
        expect(() =>
            seedWorldMod.provisionExampleSchemaAndTestMetadata({
                repoRoot,
                env: { MJ_CLI: '/fake/mj-cli.js' },
                existsFn: (p) => p === '/fake/mj-cli.js' || existsSync(p),
                runCommand: () => ({ status: 0 }),
            }),
        ).toThrow(/Missing test metadata directory/);
    });
});
