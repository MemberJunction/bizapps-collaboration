---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

`SyncSeats` reads the space's whole roster, page by page, instead of one read with no row count, which MemberJunction cuts at Space Members' `UserViewMaxRows` (1,000). On a space with more seats than that, a synced seat past the cut was never removed and a person already seated past it was seated a second time. The extensibility plan now describes `SyncSeats` as built, with its contract.
