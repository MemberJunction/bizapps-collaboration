---
"@mj-biz-apps/collaboration-ng": patch
---

The space page no longer asks for the chat's host rules of a space the viewer holds no seat in (a Developer reads every space without one). The server refuses that request by design, and the page logged the refusal as an error on every such load; it now keeps the no-seat reader's defaults (read-only chat, no composer). A pending or failed seat lookup still asks.
