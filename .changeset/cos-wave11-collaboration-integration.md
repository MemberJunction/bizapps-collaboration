---
"@mj-biz-apps/collaboration-core-entities-server": minor
---

Implement Wave 11 (Chief of Staff & Work Surfaces integration, MJ PR #7139 Section 8A point 5):
- Relax `SpaceItem` uniqueness from `(EntityID, RecordID)` to `(SpaceID, EntityID, RecordID)` on SQL Server and PostgreSQL (preserving non-unique covering index `IX_SpaceItem_Entity_Record` for UI RLS seeks) so transcripts and notes can be deliberately shared into multiple spaces.
- Add deliberate owner-only sharing of `MJ: Transcripts` and `MJ: Notetaker Notes` into spaces with automatic `MJ: Resource Permissions` (`View`) synchronization in lockstep with space seats, bands (`Team` vs `Shared`), item edits/removals, and space closure.
- Move `loadSpaceMeetings` and `buildSpaceMeetingsAgentContext` onto MJ Core `MJ: Transcripts` (via `MJ_BizApps_Tasks: Meeting Transcripts`) with shared-audience transcript isolation.
- Add `resolveBoundChannelAudience` / `resolveLiveBoundChannelAudience` using MJ Core `SlackSurface` and `TeamsChatSurface` (`ListChannelMemberIdentities`), suspending fail-closed when any non-bot channel member cannot be matched to an active space member (Collaboration D6/U3).
- Add `collectUserSpaceActivityForHomeThread`, `buildCrossSpaceChiefOfStaffContext`, and `isPrivateWorkSurfaceEntity` isolation guard preventing private followed work-surface records from entering shared spaces or space chats.
