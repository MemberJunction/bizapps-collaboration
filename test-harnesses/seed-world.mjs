/**
 * Node entry point for estate-certify `certification.worldSeedScript`.
 *
 * Mirrors `.github/workflows/ci.yml` so certification against a clean database
 * always completes in the required dependency order:
 *   1. Verify the compiled COLLAB-WORLD loader exists (fail fast before touching DB).
 *   2. Provision `__mj_BizAppsCollabExamples` via `mj migrate` (dialect-aware for
 *      `DB_PLATFORM=postgresql` when `packages/ExampleSpaceTypes/migrations-pg` exists).
 *   3. Push `metadata-tests` in ordered `--ci` passes (entities/RLS/permissions/queries/
 *      actions -> agents/space-types/statuses/grants -> tests/test-suites).
 *   4. Run `loadWorld()`.
 *
 * Keeping `metadata-tests` out of `mj-app.json` `certification.testMetadataDirs`
 * ensures `estate-certify` never pushes `metadata-tests` before
 * `__mj_BizAppsCollabExamples` exists.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const EXAMPLES_SCHEMA = '__mj_BizAppsCollabExamples';
export const EXAMPLES_MIGRATIONS_DIR = 'packages/ExampleSpaceTypes/migrations';
export const EXAMPLES_MIGRATIONS_PG_DIR = 'packages/ExampleSpaceTypes/migrations-pg';
export const METADATA_TESTS_DIR = 'metadata-tests';

/**
 * Ordered `mj sync push --dir=metadata-tests --include=... --ci` passes mirroring
 * `.github/workflows/ci.yml` plus `tests,test-suites` so `"BizApps Collaboration Integration"`
 * is provisioned after `__mj_BizAppsCollabExamples`.
 */
export const METADATA_TESTS_PUSH_PASSES = Object.freeze([
    'row-level-security-filters,entity-permissions,entity-fields,entity-field-permissions,entities,queries,actions',
    'agents,space-types,space-type-statuses,space-grants',
    'tests,test-suites',
]);

/**
 * Normalize `DB_PLATFORM` into `'sqlserver'` or `'postgresql'`.
 * Throws on unsupported values rather than running the wrong SQL dialect.
 *
 * @param {string | undefined} rawPlatform
 * @returns {'sqlserver' | 'postgresql'}
 */
export function normalizeDbPlatform(rawPlatform) {
    const normalized = (rawPlatform ?? '').trim().toLowerCase();
    if (normalized === '' || normalized === 'sqlserver' || normalized === 'mssql' || normalized === 'tsql') {
        return 'sqlserver';
    }
    if (normalized === 'postgresql' || normalized === 'postgres' || normalized === 'pg') {
        return 'postgresql';
    }
    throw new Error(
        `Unsupported DB_PLATFORM "${rawPlatform}". Expected "sqlserver" or "postgresql".`,
    );
}

/**
 * Resolve the dialect-appropriate migration directory for `__mj_BizAppsCollabExamples`.
 * Fails closed when `DB_PLATFORM=postgresql` and `migrations-pg` is absent so T-SQL DDL
 * is never sent to PostgreSQL.
 *
 * @param {string} repoRoot
 * @param {NodeJS.ProcessEnv} [env]
 * @param {(path: string) => boolean} [existsFn]
 */
export function resolveExampleMigrationsDir(repoRoot, env = process.env, existsFn = existsSync) {
    const dialect = normalizeDbPlatform(env.DB_PLATFORM);
    if (dialect === 'postgresql') {
        const absoluteDir = resolve(repoRoot, EXAMPLES_MIGRATIONS_PG_DIR);
        if (!existsFn(absoluteDir)) {
            throw new Error(
                `Cannot provision ${EXAMPLES_SCHEMA} for DB_PLATFORM=${env.DB_PLATFORM}: ` +
                `PostgreSQL migrations directory not found at ${absoluteDir}.`,
            );
        }
        return {
            dialect,
            relativeDir: EXAMPLES_MIGRATIONS_PG_DIR,
            absoluteDir,
        };
    }

    const absoluteDir = resolve(repoRoot, EXAMPLES_MIGRATIONS_DIR);
    if (!existsFn(absoluteDir)) {
        throw new Error(
            `Cannot provision ${EXAMPLES_SCHEMA}: SQL Server migrations directory not found at ${absoluteDir}.`,
        );
    }
    return {
        dialect,
        relativeDir: EXAMPLES_MIGRATIONS_DIR,
        absoluteDir,
    };
}

/**
 * Resolve the MJ CLI executable without relying on a shell.
 *
 * @param {string} repoRoot
 * @param {NodeJS.ProcessEnv} [env]
 * @param {(path: string) => boolean} [existsFn]
 */
export function resolveMjCli(repoRoot, env = process.env, existsFn = existsSync) {
    const configured = env.MJ_CLI?.trim();
    if (configured) {
        if (!existsFn(configured)) {
            throw new Error(`Configured MJ_CLI not found at ${configured}.`);
        }
        return { command: process.execPath, prefixArgs: [configured], source: 'env' };
    }

    const localCli = resolve(repoRoot, 'node_modules', '@memberjunction', 'cli', 'bin', 'run.js');
    if (existsFn(localCli)) {
        return { command: process.execPath, prefixArgs: [localCli], source: 'node_modules' };
    }

    const siblingCli = resolve(repoRoot, '..', 'MJ', 'packages', 'MJCLI', 'bin', 'run.js');
    if (existsFn(siblingCli)) {
        return { command: process.execPath, prefixArgs: [siblingCli], source: 'sibling-workspace' };
    }

    return { command: 'mj', prefixArgs: [], source: 'path' };
}

/**
 * Build the ordered list of MJ CLI invocations required before `loadWorld()`.
 *
 * @param {string} repoRoot
 * @param {NodeJS.ProcessEnv} [env]
 * @param {(path: string) => boolean} [existsFn]
 */
export function buildProvisionSteps(repoRoot, env = process.env, existsFn = existsSync) {
    const migrations = resolveExampleMigrationsDir(repoRoot, env, existsFn);
    const steps = [
        {
            label: `migrate ${EXAMPLES_SCHEMA} (${migrations.dialect})`,
            args: ['migrate', '--schema', EXAMPLES_SCHEMA, '--dir', migrations.relativeDir],
        },
        ...METADATA_TESTS_PUSH_PASSES.map((include, index) => ({
            label: `sync push ${METADATA_TESTS_DIR} pass ${index + 1}/${METADATA_TESTS_PUSH_PASSES.length}`,
            args: ['sync', 'push', `--dir=${METADATA_TESTS_DIR}`, `--include=${include}`, '--ci'],
        })),
    ];
    return { dialect: migrations.dialect, steps };
}

/**
 * Default synchronous runner (no shell).
 *
 * @param {{ command: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv }} invocation
 */
function defaultRunCommand(invocation) {
    const result = spawnSync(invocation.command, invocation.args, {
        cwd: invocation.cwd,
        env: invocation.env,
        stdio: 'inherit',
    });
    return {
        status: result.status,
        error: result.error,
    };
}

/**
 * Provision `__mj_BizAppsCollabExamples` and push `metadata-tests` in dependency order.
 * Idempotent: `mj migrate` skips applied migrations and `mj sync push --ci` converges safely.
 *
 * @param {{
 *   repoRoot: string;
 *   env?: NodeJS.ProcessEnv;
 *   existsFn?: (path: string) => boolean;
 *   runCommand?: (invocation: { command: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv }) => { status: number | null; error?: Error };
 * }} options
 */
export function provisionExampleSchemaAndTestMetadata({
    repoRoot,
    env = process.env,
    existsFn = existsSync,
    runCommand = defaultRunCommand,
}) {
    const metadataTestsDir = resolve(repoRoot, METADATA_TESTS_DIR);
    if (!existsFn(metadataTestsDir)) {
        throw new Error(`Missing test metadata directory at ${metadataTestsDir}.`);
    }

    const { dialect, steps } = buildProvisionSteps(repoRoot, env, existsFn);
    const cli = resolveMjCli(repoRoot, env, existsFn);

    for (const step of steps) {
        const result = runCommand({
            command: cli.command,
            args: [...cli.prefixArgs, ...step.args],
            cwd: repoRoot,
            env,
        });
        if (result.error) {
            throw new Error(`Failed during ${step.label}: ${result.error.message}`);
        }
        if (result.status !== 0) {
            throw new Error(`Failed during ${step.label} (exit code ${result.status ?? 'null'}).`);
        }
    }

    return { dialect, steps };
}

/**
 * End-to-end seed entry point:
 *   1. Verify compiled `load-world.js` exists (when no `loadWorldFn` override is supplied).
 *   2. Provision `__mj_BizAppsCollabExamples` and push `metadata-tests`.
 *   3. Invoke `loadWorld()`.
 *
 * @param {{
 *   repoRoot?: string;
 *   env?: NodeJS.ProcessEnv;
 *   existsFn?: (path: string) => boolean;
 *   runCommand?: (invocation: { command: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv }) => { status: number | null; error?: Error };
 *   loadWorldFn?: () => Promise<void>;
 * }} [options]
 */
export async function seedWorld({
    repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..'),
    env = process.env,
    existsFn = existsSync,
    runCommand = defaultRunCommand,
    loadWorldFn,
} = {}) {
    const loaderPath = resolve(repoRoot, 'packages', 'IntegrationTests', 'dist', 'world', 'load-world.js');
    if (!loadWorldFn && !existsFn(loaderPath)) {
        throw new Error(
            `Missing compiled world loader at ${loaderPath}.\n` +
            'Build the integration tests package first: pnpm --filter @mj-biz-apps/collaboration-integration-tests run build',
        );
    }

    const provisioned = provisionExampleSchemaAndTestMetadata({
        repoRoot,
        env,
        existsFn,
        runCommand,
    });

    if (loadWorldFn) {
        await loadWorldFn();
    } else {
        const { loadWorld } = await import(pathToFileURL(loaderPath).href);
        await loadWorld();
    }

    return provisioned;
}

function isEntryPoint() {
    if (!process.argv[1]) return false;
    const modulePath = fileURLToPath(import.meta.url);
    const invokedPath = resolve(process.argv[1]);
    if (invokedPath === modulePath) return true;
    try {
        return realpathSync(invokedPath) === realpathSync(modulePath);
    } catch {
        return false;
    }
}

if (isEntryPoint()) {
    try {
        await seedWorld();
        process.exit(0);
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    }
}
