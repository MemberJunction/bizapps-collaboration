import { Component } from '@angular/core';
import { mjBizAppsCollaborationSpaceEntity } from '@mj-biz-apps/collaboration-entities';
import { RegisterClass } from '@memberjunction/global';
import { BaseFormComponent } from '@memberjunction/ng-base-forms';
import {  } from "@memberjunction/ng-entity-viewer"

@RegisterClass(BaseFormComponent, 'MJ_BizApps_Collaboration: Spaces') // Tell MemberJunction about this class
@Component({
    standalone: false,
    selector: 'gen-mjbizappscollaborationspace-form',
    templateUrl: './mjbizappscollaborationspace.form.component.html'
})
export class mjBizAppsCollaborationSpaceFormComponent extends BaseFormComponent {
    public record!: mjBizAppsCollaborationSpaceEntity;

    override async ngOnInit() {
        await super.ngOnInit();
        this.initSections([
            { sectionKey: 'details', sectionName: 'Details', isExpanded: true },
            { sectionKey: 'mJBizAppsCollaborationSpaceItems', sectionName: 'Space Items', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaces', sectionName: 'Spaces', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceMembers', sectionName: 'Space Members', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationItemUses', sectionName: 'Item Uses', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationShareNotices', sectionName: 'Share Notices', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceAnchors', sectionName: 'Space Anchors', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceChats', sectionName: 'Space Chats', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceMemberPins', sectionName: 'Space Member Pins', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceNotes', sectionName: 'Space Notes', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceGrants', sectionName: 'Space Grants', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceAgentSourceReceipts', sectionName: 'Space Agent Source Receipts', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceNoticeEvents', sectionName: 'Space Notice Events', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceNoticeWatermarks', sectionName: 'Space Notice Watermarks', isExpanded: false },
            { sectionKey: 'mJBizAppsCollaborationSpaceDigestCheckpoints', sectionName: 'Space Digest Checkpoints', isExpanded: false }
        ]);
    }
}

