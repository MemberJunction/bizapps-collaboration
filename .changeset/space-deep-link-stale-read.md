---
"@mj-biz-apps/collaboration-ng": patch
---

A slow deep-link read no longer selects its space after the person has moved on: if they pick another space, or follow a newer link, while the linked space (past the loaded page) is still being read, that link opens nothing.
