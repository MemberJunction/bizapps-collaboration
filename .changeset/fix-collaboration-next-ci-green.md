---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

Fix `next` CI regressions: update `pnpm-lock.yaml` for `@memberjunction/core-entities-server`, use future-relative meeting dates in `space-meetings.test.ts`, populate task `ID` in `task-space.test.ts` mocks for `TaskEntityServer` access checks, migrate remaining CI checks and data-reach filters off retired `fnCollaboration*` TVFs onto `RecordAccessGrant`, and provision `mj_rls_codegen` / `mj_api_svc` in CI database jobs for MJ native SQL Server RLS.
