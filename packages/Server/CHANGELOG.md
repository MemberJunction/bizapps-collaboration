# @mj-biz-apps/collaboration-server

## 7.3.0

### Patch Changes

- Updated dependencies [82be2ea]
- Updated dependencies [ca0aa43]
- Updated dependencies [c82b0d6]
- Updated dependencies [60c1fb1]
  - @mj-biz-apps/collaboration-entities@7.3.0
  - @mj-biz-apps/collaboration-core-entities-server@7.3.0
  - @mj-biz-apps/collaboration-core@7.3.0
  - @mj-biz-apps/collaboration-actions@7.3.0

## 7.2.0

### Minor Changes

- de3f37e: Spaces can belong to an organization (`Space.OrganizationID`, a BizApps Common organization). The server keeps a space tree to one organization: a new sub-space takes its parent's organization, a saved space's organization does not change, and a move under another organization's space and an item moved to another organization's space are refused. A seat does not reach a sub-space of another organization in the server's rules. The boundary is enforced by the server, not by the database: Record Access's Membership closure follows `Space.ParentID` and does not read `OrganizationID`, so a migration that stamps a root space's organization in SQL must stamp its descendants in the same migration. A top-level space that names an organization is created only by the system user, a holder of the new `Administer Spaces of Every Organization` authorization, or a member of that organization, and a Team seat in an organization's space is held only by a member. A member is a person with an Active BizApps Common relationship to the organization of type Member, Employee, Board Member or Volunteer; a host changes that by overriding `SpaceOrganizationAccess`. The shipped Community type now names a registered server driver, `CommunitySpaceServerDriver`.

### Patch Changes

- Updated dependencies [ac402b7]
- Updated dependencies [724f0a5]
- Updated dependencies [ecd21fd]
- Updated dependencies [b68308d]
- Updated dependencies [de3f37e]
- Updated dependencies [f4b54d9]
- Updated dependencies [04468c0]
- Updated dependencies [037fd99]
  - @mj-biz-apps/collaboration-core-entities-server@7.2.0
  - @mj-biz-apps/collaboration-core@7.2.0
  - @mj-biz-apps/collaboration-entities@7.2.0
  - @mj-biz-apps/collaboration-actions@7.2.0

## 7.1.0

### Minor Changes

- 24d31ec: Add the Dec 11 consolidated Collaboration UX and backend update: dual-dialect SQL Server and PostgreSQL migrations for `Space`, `SpaceType`, and `SpaceMember` (Priorities/OKRs, Outlook/Teams calendar sync bindings, Assistant indexing policy, and contact privacy), 14 `BaseRemotableOperation` RPCs with Team/Shared band isolation and artifact delegation/edit enforcement, 10 new Dec 11 AngularWidgets and shell integration (Notifications Bell, User Profile, MJ Docs Markdown editor, Space Switcher, Quick Jump, Priorities & OKRs, Space Assistant, per-message Chat Branching, Chat Files Scope, Meeting Rail/Drawer), branded email templates, disabled-by-default digest scheduled jobs, and `Collaboration: Run Scoped Space Digests` action metadata.
- a9c0ac8: Ship differential v7.1.x `Metadata_Sync` migration (`V202612160949__v7.1.x__Metadata_Sync.sql` and `.pg.sql` counterpart) carrying the PR #85 metadata additions and updates (applications, branded email templates, user notification types, queries, actions, disabled digest scheduled jobs, and Ask prompt).

### Patch Changes

- Updated dependencies [24d31ec]
  - @mj-biz-apps/collaboration-core@7.1.0
  - @mj-biz-apps/collaboration-entities@7.1.0
  - @mj-biz-apps/collaboration-core-entities-server@7.1.0
  - @mj-biz-apps/collaboration-actions@7.1.0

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
- ef6c088: Bind core `Get Records` and `Get Record` actions to the Collaboration Spaces Chief of Staff skill so live-LLM briefings execute cleanly against MJAPI.
- cd1ff02: Implement Record Access Slice 5A for `bizapps-collaboration`: `MaintainClosure` on `Space.ParentID` (`InheritsMembership`, `Membership`); `SpaceMember -> PrincipalGroupMember` projection triggers and backfill; Tier-2 `CollaborationRecordAccessProjector` (`IRecordAccessProjector` + idempotent `ReconcileAll`, `CheckDrift`, and `CleanupOnUninstall`) for `Space`, `SpaceItem`, `SpaceChat`, `SpaceNote`, and `SpaceTypeStatus`; persisted/stored computed `RecordUUID` on `SpaceItem`; removal of all Core `.ui-role-permissions.json` overrides, cross-app `Space Participant` overrides, and all 9 domain `fn*` RLS functions; Native/Native RLS filters; and atomic backfill-before-flip to `RecordAccessModel = 'RecordGrant'`.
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
- f9bd2d9: Upgrade SpaceNote "Turn into document" to promote quick notes into native, versioned, editable `MJ: Artifacts` (`Markdown Document`) records with initial v1 `MJ: Artifact Versions`, `SpaceItem` linkage, and `DelegateEntityID`/`DelegateRecordID` permission delegation instead of static `.md` file uploads; wire `PromoteSpaceNoteToDoc` GraphQL mutation, `CollaborationClient`, and Angular SpaceNotes/Workspace `NavigationService` routing; and add the `MJ Docs (MJ: Artifacts) vs. MJ: Comments vs. Quick Notes` decision rubric to `CLAUDE.md`/`AGENTS.md` alongside synchronized living documentation and feature specs.

### Patch Changes

- 92fa772: Set `license` to `BUSL-1.1` across all Collaboration packages and `mj-app.json` (`OPS-1 Prep`), and update `docs/EXTENSIBILITY_PLAN.md` and `plans/roadmap-plan.md` with strictly generic terminology covering `bizapps-tasks` decision tracking (`TaskDecision`), MJ#4789 landed status on MJ 6.3, structural chat scope, and the post-close root chat pattern (`CX-14`).
- cdcd117: Sub-Epic S10 (Slice 1): add dual-dialect schema migrations (`SpaceNoticeEvent`, `SpaceNoticeWatermark`, `SpaceDigestCheckpoint`), metadata permissions and RLS filters, CS-4 fan-out-on-read Space Notices pure rules and `BaseRemotableOperation` operations (`PublishSpaceNoticeEvent`, `GetSpaceNotices`, `GetSpaceUnreadNoticeCounts`, `AdvanceSpaceNoticeWatermark`), server entity guards, and multi-member world-data-model integration tests.
- 5accb89: Sub-Epic S10 (Slice 2): add NT-1 Comms v2 notification routing engine, strongly typed preference evaluator (`UserInfoEngine` + batched `RunView` `ResultType: 'simple'`), timezone-aware quiet-hour and muted scope enforcement, `BaseRemotableOperation` RPCs (`RouteCollaborationNotifications`, `GetUserNotificationPreferences`, `UpdateUserNotificationPreferences`), `MJCommsV2NotificationTransport` integration with `NotificationEngine` and `CommunicationEngine`, and world-data-model integration tests.
- a8af8a2: Sub-Epic S10 (Slice 3): add NT-2 reach-verified scoped digests with composite `(EventTimestamp, ID)` keyset pagination (zero silent row caps, zero `OFFSET`), fail-closed assembly-time reach and target verification, empty-digest suppression, `SpaceDigestCheckpoint` monotonic persistence, `Collaboration: Digest` notification type & preference support, `BaseRemotableOperation` RPCs (`RunScopedSpaceDigests`, `PreviewScopedSpaceDigest`, `UpdateSpaceDigestCheckpoint`), CI row-cap gate, and world-data-model integration tests.
- 33209cb: Sub-Epic S9 (Acting From Chat): ship subtyped EnsureSpaceForRecord and space subtype Details substrate (CX-1), rule-based chat write permission provider (CS-3), scoped prompt parts (CX-4), exported CX-10 substrate contract bundle, server-bound action grants with hidden parameter stripping and anti-spoof injection (CX-3), standard SupportsAudience space actions (CA-1), Team-private approval-task draft promotion via @mj-biz-apps/tasks-entities (CA-2, CA-3), non-loosening per-root delivery principal resolution (CA-4), and Team/Shared MJ Docs permission delegation and CRUD isolation (CX-13).
- Updated dependencies [29ed3d0]
- Updated dependencies [c4b46e2]
- Updated dependencies [1eaa469]
- Updated dependencies [92fa772]
- Updated dependencies [fd8ef72]
- Updated dependencies [4c1bcc2]
- Updated dependencies [a71cc27]
- Updated dependencies [4d56f33]
- Updated dependencies [dcaf6bd]
- Updated dependencies [070032e]
- Updated dependencies [808002f]
- Updated dependencies [6fdc91c]
- Updated dependencies [45865c7]
- Updated dependencies [7e89ce8]
- Updated dependencies [0f9edc6]
- Updated dependencies [77b4fcd]
- Updated dependencies [b4df762]
- Updated dependencies [cd1ff02]
- Updated dependencies [fc0ef9a]
- Updated dependencies [19de55a]
- Updated dependencies [cdcd117]
- Updated dependencies [5accb89]
- Updated dependencies [a8af8a2]
- Updated dependencies [55c91a7]
- Updated dependencies [b379d61]
- Updated dependencies [33209cb]
- Updated dependencies [4994b45]
- Updated dependencies [d19f35e]
- Updated dependencies [dc1dc4b]
- Updated dependencies
- Updated dependencies [bb88c67]
- Updated dependencies [f9bd2d9]
- Updated dependencies [b97eb3c]
- Updated dependencies [aadb202]
- Updated dependencies [8f5c2f0]
  - @mj-biz-apps/collaboration-core-entities-server@7.0.0
  - @mj-biz-apps/collaboration-core@7.0.0
  - @mj-biz-apps/collaboration-entities@7.0.0
  - @mj-biz-apps/collaboration-actions@7.0.0
