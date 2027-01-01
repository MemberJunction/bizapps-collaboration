export {
    COLLABORATION_APP_COLOR,
    COLLABORATION_APP_ICON,
    COLLABORATION_APP_ID,
    COLLABORATION_APP_NAME,
    COLLAB_WIDGET_BASE_CSS,
    eventKindIcon,
    eventKindNeedsVariant,
    formatConciseTimestamp,
    getSafeCurrentUserId,
    isValidUuid,
    parseGovernedApprovalPayload,
    parseTargetRecordId,
    priorityLevelTone,
    resolveBooleanSetting,
    resolveEntityNameById,
    resolveEnumSetting,
    resolvePositiveIntSetting,
} from './widget-helpers';

export {
    COLLABORATION_MY_SPACES_WIDGET_CLASS,
    CollaborationMySpacesWidgetComponent,
    LoadCollaborationMySpacesWidget,
    toSpaceHomeListRow,
} from './collaboration-my-spaces-widget.component';

export {
    COLLABORATION_NEEDS_YOU_WIDGET_CLASS,
    CollaborationNeedsYouWidgetComponent,
    LoadCollaborationNeedsYouWidget,
    rankCollaborationNeedsYou,
    type CollaborationNeedsYouEntry,
} from './collaboration-needs-you-widget.component';

export {
    COLLABORATION_UPCOMING_MEETINGS_WIDGET_CLASS,
    CollaborationUpcomingMeetingsWidgetComponent,
    LoadCollaborationUpcomingMeetingsWidget,
    filterAndMapUpcomingMeetings,
} from './collaboration-upcoming-meetings-widget.component';

export {
    COLLABORATION_SPACE_ACTIVITY_WIDGET_CLASS,
    CollaborationSpaceActivityWidgetComponent,
    LoadCollaborationSpaceActivityWidget,
    toSpaceActivityItem,
    type SpaceActivityDisplayItem,
    type SpaceActivityEventFilter,
} from './collaboration-space-activity-widget.component';

export {
    COLLABORATION_SPACE_ITEMS_WIDGET_CLASS,
    CollaborationSpaceItemsWidgetComponent,
    LoadCollaborationSpaceItemsWidget,
    mergeSpaceLibraryItems,
    type SpaceLibraryDisplayItem,
} from './collaboration-space-items-widget.component';

export {
    COLLABORATION_PRIORITIES_OVERVIEW_WIDGET_CLASS,
    CollaborationPrioritiesOverviewWidgetComponent,
    LoadCollaborationPrioritiesOverviewWidget,
    rankPrioritySpaces,
    type SpacePriorityDisplayItem,
} from './collaboration-priorities-overview-widget.component';

export {
    COLLABORATION_PENDING_APPROVALS_WIDGET_CLASS,
    CollaborationPendingApprovalsWidgetComponent,
    LoadCollaborationPendingApprovalsWidget,
    toPendingApprovalItem,
    type PendingApprovalDisplayItem,
} from './collaboration-pending-approvals-widget.component';

import { LoadCollaborationMySpacesWidget } from './collaboration-my-spaces-widget.component';
import { LoadCollaborationNeedsYouWidget } from './collaboration-needs-you-widget.component';
import { LoadCollaborationUpcomingMeetingsWidget } from './collaboration-upcoming-meetings-widget.component';
import { LoadCollaborationSpaceActivityWidget } from './collaboration-space-activity-widget.component';
import { LoadCollaborationSpaceItemsWidget } from './collaboration-space-items-widget.component';
import { LoadCollaborationPrioritiesOverviewWidget } from './collaboration-priorities-overview-widget.component';
import { LoadCollaborationPendingApprovalsWidget } from './collaboration-pending-approvals-widget.component';

/**
 * Tree-shaking retention helper that keeps all compiled Collaboration dashboard widgets
 * registered under `@RegisterClass(BaseDashboardPart, ...)` in production bundles.
 */
export function LoadCollaborationDashboardWidgets(): void {
    LoadCollaborationMySpacesWidget();
    LoadCollaborationNeedsYouWidget();
    LoadCollaborationUpcomingMeetingsWidget();
    LoadCollaborationSpaceActivityWidget();
    LoadCollaborationSpaceItemsWidget();
    LoadCollaborationPrioritiesOverviewWidget();
    LoadCollaborationPendingApprovalsWidget();
}
