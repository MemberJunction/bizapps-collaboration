#!/usr/bin/env node
/**
 * Zero-dependency append-only test ID guard for BizApps Collaboration.
 *
 * Enforces:
 *   - Valid JSON and required `primaryKey.ID` on all `MJ: Tests` metadata files
 *   - Strict test ID format `^(?:IT|REG|EVAL)-[A-Z0-9]+-\d{4,}$` under `metadata-optional/<suite>/tests/`
 *   - Legacy `metadata-tests/tests/.*.json` (e.g. `COL-00`..`COL-07`) remain valid
 *   - `DUPLICATE_PRIMARY_KEY` & `DUPLICATE_TEST_ID` detection across all test files
 *   - `CK_Test_Status` (`Pending | Active | Disabled`) and `deprecatedReason` required when `Disabled`
 *   - Rejection of `mj-sync` `deleteRecord` directives
 *   - Non-ASCII-safe `git ls-tree -z` `--base` diff enforcement:
 *       - `TEST_ID_DELETED` (append-only: never delete tests)
 *       - `TEST_ID_REUSED` (`primaryKey.ID` reassigned to a different test ID or test ID moved to new PK)
 *
 * Usage:
 *   node ./.github/scripts/check-test-ids.mjs [--base <git-ref>] [--repo-root <path>]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VALID_STATUSES = new Set(['Pending', 'Active', 'Disabled']);
export const MODERN_TEST_ID_RE = /^(?:IT|REG|EVAL)-[A-Z0-9]+-\d{4,}$/;
export const LEGACY_TEST_ID_RE = /^COL-\d{2,}$/;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizePosix(p) {
  return p.replace(/\\/g, '/');
}

function isModernTestPath(relPath) {
  const norm = normalizePosix(relPath);
  const match = norm.match(/^metadata-optional\/[^/]+\/tests\/([^/]+\.json)$/);
  if (!match) return false;
  return !match[1].startsWith('.');
}

function isLegacyTestPath(relPath) {
  const norm = normalizePosix(relPath);
  const match = norm.match(/^metadata-tests\/tests\/(\.[^/]+\.json)$/);
  if (!match) return false;
  return match[1] !== '.mj-sync.json';
}

function isSyncConfigPath(relPath) {
  const norm = normalizePosix(relPath);
  return (
    /^metadata-optional\/[^/]+\/(?:tests\/)?\.mj-sync\.json$/.test(norm) ||
    /^metadata-tests\/(?:tests\/)?\.mj-sync\.json$/.test(norm)
  );
}

/** Extracts the canonical test ID prefix from a file name or `fields.Name`. */
export function extractTestId(nameOrFilename, { allowLegacy = false } = {}) {
  const cleaned = String(nameOrFilename ?? '')
    .trim()
    .replace(/^\./, '')
    .replace(/\.json$/i, '');
  const prefix = cleaned.split(/\s+-\s+|\s+/)[0].trim();
  if (MODERN_TEST_ID_RE.test(prefix)) {
    return prefix;
  }
  if (allowLegacy) {
    const legacyMatch = cleaned.match(/^(COL-\d{2,})(?:\b|-)/);
    if (legacyMatch && LEGACY_TEST_ID_RE.test(legacyMatch[1])) {
      return legacyMatch[1];
    }
  }
  return null;
}

function findDeleteRecordKey(value, path = '') {
  if (!value || typeof value !== 'object') {
    return null;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = findDeleteRecordKey(value[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  for (const [key, child] of Object.entries(value)) {
    const currentPath = path ? `${path}.${key}` : key;
    if (key === 'deleteRecord') {
      return currentPath;
    }
    const hit = findDeleteRecordKey(child, currentPath);
    if (hit) return hit;
  }
  return null;
}

/** Collects metadata-optional and metadata-tests files from the filesystem. */
export function collectWorkingTreeFiles(repoRoot) {
  const testFiles = [];
  const syncFiles = [];

  const scanDir = (dirPath) => {
    if (!existsSync(dirPath)) return;
    for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
      const fullPath = join(dirPath, entry.name);
      if (entry.isDirectory()) {
        scanDir(fullPath);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const rel = normalizePosix(relative(repoRoot, fullPath));
      if (isSyncConfigPath(rel)) {
        syncFiles.push({ relPath: rel, content: readFileSync(fullPath, 'utf8') });
      } else if (isModernTestPath(rel)) {
        testFiles.push({ relPath: rel, content: readFileSync(fullPath, 'utf8'), legacy: false });
      } else if (isLegacyTestPath(rel)) {
        testFiles.push({ relPath: rel, content: readFileSync(fullPath, 'utf8'), legacy: true });
      }
    }
  };

  scanDir(join(repoRoot, 'metadata-optional'));
  scanDir(join(repoRoot, 'metadata-tests', 'tests'));
  const legacyRootSync = join(repoRoot, 'metadata-tests', '.mj-sync.json');
  if (existsSync(legacyRootSync)) {
    syncFiles.push({
      relPath: 'metadata-tests/.mj-sync.json',
      content: readFileSync(legacyRootSync, 'utf8'),
    });
  }

  return { testFiles, syncFiles };
}

/** Parses and validates a set of test and sync files, returning errors and an index of test records. */
export function validateTestMetadata(testFiles, syncFiles = []) {
  const errors = [];
  const byPk = new Map();
  const byTestId = new Map();
  const records = [];

  for (const syncFile of syncFiles) {
    let parsed;
    try {
      parsed = JSON.parse(syncFile.content);
    } catch (err) {
      errors.push({
        code: 'INVALID_JSON',
        file: syncFile.relPath,
        message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }
    const deleteHit = findDeleteRecordKey(parsed);
    if (deleteHit) {
      errors.push({
        code: 'DELETE_RECORD_FORBIDDEN',
        file: syncFile.relPath,
        message: `mj-sync deleteRecord is forbidden (${deleteHit}); retire tests with Status: "Disabled" and Configuration.deprecatedReason.`,
      });
    }
  }

  for (const file of testFiles) {
    let parsed;
    try {
      parsed = JSON.parse(file.content);
    } catch (err) {
      errors.push({
        code: 'INVALID_JSON',
        file: file.relPath,
        message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    const deleteHit = findDeleteRecordKey(parsed);
    if (deleteHit) {
      errors.push({
        code: 'DELETE_RECORD_FORBIDDEN',
        file: file.relPath,
        message: `mj-sync deleteRecord is forbidden (${deleteHit}); retire tests with Status: "Disabled" and Configuration.deprecatedReason.`,
      });
    }

    const rawPk = parsed?.primaryKey?.ID;
    const pk = typeof rawPk === 'string' ? rawPk.trim().toUpperCase() : '';
    if (!pk || !UUID_RE.test(pk)) {
      errors.push({
        code: 'MISSING_PRIMARY_KEY',
        file: file.relPath,
        message: `Test record must define a valid UUID primaryKey.ID (saw "${String(rawPk ?? '')}").`,
      });
    }

    const fields = parsed?.fields ?? {};
    const name = typeof fields.Name === 'string' ? fields.Name.trim() : '';
    const fileId = extractTestId(basename(file.relPath), { allowLegacy: file.legacy });
    const nameId = extractTestId(name, { allowLegacy: file.legacy });
    const testId = nameId ?? fileId;

    if (!file.legacy) {
      if (!fileId || !MODERN_TEST_ID_RE.test(fileId)) {
        errors.push({
          code: 'INVALID_TEST_ID_FORMAT',
          file: file.relPath,
          message: `Filename "${basename(file.relPath)}" must start with a test ID matching ${MODERN_TEST_ID_RE}.`,
        });
      }
      if (!nameId || !MODERN_TEST_ID_RE.test(nameId)) {
        errors.push({
          code: 'INVALID_TEST_ID_FORMAT',
          file: file.relPath,
          message: `fields.Name "${name}" must start with a test ID matching ${MODERN_TEST_ID_RE}.`,
        });
      }
      if (fileId && nameId && fileId !== nameId) {
        errors.push({
          code: 'TEST_ID_MISMATCH',
          file: file.relPath,
          message: `Filename ID "${fileId}" does not match fields.Name ID "${nameId}".`,
        });
      }
    } else if (!name) {
      errors.push({
        code: 'INVALID_TEST_ID_FORMAT',
        file: file.relPath,
        message: 'Legacy test record must have a non-empty fields.Name.',
      });
    }

    const status = typeof fields.Status === 'string' ? fields.Status.trim() : '';
    if (!VALID_STATUSES.has(status)) {
      errors.push({
        code: 'INVALID_STATUS',
        file: file.relPath,
        message: `fields.Status "${status}" must be one of Pending | Active | Disabled (CK_Test_Status).`,
      });
    } else if (status === 'Disabled') {
      const reason = fields?.Configuration?.deprecatedReason;
      if (typeof reason !== 'string' || !reason.trim()) {
        errors.push({
          code: 'MISSING_DEPRECATED_REASON',
          file: file.relPath,
          message: 'Disabled test must set fields.Configuration.deprecatedReason to a non-empty string.',
        });
      }
    }

    if (pk && UUID_RE.test(pk)) {
      const existing = byPk.get(pk);
      if (existing) {
        errors.push({
          code: 'DUPLICATE_PRIMARY_KEY',
          file: file.relPath,
          message: `Duplicate primaryKey.ID ${pk} already used by ${existing.relPath}.`,
        });
      } else {
        byPk.set(pk, { relPath: file.relPath, testId });
      }
    }

    if (testId) {
      const normId = testId.toUpperCase();
      const existing = byTestId.get(normId);
      if (existing) {
        errors.push({
          code: 'DUPLICATE_TEST_ID',
          file: file.relPath,
          message: `Duplicate test ID ${normId} already used by ${existing.relPath}.`,
        });
      } else {
        byTestId.set(normId, { relPath: file.relPath, pk });
      }
      records.push({ relPath: file.relPath, testId: normId, pk, status, legacy: file.legacy });
    }
  }

  return { errors, records, byPk, byTestId };
}

/** Collects test files from a git ref using non-ASCII-safe `git ls-tree -z`. */
export function collectBaseFilesFromGit(repoRoot, baseRef) {
  const rawList = execFileSync(
    'git',
    ['ls-tree', '-r', '-z', '--name-only', baseRef, '--', 'metadata-optional', 'metadata-tests'],
    { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const paths = rawList.split('\0').filter(Boolean);
  const testFiles = [];
  for (const relPath of paths) {
    const legacy = isLegacyTestPath(relPath);
    const modern = isModernTestPath(relPath);
    if (!legacy && !modern) continue;
    const content = execFileSync('git', ['show', `${baseRef}:${relPath}`], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    testFiles.push({ relPath: normalizePosix(relPath), content, legacy });
  }
  return testFiles;
}

/** Enforces append-only test IDs and rejects PK/test-ID reuse compared to a base snapshot. */
export function checkAgainstBase(baseRecords, headRecords) {
  const errors = [];
  const headByTestId = new Map(headRecords.map((r) => [r.testId, r]));
  const headByPk = new Map(headRecords.filter((r) => r.pk).map((r) => [r.pk, r]));

  for (const base of baseRecords) {
    const headMatchById = headByTestId.get(base.testId);
    const headMatchByPk = base.pk ? headByPk.get(base.pk) : undefined;

    if (headMatchByPk && headMatchByPk.testId !== base.testId) {
      errors.push({
        code: 'TEST_ID_REUSED',
        file: headMatchByPk.relPath,
        message: `primaryKey.ID ${base.pk} belonged to ${base.testId} on base, but is now assigned to ${headMatchByPk.testId}.`,
      });
    }

    if (!headMatchById) {
      errors.push({
        code: 'TEST_ID_DELETED',
        file: base.relPath,
        message: `Test ID ${base.testId} existed on base and was removed/renamed; test IDs are append-only (use Status: "Disabled" + deprecatedReason).`,
      });
      continue;
    }

    if (base.pk && headMatchById.pk && base.pk !== headMatchById.pk) {
      errors.push({
        code: 'TEST_ID_REUSED',
        file: headMatchById.relPath,
        message: `Test ID ${base.testId} changed primaryKey.ID from ${base.pk} to ${headMatchById.pk}.`,
      });
    }
  }

  return errors;
}

function tryResolveBaseRef(repoRoot, requestedBase, isExplicit) {
  const candidates = requestedBase
    ? isExplicit
      ? [requestedBase]
      : [`origin/${requestedBase}`, requestedBase]
    : [];
  for (const candidate of candidates) {
    try {
      execFileSync('git', ['rev-parse', '--verify', `${candidate}^{commit}`], {
        cwd: repoRoot,
        stdio: ['ignore', 'ignore', 'ignore'],
      });
      return candidate;
    } catch {
      // try next candidate
    }
  }
  if (isExplicit && requestedBase) {
    throw new Error(`Could not resolve --base git ref "${requestedBase}".`);
  }
  return null;
}

export function runCheck({ repoRoot, baseRef, explicitBase = false }) {
  const { testFiles, syncFiles } = collectWorkingTreeFiles(repoRoot);
  const current = validateTestMetadata(testFiles, syncFiles);
  const errors = [...current.errors];

  const resolvedRef = tryResolveBaseRef(repoRoot, baseRef, explicitBase);
  if (resolvedRef) {
    const baseFiles = collectBaseFilesFromGit(repoRoot, resolvedRef);
    const baseParsed = validateTestMetadata(baseFiles, []);
    errors.push(...checkAgainstBase(baseParsed.records, current.records));
  } else if (baseRef) {
    console.warn(`[check-test-ids] Base ref "${baseRef}" is not available locally; skipping diff check.`);
  }

  return {
    ok: errors.length === 0,
    errors,
    checkedCount: testFiles.length,
    baseRef: resolvedRef,
  };
}

function parseArgs(argv) {
  let repoRoot = process.cwd();
  let baseRef = process.env.BASE_REF?.trim() || '';
  let explicitBase = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--base' && next) {
      baseRef = next;
      explicitBase = true;
      i += 1;
    } else if (arg === '--repo-root' && next) {
      repoRoot = resolve(next);
      i += 1;
    }
  }
  return { repoRoot, baseRef, explicitBase };
}

const isMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isMain) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const result = runCheck(opts);
    if (!result.ok) {
      for (const err of result.errors) {
        console.error(`[${err.code}] ${err.file}: ${err.message}`);
      }
      process.exit(1);
    }
    const baseNote = result.baseRef ? ` (checked against ${result.baseRef})` : '';
    console.log(`check-test-ids passed: ${result.checkedCount} test file(s) validated${baseNote}.`);
  } catch (err) {
    console.error(`[check-test-ids] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
