/**
 * Node entry point for estate-certify `certification.worldSeedScript`.
 *
 * Runs the compiled COLLAB-WORLD loader directly under `node` (no shell) and
 * fails clearly if `@mj-biz-apps/collaboration-integration-tests` has not been built.
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const loaderPath = resolve(here, '..', 'packages', 'IntegrationTests', 'dist', 'world', 'load-world.js');

if (!existsSync(loaderPath)) {
    console.error(
        `Missing compiled world loader at ${loaderPath}.\n` +
        'Build the integration tests package first: pnpm --filter @mj-biz-apps/collaboration-integration-tests run build',
    );
    process.exit(1);
}

const { loadWorld } = await import(pathToFileURL(loaderPath).href);
try {
    await loadWorld();
    process.exit(0);
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
}
