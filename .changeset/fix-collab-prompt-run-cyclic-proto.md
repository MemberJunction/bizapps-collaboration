---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

Prevent `TypeError: Cyclic __proto__ value` and ClassFactory priority ping-ponging in `syncPromptRunBasePrototype()` when multiple physical copies of `@mj-biz-apps/collaboration-core-entities-server` are loaded in the same Node process.
