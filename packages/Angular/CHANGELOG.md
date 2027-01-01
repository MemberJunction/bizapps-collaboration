# @mj-biz-apps/collaboration-ng

## 7.3.0

### Minor Changes

- b8bacd0: Expose 7 compiled Home and metadata dashboard widgets (`CollaborationMySpacesWidget`, `CollaborationNeedsYouWidget`, `CollaborationUpcomingMeetingsWidget`, `CollaborationSpaceActivityWidget`, `CollaborationSpaceItemsWidget`, `CollaborationPrioritiesOverviewWidget`, and `CollaborationPendingApprovalsWidget`) registered under `BaseDashboardPart` with `WidgetDiscoveryMetadata`, retention helpers exported from `public-api.ts`, and `MJ: Components` metadata entries under `metadata/applications/.applications.json`.
- 625b0f8: Normalize the Collaboration widget `Namespace` from `MJ/BizApps/Collaboration` to `Collaboration/Widgets` across all 7 widgets in `metadata/applications/.applications.json` (both `fields.Namespace` and `Specification.namespace`) to match the `<App>/Widgets` BizApps convention.

### Patch Changes

- f302fe3: Show a first-run Collaboration setup screen when no spaces are visible and the signed-in person can create one, and center the access-restricted state in the workspace.
- Updated dependencies [82be2ea]
- Updated dependencies [60c1fb1]
  - @mj-biz-apps/collaboration-entities@7.3.0
  - @mj-biz-apps/collaboration-core@7.3.0
  - @mj-biz-apps/collaboration-ng-widgets@7.3.0
  - @mj-biz-apps/collaboration-engine-base@7.3.0

## 7.2.0

### Patch Changes

- 7bbb3be: Call the space type UI driver's `AfterSpaceOpened` hook once each time a space opens. `AfterSpaceOpened` may now return a promise, and its event carries the `SpaceUIContext`. When the promise resolves, the space's header chips, header actions and tabs are rebuilt (OnPush-safe). A hook that throws or rejects is logged and leaves the default header, and a hook that resolves after the person has left the space is ignored.
- 9f47d2d: The space page no longer asks for the chat's host rules of a space the viewer holds no seat in (a Developer reads every space without one). The server refuses that request by design, and the page logged the refusal as an error on every such load; it now keeps the no-seat reader's defaults (read-only chat, no composer). A pending or failed seat lookup still asks.
- 0f0f677: A `?view=space&space=<id>` link opens the space it names even when that space is not in the first 100 the section loads: the space, and the parents it lacks that the person can see, are read by id (as the person, so their row filter decides) and added to the list. Before, the link silently opened another space. The list itself now loads in a fixed order (name, then id, the order Home uses), so the same page loads every time.
- 09f10cf: A slow deep-link read no longer selects its space after the person has moved on: if they pick another space, or follow a newer link, while the linked space (past the loaded page) is still being read, that link opens nothing.
- Updated dependencies [7bbb3be]
- Updated dependencies [b68308d]
- Updated dependencies [de3f37e]
- Updated dependencies [f4b54d9]
  - @mj-biz-apps/collaboration-ng-widgets@7.2.0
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
  - @mj-biz-apps/collaboration-ng-widgets@7.1.0

## 7.0.0

### Major Changes

- 19de55a: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) with full PostgreSQL migration parity and updated v7.x BizApp dependencies (`mj-bizapps-common` `7.0.2`, `mj-bizapps-tasks` `7.0.0`).

### Minor Changes

- a9ce2ac: Add fail-closed Row-Level Security filters and `EntityPermission` grants for `Space Participant` (and `UI`) across `MJ: Artifact Types`, `MJ: Artifacts`, `MJ: Artifact Versions`, `MJ: Artifact Version Attributes`, `MJ: Artifact Permissions`, `MJ: Artifact Uses`, `MJ: Conversation Detail Artifacts`, `MJ: Collection Artifacts`, `MJ: Conversation Artifacts`, and caller-own RSVP updates on `MJ_BizApps_Tasks: Meeting Attendees`.

  Upgrade `<mjc-space-meetings-tab>` to compose `@mj-biz-apps/tasks-ng-widgets` (`<bizapps-meeting-list>`, `<bizapps-meeting-header>`, `<bizapps-meeting-agenda>`, `<bizapps-meeting-people>`, `<bizapps-meeting-notes>`, `<bizapps-meeting-followups>`, and `<bizapps-meeting-live>`) with an in-place slide-over meeting detail and live runner drawer, inline RSVP persistence, recursive sub-space rollup (`IncludeSubSpaces`), and strict `Shared`/`Team` band and read-only external-viewer isolation.

- 1eaa469: Implement CT-4 bounded top-k ranked relevance retrieval and CT-2 relational source receipts schema, dual-dialect migrations, fail-closed turn persistence, and Space Chat UI source citation chips:

  - **CT-4 Ranked Retrieval**: Remove the 2,000-item refusal limit in `resolveSpaceAgentRetrieval` and `executeSpaceChatTurn`, enforce strict `(space, band)` reach pre-filtering prior to scoring/vector querying via `HostSearchEngineVectorAdapter` (`SpaceChat` primary scope + `AllowedSpaceItemIDs` / `AllowedBandsBySpaceID` / `SecondaryScopes`), support full-corpus chunk-text and task-assignee lexical candidate discovery across 50,000+ items, guarantee unconditional per-source and aggregate `O(k)` prompt token ceilings (covering assignees, titles, metadata, and the first item), and emit structured `suppliedSources` and `retrievalStats` metadata.
  - **CT-2 Relational Source Receipts**: Add SQL Server and PostgreSQL migrations for `SpaceAgentSourceReceipt`, `release-lines.json` edge tracking, balanced RLS filter `Collaboration: Source Receipts In Reach` and entity permissions, pure Core UUID & receipt validation rules (`isValidReceiptUuid`, `assertValidReceiptUuid`), generated Entities/Server/Angular artifacts (`OnPush`), `SpaceAgentSourceReceiptEntityServer.ValidateAsync` cross-scope + turn-authority enforcement, `SpaceAgentSourceReceiptEntityServer.InnerLoad` & generated single-record GraphQL resolver live-source authorization, automatic transaction-scoped PostgreSQL provider user-context hook (`ensurePostgresReceiptContextHook`) with dirty-connection pool discard (`release(true)`/`end()`), keyset-paginated `LoadSpaceAgentSourceReceiptsForConversation` & `querySpaceAgentSourceReceipts`, turn tool-hit source provenance tracking (`TurnToolSourceHit` / `recordScopedSearchHitsOnContext`), and comprehensive security/scale audit tests.
  - **CT-2 Space Chat UI Source Citation Chips**: Add `CollabAnswerSourceReceiptsComponent` (`mjc-answer-source-receipts`) and wire per-answer source citation chips, inspectable provenance receipt drawer, fail-closed `(space, band)` UI filtering, and cited source opening into `CollabSpaceChatComponent` and `CollaborationSectionResource`, verified by Angular unit/render tests and Playwright E2E tests.

- e4bc322: Replace hardcoded Assistant and Collaboration branding with dynamic agent display names and active application names (`CX-8`), wire declared UI extension points (`NeedsYouProvider`, `BaseSpaceHeaderChipProvider`, `GetHeaderChips`, `GetHeaderActions`, `GetSettingsSections`) with live non-null `Space` records in `SpaceUIContext` (`CX-9`), and align UI Reopen rules with terminal `Closed` vs resumable `Paused` server status behavior (`CX-12`).
- fd8ef72: Add nullable `TargetApplicationID` to `SpaceType` (`ON DELETE SET NULL`, dual-dialect SQL Server & PostgreSQL migrations and updated metadata/generated entity schemas) so space invites target the declared MJ Application with graceful Collaboration fallback (`CX-6`), and add opt-in external IdP invite provisioning (`magicLink.idpInvites: true`, default off, enforcing `grantableRoleNames` on both paths) and server-verified seat resolution (`CX-7`).
- 1898cc4: Set declarative `DefaultSequence: 310` and preserve `DefaultForNewUser: true` on the `Collaboration` application in `metadata/applications/.applications.json`.
- 55c91a7: Implement Sub-Epic S7 structural chat scope resolution, granted extra knowledge scope retrieval with originating scope provenance, and removal of the interim `CollaborationScopedSearchAction` override:

  - **CS-1 Structural Chat Scope Function**: Add dual-dialect SQL Server and PostgreSQL migrations (`V202611230415__v0.2.x__Structural_Chat_Scope.sql` and `.pg.sql`) defining `fnCollaborationChatScope` as an inline table-valued function / `STABLE` SQL function returning deduplicated `(SpaceID, Band)` pairs via O(1) structural `Audience` reach without roster enumeration, plus strictly typed Core and CoreEntitiesServer parsers and resolvers and `agent.AG16` integration coverage.
  - **CT-3 Granted Extra Knowledge Scopes & Provenance**: Add additive dual-dialect migrations (`V202611231200__v0.2.x__Source_Receipt_Originating_Scope.sql` and `.pg.sql`) adding `OriginatingScopeID` and `OriginatingScopeName` to `SpaceAgentSourceReceipt` with generated entity/GraphQL parity, resolve authorized extra knowledge scopes in space turns via batched `RunView` (`ResultType: 'simple'`), exclude unauthorized/revoked/`Team`-in-`Shared` scopes, persist provenance onto source receipts and render it in Angular receipt widgets, and add `agent.AG17` integration coverage.
  - **CT-9 Scoped Search Override Removal**: Remove `CollaborationScopedSearchAction`, its barrel exports, and the `@memberjunction/core-actions` peer dependency from `@mj-biz-apps/collaboration-core-entities-server` so collaboration turns rely directly on core `ScopedSearchAction` query normalization (`NormalizeScopedSearchQuery`), while preserving `recordScopedSearchHitsOnContext` in `turn-tools.ts` and updating `release-lines.json` edge-only migration tracking.

- b379d61: Implement Sub-Epic S8b external participant role audits, boot entity grant filter inventory, transactional persona security probe, and upload ingest model disclosure:

  - **XS-1 & XS-7 Role Audits (`@mj-biz-apps/collaboration-engine-base`, `@mj-biz-apps/collaboration-core-entities-server`, `@mj-biz-apps/collaboration-server`)**: Add `SpaceParticipantRoleAuditOperation` and `StaffRoleAuditOperation` (`BaseRemotableOperation`) with server-side `ContextUser` authorization checks, batched `RunView` (`ResultType: 'simple'`) keyset pagination, dual-dialect SQL filters, and metadata-driven `EntityField.EntityIDFieldName` polymorphic FK validation.
  - **XS-2 Boot Entity Grant Filter Inventory**: Add `BootEntityGrantInventoryOperation` enumerating `COLLABORATION_BOOT_ENTITY_REGISTRY` and `COLLABORATION_POLYMORPHIC_FK_SPECS` to prove zero unfiltered `Space Participant` reads, `AllowAllRowsAPI = 0`, and staff-only entity isolation.
  - **XS-3 Automated Persona Security Probe**: Add `CollaborationPersonaSecurityProbe` (`BaseHealthProbe`), `CollaborationPersonaSecurityVerifier` (`BaseLiveCrudVerifier`), and `PersonaSecurityProbeOperation` wrapped in `WithRolledBackTransaction` to sweep `all-views`, `run-query`, `dataset`, `report`, and `direct-id-resolver` surfaces with bounded row caps and zero persistent side effects.
  - **XS-8 Upload Ingest Model Disclosure (`@mj-biz-apps/collaboration-ng-widgets`, `@mj-biz-apps/collaboration-ng`)**: Add `CollabUploadIngestDisclosureComponent` (`mjc-upload-ingest-disclosure`) using `ChangeDetectionStrategy.OnPush`, plain-text domain-neutral copy, and semantic `--mj-*` CSS custom properties, wired into `CollabUploadDialogComponent`, `CollabSpaceLibraryComponent`, and `CollaborationSectionResource` with Vitest unit/CSS-token tests and multi-view Playwright verification.

- d19f35e: Add optional `Space.ImageURL` column (`V202611252359__v0.2.x__Space_ImageURL.sql`) and end-to-end Space Avatar Studio (`<mjc-space-avatar-studio>` with AI generation & iterative refinement to 128x128 WebP, Icon & Color picker, and Upload / URL) embedded in New Space Dialog and Space Settings, with `[ImageUrl]` rendering across all space surfaces (`mjc-type-tile`, header, rail, overview, home list, and home directory).

  Add per-user memoized caching in `CollaborationEngineBase` (reachable spaces, caller memberships, and `ReachedSeat` with automatic reset on user change and explicit invalidation) and overhaul `CollaborationSectionComponent.selectSpaceBody()` to batch Stage-1/Stage-2 `RunViews`, deduplicate `Space` / `Space Items` / `Overview` message reads, and lazy-load tab-specific heavy data (`Work` assignees/dependencies, `Settings` anchors, `Chat` host rules and source receipts).

  Rename the built-in `Library` tab label to `Files`, streamline `CollabSpaceLibraryComponent` (eliminate dead right grid column when drawer is closed, collapse single-collection rail with top Smart View pills, move upload disclosure behind a compact info toggle, and deduplicate workspace docs when a custom Docs Studio tab is present), deprecate `MJ_BizApps_Collaboration: Space Notes` in metadata, remove the legacy `Notes` tab, and replace remaining `"room"` search/filter strings in `SpaceMeetingsTabComponent`.

- Add `BaseSpaceTypeServerDriver.SyncSeats` for roster-to-seat reconciliation with magic-link invites (`mintSpaceLink`), and add B23 Space Meetings backed by `MJ_BizApps_Tasks: Meetings` (`fnCollaborationMeetingAccess` one-walk SQL access function, `SpaceMeetingsTabComponent`, `SpaceMeetingsAgendaProvider`, `CreateSpaceMeeting` and `EnsureMeetingSpaceChat` resolvers, and contributed tab output host directive).
- 7b542a9: Upgrade `<mjc-space-work>` to wrap `<mjt-wbs-tree>` with band chip projection and WBS fields, introduce reusable `<mjc-space-work-workspace>` (`WBS | List | Kanban | Gantt` with `UserInfoEngine` view persistence, Sub-Space Portfolio Rollup, fail-closed `Team`/`Shared` audience enforcement, and pass-through slots), and wire the Collaboration `Work` tab to `<mjc-space-work-workspace>`.
- f9bd2d9: Upgrade SpaceNote "Turn into document" to promote quick notes into native, versioned, editable `MJ: Artifacts` (`Markdown Document`) records with initial v1 `MJ: Artifact Versions`, `SpaceItem` linkage, and `DelegateEntityID`/`DelegateRecordID` permission delegation instead of static `.md` file uploads; wire `PromoteSpaceNoteToDoc` GraphQL mutation, `CollaborationClient`, and Angular SpaceNotes/Workspace `NavigationService` routing; and add the `MJ Docs (MJ: Artifacts) vs. MJ: Comments vs. Quick Notes` decision rubric to `CLAUDE.md`/`AGENTS.md` alongside synchronized living documentation and feature specs.

### Patch Changes

- 92fa772: Set `license` to `BUSL-1.1` across all Collaboration packages and `mj-app.json` (`OPS-1 Prep`), and update `docs/EXTENSIBILITY_PLAN.md` and `plans/roadmap-plan.md` with strictly generic terminology covering `bizapps-tasks` decision tracking (`TaskDecision`), MJ#4789 landed status on MJ 6.3, structural chat scope, and the post-close root chat pattern (`CX-14`).
- 4d56f33: Collapse remaining unbatched `Promise.all([rv.RunView(...)])` and sequential `RunView` calls across `CollaborationEngineBase`, `CollaborationSpacePermissionProvider`, `space-meetings-data`, and `CollaborationSectionComponent` into single-request `rv.RunViews([...])` batches; add impersonation-safe active `ProviderToUse` tracking and user-switch cache eviction to `CollaborationEngineBase` and `CollaborationAdminEngineBase`; document the 5-Rule Performance Standard in `CLAUDE.md` and `AGENTS.md`.
- a9b5d2f: A member's photo now shows wherever a space draws that person: the People list, the header's avatar stacks, the Overview's Discussion card, and the thread bar, thread and people menu in chat. These drew initials only. The photo is the person's own user photo (`UserImageURL`, the one MJ's chat draws), or else the photo on the People record linked to their user (`PhotoURL`). An outside participant, who reads only their own user, sees other members' photos through People: Space Participant may now read `PhotoURL` on the People records of everyone they share a space with. A member with no photo keeps their initials.
- fa96c5c: Improve mobile responsive layouts across Collaboration spaces, navigation rail, people directory, work board, share check dialog, avatar studio, overview, settings, chat, meetings, and notes with zero desktop layout changes.
- cdcd117: Sub-Epic S10 (Slice 1): add dual-dialect schema migrations (`SpaceNoticeEvent`, `SpaceNoticeWatermark`, `SpaceDigestCheckpoint`), metadata permissions and RLS filters, CS-4 fan-out-on-read Space Notices pure rules and `BaseRemotableOperation` operations (`PublishSpaceNoticeEvent`, `GetSpaceNotices`, `GetSpaceUnreadNoticeCounts`, `AdvanceSpaceNoticeWatermark`), server entity guards, and multi-member world-data-model integration tests.
- 84083da: A record link an agent writes into a thread reply now shows as a link that opens the record, and behaves as in MJ's chat: an open icon beside the name the agent wrote, or the link's own name when it has one. The thread view printed it as "@mention". Links are read the way MJ's `ConversationUtility` reads them, so composite keys, a lowercase `id`, nested `keys` and braces in a name all work, and the host opens a record against the entity's own primary key.
- d925fe8: The space Work tab shows each task's assignee and due date. It read `AssignedTo` and `TargetEndDate`, which Tasks doesn't have, so every row said Unassigned with no due date. It now reads `DueAt`, and takes assignees from Task Assignments: a People record (or an IS-A subtype of People) or a User, whoever is still on the task first, with "+N" when there are more.
- Updated dependencies [29ed3d0]
- Updated dependencies [a9ce2ac]
- Updated dependencies [c4b46e2]
- Updated dependencies [1eaa469]
- Updated dependencies [92fa772]
- Updated dependencies [e4bc322]
- Updated dependencies [fd8ef72]
- Updated dependencies [4d56f33]
- Updated dependencies [dcaf6bd]
- Updated dependencies [8c2d5a3]
- Updated dependencies [45865c7]
- Updated dependencies [7e89ce8]
- Updated dependencies [a9b5d2f]
- Updated dependencies [0f9edc6]
- Updated dependencies [77b4fcd]
- Updated dependencies [b4df762]
- Updated dependencies [fc0ef9a]
- Updated dependencies [19de55a]
- Updated dependencies [fa96c5c]
- Updated dependencies [cdcd117]
- Updated dependencies [5accb89]
- Updated dependencies [a8af8a2]
- Updated dependencies [55c91a7]
- Updated dependencies [b379d61]
- Updated dependencies [33209cb]
- Updated dependencies [d19f35e]
- Updated dependencies
- Updated dependencies [7b542a9]
- Updated dependencies [f9bd2d9]
- Updated dependencies [84083da]
  - @mj-biz-apps/collaboration-core@7.0.0
  - @mj-biz-apps/collaboration-engine-base@7.0.0
  - @mj-biz-apps/collaboration-ng-widgets@7.0.0
  - @mj-biz-apps/collaboration-entities@7.0.0
