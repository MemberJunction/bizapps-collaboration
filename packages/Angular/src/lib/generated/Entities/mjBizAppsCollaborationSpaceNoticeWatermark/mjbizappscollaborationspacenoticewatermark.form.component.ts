import { Component } from '@angular/core';
import { mjBizAppsCollaborationSpaceNoticeWatermarkEntity } from '@mj-biz-apps/collaboration-entities';
import { RegisterClass } from '@memberjunction/global';
import { BaseFormComponent } from '@memberjunction/ng-base-forms';

@RegisterClass(BaseFormComponent, 'MJ_BizApps_Collaboration: Space Notice Watermarks') // Tell MemberJunction about this class
@Component({
    standalone: false,
    selector: 'gen-mjbizappscollaborationspacenoticewatermark-form',
    templateUrl: './mjbizappscollaborationspacenoticewatermark.form.component.html'
})
export class mjBizAppsCollaborationSpaceNoticeWatermarkFormComponent extends BaseFormComponent {
    public record!: mjBizAppsCollaborationSpaceNoticeWatermarkEntity;

    override async ngOnInit() {
        await super.ngOnInit();
        this.initSections([
            { sectionKey: 'spaceAndUser', sectionName: 'Space and User', isExpanded: true },
            { sectionKey: 'watermarkDetails', sectionName: 'Watermark Details', isExpanded: true },
            { sectionKey: 'systemMetadata', sectionName: 'System Metadata', isExpanded: false }
        ]);
    }
}

