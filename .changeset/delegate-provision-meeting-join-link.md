---
"@mj-biz-apps/collaboration-core": patch
"@mj-biz-apps/collaboration-engine-base": patch
"@mj-biz-apps/collaboration-core-entities-server": patch
"@mj-biz-apps/collaboration-server": patch
"@mj-biz-apps/collaboration-ng": patch
---

Delegate `Collaboration.ProvisionMeetingJoinLink` to BizApps Tasks' canonical `MeetingCalendarSyncService` bridge:

- Add an additive optional `deferredToPostCreate?: boolean` hint to `ProvisionMeetingLinkResult` in `@mj-biz-apps/collaboration-core` so the scheduling UI runs post-creation canonical sync only when deferred by the bridge, preserving single-invocation behavior for legacy host overrides.
- Extend `ProvisionMeetingJoinLinkInput` additively with optional `MeetingID` (`meetingId`), `CalendarProviderName`, and `TimeZone`, and extend internal hook/delegate request contracts (`ProvisionTeamsMeetingHookRequest`, `TasksMeetingCalendarSyncRequest`) with optional `RevalidateAuthorization` in `@mj-biz-apps/collaboration-engine-base`. Introduce `TasksMeetingCalendarJoinLinkProvisioner`, `MeetingProvisioningAuthorizer`, and two-tier registration (`RegisterCollaborationMeetingCalendarBridge` below explicit `RegisterCollaborationCalendarProvisioner` overrides) enforcing Space-link, affirmative Shared-band/Standard-visibility (including recurring `Meeting Series`), organizer/admin, and complete-set credential-uniqueness checks with fail-closed Manual + `.ics` fallback.
- Add `BizAppsTasksMeetingCalendarSyncDelegate`, `TasksCalendarProviderResolver`, `CollaborationPartialCalendarSyncGuard`, and `MeetingCalendarSyncGuardInstaller` in `@mj-biz-apps/collaboration-core-entities-server` to delegate join-link provisioning to `@mj-biz-apps/tasks-entities-server`'s `MeetingCalendarSyncService`. Installs process-wide prototype guards on `MeetingCalendarSyncService` and `CalendarEventLinks` (applying across Tasks sync paths even when an explicit Collaboration override is registered) with live wrapper health verification, queued authorization + provider-setting revalidation, bounded LRU + 24h-TTL process-local partial-sync tracking keyed by exact `InstanceConnectionString`, structured mutation tracking across thrown persistence failures and eventless creations, complete-set provider-bound credential resolution (`disableEnvironmentFallback: true`, acting-user `ownerUserId`), exact cancelled-link account cleanup, and pre-persistence URL sanitization.
- Wire `InstallCollaborationMeetingCalendarBridge()` in `@mj-biz-apps/collaboration-server`'s `LoadBizAppsCollaborationServer()` bootstrap while keeping explicit host overrides in highest precedence.
- Update `@mj-biz-apps/collaboration-ng` meeting creation (`onCreateSpaceMeeting`) to follow `deferredToPostCreate` for post-creation canonical sync and honor `calendarSynced` / `icsFallbackAvailable` before downloading a fallback `.ics` file.
