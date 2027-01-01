# @mj-biz-apps/collaboration-core-entities-server

## 7.3.0

### Minor Changes

- 60c1fb1: Wave 4A Notifications in the Unified Inbox:
  - Upgrade all 9 `MJ: User Notification Types` metadata entries with Unified Inbox icons, colors, priorities, needs-action flags, card drivers (`ShareNotificationCard`, `TaskApprovalNotificationCard`), brand kit wrapping, and auto-expire windows.
  - Retire the embedded `mjc-notifications-bell-popover` dropdown in `CollabNotificationsBellPopoverComponent` (marked `@deprecated`) into a backwards-compatible Unified Inbox redirect shim emitting `OpenUnifiedInbox` (`?view=notifications&app=Collaboration`) and `OpenAllNeeds`, exporting `COLLABORATION_UNIFIED_INBOX_URL` and `COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS`.
  - Enrich `MJCommsV2NotificationTransport`, `library-events.ts`, `space-status-notices.ts`, and `mint-space-link.ts` with forward-compatible Edge 10 `ExtendedSendNotificationParams` fields (`priority`, `needsAction`, `sourceApplicationId`, `resourceEntityName`), populate `TaskApprovalNotificationCard` `ResourceConfiguration` in `approval-promotion.ts` while preserving Team-band privacy, register `CollaborationSpaceApprovalDetailPlugin` (`BaseTaskApprovalDetailPlugin`) in `MJGlobal.Instance.ClassFactory`, and export `SUPPRESS_TASKS_DUPLICATE_KEY` dedup helpers to prevent double-notifying with `bizapps-tasks`.

### Patch Changes

- ca0aa43: Prevent `TypeError: Cyclic __proto__ value` and ClassFactory priority ping-ponging in `syncPromptRunBasePrototype()` when multiple physical copies of `@mj-biz-apps/collaboration-core-entities-server` are loaded in the same Node process.
- c82b0d6: Server-side space chat routing asks MJ's `Calibrated Decision` prompt when the host has it, so it keeps using a model with a routing calibration after MJ makes an uncalibrated model the first one on `Default Decision`. Release this before any host takes that MJ release, or space chat stops routing unmentioned messages on hosts with a Google credential.
- Updated dependencies [82be2ea]
- Updated dependencies [60c1fb1]
  - @mj-biz-apps/collaboration-entities@7.3.0
  - @mj-biz-apps/collaboration-core@7.3.0
  - @mj-biz-apps/collaboration-engine-base@7.3.0

## 7.2.0

### Minor Changes

- b68308d: Add the `Access Every Space` authorization and align space-scoped seat checks, cross-member digest authorization, and parent/child organization boundaries.
- de3f37e: Spaces can belong to an organization (`Space.OrganizationID`, a BizApps Common organization). The server keeps a space tree to one organization: a new sub-space takes its parent's organization, a saved space's organization does not change, and a move under another organization's space and an item moved to another organization's space are refused. A seat does not reach a sub-space of another organization in the server's rules. The boundary is enforced by the server, not by the database: Record Access's Membership closure follows `Space.ParentID` and does not read `OrganizationID`, so a migration that stamps a root space's organization in SQL must stamp its descendants in the same migration. A top-level space that names an organization is created only by the system user, a holder of the new `Administer Spaces of Every Organization` authorization, or a member of that organization, and a Team seat in an organization's space is held only by a member. A member is a person with an Active BizApps Common relationship to the organization of type Member, Employee, Board Member or Volunteer; a host changes that by overriding `SpaceOrganizationAccess`. The shipped Community type now names a registered server driver, `CommunitySpaceServerDriver`.
- f4b54d9: An organization's spaces now check who belongs to the organization (`SpaceOrganizationAccess`: an Active BizApps Common relationship from the user's person, of type Member, Employee, Board Member or Volunteer, that has started and has not ended; a host registers a subclass for its own notion of membership). A top-level space that names an organization is created only by the system user, a holder of the new `Administer Spaces of Every Organization` authorization (Developer and Integration), or a member; `Administer Spaces` alone, which UI holds, no longer lets a user stamp any organization. In an organization's space, a role that sees the Team band is held only by a member, so an outside person is seated on a Shared-band role (Outside admin, Outside member, Guest); seats the system user writes are the host's and are not judged. `EnsureSpaceForRecord` refuses an organization id that is not a UUID.

### Patch Changes

- ac402b7: `EnsureSpaceForRecord` now seats its caller as the new space's Active owner, as `CreateSpace` does, instead of only setting `Space.OwnerID`. Without the seat the caller could not act as owner, so creating a sub-space under the anchored space was refused. The space, the owner seat and the primary anchor are written in one transaction when the provider has transactions, and taken back otherwise.
- 724f0a5: Two concurrent `EnsureSpaceForRecord` calls for the same record no longer give one caller a unique-key error: when its primary anchor loses to the other call's (`UQ_SpaceAnchor_PrimaryPerType`), the loser takes back what it wrote, re-reads the anchor and returns the space the other call made.
- ecd21fd: `loadReach` (the space-configuration read and the grant operations) reads only the caller's seats on the space's chain. It read every active seat the caller held and refused once that came back as a full page of 2,000, so a staff member seated on thousands of application spaces got "Configuration refused" on every space and saw no tab rules.
- 04468c0: `SyncSeats` reads the space's whole roster, page by page, instead of one read with no row count, which MemberJunction cuts at Space Members' `UserViewMaxRows` (1,000). On a space with more seats than that, a synced seat past the cut was never removed and a person already seated past it was seated a second time. The extensibility plan now describes `SyncSeats` as built, with its contract.
- 037fd99: A write's permission check loads only the caller's seats on the target space chain, so a user seated in more than 2,000 spaces can still write instead of every write being refused with "a roster page came back full".
- Updated dependencies [b68308d]
- Updated dependencies [de3f37e]
- Updated dependencies [f4b54d9]
  - @mj-biz-apps/collaboration-core@7.2.0
  - @mj-biz-apps/collaboration-engine-base@7.2.0
  - @mj-biz-apps/collaboration-entities@7.2.0

## 7.1.0

### Minor Changes

- 24d31ec: Add the Dec 11 consolidated Collaboration UX and backend update: dual-dialect SQL Server and PostgreSQL migrations for `Space`, `SpaceType`, and `SpaceMember` (Priorities/OKRs, Outlook/Teams calendar sync bindings, Assistant indexing policy, and contact privacy), 14 `BaseRemotableOperation` RPCs with Team/Shared band isolation and artifact delegation/edit enforcement, 10 new Dec 11 AngularWidgets and shell integration (Notifications Bell, User Profile, MJ Docs Markdown editor, Space Switcher, Quick Jump, Priorities & OKRs, Space Assistant, per-message Chat Branching, Chat Files Scope, Meeting Rail/Drawer), branded email templates, disabled-by-default digest scheduled jobs, and `Collaboration: Run Scoped Space Digests` action metadata.

### Patch Changes

- Updated dependencies [24d31ec]
  - @mj-biz-apps/collaboration-core@7.1.0
  - @mj-biz-apps/collaboration-engine-base@7.1.0
  - @mj-biz-apps/collaboration-entities@7.1.0

## 7.0.0

### Major Changes

- 19de55a: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) with full PostgreSQL migration parity and updated v7.x BizApp dependencies (`mj-bizapps-common` `7.0.2`, `mj-bizapps-tasks` `7.0.0`).

### Minor Changes

- c4b46e2: Replace hardcoded role-name staff and invite-issuer checks in `mintSpaceLink` and `CollaborationEngineBase` with declarative MemberJunction Authorizations (`Issue Space Invite Links` and `Administer Spaces`) (CT-5), add the `check-no-role-name-auth.mjs` CI guard, update `task-space.test.ts` fixtures for `TaskEntityServer.ValidateAsync()`, lock down Space Participant writes to AI run/step/prompt-run entities outside active space chat turns (CT-7), enable field-level security on `MJ: AI Agents` to omit `OwnerUser` and `OwnerUserID` for external Space Participants (CT-8), and expand the `adversarial-persona` server and client integration harness suites across tasks, meetings, content chunks, search scopes, agent runs, and multi-role non-staff personas wired into CI (CT-6).
- 1eaa469: Implement CT-4 bounded top-k ranked relevance retrieval and CT-2 relational source receipts schema, dual-dialect migrations, fail-closed turn persistence, and Space Chat UI source citation chips:

  - **CT-4 Ranked Retrieval**: Remove the 2,000-item refusal limit in `resolveSpaceAgentRetrieval` and `executeSpaceChatTurn`, enforce strict `(space, band)` reach pre-filtering prior to scoring/vector querying via `HostSearchEngineVectorAdapter` (`SpaceChat` primary scope + `AllowedSpaceItemIDs` / `AllowedBandsBySpaceID` / `SecondaryScopes`), support full-corpus chunk-text and task-assignee lexical candidate discovery across 50,000+ items, guarantee unconditional per-source and aggregate `O(k)` prompt token ceilings (covering assignees, titles, metadata, and the first item), and emit structured `suppliedSources` and `retrievalStats` metadata.
  - **CT-2 Relational Source Receipts**: Add SQL Server and PostgreSQL migrations for `SpaceAgentSourceReceipt`, `release-lines.json` edge tracking, balanced RLS filter `Collaboration: Source Receipts In Reach` and entity permissions, pure Core UUID & receipt validation rules (`isValidReceiptUuid`, `assertValidReceiptUuid`), generated Entities/Server/Angular artifacts (`OnPush`), `SpaceAgentSourceReceiptEntityServer.ValidateAsync` cross-scope + turn-authority enforcement, `SpaceAgentSourceReceiptEntityServer.InnerLoad` & generated single-record GraphQL resolver live-source authorization, automatic transaction-scoped PostgreSQL provider user-context hook (`ensurePostgresReceiptContextHook`) with dirty-connection pool discard (`release(true)`/`end()`), keyset-paginated `LoadSpaceAgentSourceReceiptsForConversation` & `querySpaceAgentSourceReceipts`, turn tool-hit source provenance tracking (`TurnToolSourceHit` / `recordScopedSearchHitsOnContext`), and comprehensive security/scale audit tests.
  - **CT-2 Space Chat UI Source Citation Chips**: Add `CollabAnswerSourceReceiptsComponent` (`mjc-answer-source-receipts`) and wire per-answer source citation chips, inspectable provenance receipt drawer, fail-closed `(space, band)` UI filtering, and cited source opening into `CollabSpaceChatComponent` and `CollaborationSectionResource`, verified by Angular unit/render tests and Playwright E2E tests.

- fd8ef72: Add nullable `TargetApplicationID` to `SpaceType` (`ON DELETE SET NULL`, dual-dialect SQL Server & PostgreSQL migrations and updated metadata/generated entity schemas) so space invites target the declared MJ Application with graceful Collaboration fallback (`CX-6`), and add opt-in external IdP invite provisioning (`magicLink.idpInvites: true`, default off, enforcing `grantableRoleNames` on both paths) and server-verified seat resolution (`CX-7`).
- 4c1bcc2: Standardize skill metadata directory to `metadata/chief-of-staff-skills/`, grant Collaboration skills (`Collaboration Spaces`, `Promote`, `Summarize`, `Find & act`) to `Chief of Staff`, and add two-user space-member RLS isolation tests.
- a71cc27: Implement Wave 11 (Chief of Staff & Work Surfaces integration, MJ PR #7139 Section 8A point 5):
  - Relax `SpaceItem` uniqueness from `(EntityID, RecordID)` to `(SpaceID, EntityID, RecordID)` on SQL Server and PostgreSQL (preserving non-unique covering index `IX_SpaceItem_Entity_Record` for UI RLS seeks) so transcripts and notes can be deliberately shared into multiple spaces.
  - Add deliberate owner-only sharing of `MJ: Transcripts` and `MJ: Notetaker Notes` into spaces with automatic `MJ: Resource Permissions` (`View`) synchronization in lockstep with space seats, bands (`Team` vs `Shared`), item edits/removals, and space closure.
  - Move `loadSpaceMeetings` and `buildSpaceMeetingsAgentContext` onto MJ Core `MJ: Transcripts` (via `MJ_BizApps_Tasks: Meeting Transcripts`) with shared-audience transcript isolation.
  - Add `resolveBoundChannelAudience` / `resolveLiveBoundChannelAudience` using MJ Core `SlackSurface` and `TeamsChatSurface` (`ListChannelMemberIdentities`), suspending fail-closed when any non-bot channel member cannot be matched to an active space member (Collaboration D6/U3).
  - Add `collectUserSpaceActivityForHomeThread`, `buildCrossSpaceChiefOfStaffContext`, and `isPrivateWorkSurfaceEntity` isolation guard preventing private followed work-surface records from entering shared spaces or space chats.
- 070032e: Fix `next` CI regressions: update `pnpm-lock.yaml` for `@memberjunction/core-entities-server`, use future-relative meeting dates in `space-meetings.test.ts`, populate task `ID` in `task-space.test.ts` mocks for `TaskEntityServer` access checks, fix `IDX_SpaceItem_EntityID_RecordUUID` filtered index on computed column and cascade trigger `UPDATE` grants in `V202612080930`, migrate remaining CI checks and data-reach filters off retired `fnCollaboration*` TVFs onto `RecordAccessGrant`, and provision `mj_rls_codegen` / `mj_api_svc` in CI database jobs for MJ native SQL Server RLS.
- cd1ff02: Implement Record Access Slice 5A for `bizapps-collaboration`: `MaintainClosure` on `Space.ParentID` (`InheritsMembership`, `Membership`); `SpaceMember -> PrincipalGroupMember` projection triggers and backfill; Tier-2 `CollaborationRecordAccessProjector` (`IRecordAccessProjector` + idempotent `ReconcileAll`, `CheckDrift`, and `CleanupOnUninstall`) for `Space`, `SpaceItem`, `SpaceChat`, `SpaceNote`, and `SpaceTypeStatus`; persisted/stored computed `RecordUUID` on `SpaceItem`; removal of all Core `.ui-role-permissions.json` overrides, cross-app `Space Participant` overrides, and all 9 domain `fn*` RLS functions; Native/Native RLS filters; and atomic backfill-before-flip to `RecordAccessModel = 'RecordGrant'`.
- cdcd117: Sub-Epic S10 (Slice 1): add dual-dialect schema migrations (`SpaceNoticeEvent`, `SpaceNoticeWatermark`, `SpaceDigestCheckpoint`), metadata permissions and RLS filters, CS-4 fan-out-on-read Space Notices pure rules and `BaseRemotableOperation` operations (`PublishSpaceNoticeEvent`, `GetSpaceNotices`, `GetSpaceUnreadNoticeCounts`, `AdvanceSpaceNoticeWatermark`), server entity guards, and multi-member world-data-model integration tests.
- 5accb89: Sub-Epic S10 (Slice 2): add NT-1 Comms v2 notification routing engine, strongly typed preference evaluator (`UserInfoEngine` + batched `RunView` `ResultType: 'simple'`), timezone-aware quiet-hour and muted scope enforcement, `BaseRemotableOperation` RPCs (`RouteCollaborationNotifications`, `GetUserNotificationPreferences`, `UpdateUserNotificationPreferences`), `MJCommsV2NotificationTransport` integration with `NotificationEngine` and `CommunicationEngine`, and world-data-model integration tests.
- a8af8a2: Sub-Epic S10 (Slice 3): add NT-2 reach-verified scoped digests with composite `(EventTimestamp, ID)` keyset pagination (zero silent row caps, zero `OFFSET`), fail-closed assembly-time reach and target verification, empty-digest suppression, `SpaceDigestCheckpoint` monotonic persistence, `Collaboration: Digest` notification type & preference support, `BaseRemotableOperation` RPCs (`RunScopedSpaceDigests`, `PreviewScopedSpaceDigest`, `UpdateSpaceDigestCheckpoint`), CI row-cap gate, and world-data-model integration tests.
- 55c91a7: Implement Sub-Epic S7 structural chat scope resolution, granted extra knowledge scope retrieval with originating scope provenance, and removal of the interim `CollaborationScopedSearchAction` override:

  - **CS-1 Structural Chat Scope Function**: Add dual-dialect SQL Server and PostgreSQL migrations (`V202611230415__v0.2.x__Structural_Chat_Scope.sql` and `.pg.sql`) defining `fnCollaborationChatScope` as an inline table-valued function / `STABLE` SQL function returning deduplicated `(SpaceID, Band)` pairs via O(1) structural `Audience` reach without roster enumeration, plus strictly typed Core and CoreEntitiesServer parsers and resolvers and `agent.AG16` integration coverage.
  - **CT-3 Granted Extra Knowledge Scopes & Provenance**: Add additive dual-dialect migrations (`V202611231200__v0.2.x__Source_Receipt_Originating_Scope.sql` and `.pg.sql`) adding `OriginatingScopeID` and `OriginatingScopeName` to `SpaceAgentSourceReceipt` with generated entity/GraphQL parity, resolve authorized extra knowledge scopes in space turns via batched `RunView` (`ResultType: 'simple'`), exclude unauthorized/revoked/`Team`-in-`Shared` scopes, persist provenance onto source receipts and render it in Angular receipt widgets, and add `agent.AG17` integration coverage.
  - **CT-9 Scoped Search Override Removal**: Remove `CollaborationScopedSearchAction`, its barrel exports, and the `@memberjunction/core-actions` peer dependency from `@mj-biz-apps/collaboration-core-entities-server` so collaboration turns rely directly on core `ScopedSearchAction` query normalization (`NormalizeScopedSearchQuery`), while preserving `recordScopedSearchHitsOnContext` in `turn-tools.ts` and updating `release-lines.json` edge-only migration tracking.

- b379d61: Implement Sub-Epic S8b external participant role audits, boot entity grant filter inventory, transactional persona security probe, and upload ingest model disclosure:

  - **XS-1 & XS-7 Role Audits (`@mj-biz-apps/collaboration-engine-base`, `@mj-biz-apps/collaboration-core-entities-server`, `@mj-biz-apps/collaboration-server`)**: Add `SpaceParticipantRoleAuditOperation` and `StaffRoleAuditOperation` (`BaseRemotableOperation`) with server-side `ContextUser` authorization checks, batched `RunView` (`ResultType: 'simple'`) keyset pagination, dual-dialect SQL filters, and metadata-driven `EntityField.EntityIDFieldName` polymorphic FK validation.
  - **XS-2 Boot Entity Grant Filter Inventory**: Add `BootEntityGrantInventoryOperation` enumerating `COLLABORATION_BOOT_ENTITY_REGISTRY` and `COLLABORATION_POLYMORPHIC_FK_SPECS` to prove zero unfiltered `Space Participant` reads, `AllowAllRowsAPI = 0`, and staff-only entity isolation.
  - **XS-3 Automated Persona Security Probe**: Add `CollaborationPersonaSecurityProbe` (`BaseHealthProbe`), `CollaborationPersonaSecurityVerifier` (`BaseLiveCrudVerifier`), and `PersonaSecurityProbeOperation` wrapped in `WithRolledBackTransaction` to sweep `all-views`, `run-query`, `dataset`, `report`, and `direct-id-resolver` surfaces with bounded row caps and zero persistent side effects.
  - **XS-8 Upload Ingest Model Disclosure (`@mj-biz-apps/collaboration-ng-widgets`, `@mj-biz-apps/collaboration-ng`)**: Add `CollabUploadIngestDisclosureComponent` (`mjc-upload-ingest-disclosure`) using `ChangeDetectionStrategy.OnPush`, plain-text domain-neutral copy, and semantic `--mj-*` CSS custom properties, wired into `CollabUploadDialogComponent`, `CollabSpaceLibraryComponent`, and `CollaborationSectionResource` with Vitest unit/CSS-token tests and multi-view Playwright verification.

- 33209cb: Sub-Epic S9 (Acting From Chat): ship subtyped EnsureSpaceForRecord and space subtype Details substrate (CX-1), rule-based chat write permission provider (CS-3), scoped prompt parts (CX-4), exported CX-10 substrate contract bundle, server-bound action grants with hidden parameter stripping and anti-spoof injection (CX-3), standard SupportsAudience space actions (CA-1), Team-private approval-task draft promotion via @mj-biz-apps/tasks-entities (CA-2, CA-3), non-loosening per-root delivery principal resolution (CA-4), and Team/Shared MJ Docs permission delegation and CRUD isolation (CX-13).
- d19f35e: Add optional `Space.ImageURL` column (`V202611252359__v0.2.x__Space_ImageURL.sql`) and end-to-end Space Avatar Studio (`<mjc-space-avatar-studio>` with AI generation & iterative refinement to 128x128 WebP, Icon & Color picker, and Upload / URL) embedded in New Space Dialog and Space Settings, with `[ImageUrl]` rendering across all space surfaces (`mjc-type-tile`, header, rail, overview, home list, and home directory).

  Add per-user memoized caching in `CollaborationEngineBase` (reachable spaces, caller memberships, and `ReachedSeat` with automatic reset on user change and explicit invalidation) and overhaul `CollaborationSectionComponent.selectSpaceBody()` to batch Stage-1/Stage-2 `RunViews`, deduplicate `Space` / `Space Items` / `Overview` message reads, and lazy-load tab-specific heavy data (`Work` assignees/dependencies, `Settings` anchors, `Chat` host rules and source receipts).

  Rename the built-in `Library` tab label to `Files`, streamline `CollabSpaceLibraryComponent` (eliminate dead right grid column when drawer is closed, collapse single-collection rail with top Smart View pills, move upload disclosure behind a compact info toggle, and deduplicate workspace docs when a custom Docs Studio tab is present), deprecate `MJ_BizApps_Collaboration: Space Notes` in metadata, remove the legacy `Notes` tab, and replace remaining `"room"` search/filter strings in `SpaceMeetingsTabComponent`.

- Add `BaseSpaceTypeServerDriver.SyncSeats` for roster-to-seat reconciliation with magic-link invites (`mintSpaceLink`), and add B23 Space Meetings backed by `MJ_BizApps_Tasks: Meetings` (`fnCollaborationMeetingAccess` one-walk SQL access function, `SpaceMeetingsTabComponent`, `SpaceMeetingsAgendaProvider`, `CreateSpaceMeeting` and `EnsureMeetingSpaceChat` resolvers, and contributed tab output host directive).
- f9bd2d9: Upgrade SpaceNote "Turn into document" to promote quick notes into native, versioned, editable `MJ: Artifacts` (`Markdown Document`) records with initial v1 `MJ: Artifact Versions`, `SpaceItem` linkage, and `DelegateEntityID`/`DelegateRecordID` permission delegation instead of static `.md` file uploads; wire `PromoteSpaceNoteToDoc` GraphQL mutation, `CollaborationClient`, and Angular SpaceNotes/Workspace `NavigationService` routing; and add the `MJ Docs (MJ: Artifacts) vs. MJ: Comments vs. Quick Notes` decision rubric to `CLAUDE.md`/`AGENTS.md` alongside synchronized living documentation and feature specs.

### Patch Changes

- 29ed3d0: A space chat turn is refused when its audience cannot be read whole. Before, a failed read of the spaces, roles or seats let the turn run bounded by the asker alone, and the roster was every Active seat in the database, cut at 5,000 rows. Now the seats read are those on the conversation's space, on the ancestors it inherits membership from and on the spaces below it, read to their end by keyset paging, and a failed or unfinishable read refuses the turn before a reply row is written. The seats handed to a type's `BuildAgentContext` are read to their end as well.
- 92fa772: Set `license` to `BUSL-1.1` across all Collaboration packages and `mj-app.json` (`OPS-1 Prep`), and update `docs/EXTENSIBILITY_PLAN.md` and `plans/roadmap-plan.md` with strictly generic terminology covering `bizapps-tasks` decision tracking (`TaskDecision`), MJ#4789 landed status on MJ 6.3, structural chat scope, and the post-close root chat pattern (`CX-14`).
- dcaf6bd: Export `CollaborationSpacePermissionProvider`, `TaskAssignmentEntityServer`, `TaskCommentEntityServer`, and `TaskDecisionEntityServer` from their package root barrels so generated class registration manifests can import them cleanly.
- 808002f: Include `MJ: User Connected Account Bindings` in `PRIVATE_WORK_SURFACE_ENTITIES` so per-agent and per-app account bindings are blocked from entering shared collaboration spaces.
- 6fdc91c: Align space meeting linking and draft approval decision persistence with `bizapps-tasks` v7.0 RLS and approval authority rules: grant a transient system `MJ: Access Control Rules` row while linking newly created meetings (cleaned up in `finally`), record approval `TaskDecision` rows under the human approver with an active `TaskAssignment`, and verify every `TransactionGroup` save verdict before commit.
- 4994b45: Hydrate latest authorized `MJ: Artifact Versions` content into token-bounded `ChunkTexts` (supporting Markdown/text, `SlideDeckSpec` JSON, and base64 PDF text streams without ever emitting raw base64) and inject a token-bounded Authorized Space Context system message when `executeSpaceChatTurn` runs a non-default agent such as platform `Sage` whose prompt template does not reference `{{ allowedItems }}` or `{{ typeInstructions }}`.
- dc1dc4b: Deleting a space file right after uploading it no longer leaves the file row behind. The upload's content-pipeline ingest runs alongside the delete and could attach its Content Item after the delete had detached the file's items, so the row's delete failed on `FK_ContentItem_File`. The delete now detaches again and retries the row once.
- bb88c67: An agent's quoted search in a space now finds what the same words find unquoted. MJ's LIKE search matched the quote marks as text, so Sage's `"Executive Steering Review"` found nothing. In a space turn, a pair of double quotes wrapping the whole query is dropped before MJ's Scoped Search runs. This is interim until MJ's own fix (MemberJunction/MJ#6408) is in the pinned release. `@memberjunction/core-actions` is now a peer dependency of this package; an MJAPI host already loads it.
- b97eb3c: `SyncSeats` resolves a roster's role by the role type's ID, then its code, then its name. It no longer reads `SpaceRoleType.SpaceTypeID`, a column that does not exist (role types are global), so the choice between two matching roles no longer falls to whichever was read first: a code wins over another role's name, and a name that more than one role carries is reported as an error instead of seating the person in one of them.
- aadb202: Harden `BaseSpaceTypeServerDriver.SyncSeats` and `ExampleBoardServerDriver.SyncSeats` from #44 review:

  - Do not soft-remove an existing synced seat when its incoming roster entry fails to resolve (unknown/ambiguous role, missing user/email, invite failure, or transient People/Users lookup failure).
  - Pass `actingUser` unchanged to `mintSpaceLink` rather than synthesizing `Type: 'Owner'` for a type-less, role-less caller.
  - Forward `options` (`SyncSeatsOptions`) through `ExampleBoardServerDriver.SyncSeats` to `super.SyncSeats`.

- 8f5c2f0: Collaboration's rules on task assignments and task decisions keep running beside bizapps-tasks' own. bizapps-tasks 1.11 added server classes for both entities, and only one class runs per entity, so whichever app loaded last silently dropped the other's rules: either an outside participant could assign someone seated above their space, or the approval rules on reassignment and self-approval stopped applying. Collaboration's classes now extend bizapps-tasks' classes, so both sets of rules run whatever the load order. A participant's new decision is also stamped with their own person before bizapps-tasks' self-approval rule reads who decided.
- Updated dependencies [29ed3d0]
- Updated dependencies [a9ce2ac]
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
- Updated dependencies [b379d61]
- Updated dependencies [33209cb]
- Updated dependencies [d19f35e]
- Updated dependencies
- Updated dependencies [f9bd2d9]
  - @mj-biz-apps/collaboration-core@7.0.0
  - @mj-biz-apps/collaboration-engine-base@7.0.0
  - @mj-biz-apps/collaboration-entities@7.0.0
