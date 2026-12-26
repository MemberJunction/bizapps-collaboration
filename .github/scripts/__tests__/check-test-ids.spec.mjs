import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  checkAgainstBase,
  runCheck,
  validateTestMetadata,
} from '../check-test-ids.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, '..', '..', '..');

function makeTestJson({
  id,
  name,
  status = 'Active',
  configuration = {},
  extra = {},
}) {
  return JSON.stringify(
    {
      fields: {
        TypeID: '@lookup:MJ: Test Types.Name=Integration Test',
        Name: name,
        Status: status,
        Configuration: configuration,
      },
      primaryKey: { ID: id },
      ...extra,
    },
    null,
    2,
  );
}

function withTempGitRepo(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'rf-check-test-ids-'));
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the repository metadata-optional/ and metadata-tests/ pass check-test-ids', () => {
  const result = runCheck({ repoRoot: REPO_ROOT });
  assert.equal(result.ok, true, JSON.stringify(result.errors, null, 2));
  assert.ok(result.checkedCount >= 12, `Expected >= 12 test files, saw ${result.checkedCount}`);
});

test('detects DUPLICATE_PRIMARY_KEY across modern and legacy test files', () => {
  const sharedPk = '469B9C95-41B8-4011-A9BB-90E1EA8C8B05';
  const result = validateTestMetadata([
    {
      relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0001.json',
      content: makeTestJson({ id: sharedPk, name: 'IT-COLLAB-0001 - First' }),
      legacy: false,
    },
    {
      relPath: 'metadata-tests/tests/.COL-00-collab-world.json',
      content: makeTestJson({ id: sharedPk.toLowerCase(), name: 'COL-00 - Legacy' }),
      legacy: true,
    },
  ]);
  assert.ok(result.errors.some((e) => e.code === 'DUPLICATE_PRIMARY_KEY'));
});

test('detects DUPLICATE_TEST_ID and enforces Status: Disabled + deprecatedReason', () => {
  const result = validateTestMetadata([
    {
      relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0001.json',
      content: makeTestJson({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'IT-COLLAB-0001 - One',
        status: 'Disabled',
        configuration: {},
      }),
      legacy: false,
    },
    {
      relPath: 'metadata-optional/regression-test/tests/IT-COLLAB-0001.json',
      content: makeTestJson({
        id: '22222222-2222-4222-8222-222222222222',
        name: 'IT-COLLAB-0001 - Duplicate',
        status: 'Disabled',
        configuration: { deprecatedReason: 'Replaced by IT-COLLAB-0002' },
      }),
      legacy: false,
    },
  ]);
  assert.ok(result.errors.some((e) => e.code === 'DUPLICATE_TEST_ID'));
  assert.ok(result.errors.some((e) => e.code === 'MISSING_DEPRECATED_REASON'));
  assert.equal(
    result.errors.filter((e) => e.code === 'MISSING_DEPRECATED_REASON').length,
    1,
    'Disabled test with deprecatedReason must pass',
  );
});

test('rejects invalid CK_Test_Status values and mj-sync deleteRecord directives', () => {
  const result = validateTestMetadata(
    [
      {
        relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0009.json',
        content: makeTestJson({
          id: '33333333-3333-4333-8333-333333333333',
          name: 'IT-COLLAB-0009 - Bad Status',
          status: 'Deprecated',
        }),
        legacy: false,
      },
    ],
    [
      {
        relPath: 'metadata-optional/integration-test/.mj-sync.json',
        content: JSON.stringify({ push: { deleteRecord: true } }),
      },
    ],
  );
  assert.ok(result.errors.some((e) => e.code === 'INVALID_STATUS'));
  assert.ok(result.errors.some((e) => e.code === 'DELETE_RECORD_FORBIDDEN'));
});

test('detects TEST_ID_DELETED and TEST_ID_REUSED against base snapshot', () => {
  const baseRecords = [
    {
      relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0001.json',
      testId: 'IT-COLLAB-0001',
      pk: '11111111-1111-4111-8111-111111111111',
      status: 'Active',
      legacy: false,
    },
    {
      relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0002.json',
      testId: 'IT-COLLAB-0002',
      pk: '22222222-2222-4222-8222-222222222222',
      status: 'Active',
      legacy: false,
    },
  ];
  const headRecords = [
    {
      relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0001.json',
      testId: 'IT-COLLAB-0001',
      pk: '99999999-9999-4999-8999-999999999999',
      status: 'Active',
      legacy: false,
    },
    {
      relPath: 'metadata-optional/integration-test/tests/IT-COLLAB-0003.json',
      testId: 'IT-COLLAB-0003',
      pk: '22222222-2222-4222-8222-222222222222',
      status: 'Active',
      legacy: false,
    },
  ];
  const errors = checkAgainstBase(baseRecords, headRecords);
  assert.ok(errors.some((e) => e.code === 'TEST_ID_DELETED' && e.message.includes('IT-COLLAB-0002')));
  assert.equal(errors.filter((e) => e.code === 'TEST_ID_REUSED').length, 2);
});

test('handles non-ASCII filenames safely via git ls-tree -z --base comparison', () => {
  withTempGitRepo((dir) => {
    const modernDir = join(dir, 'metadata-optional', 'integration-test', 'tests');
    const legacyDir = join(dir, 'metadata-tests', 'tests');
    mkdirSync(modernDir, { recursive: true });
    mkdirSync(legacyDir, { recursive: true });

    writeFileSync(
      join(modernDir, 'IT-COLLAB-0001.json'),
      makeTestJson({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'IT-COLLAB-0001 - Café World',
      }),
      'utf8',
    );
    writeFileSync(
      join(legacyDir, '.COL-00-café.json'),
      makeTestJson({
        id: '22222222-2222-4222-8222-222222222222',
        name: 'COL-00 - Legacy Café',
      }),
      'utf8',
    );
    execFileSync('git', ['add', 'metadata-optional', 'metadata-tests'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'base'], { cwd: dir, stdio: 'ignore' });

    // Cleanly passes when unchanged
    const passResult = runCheck({ repoRoot: dir, baseRef: 'HEAD', explicitBase: true });
    assert.equal(passResult.ok, true, JSON.stringify(passResult.errors));

    // Delete the non-ASCII legacy file and assert TEST_ID_DELETED fires
    rmSync(join(legacyDir, '.COL-00-café.json'));
    const failResult = runCheck({ repoRoot: dir, baseRef: 'HEAD', explicitBase: true });
    assert.equal(failResult.ok, false);
    assert.ok(failResult.errors.some((e) => e.code === 'TEST_ID_DELETED' && e.message.includes('COL-00')));
  });
});

test('fails closed when an explicit --base ref does not exist', () => {
  assert.throws(
    () => runCheck({ repoRoot: REPO_ROOT, baseRef: 'refs/heads/does-not-exist-rf', explicitBase: true }),
    /Could not resolve --base git ref/,
  );
});
