import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RegisterClass } from '@memberjunction/global';
import { BaseFormComponent, BaseFormsModule } from '@memberjunction/ng-base-forms';
import { EntityViewerModule } from '@memberjunction/ng-entity-viewer';
import { LinkDirectivesModule } from '@memberjunction/ng-link-directives';
import { mjBizAppsCollaborationSpaceAgentSourceReceiptFormComponent } from '../generated/Entities/mjBizAppsCollaborationSpaceAgentSourceReceipt/mjbizappscollaborationspaceagentsourcereceipt.form.component';

/**
 * The Space Agent Source Receipt form, OnPush. CodeGen writes the generated form with the default change detection, and a hand edit
 * there is erased by the next run, so this subclass carries the strategy instead: it draws the generated form's own template, and
 * registers for the entity after the generated class, so MemberJunction opens this one (a later registration with no priority
 * outranks the earlier one).
 */
@RegisterClass(BaseFormComponent, 'MJ_BizApps_Collaboration: Space Agent Source Receipts')
@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, BaseFormsModule, EntityViewerModule, LinkDirectivesModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'collab-space-agent-source-receipt-form',
    templateUrl: '../generated/Entities/mjBizAppsCollaborationSpaceAgentSourceReceipt/mjbizappscollaborationspaceagentsourcereceipt.form.component.html',
})
export class SpaceAgentSourceReceiptFormComponent extends mjBizAppsCollaborationSpaceAgentSourceReceiptFormComponent {}
