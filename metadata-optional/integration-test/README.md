# BizApps Collaboration — Optional Integration Tests (`metadata-optional/integration-test`)

Native MemberJunction `MJ: Tests` metadata for Release Fortress Layer 3a (`bizapps-collaboration`).

Push manually when needed:

```bash
mj sync push --dir=metadata-optional/integration-test
```

## Included Tests

- **`IT-COLLAB-0001`**: Verifies `collab-world` with `noTeardown: true` so the canonical dataset persists for downstream checks and UI regression tests, and declares the PascalCase `world-manifest.collaboration.json` emitter (`packages/IntegrationTests/dist/world/export-world-manifest.js`) merging upstream `bizapps-common` and `bizapps-tasks` manifests.
- **`IT-COLLAB-0002`**: Runs server harness bundles `people-fls`, `parent-assignees`, `room`, `write-gates`, and `extensions` (bundle names match `test-harnesses/integration.mjs`).

## World Lifecycle & `CK_Test_Status`

- **`noTeardown` semantics**: `IT-COLLAB-0001` sets `Configuration.noTeardown: true` so seeded records remain available to `IT-COLLAB-0002` and `REG-COLLAB-*` runs in throwaway certification databases.
- **Status values**: `Status` must satisfy `CK_Test_Status` (`Pending | Active | Disabled`).
- **Append-only test IDs**: Never delete, rename, or reuse an `IT-COLLAB-*` test ID or `primaryKey.ID`. To retire a test, set `"Status": "Disabled"` and provide `"Configuration": { "deprecatedReason": "..." }`. Enforced by `pnpm run check:test-ids`.
