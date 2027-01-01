# @mj-biz-apps/collaboration-entities

## 7.3.0

### Minor Changes

- 82be2ea: Add 5 Layer 2 built-in Data Explorer views (`metadata/user-views/.builtin-views.json`) with paired `UI`-role permissions (`metadata/resource-permissions/.builtin-views-permissions.json`) covering Spaces Organization Hierarchy Tree, Spaces Directory & Operations Console (Master-Detail Grid + Cards), Space Notice Events Activity Feed (Timeline), Space Members Seat & Band Coverage Matrix (Pivot Data Bars), and Space Items Semantic Content Cluster Map (Cluster over vectorized Space Items), along with the domain documentation guide (`docs/BUILT_IN_VIEWS.md`).

### Patch Changes

- Updated dependencies [60c1fb1]
  - @mj-biz-apps/collaboration-core@7.3.0

## 7.2.0

### Patch Changes

- Updated dependencies [b68308d]
- Updated dependencies [de3f37e]
  - @mj-biz-apps/collaboration-core@7.2.0

## 7.1.0

### Minor Changes

- 24d31ec: Add the Dec 11 consolidated Collaboration UX and backend update: dual-dialect SQL Server and PostgreSQL migrations for `Space`, `SpaceType`, and `SpaceMember` (Priorities/OKRs, Outlook/Teams calendar sync bindings, Assistant indexing policy, and contact privacy), 14 `BaseRemotableOperation` RPCs with Team/Shared band isolation and artifact delegation/edit enforcement, 10 new Dec 11 AngularWidgets and shell integration (Notifications Bell, User Profile, MJ Docs Markdown editor, Space Switcher, Quick Jump, Priorities & OKRs, Space Assistant, per-message Chat Branching, Chat Files Scope, Meeting Rail/Drawer), branded email templates, disabled-by-default digest scheduled jobs, and `Collaboration: Run Scoped Space Digests` action metadata.

### Patch Changes

- Updated dependencies [24d31ec]
  - @mj-biz-apps/collaboration-core@7.1.0

## 7.0.0

### Major Changes

- fc0ef9a: Graduate BizApps Collaboration packages from 0.x to 1.0.0 for the `lts/6.2` release line (MJ 6.2.1), move host-provided `@memberjunction/*` peers to caret ranges, and add `space-type-statuses` to `metadata/.mj-sync.json` directoryOrder.
- 19de55a: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) with full PostgreSQL migration parity and updated v7.x BizApp dependencies (`mj-bizapps-common` `7.0.2`, `mj-bizapps-tasks` `7.0.0`).

### Minor Changes

- 1eaa469: Implement CT-4 bounded top-k ranked relevance retrieval and CT-2 relational source receipts schema, dual-dialect migrations, fail-closed turn persistence, and Space Chat UI source citation chips:

  - **CT-4 Ranked Retrieval**: Remove the 2,000-item refusal limit in `resolveSpaceAgentRetrieval` and `executeSpaceChatTurn`, enforce strict `(space, band)` reach pre-filtering prior to scoring/vector querying via `HostSearchEngineVectorAdapter` (`SpaceChat` primary scope + `AllowedSpaceItemIDs` / `AllowedBandsBySpaceID` / `SecondaryScopes`), support full-corpus chunk-text and task-assignee lexical candidate discovery across 50,000+ items, guarantee unconditional per-source and aggregate `O(k)` prompt token ceilings (covering assignees, titles, metadata, and the first item), and emit structured `suppliedSources` and `retrievalStats` metadata.
  - **CT-2 Relational Source Receipts**: Add SQL Server and PostgreSQL migrations for `SpaceAgentSourceReceipt`, `release-lines.json` edge tracking, balanced RLS filter `Collaboration: Source Receipts In Reach` and entity permissions, pure Core UUID & receipt validation rules (`isValidReceiptUuid`, `assertValidReceiptUuid`), generated Entities/Server/Angular artifacts (`OnPush`), `SpaceAgentSourceReceiptEntityServer.ValidateAsync` cross-scope + turn-authority enforcement, `SpaceAgentSourceReceiptEntityServer.InnerLoad` & generated single-record GraphQL resolver live-source authorization, automatic transaction-scoped PostgreSQL provider user-context hook (`ensurePostgresReceiptContextHook`) with dirty-connection pool discard (`release(true)`/`end()`), keyset-paginated `LoadSpaceAgentSourceReceiptsForConversation` & `querySpaceAgentSourceReceipts`, turn tool-hit source provenance tracking (`TurnToolSourceHit` / `recordScopedSearchHitsOnContext`), and comprehensive security/scale audit tests.
  - **CT-2 Space Chat UI Source Citation Chips**: Add `CollabAnswerSourceReceiptsComponent` (`mjc-answer-source-receipts`) and wire per-answer source citation chips, inspectable provenance receipt drawer, fail-closed `(space, band)` UI filtering, and cited source opening into `CollabSpaceChatComponent` and `CollaborationSectionResource`, verified by Angular unit/render tests and Playwright E2E tests.

- fd8ef72: Add nullable `TargetApplicationID` to `SpaceType` (`ON DELETE SET NULL`, dual-dialect SQL Server & PostgreSQL migrations and updated metadata/generated entity schemas) so space invites target the declared MJ Application with graceful Collaboration fallback (`CX-6`), and add opt-in external IdP invite provisioning (`magicLink.idpInvites: true`, default off, enforcing `grantableRoleNames` on both paths) and server-verified seat resolution (`CX-7`).
- 0f9edc6: Achieve 100% PostgreSQL migration parity for `lts/6.2` / `lts/6.1` (all missing `migrations-pg/*.pg.sql` counterparts added and verified on clean-room PostgreSQL 17).
- b4df762: `metadata/entities/.polymorphic-fk-entity-fields.json` gives every `MJ: Entity Fields` entry a `primaryKey` lookup (`@lookup:MJ: Entity Fields.EntityID=@lookup:MJ: Entities.Name=<entity>&Name=<field>`). The entries had none, and `mj sync push` creates a new row for any record without a `primaryKey`, so on a fresh database push would try to insert a second field row instead of updating the one CodeGen created (MemberJunction/MJ#6006). With the lookup, push updates that row and sets its `EntityIDFieldName`.
- cdcd117: Sub-Epic S10 (Slice 1): add dual-dialect schema migrations (`SpaceNoticeEvent`, `SpaceNoticeWatermark`, `SpaceDigestCheckpoint`), metadata permissions and RLS filters, CS-4 fan-out-on-read Space Notices pure rules and `BaseRemotableOperation` operations (`PublishSpaceNoticeEvent`, `GetSpaceNotices`, `GetSpaceUnreadNoticeCounts`, `AdvanceSpaceNoticeWatermark`), server entity guards, and multi-member world-data-model integration tests.
- 55c91a7: Implement Sub-Epic S7 structural chat scope resolution, granted extra knowledge scope retrieval with originating scope provenance, and removal of the interim `CollaborationScopedSearchAction` override:

  - **CS-1 Structural Chat Scope Function**: Add dual-dialect SQL Server and PostgreSQL migrations (`V202611230415__v0.2.x__Structural_Chat_Scope.sql` and `.pg.sql`) defining `fnCollaborationChatScope` as an inline table-valued function / `STABLE` SQL function returning deduplicated `(SpaceID, Band)` pairs via O(1) structural `Audience` reach without roster enumeration, plus strictly typed Core and CoreEntitiesServer parsers and resolvers and `agent.AG16` integration coverage.
  - **CT-3 Granted Extra Knowledge Scopes & Provenance**: Add additive dual-dialect migrations (`V202611231200__v0.2.x__Source_Receipt_Originating_Scope.sql` and `.pg.sql`) adding `OriginatingScopeID` and `OriginatingScopeName` to `SpaceAgentSourceReceipt` with generated entity/GraphQL parity, resolve authorized extra knowledge scopes in space turns via batched `RunView` (`ResultType: 'simple'`), exclude unauthorized/revoked/`Team`-in-`Shared` scopes, persist provenance onto source receipts and render it in Angular receipt widgets, and add `agent.AG17` integration coverage.
  - **CT-9 Scoped Search Override Removal**: Remove `CollaborationScopedSearchAction`, its barrel exports, and the `@memberjunction/core-actions` peer dependency from `@mj-biz-apps/collaboration-core-entities-server` so collaboration turns rely directly on core `ScopedSearchAction` query normalization (`NormalizeScopedSearchQuery`), while preserving `recordScopedSearchHitsOnContext` in `turn-tools.ts` and updating `release-lines.json` edge-only migration tracking.

- d19f35e: Add optional `Space.ImageURL` column (`V202611252359__v0.2.x__Space_ImageURL.sql`) and end-to-end Space Avatar Studio (`<mjc-space-avatar-studio>` with AI generation & iterative refinement to 128x128 WebP, Icon & Color picker, and Upload / URL) embedded in New Space Dialog and Space Settings, with `[ImageUrl]` rendering across all space surfaces (`mjc-type-tile`, header, rail, overview, home list, and home directory).

  Add per-user memoized caching in `CollaborationEngineBase` (reachable spaces, caller memberships, and `ReachedSeat` with automatic reset on user change and explicit invalidation) and overhaul `CollaborationSectionComponent.selectSpaceBody()` to batch Stage-1/Stage-2 `RunViews`, deduplicate `Space` / `Space Items` / `Overview` message reads, and lazy-load tab-specific heavy data (`Work` assignees/dependencies, `Settings` anchors, `Chat` host rules and source receipts).

  Rename the built-in `Library` tab label to `Files`, streamline `CollabSpaceLibraryComponent` (eliminate dead right grid column when drawer is closed, collapse single-collection rail with top Smart View pills, move upload disclosure behind a compact info toggle, and deduplicate workspace docs when a custom Docs Studio tab is present), deprecate `MJ_BizApps_Collaboration: Space Notes` in metadata, remove the legacy `Notes` tab, and replace remaining `"room"` search/filter strings in `SpaceMeetingsTabComponent`.

- Add `BaseSpaceTypeServerDriver.SyncSeats` for roster-to-seat reconciliation with magic-link invites (`mintSpaceLink`), and add B23 Space Meetings backed by `MJ_BizApps_Tasks: Meetings` (`fnCollaborationMeetingAccess` one-walk SQL access function, `SpaceMeetingsTabComponent`, `SpaceMeetingsAgendaProvider`, `CreateSpaceMeeting` and `EnsureMeetingSpaceChat` resolvers, and contributed tab output host directive).
- f9bd2d9: Upgrade SpaceNote "Turn into document" to promote quick notes into native, versioned, editable `MJ: Artifacts` (`Markdown Document`) records with initial v1 `MJ: Artifact Versions`, `SpaceItem` linkage, and `DelegateEntityID`/`DelegateRecordID` permission delegation instead of static `.md` file uploads; wire `PromoteSpaceNoteToDoc` GraphQL mutation, `CollaborationClient`, and Angular SpaceNotes/Workspace `NavigationService` routing; and add the `MJ Docs (MJ: Artifacts) vs. MJ: Comments vs. Quick Notes` decision rubric to `CLAUDE.md`/`AGENTS.md` alongside synchronized living documentation and feature specs.

### Patch Changes

- 92fa772: Set `license` to `BUSL-1.1` across all Collaboration packages and `mj-app.json` (`OPS-1 Prep`), and update `docs/EXTENSIBILITY_PLAN.md` and `plans/roadmap-plan.md` with strictly generic terminology covering `bizapps-tasks` decision tracking (`TaskDecision`), MJ#4789 landed status on MJ 6.3, structural chat scope, and the post-close root chat pattern (`CX-14`).
- 4d56f33: Collapse remaining unbatched `Promise.all([rv.RunView(...)])` and sequential `RunView` calls across `CollaborationEngineBase`, `CollaborationSpacePermissionProvider`, `space-meetings-data`, and `CollaborationSectionComponent` into single-request `rv.RunViews([...])` batches; add impersonation-safe active `ProviderToUse` tracking and user-switch cache eviction to `CollaborationEngineBase` and `CollaborationAdminEngineBase`; document the 5-Rule Performance Standard in `CLAUDE.md` and `AGENTS.md`.
- dcaf6bd: Export `CollaborationSpacePermissionProvider`, `TaskAssignmentEntityServer`, `TaskCommentEntityServer`, and `TaskDecisionEntityServer` from their package root barrels so generated class registration manifests can import them cleanly.
- 7e89ce8: Move `@mj-biz-apps/collaboration-actions` from `packages.shared` to `packages.server` in `mj-app.json`. Because it imports `@memberjunction/actions` (server-only), listing it under `shared` caused MJExplorer's browser build to bundle server-only dependencies.
- Updated dependencies [29ed3d0]
- Updated dependencies [c4b46e2]
- Updated dependencies [1eaa469]
- Updated dependencies [92fa772]
- Updated dependencies [fd8ef72]
- Updated dependencies [45865c7]
- Updated dependencies [77b4fcd]
- Updated dependencies [19de55a]
- Updated dependencies [cdcd117]
- Updated dependencies [5accb89]
- Updated dependencies [a8af8a2]
- Updated dependencies [55c91a7]
- Updated dependencies [33209cb]
- Updated dependencies
- Updated dependencies [f9bd2d9]
  - @mj-biz-apps/collaboration-core@7.0.0
