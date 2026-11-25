---
"@mj-biz-apps/collaboration-server": minor
"@mj-biz-apps/collaboration-ng": minor
---

The Space Agent Source Receipt customizations leave generated code. The entity is marked `CustomResolverAPI` (metadata), and `SpaceAgentSourceReceiptResolver` (in `RESOLVER_PATHS`) extends the generated resolver with the single-record reach check (`loadSpaceAgentSourceReceiptById`) and the PostgreSQL context hook on every query and mutation, so a CodeGen run no longer drops them. It compiles against the generated class under either name, before and after CodeGen honours the flag. The receipt form is OnPush through `SpaceAgentSourceReceiptFormComponent`, a registered subclass of the generated form, instead of a hand edit in it.
