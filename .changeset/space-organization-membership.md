---
"@mj-biz-apps/collaboration-engine-base": minor
"@mj-biz-apps/collaboration-core-entities-server": minor
---

An organization's spaces now check who belongs to the organization (`SpaceOrganizationAccess`: an Active BizApps Common relationship from the user's person, of type Member, Employee, Board Member or Volunteer, that has started and has not ended; a host registers a subclass for its own notion of membership). A top-level space that names an organization is created only by the system user, a holder of the new `Administer Spaces of Every Organization` authorization (Developer and Integration), or a member; `Administer Spaces` alone, which UI holds, no longer lets a user stamp any organization. In an organization's space, a role that sees the Team band is held only by a member, so an outside person is seated on a Shared-band role (Outside admin, Outside member, Guest); seats the system user writes are the host's and are not judged. `EnsureSpaceForRecord` refuses an organization id that is not a UUID.
