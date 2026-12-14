---
"@mj-biz-apps/collaboration-core": minor
"@mj-biz-apps/collaboration-core-entities-server": minor
"@mj-biz-apps/collaboration-server": minor
---

Spaces can belong to an organization (`Space.OrganizationID`, a BizApps Common organization). The server keeps a space tree to one organization: a new sub-space takes its parent's organization, a saved space's organization does not change, and a move under another organization's space and an item moved to another organization's space are refused. A seat does not reach a sub-space of another organization in the server's rules. The boundary is enforced by the server, not by the database: Record Access's Membership closure follows `Space.ParentID` and does not read `OrganizationID`, so a migration that stamps a root space's organization in SQL must stamp its descendants in the same migration. A top-level space that names an organization is created only by the system user, a holder of the new `Administer Spaces of Every Organization` authorization, or a member of that organization, and a Team seat in an organization's space is held only by a member. The shipped Community type now names a registered server driver, `CommunitySpaceServerDriver`.
