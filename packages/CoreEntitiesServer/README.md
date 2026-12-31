# @mj-biz-apps/collaboration-core-entities-server

The write gates and the server operations. Everything here runs only on the server.

- **Layer:** `runtime`.
- **In `mj-app.json`:** server, `library`. `@mj-biz-apps/collaboration-server` loads it.
- **Depends on:** `collaboration-core`, `collaboration-engine-base` and `collaboration-entities`. Peers: `@memberjunction/core`, `core-entities`, `global`, `notifications`, `storage`, `ai-agents`, `ai-core-plus` and `conversations-runtime`, and bizapps-tasks' `tasks-entities` and `tasks-entities-server`.

Reads are decided by row-level security in SQL. This package decides writes: each gate is a subclass of a generated entity class, and each check runs in `ValidateAsync`, so `Save()` returns false with the gate's message. The checks run for saves from GraphQL, MCP and server code alike.

## The gates on Collaboration's entities

Each is registered with `@RegisterClass(BaseEntity, '<entity name>')` and sets `DefaultSkipAsyncValidation` to false.

| Class | Entity | What it checks |
|---|---|---|
| `SpaceTypeEntityServer` | Space Types | *Configure Space Types* on create, update and delete; a valid `Configuration`; and a `SpaceExtensionEntity` that is an IsA child of Spaces, read by no role that can't read Spaces, and under the same row filter Spaces gives that role (`refuseSubtypeEntity`, `subtype-rules.ts`). |
| `SpaceEntityServer` | Spaces | Who may create a root or a child, edit or move a space (`authorizeSpaceWrite`), and no cycles. Settings need *Configure Spaces* and an owner seat. Closing and reopening need *Close and Reopen Spaces* and an owner seat; a close stamps the access after it and archives the space's conversations, and a reopen restores them. Only someone with *Administer Spaces* (UI, Developer and Integration by default) may create a root or move a space to the top level, change `AllowParentAssignees` or `AgentRetrieval`, or backdate a close; a new space takes both settings from its type. A type that names a subtype and its subtype go together: a space of that type is created as that subtype, a subtype isn't saved under a type that doesn't name it, and a change of type keeps the subtype (`refuseSubtypePairing`). MJ validates a subtype's space only when the space itself changed, so a save that changes only the subtype's own columns is checked here: it needs a signed-in user, *Configure Spaces* and an owner seat, and the type's driver is asked and then told of it as an `Update` (`ValidateSpaceChange`, then `OnSpaceChanged`, the space's own driver only), with the subtype, the columns' old values, and the new ones on the space's `LeafEntity`. The subtype is in reach whichever side the save started from, loaded through the space or built on its own from a client and linked back to the space it made; if a space saved for its subtype can't see that subtype, it refuses the save rather than let a change through that nobody judged. A save that changes nothing asks and tells nobody. A space with its subtype attached is deleted through the subtype by MJ itself, in one transaction; the driver is asked once, when the delete reaches the space's row. |
| `SpaceMemberEntityServer` | Space Members | The invitation ceiling (`refuseInvite`), the member cap, the last active owner, a member removing their own seat, an owner's approval under `InviteApproval = Approve`, and the seat's band from its role. A seat can't move to another space or person. |
| `SpaceItemEntityServer` | Space Items | The item rules and promotion stamp (`authorizeItemWrite`). A file item can only come from the upload. The signer must be able to read the record an item points at, and a subtask can't be filed at a space's root. `RecordID` is stored in MJ's canonical form. After a save that makes an item Shared, it writes the promotion's item use and the share notices. Its delete removes the item's uses and notices in the same transaction, then the stored file. |
| `ItemUseEntityServer` | Item Uses | A use is new, recorded as the caller, for an item in the space, on a band the caller can see (`authorizeUseWrite`). |
| `ShareNoticeEntityServer` | Share Notices | A notice is new, for an item in the space, to someone `shareRecipients` would tell (`authorizeNoticeWrite`). |

## The gates on bizapps-tasks' entities

The stamping and the root-task rule apply only when the caller holds `Space Participant`. The parent check and the assignment seat check apply to everyone.

| Class | Entity, priority | What it checks |
|---|---|---|
| `CollaborationTaskEntityServer` | Tasks, 100 | Extends bizapps-tasks' `TaskEntityServer`. A participant can't create a root task directly (a root is filed from the space), and their new task is stamped with their Person. When a saved task's parent changes, the task stays in its space, and a band change needs promote rights. |
| `TaskCommentEntityServer` | Task Comments, 2 | Stamps the author's Person on create. Only the author changes a comment. |
| `TaskDecisionEntityServer` | Task Decisions, 2 | Stamps the decider's Person on create. |
| `TaskAssignmentEntityServer` | Task Assignments, 2 | Stamps who assigned it on create. For a filed task, the assignee must hold a seat that reaches its space (`authorizeTaskAssignment`). |

Each gate also asks the space type's server driver (`BaseSpaceTypeServerDriver`, found through `ServerDriverRegistry`) before a save, tells it after, and notifies the lifecycle subscribers. A type that names a driver nobody registered refuses every write to its spaces. The drivers' message hooks, `ValidateMessage` and `OnMessagePosted`, gate the server `postSpaceMessage` path only; gating direct entity saves to `MJ: Conversation Details` waits for MemberJunction's `ConversationDetailEntityServer` (A19 / D44).

A class registered later with a higher priority, or with no priority, would win the same key. `reportCollaborationClasses` logs which class holds each key at startup, and logs an error on the first save if Collaboration's class lost it.

## The operations

The GraphQL resolvers in `@mj-biz-apps/collaboration-server` call these:

- **`createSpace`** (`create-space.ts`): makes a top-level space of a type, through its subtype when the type names one, and seats the caller as its active owner on the Team band, in one transaction on the request's provider (MJ's `DatabaseProviderBase`), rolled back whole when the space or the seat is refused. It accepts a value only for a column the subtype adds (`ownDetailFields`), and turns a date's text into a date. The space's own rules apply, as the caller's save.
- **`createSpaceDoc`, `promoteSpaceNoteToDoc` (`turnSpaceNoteIntoDocument`), `getSpaceDoc`, `listSpaceDocs`, `updateSpaceDoc`, `promoteSpaceDocToShared`, and `CollaborationSpaceItemArtifactPermissionDelegate`** (`space-docs.ts`): native editable MJ Docs (`MJ: Artifacts` of type `Markdown Document` + `MJ: Artifact Versions` with `ContentMode: 'Text'` + `SpaceItem`) with `DelegateEntityID` / `DelegateRecordID` bound to `'MJ_BizApps_Collaboration: Space Items'` so MJ's `ArtifactPermissionEngine` enforces Team vs. Shared band isolation fail-closed. `promoteSpaceNoteToDoc` promotes a `SpaceNote` (loaded by `noteId` or supplied inline) into a native editable Markdown Document without calling `upload-space-file.ts`, inheriting `SpaceID`, `Band` (`Team`/`Shared`, with `Private` notes locked to `Team` and author-only/admin), and `Visibility`, normalizing empty/untitled/whitespace notes deterministically, caching `Markdown Document` type lookups per provider via `SpaceDocMetadataCache` (`BaseSingleton`), batching reads via `RunViews` (`ResultType: 'simple'`), and running compensating deletes on any partial failure so zero orphan `MJ: Artifacts`, `MJ: Artifact Versions`, or `SpaceItem` rows remain.
- **`uploadSpaceFile`** (`upload-space-file.ts`): authorizes the caller first, stores the bytes as the system user in MJ Storage through `collaborationFileStore`, then saves the space item as the caller. Reserved for non-note binary/file attachments (never used for SpaceNote-to-Document promotion). If the item is refused, the stored object and its file row are removed. `decideUploadBand` picks the band the upload asks for.
- **`createSpaceTask`** (`create-space-task.ts`, `file-root-task.ts`): creates a root task of the `GENERAL` type and files it in a space as the caller's item. The task and its link are written as the system user. `removeUnfiledTask` cleans up when filing fails.
- **`postSpaceMessage`** (`post-space-message.ts`): posts the caller's message to one of the space's conversations as the system user, which owns them. The caller must be able to contribute, the space must be open, an Internal Only conversation needs Team, an Assistant conversation accepts only its `OwnerUserID`, the message must be 1 to 4,000 characters, and the space type's server driver must accept it via `ValidateMessage` (which gates the server `PostSpaceMessage` path only) before `OnMessagePosted` is notified. It runs no agent.
- **`createSpaceConversation`** (`create-space-conversation.ts`): starts a General, Topic or Internal Only conversation, under `Chats.WhoCanStart`, the seat's band and the type's driver, and syncs the seats' Edit grants.
- **`executeSpaceChatTurn`** (`execute-space-chat-turn.ts`): runs the space's agent on a saved message through MJ's `AgentRunner`, as the asking user, and writes the reply as the system user. The conversation's kind bounds what the reply may use. With `background`, it answers once the reply row is written In-Progress and runs the agent after that, telling an observer the run's progress, streamed text and end; the message's claim holds until the run ends. A turn that throws after its reply row is written still ends: the row is marked Error and the observer is told once that the turn failed, with the row's id, in the background and in the foreground.
- **`resolveSpaceChatHostRules`** (`resolve-space-chat-host-rules.ts`): the chat area's rules for a person in a space: allowed agents, reply mode, whom `@` offers, the history floor, and which conversations they may start.
- **`resolveCloseConsequence`** (`resolve-close-consequence.ts`): for someone who may close the space, what closing it would stamp, whose row it keeps, and whether they could reopen it (null when that couldn't be checked).
- **`resolveHomeCounts`** (`resolve-home-counts.ts`): Home's three counts for the signed-in person, across the spaces they reach, from the approved query *Collaboration Home Counts*. The query's one Query Permission is Integration's, since an MJ query isn't bound by row filters and takes whatever `UserID` it's given, so this runs it as the system user, with the person's own id.
- **`EnsureSpaceForRecord`** (`ensure-space-for-record.ts`): finds, or creates on the first call, the space of a given type anchored to another app's record.
- **`resolveSpaceAgentRetrieval`** (`space-agent-retrieval.ts`): lists what the agent may quote for a person asking from a space: the space's subtree, read as that person, then `agentMayQuote` on every candidate. It returns every decision and the spaces it searched.
- **`recordItemUse` and `recordShare`** (`library-events.ts`): write item uses, and one share notice per recipient with an in-app notification through `NotificationEngine`.
- **`RunScopedSpaceDigestsAction`** (`RunScopedSpaceDigestsAction.ts`): MJ Action (`Collaboration: Run Scoped Space Digests`) that invokes `CollaborationEngine.Instance.RunScopedSpaceDigests` with `Cadence` (`Daily`, `Weekly`, `Immediate`, or `Custom`), optional `SpaceID`, `DryRun`, and `ForceWindow`, returning `DeliveredCount`, `SkippedCount`, and `CheckpointsAdvancedCount`. Paired with disabled-by-default scheduled job metadata under `metadata/scheduled-jobs/`.
- **`BizAppsTasksMeetingCalendarSyncDelegate` & `EnsureCollaborationMeetingCalendarBridgeRegistered`** (`tasks-meeting-calendar-bridge.ts`): canonical server bridge for `Collaboration.ProvisionMeetingJoinLink` that delegates `MeetingID`-correlated join-link provisioning through `TasksMeetingCalendarJoinLinkProvisioner` to `@mj-biz-apps/tasks-entities-server`'s `MeetingCalendarSyncService.syncMeeting(...)` (serialized via `MeetingCalendarSyncService.enqueueSync`). Installs process-wide runtime guards on `MeetingCalendarSyncService.prototype` and `CalendarEventLinks.prototype` (affecting Tasks synchronization paths even when an explicit Collaboration provisioner override is registered) with live contract/wrapper health verification, queued authorization and provider-setting revalidation, complete-set credential uniqueness with `disableEnvironmentFallback: true` and acting-user `ownerUserId` validation, a bounded LRU + 24h-TTL process-local partial-sync guard keyed by exact `InstanceConnectionString`, exact cancelled-link account cleanup, pre-persistence URL sanitization, and preserved fail-closed Manual + `.ics` fallback and explicit `RegisterCollaborationCalendarProvisioner(...)` override precedence.

**Helpers:** `loadWriteContext` reads the rows a write needs (the target's ancestor chain, the caller's seats, the roles and the roster count) and refuses the write if a page comes back full. `requireSystemUser` and the functions in `uuid.ts` are shared by the rest.

**`CollaborationEngine`** (`CollaborationEngine.ts`) is the server's engine. It passes through to `CollaborationEngineBase` from `collaboration-engine-base` for the cached metadata and the rights, and adds the server's reads: a space's settings chain and the access a close stamps.

Each gate has a `Load…EntityServer()` function, so a bundler can't drop it. `LoadBizAppsCollaborationServer` calls them all but `LoadSpaceTypeEntityServer`; importing the package registers that gate anyway.

## Build and test

```bash
pnpm --filter @mj-biz-apps/collaboration-core-entities-server run build
```

The build is `tsc`, into `dist/`. The tests use `node:test`, in twenty-six files, among them the gates (`space-entity-server`, `space-member-entity-server`, `space-item-entity-server`), the subtype rules (`subtype`, `subtype-only-change`, `space-subtype-resolver`), `create-space`, Home's queries (`resolve-home-counts`, `resolve-home-lists`), the drivers (`server-driver-registry`, `delete-driver`, `reactions`), the chat (`execute-space-chat-turn`, `resolve-space-chat-host-rules`, `room-edit-grants`) and `resolve-close-consequence`. The root `pnpm test` builds the package, typechecks the test files with `tsconfig.test.json`, and runs them.

## Not done yet

- **Retrieval at scale.** `resolveSpaceAgentRetrieval` reads at most 2,000 spaces and 2,000 items, and refuses when a page comes back full rather than answer from part of it.
- **Bounding by participants.** The agent's search is bounded by the conversation's kind, not yet by the reach of everyone in it (the plan's D2).
