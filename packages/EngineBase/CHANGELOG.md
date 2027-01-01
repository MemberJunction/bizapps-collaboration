# @mj-biz-apps/collaboration-engine-base

## 7.3.0

### Patch Changes

- Updated dependencies [82be2ea]
- Updated dependencies [60c1fb1]
  - @mj-biz-apps/collaboration-entities@7.3.0
  - @mj-biz-apps/collaboration-core@7.3.0

## 7.2.0

### Minor Changes

- b68308d: Add the `Access Every Space` authorization and align space-scoped seat checks, cross-member digest authorization, and parent/child organization boundaries.
- f4b54d9: An organization's spaces now check who belongs to the organization (`SpaceOrganizationAccess`: an Active BizApps Common relationship from the user's person, of type Member, Employee, Board Member or Volunteer, that has started and has not ended; a host registers a subclass for its own notion of membership). A top-level space that names an organization is created only by the system user, a holder of the new `Administer Spaces of Every Organization` authorization (Developer and Integration), or a member; `Administer Spaces` alone, which UI holds, no longer lets a user stamp any organization. In an organization's space, a role that sees the Team band is held only by a member, so an outside person is seated on a Shared-band role (Outside admin, Outside member, Guest); seats the system user writes are the host's and are not judged. `EnsureSpaceForRecord` refuses an organization id that is not a UUID.

### Patch Changes

- Updated dependencies [b68308d]
- Updated dependencies [de3f37e]
  - @mj-biz-apps/collaboration-core@7.2.0
  - @mj-biz-apps/collaboration-entities@7.2.0

## 7.1.0

### Minor Changes

- 24d31ec: Add the Dec 11 consolidated Collaboration UX and backend update: dual-dialect SQL Server and PostgreSQL migrations for `Space`, `SpaceType`, and `SpaceMember` (Priorities/OKRs, Outlook/Teams calendar sync bindings, Assistant indexing policy, and contact privacy), 14 `BaseRemotableOperation` RPCs with Team/Shared band isolation and artifact delegation/edit enforcement, 10 new Dec 11 AngularWidgets and shell integration (Notifications Bell, User Profile, MJ Docs Markdown editor, Space Switcher, Quick Jump, Priorities & OKRs, Space Assistant, per-message Chat Branching, Chat Files Scope, Meeting Rail/Drawer), branded email templates, disabled-by-default digest scheduled jobs, and `Collaboration: Run Scoped Space Digests` action metadata.

### Patch Changes

- Updated dependencies [24d31ec]
  - @mj-biz-apps/collaboration-core@7.1.0
  - @mj-biz-apps/collaboration-entities@7.1.0

## 7.0.0

### Major Changes

- 19de55a: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) with full PostgreSQL migration parity and updated v7.x BizApp dependencies (`mj-bizapps-common` `7.0.2`, `mj-bizapps-tasks` `7.0.0`).

### Minor Changes

- a9ce2ac: Add fail-closed Row-Level Security filters and `EntityPermission` grants for `Space Participant` (and `UI`) across `MJ: Artifact Types`, `MJ: Artifacts`, `MJ: Artifact Versions`, `MJ: Artifact Version Attributes`, `MJ: Artifact Permissions`, `MJ: Artifact Uses`, `MJ: Conversation Detail Artifacts`, `MJ: Collection Artifacts`, `MJ: Conversation Artifacts`, and caller-own RSVP updates on `MJ_BizApps_Tasks: Meeting Attendees`.

  Upgrade `<mjc-space-meetings-tab>` to compose `@mj-biz-apps/tasks-ng-widgets` (`<bizapps-meeting-list>`, `<bizapps-meeting-header>`, `<bizapps-meeting-agenda>`, `<bizapps-meeting-people>`, `<bizapps-meeting-notes>`, `<bizapps-meeting-followups>`, and `<bizapps-meeting-live>`) with an in-place slide-over meeting detail and live runner drawer, inline RSVP persistence, recursive sub-space rollup (`IncludeSubSpaces`), and strict `Shared`/`Team` band and read-only external-viewer isolation.

- c4b46e2: Replace hardcoded role-name staff and invite-issuer checks in `mintSpaceLink` and `CollaborationEngineBase` with declarative MemberJunction Authorizations (`Issue Space Invite Links` and `Administer Spaces`) (CT-5), add the `check-no-role-name-auth.mjs` CI guard, update `task-space.test.ts` fixtures for `TaskEntityServer.ValidateAsync()`, lock down Space Participant writes to AI run/step/prompt-run entities outside active space chat turns (CT-7), enable field-level security on `MJ: AI Agents` to omit `OwnerUser` and `OwnerUserID` for external Space Participants (CT-8), and expand the `adversarial-persona` server and client integration harness suites across tasks, meetings, content chunks, search scopes, agent runs, and multi-role non-staff personas wired into CI (CT-6).
- 1eaa469: Implement CT-4 bounded top-k ranked relevance retrieval and CT-2 relational source receipts schema, dual-dialect migrations, fail-closed turn persistence, and Space Chat UI source citation chips:

  - **CT-4 Ranked Retrieval**: Remove the 2,000-item refusal limit in `resolveSpaceAgentRetrieval` and `executeSpaceChatTurn`, enforce strict `(space, band)` reach pre-filtering prior to scoring/vector querying via `HostSearchEngineVectorAdapter` (`SpaceChat` primary scope + `AllowedSpaceItemIDs` / `AllowedBandsBySpaceID` / `SecondaryScopes`), support full-corpus chunk-text and task-assignee lexical candidate discovery across 50,000+ items, guarantee unconditional per-source and aggregate `O(k)` prompt token ceilings (covering assignees, titles, metadata, and the first item), and emit structured `suppliedSources` and `retrievalStats` metadata.
  - **CT-2 Relational Source Receipts**: Add SQL Server and PostgreSQL migrations for `SpaceAgentSourceReceipt`, `release-lines.json` edge tracking, balanced RLS filter `Collaboration: Source Receipts In Reach` and entity permissions, pure Core UUID & receipt validation rules (`isValidReceiptUuid`, `assertValidReceiptUuid`), generated Entities/Server/Angular artifacts (`OnPush`), `SpaceAgentSourceReceiptEntityServer.ValidateAsync` cross-scope + turn-authority enforcement, `SpaceAgentSourceReceiptEntityServer.InnerLoad` & generated single-record GraphQL resolver live-source authorization, automatic transaction-scoped PostgreSQL provider user-context hook (`ensurePostgresReceiptContextHook`) with dirty-connection pool discard (`release(true)`/`end()`), keyset-paginated `LoadSpaceAgentSourceReceiptsForConversation` & `querySpaceAgentSourceReceipts`, turn tool-hit source provenance tracking (`TurnToolSourceHit` / `recordScopedSearchHitsOnContext`), and comprehensive security/scale audit tests.
  - **CT-2 Space Chat UI Source Citation Chips**: Add `CollabAnswerSourceReceiptsComponent` (`mjc-answer-source-receipts`) and wire per-answer source citation chips, inspectable provenance receipt drawer, fail-closed `(space, band)` UI filtering, and cited source opening into `CollabSpaceChatComponent` and `CollaborationSectionResource`, verified by Angular unit/render tests and Playwright E2E tests.

- cdcd117: Sub-Epic S10 (Slice 1): add dual-dialect schema migrations (`SpaceNoticeEvent`, `SpaceNoticeWatermark`, `SpaceDigestCheckpoint`), metadata permissions and RLS filters, CS-4 fan-out-on-read Space Notices pure rules and `BaseRemotableOperation` operations (`PublishSpaceNoticeEvent`, `GetSpaceNotices`, `GetSpaceUnreadNoticeCounts`, `AdvanceSpaceNoticeWatermark`), server entity guards, and multi-member world-data-model integration tests.
- 5accb89: Sub-Epic S10 (Slice 2): add NT-1 Comms v2 notification routing engine, strongly typed preference evaluator (`UserInfoEngine` + batched `RunView` `ResultType: 'simple'`), timezone-aware quiet-hour and muted scope enforcement, `BaseRemotableOperation` RPCs (`RouteCollaborationNotifications`, `GetUserNotificationPreferences`, `UpdateUserNotificationPreferences`), `MJCommsV2NotificationTransport` integration with `NotificationEngine` and `CommunicationEngine`, and world-data-model integration tests.
- a8af8a2: Sub-Epic S10 (Slice 3): add NT-2 reach-verified scoped digests with composite `(EventTimestamp, ID)` keyset pagination (zero silent row caps, zero `OFFSET`), fail-closed assembly-time reach and target verification, empty-digest suppression, `SpaceDigestCheckpoint` monotonic persistence, `Collaboration: Digest` notification type & preference support, `BaseRemotableOperation` RPCs (`RunScopedSpaceDigests`, `PreviewScopedSpaceDigest`, `UpdateSpaceDigestCheckpoint`), CI row-cap gate, and world-data-model integration tests.
- b379d61: Implement Sub-Epic S8b external participant role audits, boot entity grant filter inventory, transactional persona security probe, and upload ingest model disclosure:

  - **XS-1 & XS-7 Role Audits (`@mj-biz-apps/collaboration-engine-base`, `@mj-biz-apps/collaboration-core-entities-server`, `@mj-biz-apps/collaboration-server`)**: Add `SpaceParticipantRoleAuditOperation` and `StaffRoleAuditOperation` (`BaseRemotableOperation`) with server-side `ContextUser` authorization checks, batched `RunView` (`ResultType: 'simple'`) keyset pagination, dual-dialect SQL filters, and metadata-driven `EntityField.EntityIDFieldName` polymorphic FK validation.
  - **XS-2 Boot Entity Grant Filter Inventory**: Add `BootEntityGrantInventoryOperation` enumerating `COLLABORATION_BOOT_ENTITY_REGISTRY` and `COLLABORATION_POLYMORPHIC_FK_SPECS` to prove zero unfiltered `Space Participant` reads, `AllowAllRowsAPI = 0`, and staff-only entity isolation.
  - **XS-3 Automated Persona Security Probe**: Add `CollaborationPersonaSecurityProbe` (`BaseHealthProbe`), `CollaborationPersonaSecurityVerifier` (`BaseLiveCrudVerifier`), and `PersonaSecurityProbeOperation` wrapped in `WithRolledBackTransaction` to sweep `all-views`, `run-query`, `dataset`, `report`, and `direct-id-resolver` surfaces with bounded row caps and zero persistent side effects.
  - **XS-8 Upload Ingest Model Disclosure (`@mj-biz-apps/collaboration-ng-widgets`, `@mj-biz-apps/collaboration-ng`)**: Add `CollabUploadIngestDisclosureComponent` (`mjc-upload-ingest-disclosure`) using `ChangeDetectionStrategy.OnPush`, plain-text domain-neutral copy, and semantic `--mj-*` CSS custom properties, wired into `CollabUploadDialogComponent`, `CollabSpaceLibraryComponent`, and `CollaborationSectionResource` with Vitest unit/CSS-token tests and multi-view Playwright verification.

- d19f35e: Add optional `Space.ImageURL` column (`V202611252359__v0.2.x__Space_ImageURL.sql`) and end-to-end Space Avatar Studio (`<mjc-space-avatar-studio>` with AI generation & iterative refinement to 128x128 WebP, Icon & Color picker, and Upload / URL) embedded in New Space Dialog and Space Settings, with `[ImageUrl]` rendering across all space surfaces (`mjc-type-tile`, header, rail, overview, home list, and home directory).

  Add per-user memoized caching in `CollaborationEngineBase` (reachable spaces, caller memberships, and `ReachedSeat` with automatic reset on user change and explicit invalidation) and overhaul `CollaborationSectionComponent.selectSpaceBody()` to batch Stage-1/Stage-2 `RunViews`, deduplicate `Space` / `Space Items` / `Overview` message reads, and lazy-load tab-specific heavy data (`Work` assignees/dependencies, `Settings` anchors, `Chat` host rules and source receipts).

  Rename the built-in `Library` tab label to `Files`, streamline `CollabSpaceLibraryComponent` (eliminate dead right grid column when drawer is closed, collapse single-collection rail with top Smart View pills, move upload disclosure behind a compact info toggle, and deduplicate workspace docs when a custom Docs Studio tab is present), deprecate `MJ_BizApps_Collaboration: Space Notes` in metadata, remove the legacy `Notes` tab, and replace remaining `"room"` search/filter strings in `SpaceMeetingsTabComponent`.

### Patch Changes

- 92fa772: Set `license` to `BUSL-1.1` across all Collaboration packages and `mj-app.json` (`OPS-1 Prep`), and update `docs/EXTENSIBILITY_PLAN.md` and `plans/roadmap-plan.md` with strictly generic terminology covering `bizapps-tasks` decision tracking (`TaskDecision`), MJ#4789 landed status on MJ 6.3, structural chat scope, and the post-close root chat pattern (`CX-14`).
- 4d56f33: Collapse remaining unbatched `Promise.all([rv.RunView(...)])` and sequential `RunView` calls across `CollaborationEngineBase`, `CollaborationSpacePermissionProvider`, `space-meetings-data`, and `CollaborationSectionComponent` into single-request `rv.RunViews([...])` batches; add impersonation-safe active `ProviderToUse` tracking and user-switch cache eviction to `CollaborationEngineBase` and `CollaborationAdminEngineBase`; document the 5-Rule Performance Standard in `CLAUDE.md` and `AGENTS.md`.
- Updated dependencies [29ed3d0]
- Updated dependencies [c4b46e2]
- Updated dependencies [1eaa469]
- Updated dependencies [92fa772]
- Updated dependencies [fd8ef72]
- Updated dependencies [4d56f33]
- Updated dependencies [dcaf6bd]
- Updated dependencies [45865c7]
- Updated dependencies [7e89ce8]
- Updated dependencies [0f9edc6]
- Updated dependencies [77b4fcd]
- Updated dependencies [b4df762]
- Updated dependencies [fc0ef9a]
- Updated dependencies [19de55a]
- Updated dependencies [cdcd117]
- Updated dependencies [5accb89]
- Updated dependencies [a8af8a2]
- Updated dependencies [55c91a7]
- Updated dependencies [33209cb]
- Updated dependencies [d19f35e]
- Updated dependencies
- Updated dependencies [f9bd2d9]
  - @mj-biz-apps/collaboration-core@7.0.0
  - @mj-biz-apps/collaboration-entities@7.0.0
