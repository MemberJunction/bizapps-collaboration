# BizApps Collaboration — Optional UI Regression Tests (`metadata-optional/regression-test`)

Native MemberJunction `MJ: Tests` (`Computer Use`) metadata for Release Fortress Layer 3a UI regression verification.

Push manually when needed:

```bash
mj sync push --dir=metadata-optional/regression-test
```

## World Manifest Placeholders

All regression test definitions consume the persisted PascalCase `world-manifest.collaboration.json` emitted by `IT-COLLAB-0001` (`noTeardown: true`) using MemberJunction's `ResolveWorldVariables` grammar:

- Record ID: `{{world.records.bizapps-collaboration.<bucket>.<slug>}}`
- Record Name: `{{world.records.bizapps-collaboration.<bucket>.<slug>.KeyFields.Name}}`

## Playwright Bridge Target

Deterministic browser gallery / visual regression specs live alongside this suite and execute via MemberJunction's `PlaywrightTestDriver` targeting:

- **Config**: [`e2e/playwright.config.ts`](../../e2e/playwright.config.ts)
- **Specs**: `e2e/specs/**/*.spec.ts`
- **Local command**: `pnpm run test:e2e`

## `CK_Test_Status` & Append-Only IDs

- `Status` must satisfy `CK_Test_Status` (`Pending | Active | Disabled`).
- Never delete, rename, or reuse a `REG-COLLAB-*` test ID or `primaryKey.ID`. Retire tests by setting `"Status": "Disabled"` and `"Configuration": { "deprecatedReason": "..." }`. Enforced by `pnpm run check:test-ids`.
