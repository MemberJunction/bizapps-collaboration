---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

Align space meeting linking and draft approval decision persistence with `bizapps-tasks` v7.0 RLS and approval authority rules: grant a transient system `MJ: Access Control Rules` row while linking newly created meetings (cleaned up in `finally`), record approval `TaskDecision` rows under the human approver with an active `TaskAssignment`, and verify every `TransactionGroup` save verdict before commit.
