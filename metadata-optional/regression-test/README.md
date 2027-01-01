# BizApps Collaboration — Optional UI Regression Tests (`metadata-optional/regression-test`)

Native MemberJunction `MJ: Tests` (`Computer Use`) metadata for Release Fortress Layer 3a UI regression verification.

Push manually when needed:

```bash
mj sync push --dir=metadata-optional/regression-test
```

## World Manifest Placeholders

All regression test definitions consume the persisted PascalCase `world-manifest.collaboration.json` emitted by `IT-COLLAB-0001` (`noTeardown: true`) using MemberJunction's `ResolveWorldVariables` grammar:

- Record ID: `{{world.records.mj-bizapps-collaboration.<bucket>.<slug>}}`
- Record Name: `{{world.records.mj-bizapps-collaboration.<bucket>.<slug>.KeyFields.Name}}`

## Deep Links & `baseUrl`

The Collaboration app's default navigation item (`metadata/applications/.applications.json`) is `Spaces` under path `collaboration`, and space deep links use query parameters:

- Directory: `{{baseUrl}}/app/collaboration/Spaces`
- Space detail: `{{baseUrl}}/app/collaboration/Spaces?view=space&space={{world.records.mj-bizapps-collaboration.spaces.discovery}}`

The runner must substitute `{{baseUrl}}` and `{{world.*}}` placeholders before invoking `ComputerUseTestDriver`.

## Regression User Provisioning (`cu-reg-collab-*@regression.test`)

Each `REG-COLLAB-*.json` test authenticates via MemberJunction's local dev-auth-proxy header (`InputDefinition.auth.bindings` with `Type: "APIKey"`, `HeaderName: "X-MJ-Dev-User"`, domain `"localhost"`, and `allowedDomains: ["localhost"]`) using a dedicated `@regression.test` identity:

| Test | `X-MJ-Dev-User` Email | Persona | Required MJ Role | Required Space Seats (`Active`) |
|---|---|---|---|---|
| `REG-COLLAB-0001` | `cu-reg-collab-0001@regression.test` | Staff viewer | `UI` (grants `Collaboration` app access) | `Team`-band seat (e.g., `Member`) on `Northwind relationship` (`C1000001-0000-4000-8000-000000000001`); `Discovery` inherits membership from `Northwind relationship` |
| `REG-COLLAB-0002` | `cu-reg-collab-0002@regression.test` | Shared-band participant (Band isolation) | `Space Participant` **only** (no `UI` or `Developer` role) | `Shared`-band seats (e.g., `Outside member` or `Guest`, with `CanSeeTeamBand: false` and `CanPromoteBand: false`) on both `Discovery` (`C1000001-0000-4000-8000-000000000002`) and `Audit committee` (`C1000001-0000-4000-8000-000000000004`) |

Notes:

- Both accounts are distinct from the seeded canonical `COLLAB-WORLD` personas (`*@collab-world.example`) and are **not** created by `IT-COLLAB-0001`.
- **Provisioning timing:** Provision `cu-reg-collab-*` users and their `Space Members` seats **after** `load` (`packages/IntegrationTests/src/world/load-world.ts`) and the `IT-COLLAB` integration runs complete. They must be removed (or the database recreated) before re-running `load`, because `assertCatalog` requires an exact seat count match against `packages/IntegrationTests/src/world/data/members.csv`.
- Before running `ComputerUseTestDriver`, the Release Fortress runner (or local dev-auth stack) must provision each `cu-reg-collab-*@regression.test` row in `MJ: Users` with `Type = 'User'`, `IsActive = true`, the MJ role above, and the listed `MJ_BizApps_Collaboration: Space Members` seats (backed by a corresponding `MJ_BizApps_Common: People` record as required by the Collaboration schema).
- Keep `REG-COLLAB-0002` strictly on `Space Participant` with `Shared`-band-only seats (no `Team`-band membership and no `CanSeeTeamBand` / `CanPromoteBand` role type) so the test genuinely verifies that no `Team`-only controls leak into Shared participant views.
- `X-MJ-Dev-User` is strictly for local and ephemeral CI dev-auth environments. Never hardcode passwords or API keys in test metadata.

## Playwright Bridge Target

Deterministic browser gallery / visual regression specs live alongside this suite and execute via MemberJunction's `PlaywrightTestDriver` targeting:

- **Config**: [`e2e/playwright.config.ts`](../../e2e/playwright.config.ts)
- **Specs**: `e2e/specs/**/*.spec.ts`
- **Local command**: `pnpm run test:e2e`

## `CK_Test_Status` & Append-Only IDs

- `Status` must satisfy `CK_Test_Status` (`Pending | Active | Disabled`).
- Never delete, rename, or reuse a `REG-COLLAB-*` test ID or `primaryKey.ID`. Retire tests by setting `"Status": "Disabled"` and `"Configuration": { "deprecatedReason": "..." }`. Enforced by `pnpm run check:test-ids`.
