# BizApps Collaboration — Optional Integration Tests (`metadata-optional/integration-test`)

Native MemberJunction `MJ: Tests` metadata for Release Fortress Layer 3a (`mj-bizapps-collaboration`).

Push manually when needed:

```bash
mj sync push --dir=metadata-optional/integration-test
```

## Prerequisites

`collab-world` verifies an already-seeded COLLAB-WORLD dataset; it does not seed rows during test execution. Before running `IT-COLLAB-0001` or `IT-COLLAB-0002`, load the world:

```bash
pnpm --filter @mj-biz-apps/collaboration-integration-tests load
```

## Included Tests

- **`IT-COLLAB-0001`**: Verifies `collab-world` (`CW1`-`CW5`) with `noTeardown: true` so the canonical dataset persists for downstream checks and UI regression tests. `collab-world.CW5` verifies every canonical `mj-bizapps-collaboration` identity and record RFC-4122 UUID in the live database via a batched `RunViews` call and emits PascalCase `world-manifest.collaboration.json` (merging any available upstream `core-mj`, `mj-bizapps-common`, and `mj-bizapps-tasks` manifests configured on the selector's `config`).
- **`IT-COLLAB-0002`**: Runs server harness bundles `people-fls`, `parent-assignees`, `room`, `write-gates`, and `extensions` (bundle names match `test-harnesses/integration.mjs`). Mutating bundles (`parent-assignees`, `room`, `write-gates`, `extensions`) explicitly enable `"config": { "runMutationTests": true }`.

## World Lifecycle & `CK_Test_Status`

- **`noTeardown` semantics**: `IT-COLLAB-0001` sets `Configuration.noTeardown: true` so seeded records remain available to `IT-COLLAB-0002` and `REG-COLLAB-*` runs in throwaway certification databases.
- **Status values**: `Status` must satisfy `CK_Test_Status` (`Pending | Active | Disabled`).
- **Append-only test IDs**: Never delete, rename, or reuse an `IT-COLLAB-*` test ID or `primaryKey.ID`. To retire a test, set `"Status": "Disabled"` and provide `"Configuration": { "deprecatedReason": "..." }`. Enforced by `pnpm run check:test-ids`.
