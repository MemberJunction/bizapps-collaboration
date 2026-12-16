---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

A write's permission check loads only the caller's seats on the target space chain, so a user seated in more than 2,000 spaces can still write instead of every write being refused with "a roster page came back full".
