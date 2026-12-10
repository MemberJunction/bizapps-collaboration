---
"@mj-biz-apps/collaboration-entities": patch
---

Move `@mj-biz-apps/collaboration-actions` from `packages.shared` to `packages.server` in `mj-app.json`. Because it imports `@memberjunction/actions` (server-only), listing it under `shared` caused MJExplorer's browser build to bundle server-only dependencies.
