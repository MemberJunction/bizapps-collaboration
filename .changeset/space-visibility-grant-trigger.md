---
"@mj-biz-apps/collaboration-entities": patch
---

Members can read a space created after CodeGen has run on the host. MemberJunction CodeGen compiles a trigger named `trgSpace_ProjectEntityAccessPolicy` from the Space owner policy, which replaced Collaboration's hand-written trigger of the same name and with it the space's own visibility grant. Migration `V202612081141` moves that grant to `trgSpace_ProjectSpaceVisibilityGrants` and writes it for every visible space that lacks one.
