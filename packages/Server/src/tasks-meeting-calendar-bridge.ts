import { EnsureCollaborationMeetingCalendarBridgeRegistered } from '@mj-biz-apps/collaboration-core-entities-server';
import type { TasksMeetingCalendarSyncDelegate } from '@mj-biz-apps/collaboration-engine-base';

/**
 * Installs the canonical BizApps Tasks `MeetingCalendarSyncService` join-link
 * bridge during server bootstrap (`LoadBizAppsCollaborationServer`) while keeping
 * any explicit host override registered via `RegisterCollaborationCalendarProvisioner(...)`
 * at highest precedence.
 */
export function InstallCollaborationMeetingCalendarBridge(
    delegate?: TasksMeetingCalendarSyncDelegate,
): void {
    EnsureCollaborationMeetingCalendarBridgeRegistered(delegate);
}
