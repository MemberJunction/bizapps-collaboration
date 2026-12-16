---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

Two concurrent `EnsureSpaceForRecord` calls for the same record no longer give one caller a unique-key error: when its primary anchor loses to the other call's (`UQ_SpaceAnchor_PrimaryPerType`), the loser takes back what it wrote, re-reads the anchor and returns the space the other call made.
