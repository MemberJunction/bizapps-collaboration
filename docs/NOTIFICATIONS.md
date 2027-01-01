# BizApps Collaboration — Notifications & Unified Inbox Guide

This document describes how **MemberJunction BizApps Collaboration** integrates with MemberJunction's Unified Inbox (`@memberjunction/notifications` / `NotificationEngine`), all **9 upgraded notification types**, reach- and privacy-gated NT-1/NT-2 routing, Space-task deduplication with `bizapps-tasks`, the `CollaborationSpaceApprovalDetailPlugin` integration into `TaskApprovalNotificationCard`, and the retirement of the legacy bell popover in favor of Unified Inbox.

---

## 1. Overview & Architecture

BizApps Collaboration routes every in-app and preference-gated email notification through MemberJunction's **`NotificationEngine`** (`@memberjunction/notifications`) with **zero direct writes** to `MJ: User Notifications`. Every notification enforces Collaboration's space-reach and dual-band (`Team` vs. `Shared`) security invariants **before** dispatch and stamps MJ Edge 10 Unified Inbox metadata (`priority`, `needsAction`, `sourceApplicationId = COLLABORATION_APP_ID`, `resourceEntityName = 'MJ_BizApps_Collaboration: Spaces'`).

```mermaid
flowchart LR
  subgraph Triggers["Collaboration Notification Producers"]
    NT1["NT-1 RouteCollaborationNotifications\n(Mention, Reply, Share, StatusChanged, Task, Approval)"]
    NT2["NT-2 RunScopedSpaceDigests\n(Daily & Weekly Keyset Digests)"]
    DIR["Direct Server Emitters\n(recordShare, notifySpaceStatusChange, mintSpaceLink)"]
  end

  subgraph Gate["Privacy, Reach & Preference Gate (L0 + EngineBase)"]
    REACH["Space Reach + Dual-Band Check\n(Team-band drafts never leak to Shared)"]
    PREF["UserInfoEngine + MJ Preferences\n(Opt-outs, Space/Item Mutes, Quiet Hours, NotifyScope)"]
  end

  subgraph Transport["Server Transport (@mj-biz-apps/collaboration-core-entities-server & -server)"]
    TX["MJCommsV2NotificationTransport\n(resolveEdge10NotificationAttributes)"]
    SUP["Space-Task Suppressor\n(SUPPRESS_TASKS_DUPLICATE_KEY)"]
    COMM["CommunicationEngine Bridge\n(Direct Chat & External Invite Emails)"]
  end

  subgraph MJ["MemberJunction Unified Inbox"]
    ENG["NotificationEngine"]
    INBOX["Unified Inbox\n(/app/inbox?view=notifications&app=Collaboration)"]
    CARD["TaskApprovalNotificationCard\n+ CollaborationSpaceApprovalDetailPlugin"]
  end

  NT1 --> REACH --> PREF --> TX --> ENG
  NT2 --> REACH
  DIR --> ENG
  DIR --> COMM
  TX --> COMM
  ENG --> INBOX --> CARD
  SUP -.->|"Suppresses duplicate assignment/approval"| ENG
```

### Bootstrap Wiring

On server startup, `LoadBizAppsCollaborationServer()` (`packages/Server/src/index.ts`) calls `InstallCollaborationCommsV2Bridge()` (`packages/Server/src/comms-v2-bridge.ts`), which:
1. Installs the `CommunicationEngine` direct-message dispatcher (`SetCollaborationCommsV2DirectMessageDispatcher`) for optional `Chat` channel routing.
2. Calls `EnsureCollaborationCommsV2TransportRegistered()` (`packages/CoreEntitiesServer/src/comms-v2-notifications.ts`), which:
   - Retains NT-1 notification and NT-2 digest `BaseRemotableOperation` classes (`LoadCollaborationNotificationOperations()`, `LoadCollaborationDigestOperations()`).
   - Registers Collaboration's Space-task duplicate suppressor in the shared `MJGlobal` store (`EnsureCollaborationTasksDuplicateSuppressorRegistered()`).
   - Registers `CollaborationSpaceApprovalDetailPlugin` in `MJGlobal.Instance.ClassFactory` (`RegisterCollaborationSpaceApprovalDetailPlugin()`).
   - Installs `MJCommsV2NotificationTransport` into `CollaborationCommsV2TransportRegistry`.

---

## 2. Notification Types (All 9 Upgraded Types)

All 9 notification types are shipped in `metadata/user-notification-types/.user-notification-types.json` with `AllowUserPreference: 1`, `DefaultSMS: 0`, `Icon`, `Color`, `AutoExpireDays`, numeric sort `Priority`, and branded MJ Email Templates (`metadata/templates/.collaboration-*-email-template.json`).

> **Note on MJ 6.3.0-edge.10+ metadata columns:** While this release line remains pinned to MJ `6.3.0-edge.4` (`release-lines.json`), the four Edge 10 schema columns (`DefaultPriority`, `DefaultNeedsAction`, `CardDriverClass`, `WrapInBrandKit`) are documented in each entry's `_comments` and stamped at runtime via `resolveEdge10NotificationAttributes()` rather than written into `.user-notification-types.json` `fields` (so `mj sync push` validates cleanly against `6.3.0-edge.4`). They will be promoted into `fields` when the release line bumps to MJ `6.3.0-edge.10+`.

| Type Name | Trigger | Recipients | Priority | NeedsAction | Default Channels | Card Driver | Code Location |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Collaboration Share** | An item is shared/promoted to a space (`recordShare` in `library-events.ts`, or NT-1 `EventType: 'Share'`). | Active space members with reach who pass `shareRecipients()` and `authorizeNoticeWrite()` (excluding promoter/actor). | `Normal` (`DefaultPriority: "Normal"`, sort `20`) | `false` (`DefaultNeedsAction: false`) | In-App only (`DefaultInApp: 1`, `DefaultEmail: 0`, `DefaultSMS: 0`; email uses `Collaboration Instant Alert - Email` when user/NT-1 enables it) | `ShareNotificationCard` | `metadata/user-notification-types/.user-notification-types.json`, `packages/CoreEntitiesServer/src/library-events.ts`, `packages/Core/src/notifications.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Space Status Changed** | Space enters a `SpaceTypeStatus` with `NotifyMembersOnEnter` enabled (`notifySpaceStatusChange`, or NT-1 `EventType: 'StatusChanged'`). | All active space members (`Status = 'Active'`) excluding the acting user. | `Normal` (`DefaultPriority: "Normal"`, sort `25`) | `false` (`DefaultNeedsAction: false`) | In-App only (`DefaultInApp: 1`, `DefaultEmail: 0`, `DefaultSMS: 0`; email uses `Collaboration Instant Alert - Email` when enabled) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `packages/CoreEntitiesServer/src/space-status-notices.ts`, `packages/Core/src/notifications.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Space Invite** | A person is invited to a space via external IdP onboarding (`deliverIdpSignInNotification` → `trySendInAppInviteNotification` in `mint-space-link.ts`). | The invited MJ user (`notification.userId`). | `Normal` (`DefaultPriority: "Normal"`, sort `15`) | `true` (`DefaultNeedsAction: true`) | In-App, Email (`DefaultInApp: 1`, `DefaultEmail: 1`, `DefaultSMS: 0`; email template `Collaboration Space Invite - Email`) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `packages/CoreEntitiesServer/src/mint-space-link.ts`, `packages/Server/src/mint-space-link.ts` |
| **Collaboration: Mention** | A member is `@mentioned` in a space conversation, note, or item (NT-1 `EventType: 'Mention'` via `Collaboration.RouteNotifications`). | Reach- and band-verified mentioned user(s) passing preference/mute/quiet-hours evaluation (excluding actor unless `IncludeActor: true`). | `High` (`DefaultPriority: "High"`, sort `10`) | `true` (`DefaultNeedsAction: true`) | In-App only (`DefaultInApp: 1`, `DefaultEmail: 0`, `DefaultSMS: 0`; email opt-in uses `Collaboration Instant Alert - Email`) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `packages/Core/src/notifications.ts`, `packages/EngineBase/src/notifications.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Reply** | A reply is posted to a conversation thread or comment in a space (NT-1 `EventType: 'Reply'` via `Collaboration.RouteNotifications`). | Reach- and band-verified thread/space participants passing preference/mute/quiet-hours evaluation (excluding actor). | `Normal` (`DefaultPriority: "Normal"`, sort `25`) | `false` (`DefaultNeedsAction: false`) | In-App only (`DefaultInApp: 1`, `DefaultEmail: 0`, `DefaultSMS: 0`; email opt-in uses `Collaboration Instant Alert - Email`) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `packages/Core/src/notifications.ts`, `packages/EngineBase/src/notifications.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Task** | A space task is assigned, updated, or completed (NT-1 `EventType: 'Task'` via `Collaboration.RouteNotifications`). | Reach- and band-verified space task recipients passing preference/mute/quiet-hours evaluation (excluding actor). | `Normal` (`DefaultPriority: "Normal"`, sort `15`) | `true` (`DefaultNeedsAction: true`) | In-App only (`DefaultInApp: 1`, `DefaultEmail: 0`, `DefaultSMS: 0`; email opt-in uses `Collaboration Instant Alert - Email`) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `packages/Core/src/notifications.ts`, `packages/EngineBase/src/notifications.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Approval** | A space approval request or Team-to-Shared draft promotion requires a decision (`buildSpaceDraftApprovalNotificationEvent` / NT-1 `EventType: 'Approval'`). | Team-band verified approvers passing `evaluateDraftApprovalTaskVisibility()` (Shared-band participants are strictly denied for `Team` drafts). | `High` (`DefaultPriority: "High"`, sort `10`) | `true` (`DefaultNeedsAction: true`) | In-App, Email (`DefaultInApp: 1`, `DefaultEmail: 1`, `DefaultSMS: 0`; email template `Collaboration Instant Alert - Email`) | `TaskApprovalNotificationCard` | `metadata/user-notification-types/.user-notification-types.json`, `packages/CoreEntitiesServer/src/approval-promotion.ts`, `packages/Core/src/space-approval-detail-plugin.ts`, `packages/Core/src/notifications.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Digest** | NT-2 scheduled daily digest (`Collaboration: Daily Space Digest`, cron `0 0 8 * * *` UTC, shipped `Disabled`) or `Collaboration.RunScopedSpaceDigests` (`Cadence: 'Daily'`). | Active members whose digest cadence includes `Daily`, with at least 1 assembly-time reach- and target-verified `SpaceNoticeEvent` since their monotonic checkpoint. | `Low` (`DefaultPriority: "Low"`, sort `40`) | `false` (`DefaultNeedsAction: false`) | In-App, Email (`DefaultInApp: 1`, `DefaultEmail: 1`, `DefaultSMS: 0`; email template `Collaboration Daily Digest - Email`) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `metadata/scheduled-jobs/.collaboration-digest-jobs.json`, `packages/EngineBase/src/space-digests.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Collaboration: Weekly Digest** | NT-2 scheduled weekly digest (`Collaboration: Weekly Space Digest`, cron `0 0 8 * * 1` UTC, shipped `Disabled`) or `Collaboration.RunScopedSpaceDigests` (`Cadence: 'Weekly'`). | Active members whose digest cadence includes `Weekly`, with at least 1 assembly-time reach- and target-verified `SpaceNoticeEvent` since their monotonic checkpoint. | `Low` (`DefaultPriority: "Low"`, sort `45`) | `false` (`DefaultNeedsAction: false`) | In-App, Email (`DefaultInApp: 1`, `DefaultEmail: 1`, `DefaultSMS: 0`; email template `Collaboration Weekly Digest - Email`) | Standard (none) | `metadata/user-notification-types/.user-notification-types.json`, `metadata/scheduled-jobs/.collaboration-digest-jobs.json`, `packages/EngineBase/src/space-digests.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |

### Metadata Details (`AutoExpireDays`, Icons, Templates)

- **`AutoExpireDays`**: `30` days for `Collaboration Share`, `Collaboration: Space Status Changed`, `Collaboration: Space Invite`, `Collaboration: Mention`, `Collaboration: Task`, `Collaboration: Approval`, and `Collaboration: Weekly Digest`; `14` days for `Collaboration: Reply` and `Collaboration: Digest`.
- **Direct emitter channel note**: Direct in-app emitters (`deliverShare` in `library-events.ts`, `notifySpaceStatusChange` in `space-status-notices.ts`, and `trySendInAppInviteNotification` in `mint-space-link.ts`) pass `forceDeliveryChannels: { inApp: true, email: false, sms: false }` so in-app Unified Inbox records are created without double-sending emails when external/direct email delivery runs separately; NT-1 `MJCommsV2NotificationTransport` passes both `forceDeliveryChannels` and `allowedDeliveryChannels` computed from the user's evaluated preferences.
- **Email templates (`metadata/templates/`)**:
  - `Collaboration Instant Alert - Email` (`.collaboration-instant-alert-email-template.json`) — shared by `Collaboration Share`, `Space Status Changed`, `Mention`, `Reply`, `Task`, and `Approval`.
  - `Collaboration Space Invite - Email` (`.collaboration-space-invite-email-template.json`) — used by `Collaboration: Space Invite`.
  - `Collaboration Daily Digest - Email` (`.collaboration-daily-digest-email-template.json`) — used by `Collaboration: Digest`.
  - `Collaboration Weekly Digest - Email` (`.collaboration-weekly-digest-email-template.json`) — used by `Collaboration: Weekly Digest`.

---

## 3. App-Specific Deep Dives

### 3.1 Space-Task Deduplication with `bizapps-tasks` & Edge 10 Enrichment

Because Collaboration files Space work items and draft promotion approvals as real `MJ_BizApps_Tasks: Tasks` records (linked via `TaskLink` to `MJ_BizApps_Collaboration: Spaces` and/or `MJ_BizApps_Collaboration: Space Items`), assigning a Space task would otherwise fire **both** `bizapps-tasks` (`Task Assignment` / `Task Approval Requested`) and Collaboration (`Collaboration: Task` / `Collaboration: Approval`) — and a generic `bizapps-tasks` emitter does not enforce Collaboration's `Team`-band draft privacy rules.

**Exact dual-layer suppression contract:**

1. **Pure L0 predicate (`packages/Core/src/space-approval-detail-plugin.ts`)**:
   - Constants:
     - `SUPPRESS_TASKS_DUPLICATE_KEY = 'collaboration.space-tasks'`
     - `COLLABORATION_OWNED_TASK_LINK_ENTITIES = ['MJ_BizApps_Collaboration: Spaces', 'MJ_BizApps_Collaboration: Space Items']`
   - `isCollaborationOwnedSpaceTask(context)` / `shouldSuppressTasksDuplicateNotification(context)` returns `true` whenever `context.SpaceID` is a non-empty string OR any entry in `context.Links` targets `'MJ_BizApps_Collaboration: Spaces'` or `'MJ_BizApps_Collaboration: Space Items'` (case-insensitive, checking both `EntityName` and `Entity`).
2. **Runtime registration (`packages/CoreEntitiesServer/src/comms-v2-notifications.ts`)**:
   - `EnsureCollaborationTasksDuplicateSuppressorRegistered()` registers `shouldSuppressTasksDuplicateNotification` under `SUPPRESS_TASKS_DUPLICATE_KEY` in `MJGlobal.Instance.GetGlobalObjectStore()['___BizAppsTasks___NotificationSuppressors']` (`BIZAPPS_TASKS_SUPPRESSOR_STORE_KEY`).
   - `bizapps-tasks`'s `TaskNotificationHandler` checks both its built-in Collaboration entity set and that global suppressor map before emitting `Task Assignment` or `Task Approval Requested`, guaranteeing zero duplicate notifications regardless of package load order.

**MJ Edge 10 Enrichment (`resolveEdge10NotificationAttributes`):**

In `packages/CoreEntitiesServer/src/comms-v2-notifications.ts`, `MJCommsV2NotificationTransport` enriches every `NotificationEngine.SendNotification` call using `ExtendedSendNotificationParams` (forward-compatible across `6.3.0-edge.4` and `6.3.0-edge.10+`):

- `priority`: `'High'` for `Mention` and `Approval`; `'Normal'` for `Task`, `Share`, `StatusChanged`, `Reply`, and `Collaboration: Space Invite`; `'Low'` for `Digest` (Daily & Weekly).
- `needsAction`: `true` for `Mention`, `Approval`, `Task`, and `Collaboration: Space Invite`; `false` for `Share`, `StatusChanged`, `Reply`, and `Digest`.
- `sourceApplicationId`: `COLLABORATION_APP_ID` (enables Unified Inbox `?app=Collaboration` filtering).
- `resourceEntityName`: `Payload.ResourceConfiguration?.resourceEntityName` or default `'MJ_BizApps_Collaboration: Spaces'`.

Direct emitters (`library-events.ts`, `space-status-notices.ts`, `mint-space-link.ts`) also stamp the same `ExtendedSendNotificationParams` fields (`priority`, `needsAction`, `sourceApplicationId`, `resourceEntityName`).

### 3.2 `CollaborationSpaceApprovalDetailPlugin` (Plugging into `TaskApprovalNotificationCard`)

`Collaboration: Approval` declares `"CardDriverClass": "TaskApprovalNotificationCard"`, reusing `bizapps-tasks`'s unified interactive approval card in Unified Inbox while injecting rich Collaboration context via **`CollaborationSpaceApprovalDetailPlugin`** (`packages/Core/src/space-approval-detail-plugin.ts`).

- **Zero hard dependency on `@mj-biz-apps/tasks-core`**: Defines `BaseTaskApprovalDetailPluginAnchor` stamped with `StampClassName(BaseTaskApprovalDetailPluginAnchor, 'BaseTaskApprovalDetailPlugin')` (`TASK_APPROVAL_DETAIL_PLUGIN_BASE_CLASS`). `RegisterCollaborationSpaceApprovalDetailPlugin()` registers `CollaborationSpaceApprovalDetailPlugin` in `MJGlobal.Instance.ClassFactory` under both:
  - `COLLABORATION_SPACES_ENTITY_NAME` (`'MJ_BizApps_Collaboration: Spaces'`)
  - `COLLABORATION_SPACE_ITEMS_ENTITY_NAME` (`'MJ_BizApps_Collaboration: Space Items'`)
- **Auto-registration**: Called at module evaluation of `space-approval-detail-plugin.ts` and explicitly inside `EnsureCollaborationCommsV2TransportRegistered()` on server startup. *(Client hosts that tree-shake unused exports should ensure `RegisterCollaborationSpaceApprovalDetailPlugin()` is invoked if `@mj-biz-apps/collaboration-core` is bundled alongside `@mj-biz-apps/tasks-ng`.)*
- **Card enrichment (`BuildSummary(context)`)**:
  - **Privacy Band Badge**: `Team Band · Private` (`warning`, `fa-solid fa-lock`) vs. `Shared Band` (`info`, `fa-solid fa-users`), plus `Draft Promotion` badge when a Team-band draft item/artifact is linked.
  - **Metrics & Metadata**: Space name, Privacy Band (`Team (Private)` vs `Shared`), Draft/Item title, Requested By, and Priority.
  - **Custom Decision Button Labels**: `Approve & Promote` / `Keep in Team` for Team-band draft promotions; `Approve` / `Reject` for standard Shared-band space approvals.
  - **Navigation**: `PrimaryNavigateIntent` targets `{ Kind: 'record', EntityName: 'MJ_BizApps_Collaboration: Spaces', RecordID: spaceId, AppName: 'Collaboration' }` (stripping any `ID|` prefix).
- **CA-3 Team-Band Privacy Gate (`packages/CoreEntitiesServer/src/approval-promotion.ts`)**:
  - `buildSpaceDraftApprovalResourceConfiguration(...)` builds the `TaskApprovalNotificationCard`-ready `ResourceConfiguration` (`type: 'task-approval'`, `taskId`, `linkedEntityName`, `linkedRecordId`, `domainPayload: { band, spaceId, spaceName, draftSpaceItemId, draftArtifactId, draftTitle, promotionSummary }`).
  - `buildSpaceDraftApprovalNotificationEvent(...)` calls `evaluateDraftApprovalTaskVisibility()` before constructing the event, returning `{ ok: false, code: 'PRIVACY_DENIED' }` if the recipient cannot see `Team`-band drafts so unapproved draft titles and payloads never leak to `Shared`-band participants.

### 3.3 Bell Retirement → MJ Unified Inbox Redirect Shim

Collaboration's legacy per-app notifications bell popover has been retired in favor of MJ Explorer's global **Unified Inbox**:

- File: `packages/AngularWidgets/src/lib/notifications-bell-popover.component.ts`
- Component: `CollabNotificationsBellPopoverComponent` (selector `mjc-notifications-bell-popover`, marked `@deprecated`).
- **Redirect Constants**:
  - `COLLABORATION_UNIFIED_INBOX_URL = '/app/inbox?view=notifications&app=Collaboration'`
  - `COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS = { view: 'notifications', app: 'Collaboration' }`
- **Behavior**:
  - Renders **only** the compact bell icon button (`data-testid="bell-trigger"`, `data-unified-inbox-url="/app/inbox?view=notifications&app=Collaboration"`) and optional unread dot (`data-testid="bell-unread-dot"` when `GlobalNotify && UnreadCount > 0 && !AllMarkedRead`).
  - Renders **no embedded popover dropdown** (`[data-testid="bell-popover"]` and `[data-testid="bell-item-list"]` are removed from the template, even if legacy callers set `IsOpen = true`).
  - With `RedirectToUnifiedInbox = true` (default), clicking the bell keeps `IsOpen = false` and emits both `OpenUnifiedInbox` (`{ url, view: 'notifications', app: 'Collaboration' }`) and `OpenAllNeeds` for backwards compatibility with existing shell listeners.

---

## 4. Deduplication Rules & Internal vs. External Boundary

### Deduplication & Suppression Rules

| Rule / Layer | Scope | Behavior | Code Location |
| --- | --- | --- | --- |
| **Cross-app Space-task suppression** | `bizapps-tasks` vs. Collaboration | Tasks linked to `MJ_BizApps_Collaboration: Spaces` or `MJ_BizApps_Collaboration: Space Items` suppress `bizapps-tasks` assignment/approval notifications via `SUPPRESS_TASKS_DUPLICATE_KEY` (`'collaboration.space-tasks'`). | `packages/Core/src/space-approval-detail-plugin.ts`, `packages/CoreEntitiesServer/src/comms-v2-notifications.ts` |
| **Actor self-exclusion** | All instant notifications | `evaluateNotificationPreferencesForRecipient` (unless `IncludeActor: true`), `recordShare`, and `notifySpaceStatusChange` exclude the acting user (`ExcludedActor`). | `packages/Core/src/notifications.ts`, `library-events.ts`, `space-status-notices.ts` |
| **Reach & Band isolation** | All instant & digest notifications | Recipients without active reach or attempting to receive `Team`-band notices without `CanSeeTeamBand` are suppressed (`NoSpaceReach`). NT-2 digests re-verify live reach and target existence (`Space Items`, `Space Chats`, `Space Notes`) at assembly time (fail-closed). | `packages/Core/src/notifications.ts`, `packages/EngineBase/src/space-digests.ts` |
| **Preference, Mute & Quiet Hours gates** | NT-1 & NT-2 routing | Evaluates `MasterDisabled`, `SpaceMuted` (including ancestor space mutes unless explicitly unmuted via `SpaceOverrides`), `ItemMuted` (`MutedItemKeys`), `EventTypeUnsubscribed` (`EventSubscriptions` + `notifyScope` + `optedInTaskIds`), `ChannelOptedOut`, `MissingContactAddress`, and timezone-aware `QuietHoursActive` (default suppresses `Email`, `SMS`, `Chat`) before dispatch. | `packages/Core/src/notifications.ts` |
| **Digest checkpoint monotonicity & empty suppression** | NT-2 Daily & Weekly Digests | Composite keyset pagination `(EventTimestamp ASC, ID ASC)` tracks `SpaceDigestCheckpoint` (`LastDeliveredTimestamp`, `LastDeliveredRecordID`) per `(UserID, SpaceID, Cadence)` so events are never redelivered across runs; zero-item digests are suppressed (`EmptySuppressedCount`). | `packages/EngineBase/src/space-digests.ts` |

### Internal (`NotificationEngine`) vs. External (`CommunicationEngine`) Boundary

Collaboration enforces a crisp boundary between MJ's internal notification bus and direct external messaging:

1. **Internal MJ Users (`NotificationEngine`)**:
   - All 9 notification types deliver in-app Unified Inbox rows and preference-gated templated emails through `NotificationEngine` (`MJCommsV2NotificationTransport`, `library-events.ts`, `space-status-notices.ts`, and `trySendInAppInviteNotification` in `mint-space-link.ts`).
2. **External / Direct Channels (`CommunicationEngine`)**:
   - **External Space Invitations (`packages/Server/src/mint-space-link.ts`)**: `sendInviteEmailViaEngine` calls `CommunicationEngine.Instance.SendSingleMessage` to deliver magic-link redemption emails and external IdP onboarding emails, because newly invited external participants may not yet have signed into MJ Explorer or configured notification preferences. For external IdP invites (`host.enabled === false && host.idpInvites === true`), `trySendInAppInviteNotification` also records the typed `Collaboration: Space Invite` notification in Unified Inbox via `NotificationEngine`.
   - **Optional Direct Chat Channel (`packages/Server/src/comms-v2-bridge.ts`)**: `dispatchDirectCommsV2Message` calls `CommunicationEngine.Instance.SendSingleMessage` only when NT-1 preference evaluation explicitly permits `Payload.Channels.Chat` and the recipient has a `RecipientChatHandle` (never bypassing reach, band, mute, or quiet-hours checks).

---

## 5. Testing & Verification in MJ Explorer

### 5.1 Sync & Verify Notification Metadata

```bash
# Push Collaboration email templates, notification types, and digest scheduled jobs
mj sync push --dir=metadata --include=templates,user-notification-types,scheduled-jobs
```

> **Metadata sync note**: `metadata/user-notification-types/.mj-sync.json` currently has a legacy pull filter (`Name='Collaboration Share'`). `mj sync push` pushes all 9 records from `metadata/user-notification-types/.user-notification-types.json`, while `mj sync pull` only pulls `Collaboration Share` unless the pull filter is expanded.

In MJ Explorer, verify in **Admin → User Notification Types**:
- All 9 Collaboration types exist with `WrapInBrandKit = true` and their linked `EmailTemplateID`.
- `Collaboration Share` has `CardDriverClass = 'ShareNotificationCard'`.
- `Collaboration: Approval` has `CardDriverClass = 'TaskApprovalNotificationCard'`.
- In **Admin → Scheduled Jobs**, confirm `Collaboration: Daily Space Digest` (`0 0 8 * * *` UTC) and `Collaboration: Weekly Space Digest` (`0 0 8 * * 1` UTC) are present and **Disabled** by default until explicitly enabled.

### 5.2 Verify in Unified Inbox UI

1. **Bell Redirect**: Click the legacy `<mjc-notifications-bell-popover>` trigger (if mounted in any portal/widget) and verify no dropdown popover opens and navigation redirects directly to `/app/inbox?view=notifications&app=Collaboration`.
2. **Space Approval Card (`CollaborationSpaceApprovalDetailPlugin`)**:
   - Create a `Team`-band draft approval task (`createSpaceDraftApprovalTask`) and route a `Collaboration: Approval` notification to a Team-band approver.
   - Open `/app/inbox?view=notifications&app=Collaboration` as the approver and confirm `TaskApprovalNotificationCard` renders **Team Band · Private**, **Draft Promotion**, the Space name metric, and **Approve & Promote** / **Keep in Team** buttons.
   - Verify no duplicate `Task Approval Requested` card was emitted by `bizapps-tasks`, and confirm a `Shared`-band participant cannot see the notification or draft.
3. **Share, Status Change, Mention & Digest**:
   - Promote/share a file (`Collaboration Share`), change a space status with `NotifyMembersOnEnter` enabled (`Collaboration: Space Status Changed`), route a mention (`Collaboration: Mention`), and run `Collaboration.PreviewScopedSpaceDigest` / `Collaboration.RunScopedSpaceDigests` (`Collaboration: Digest` / `Collaboration: Weekly Digest`). Confirm each appears in Unified Inbox under the expected **Needs you** vs. **FYI** bucket.

### 5.3 Local Unit Test Commands

Run the notification, approval plugin, digest, and bell-shim unit tests from the repository root:

```bash
# Pure L0 notification rules, Space Approval detail plugin & dedup helpers, and digest assembly
node --experimental-strip-types --test \
  packages/Core/src/notifications.test.ts \
  packages/Core/src/space-approval-detail-plugin.test.ts \
  packages/Core/src/space-digests.test.ts \
  packages/Core/src/approval-promotion.test.ts

# EngineBase NT-1 routing & NT-2 keyset digest operations
pnpm --filter @mj-biz-apps/collaboration-engine-base test

# CoreEntitiesServer Comms v2 transport, Edge 10 enrichment, approval promotion & IdP invite flow
pnpm --filter @mj-biz-apps/collaboration-core-entities-server run build && \
pnpm --filter @mj-biz-apps/collaboration-core-entities-server exec tsc -p tsconfig.test.json && \
node --test \
  packages/CoreEntitiesServer/src/__tests__/comms-v2-notifications.spec.ts \
  packages/CoreEntitiesServer/src/__tests__/approval-promotion-workflow.spec.ts \
  packages/CoreEntitiesServer/src/__tests__/space-digests-server.spec.ts \
  packages/CoreEntitiesServer/src/idp-invite-flow.test.ts

# AngularWidgets retired bell redirect shim & Angular shell integration tests
pnpm --filter @mj-biz-apps/collaboration-ng-widgets test
pnpm --filter @mj-biz-apps/collaboration-ng test
```
