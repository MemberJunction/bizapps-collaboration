import { LoadCollaborationPermissionProvider, LoadSpaceSubtypeResolver } from '@mj-biz-apps/collaboration-entities';
import { CollaborationSectionResource } from './lib/collaboration-section.component.js';
import { CollaborationNoAccessComponent } from './lib/no-access.component.js';
import { SpaceAgentSourceReceiptFormComponent } from './lib/forms/space-agent-source-receipt-form.component.js';

export { SpaceDetailsViewComponent } from './lib/space-details-view.component.js';
export { CollabContributedTabHostDirective } from './lib/contributed-tab-host.directive.js';
export { CollaborationSectionResource, CollaborationNoAccessComponent };
// The generated forms: exported so Explorer's class-registration manifest keeps them, and their @RegisterClass runs (as common-ng does)
export { GeneratedFormsModule } from './lib/generated/generated-forms.module';
export { mjBizAppsCollaborationSpaceAgentSourceReceiptFormComponent } from './lib/generated/Entities/mjBizAppsCollaborationSpaceAgentSourceReceipt/mjbizappscollaborationspaceagentsourcereceipt.form.component';
// The receipt form MemberJunction opens: the generated one, OnPush, outside generated code
export { SpaceAgentSourceReceiptFormComponent } from './lib/forms/space-agent-source-receipt-form.component.js';

/** Startup export for MJExplorer. Referencing the classes keeps them in the bundle. */
export function LoadBizAppsCollaborationClient(): void {
    LoadCollaborationPermissionProvider();
    LoadSpaceSubtypeResolver();
    void CollaborationSectionResource;
    void CollaborationNoAccessComponent;
    void SpaceAgentSourceReceiptFormComponent;
}
