---
"@mj-biz-apps/collaboration-core-entities-server": minor
"@mj-biz-apps/collaboration-server": minor
---

Implement Record Access Slice 5A for `bizapps-collaboration`: `MaintainClosure` on `Space.ParentID` (`InheritsMembership`, `Membership`); `SpaceMember -> PrincipalGroupMember` projection triggers and backfill; Tier-2 `CollaborationRecordAccessProjector` (`IRecordAccessProjector` + idempotent `ReconcileAll`, `CheckDrift`, and `CleanupOnUninstall`) for `Space`, `SpaceItem`, `SpaceChat`, `SpaceNote`, and `SpaceTypeStatus`; persisted/stored computed `RecordUUID` on `SpaceItem`; removal of all Core `.ui-role-permissions.json` overrides, cross-app `Space Participant` overrides, and all 9 domain `fn*` RLS functions; Native/Native RLS filters; and atomic backfill-before-flip to `RecordAccessModel = 'RecordGrant'`.
