---
"@mj-biz-apps/collaboration-core": minor
"@mj-biz-apps/collaboration-core-entities-server": minor
"@mj-biz-apps/collaboration-server": minor
---

Spaces can belong to an organization (`Space.OrganizationID`, a BizApps Common organization). A seat no longer reaches a sub-space of another organization, in `fnCollaborationAccess`, `fnCollaborationAncestorMembers`, `fnCollaborationSpaceAndAncestors` and the server's rules; a move under another organization's space and an item moved to another organization's space are refused. The shipped Community type now names a registered server driver, `CommunitySpaceServerDriver`.
