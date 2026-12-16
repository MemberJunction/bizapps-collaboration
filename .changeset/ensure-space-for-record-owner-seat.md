---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

`EnsureSpaceForRecord` now seats its caller as the new space's Active owner, as `CreateSpace` does, instead of only setting `Space.OwnerID`. Without the seat the caller could not act as owner, so creating a sub-space under the anchored space was refused. The space, the owner seat and the primary anchor are written in one transaction when the provider has transactions, and taken back otherwise.
