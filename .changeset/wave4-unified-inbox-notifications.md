---
"@mj-biz-apps/collaboration-core": minor
"@mj-biz-apps/collaboration-core-entities-server": minor
"@mj-biz-apps/collaboration-ng-widgets": minor
---

Wave 4A Notifications in the Unified Inbox:
- Upgrade all 9 `MJ: User Notification Types` metadata entries with Unified Inbox icons, colors, priorities, needs-action flags, card drivers (`ShareNotificationCard`, `TaskApprovalNotificationCard`), brand kit wrapping, and auto-expire windows.
- Retire the embedded `mjc-notifications-bell-popover` dropdown in `CollabNotificationsBellPopoverComponent` (marked `@deprecated`) into a backwards-compatible Unified Inbox redirect shim emitting `OpenUnifiedInbox` (`?view=notifications&app=Collaboration`) and `OpenAllNeeds`, exporting `COLLABORATION_UNIFIED_INBOX_URL` and `COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS`.
- Enrich `MJCommsV2NotificationTransport`, `library-events.ts`, `space-status-notices.ts`, and `mint-space-link.ts` with forward-compatible Edge 10 `ExtendedSendNotificationParams` fields (`priority`, `needsAction`, `sourceApplicationId`, `resourceEntityName`), populate `TaskApprovalNotificationCard` `ResourceConfiguration` in `approval-promotion.ts` while preserving Team-band privacy, register `CollaborationSpaceApprovalDetailPlugin` (`BaseTaskApprovalDetailPlugin`) in `MJGlobal.Instance.ClassFactory`, and export `SUPPRESS_TASKS_DUPLICATE_KEY` dedup helpers to prevent double-notifying with `bizapps-tasks`.
