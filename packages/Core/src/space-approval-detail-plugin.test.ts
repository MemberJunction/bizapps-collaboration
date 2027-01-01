import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GetClassName, MJGlobal, StampClassName } from '@memberjunction/global';
import {
    BaseTaskApprovalDetailPluginAnchor,
    COLLABORATION_OWNED_TASK_LINK_ENTITIES,
    COLLABORATION_SPACE_ITEMS_ENTITY_NAME,
    COLLABORATION_SPACES_ENTITY_NAME,
    CollaborationSpaceApprovalDetailPlugin,
    isCollaborationOwnedSpaceTask,
    RegisterCollaborationSpaceApprovalDetailPlugin,
    shouldSuppressTasksDuplicateNotification,
    SUPPRESS_TASKS_DUPLICATE_KEY,
    TASK_APPROVAL_DETAIL_PLUGIN_BASE_CLASS,
    type SpaceApprovalDetailContext,
} from './space-approval-detail-plugin.ts';

function buildContext(overrides?: Partial<SpaceApprovalDetailContext>): SpaceApprovalDetailContext {
    return {
        NotificationID: 'notif-001',
        TaskID: '11111111-1111-4111-8111-111111111111',
        TaskName: 'Approve & promote: Q4 Client Brief',
        TaskTypeID: '22222222-2222-4222-8222-222222222222',
        TaskTypeCode: 'APPROVAL_REQUEST',
        TaskTypeName: 'Approval Request',
        LinkedEntityID: null,
        LinkedEntityName: COLLABORATION_SPACES_ENTITY_NAME,
        LinkedRecordID: '33333333-3333-4333-8333-333333333333',
        LinkedRecordLabel: 'Northwind Engagement',
        Links: [
            {
                EntityName: COLLABORATION_SPACES_ENTITY_NAME,
                RecordID: '33333333-3333-4333-8333-333333333333',
                Label: 'Northwind Engagement',
            },
        ],
        Priority: 'High',
        DueAt: null,
        RequestedByName: 'Ada Owner',
        ViaRoleName: null,
        SourceAppName: 'Collaboration',
        NotificationTitle: 'Approve & promote: Q4 Client Brief',
        NotificationMessage: 'Review Team-band draft before promoting to Shared band.',
        DomainPayload: {
            band: 'Team',
            spaceName: 'Northwind Engagement',
            spaceId: '33333333-3333-4333-8333-333333333333',
            draftSpaceItemId: '44444444-4444-4444-8444-444444444444',
            draftTitle: 'Q4 Client Brief',
            promotionSummary: 'Promote Q4 Client Brief from Team band to Shared band.',
        },
        ...overrides,
    };
}

describe('CollaborationSpaceApprovalDetailPlugin & ClassFactory registration', () => {
    it('stamps BaseTaskApprovalDetailPluginAnchor and registers under Spaces and Space Items keys', () => {
        assert.equal(GetClassName(BaseTaskApprovalDetailPluginAnchor), TASK_APPROVAL_DETAIL_PLUGIN_BASE_CLASS);
        RegisterCollaborationSpaceApprovalDetailPlugin();

        // Simulate cross-package discovery from @mj-biz-apps/tasks-core using an independent anchor class
        class IndependentTasksCoreBaseAnchor {}
        StampClassName(IndependentTasksCoreBaseAnchor, 'BaseTaskApprovalDetailPlugin');

        const spacesReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            IndependentTasksCoreBaseAnchor,
            COLLABORATION_SPACES_ENTITY_NAME,
        );
        const spaceItemsReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            IndependentTasksCoreBaseAnchor,
            COLLABORATION_SPACE_ITEMS_ENTITY_NAME,
        );

        assert.ok(spacesReg, 'Expected registration for MJ_BizApps_Collaboration: Spaces');
        assert.ok(spaceItemsReg, 'Expected registration for MJ_BizApps_Collaboration: Space Items');
        assert.equal(spacesReg.SubClass, CollaborationSpaceApprovalDetailPlugin);
        assert.equal(spaceItemsReg.SubClass, CollaborationSpaceApprovalDetailPlugin);
    });

    it('builds rich Space Draft Approval summary with Band privacy badge, Space name, and Draft promotion summary', () => {
        const plugin = new CollaborationSpaceApprovalDetailPlugin();
        const context = buildContext();

        assert.equal(plugin.CanHandle(context), true);
        assert.equal(
            plugin.CanHandle(
                buildContext({
                    LinkedEntityName: COLLABORATION_SPACE_ITEMS_ENTITY_NAME,
                    Links: [],
                }),
            ),
            true,
        );
        assert.equal(
            plugin.CanHandle(
                buildContext({
                    LinkedEntityName: 'MJ_BizApps_Orders: Orders',
                    Links: [],
                }),
            ),
            false,
        );

        const summary = plugin.BuildSummary(context);
        assert.equal(summary.CategoryLabel, 'Space Draft Approval');
        assert.equal(summary.Subtitle, 'Northwind Engagement · Team Band');
        assert.equal(summary.Description, 'Promote Q4 Client Brief from Team band to Shared band.');
        assert.equal(summary.IconClass, 'fa-solid fa-stamp');
        assert.equal(summary.ApproveActionLabel, 'Approve & Promote');
        assert.equal(summary.RejectActionLabel, 'Keep in Team');
        assert.equal(summary.PrimaryActionLabel, 'Open Northwind Engagement');
        assert.deepEqual(summary.PrimaryNavigateIntent, {
            Kind: 'record',
            EntityName: COLLABORATION_SPACES_ENTITY_NAME,
            RecordID: '33333333-3333-4333-8333-333333333333',
            AppName: 'Collaboration',
        });

        assert.ok(summary.Badges?.some((b) => b.Label === 'Team Band · Private' && b.Tone === 'warning'));
        assert.ok(summary.Badges?.some((b) => b.Label === 'Draft Promotion'));
        assert.ok(summary.Metrics?.some((m) => m.Label === 'Space' && m.Value === 'Northwind Engagement'));
        assert.ok(summary.Metrics?.some((m) => m.Label === 'Privacy Band' && m.Value === 'Team (Private)'));
        assert.ok(summary.Metrics?.some((m) => m.Label === 'Draft' && m.Value === 'Q4 Client Brief'));
    });

    it('renders Shared Band badge and standard Reject label for Shared-band space approvals', () => {
        const plugin = new CollaborationSpaceApprovalDetailPlugin();
        const summary = plugin.BuildSummary(
            buildContext({
                DomainPayload: {
                    band: 'Shared',
                    spaceName: 'Partner Hub',
                    spaceId: '33333333-3333-4333-8333-333333333333',
                },
            }),
        );

        assert.equal(summary.CategoryLabel, 'Space Approval');
        assert.equal(summary.Subtitle, 'Partner Hub · Shared Band');
        assert.equal(summary.ApproveActionLabel, 'Approve');
        assert.equal(summary.RejectActionLabel, 'Reject');
        assert.ok(summary.Badges?.some((b) => b.Label === 'Shared Band' && b.Tone === 'info'));
    });
});

describe('Space-task duplicate notification suppression helper', () => {
    it('exports SUPPRESS_TASKS_DUPLICATE_KEY and suppresses tasks linked to Spaces or Space Items', () => {
        assert.equal(SUPPRESS_TASKS_DUPLICATE_KEY, 'collaboration.space-tasks');
        assert.deepEqual(COLLABORATION_OWNED_TASK_LINK_ENTITIES, [
            'MJ_BizApps_Collaboration: Spaces',
            'MJ_BizApps_Collaboration: Space Items',
        ]);

        assert.equal(
            shouldSuppressTasksDuplicateNotification({
                TaskID: 't-1',
                Links: [{ EntityName: 'MJ_BizApps_Collaboration: Spaces', RecordID: 'ID|space-1' }],
            }),
            true,
        );
        assert.equal(
            isCollaborationOwnedSpaceTask({
                TaskID: 't-2',
                Links: [{ Entity: 'mj_bizapps_collaboration: space items', RecordID: 'ID|item-1' }],
            }),
            true,
        );
        assert.equal(
            shouldSuppressTasksDuplicateNotification({
                TaskID: 't-3',
                SpaceID: 'space-1',
                Links: [],
            }),
            true,
        );
        assert.equal(
            shouldSuppressTasksDuplicateNotification({
                TaskID: 't-4',
                Links: [{ EntityName: 'MJ_BizApps_Orders: Orders', RecordID: 'ID|order-1' }],
            }),
            false,
        );
        assert.equal(shouldSuppressTasksDuplicateNotification({ TaskID: 't-5', Links: [] }), false);
    });
});
