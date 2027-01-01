import { LoadCollaborationPermissionProvider, LoadSpaceSubtypeResolver } from '@mj-biz-apps/collaboration-entities';
import { CollaborationSectionResource } from './lib/collaboration-section.component.js';
import { CollaborationNoAccessComponent } from './lib/no-access.component.js';

export { SpaceDetailsViewComponent } from './lib/space-details-view.component.js';
export { CollabContributedTabHostDirective } from './lib/contributed-tab-host.directive.js';
export {
    CollabSpaceWorkWorkspaceComponent,
    type SpaceWorkBandFilter,
    type SpaceWorkBandMap,
    type SpaceWorkBandOption,
    type SpaceWorkQuickAddEvent,
} from './lib/space-work-workspace.component.js';
export { CollaborationSectionResource, CollaborationNoAccessComponent };
import { GeneratedFormsModule } from './lib/generated/generated-forms.module';
// The generated forms: exported so Explorer's class-registration manifest keeps them, and their @RegisterClass runs (as common-ng does)
export { GeneratedFormsModule };
export { mjBizAppsCollaborationSpaceAgentSourceReceiptFormComponent } from './lib/generated/Entities/mjBizAppsCollaborationSpaceAgentSourceReceipt/mjbizappscollaborationspaceagentsourcereceipt.form.component';
export { mjBizAppsCollaborationSpaceNoticeEventFormComponent } from './lib/generated/Entities/mjBizAppsCollaborationSpaceNoticeEvent/mjbizappscollaborationspacenoticeevent.form.component';
export { mjBizAppsCollaborationSpaceNoticeWatermarkFormComponent } from './lib/generated/Entities/mjBizAppsCollaborationSpaceNoticeWatermark/mjbizappscollaborationspacenoticewatermark.form.component';
export { mjBizAppsCollaborationSpaceDigestCheckpointFormComponent } from './lib/generated/Entities/mjBizAppsCollaborationSpaceDigestCheckpoint/mjbizappscollaborationspacedigestcheckpoint.form.component';

import {
    CollaborationMySpacesWidgetComponent,
    CollaborationNeedsYouWidgetComponent,
    CollaborationUpcomingMeetingsWidgetComponent,
    CollaborationSpaceActivityWidgetComponent,
    CollaborationSpaceItemsWidgetComponent,
    CollaborationPrioritiesOverviewWidgetComponent,
    CollaborationPendingApprovalsWidgetComponent,
    LoadCollaborationDashboardWidgets,
    LoadCollaborationMySpacesWidget,
    LoadCollaborationNeedsYouWidget,
    LoadCollaborationUpcomingMeetingsWidget,
    LoadCollaborationSpaceActivityWidget,
    LoadCollaborationSpaceItemsWidget,
    LoadCollaborationPrioritiesOverviewWidget,
    LoadCollaborationPendingApprovalsWidget,
} from './lib/widgets/index';
export {
    CollaborationMySpacesWidgetComponent,
    CollaborationNeedsYouWidgetComponent,
    CollaborationUpcomingMeetingsWidgetComponent,
    CollaborationSpaceActivityWidgetComponent,
    CollaborationSpaceItemsWidgetComponent,
    CollaborationPrioritiesOverviewWidgetComponent,
    CollaborationPendingApprovalsWidgetComponent,
    LoadCollaborationDashboardWidgets,
    LoadCollaborationMySpacesWidget,
    LoadCollaborationNeedsYouWidget,
    LoadCollaborationUpcomingMeetingsWidget,
    LoadCollaborationSpaceActivityWidget,
    LoadCollaborationSpaceItemsWidget,
    LoadCollaborationPrioritiesOverviewWidget,
    LoadCollaborationPendingApprovalsWidget,
};
export {
    COLLABORATION_MY_SPACES_WIDGET_CLASS,
    COLLABORATION_NEEDS_YOU_WIDGET_CLASS,
    COLLABORATION_UPCOMING_MEETINGS_WIDGET_CLASS,
    COLLABORATION_SPACE_ACTIVITY_WIDGET_CLASS,
    COLLABORATION_SPACE_ITEMS_WIDGET_CLASS,
    COLLABORATION_PRIORITIES_OVERVIEW_WIDGET_CLASS,
    COLLABORATION_PENDING_APPROVALS_WIDGET_CLASS,
} from './lib/widgets/index';

/** Startup export for MJExplorer. Referencing the classes keeps them in the bundle. */
export function LoadBizAppsCollaborationClient(): void {
    LoadCollaborationPermissionProvider();
    LoadSpaceSubtypeResolver();
    LoadCollaborationDashboardWidgets();
    void GeneratedFormsModule;
    void CollaborationSectionResource;
    void CollaborationNoAccessComponent;
}
