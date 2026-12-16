import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
    BaseRemotableOperation,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { BaseAction } from '@memberjunction/actions';
import { type ActionParam, type ActionResultSimple } from '@memberjunction/actions-base';
import { MJGlobal } from '@memberjunction/global';
import {
    NotificationEngine,
    type NotificationResult,
    type SendNotificationParams,
} from '@memberjunction/notifications';
import { COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME } from '@mj-biz-apps/collaboration-core';
import {
    CollaborationEngine,
    EnsureCollaborationCommsV2TransportRegistered,
    GetCollaborationCommsV2Transport,
    LoadRunScopedSpaceDigestsAction,
    MJCommsV2NotificationTransport,
    PREVIEW_SCOPED_SPACE_DIGEST_OPERATION_KEY,
    PreviewScopedSpaceDigestOperation,
    RegisterCollaborationCommsV2Transport,
    ResetCollaborationCommsV2DirectMessageDispatcher,
    ResetCollaborationCommsV2Transport,
    RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
    RUN_SCOPED_SPACE_DIGESTS_OPERATION_KEY,
    RunScopedSpaceDigestsAction,
    RunScopedSpaceDigestsOperation,
    SPACE_DIGEST_CHECKPOINT_ENTITY,
    SPACE_NOTICE_EVENT_ENTITY,
    UPDATE_SPACE_DIGEST_CHECKPOINT_OPERATION_KEY,
    UpdateSpaceDigestCheckpointOperation,
    USER_NOTIFICATION_PREFERENCES_ENTITY,
    USER_NOTIFICATION_TYPES_ENTITY,
    USER_SETTINGS_ENTITY,
    USERS_ENTITY,
} from '../../dist/index.js';

const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';
const ADMIN_USER_ID = '11111111-1111-4111-8111-111111111401';
const MEMBER_USER_ID = '11111111-1111-4111-8111-111111111402';
const SPACE_ID = '22222222-2222-4222-8222-222222222401';
const SPACE_TYPE_ID = '33333333-3333-4333-8333-333333333401';
const ROLE_SHARED_ID = '44444444-4444-4444-8444-444444444401';
const STATUS_OPEN_ID = '55555555-5555-4555-8555-555555555401';
const TYPE_DIGEST_ID = '66666666-6666-4666-8666-666666666405';

interface ServerRow {
    ID: string;
    Name?: string | null;
    Email?: string | null;
    Type?: string | null;
    IsActive?: boolean;
    ParentID?: string | null;
    SpaceTypeID?: string;
    OwnerID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    SpaceID?: string | null;
    UserID?: string;
    SpaceRoleTypeID?: string;
    Band?: string;
    Status?: string;
    CanSeeTeamBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
    Visible?: boolean;
    ReadOnly?: boolean;
    ActorUserID?: string | null;
    EventKind?: string;
    Title?: string;
    Body?: string | null;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    MetadataJSON?: string | null;
    EventTimestamp?: string | Date;
    Cadence?: string;
    LastDeliveredTimestamp?: string | Date;
    LastDeliveredRecordID?: string | null;
    LastDeliveredAt?: string | Date;
    ItemsIncludedCount?: number;
    Setting?: string;
    Value?: string | null;
    NotificationTypeID?: string;
    Enabled?: boolean | null;
    InAppEnabled?: boolean | null;
    EmailEnabled?: boolean | null;
    SMSEnabled?: boolean | null;
    DefaultInApp?: boolean;
    DefaultEmail?: boolean;
    DefaultSMS?: boolean;
    AllowUserPreference?: boolean;
}

function makeUser(id: string, type: 'Owner' | 'User' = 'User'): UserInfo {
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@example.com`,
        Type: type,
        IsActive: true,
        UserRoles: [],
    };
    return u as UserInfo;
}

class ServerCheckpointProxy implements ServerRow {
    public ID = '';
    public UserID = '';
    public SpaceID: string | null = null;
    public Cadence = 'Daily';
    public LastDeliveredTimestamp: Date = new Date(0);
    public LastDeliveredRecordID: string | null = null;
    public LastDeliveredAt: Date = new Date();
    public ItemsIncludedCount = 0;
    public Status = 'Active';
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;

    private readonly rows: ServerRow[];
    private readonly nextId: () => string;

    constructor(rows: ServerRow[], nextId: () => string) {
        this.rows = rows;
        this.nextId = nextId;
    }

    public NewRecord(): void {
        this.ID = '';
    }

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        Object.assign(this, found);
        return true;
    }

    public async Save(): Promise<boolean> {
        if (!this.ID) this.ID = this.nextId();
        const row: ServerRow = {
            ID: this.ID,
            UserID: this.UserID,
            SpaceID: this.SpaceID,
            Cadence: this.Cadence,
            LastDeliveredTimestamp: this.LastDeliveredTimestamp,
            LastDeliveredRecordID: this.LastDeliveredRecordID,
            LastDeliveredAt: this.LastDeliveredAt,
            ItemsIncludedCount: this.ItemsIncludedCount,
            Status: this.Status,
        };
        const idx = this.rows.findIndex((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (idx >= 0) this.rows[idx] = row;
        else this.rows.push(row);
        return true;
    }
}

describe('S10 Slice 3 CoreEntitiesServer NT-2 Scoped Digests & CollaborationEngine delegation', () => {
    let savedGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let savedConfig: typeof NotificationEngine.Instance.Config;
    let savedSendNotification: typeof NotificationEngine.Instance.SendNotification;

    beforeEach(() => {
        ResetCollaborationCommsV2Transport();
        ResetCollaborationCommsV2DirectMessageDispatcher();
        savedGetSystemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        savedConfig = NotificationEngine.Instance.Config.bind(NotificationEngine.Instance);
        savedSendNotification = NotificationEngine.Instance.SendNotification.bind(NotificationEngine.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYSTEM_USER_ID, 'Owner');
    });

    afterEach(() => {
        WellKnownUserSource.Instance.GetSystemUser = savedGetSystemUser;
        NotificationEngine.Instance.Config = savedConfig;
        NotificationEngine.Instance.SendNotification = savedSendNotification;
        ResetCollaborationCommsV2Transport();
        ResetCollaborationCommsV2DirectMessageDispatcher();
    });

    it('registers NT-2 BaseRemotableOperation keys alongside MJCommsV2NotificationTransport', () => {
        EnsureCollaborationCommsV2TransportRegistered();
        assert.ok(GetCollaborationCommsV2Transport() instanceof MJCommsV2NotificationTransport);
        for (const [key, ctor] of [
            [RUN_SCOPED_SPACE_DIGESTS_OPERATION_KEY, RunScopedSpaceDigestsOperation],
            [PREVIEW_SCOPED_SPACE_DIGEST_OPERATION_KEY, PreviewScopedSpaceDigestOperation],
            [UPDATE_SPACE_DIGEST_CHECKPOINT_OPERATION_KEY, UpdateSpaceDigestCheckpointOperation],
        ] as const) {
            const op = MJGlobal.Instance.ClassFactory.CreateInstance<BaseRemotableOperation>(
                BaseRemotableOperation,
                key,
            );
            assert.ok(op instanceof ctor, `Expected ${key} in ClassFactory`);
        }
    });

    it('dispatches non-empty reach-verified digest via CollaborationEngine -> MJCommsV2NotificationTransport and advances checkpoint', async () => {
        const sentCalls: SendNotificationParams[] = [];
        NotificationEngine.Instance.Config = async () => {};
        NotificationEngine.Instance.SendNotification = async (
            params: SendNotificationParams,
        ): Promise<NotificationResult> => {
            sentCalls.push(params);
            return {
                success: true,
                inAppNotificationId: 'digest-inapp-001',
                emailSent: params.forceDeliveryChannels?.email ?? false,
                smsSent: false,
                deliveryChannels: {
                    inApp: params.forceDeliveryChannels?.inApp ?? false,
                    email: params.forceDeliveryChannels?.email ?? false,
                    sms: false,
                },
            };
        };

        RegisterCollaborationCommsV2Transport(new MJCommsV2NotificationTransport());

        const checkpoints: ServerRow[] = [];
        let seq = 1;

        const providerImpl: Partial<IMetadataProvider & IRunViewProvider> = {
            ProviderType: ProviderType.Database,
            Entities: [],
            RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => {
                let src: ServerRow[] = [];
                switch (params.EntityName) {
                    case 'MJ_BizApps_Collaboration: Spaces':
                        src = [
                            {
                                ID: SPACE_ID,
                                Name: 'Client Board',
                                ParentID: null,
                                SpaceTypeID: SPACE_TYPE_ID,
                                OwnerID: ADMIN_USER_ID,
                                InheritsMembership: false,
                                StatusID: STATUS_OPEN_ID,
                            },
                        ];
                        break;
                    case 'MJ_BizApps_Collaboration: Space Members':
                        src = [
                            {
                                ID: '70000001-0000-4000-8000-000000000401',
                                SpaceID: SPACE_ID,
                                UserID: MEMBER_USER_ID,
                                SpaceRoleTypeID: ROLE_SHARED_ID,
                                Band: 'Shared',
                                Status: 'Active',
                            },
                        ];
                        break;
                    case 'MJ_BizApps_Collaboration: Space Role Types':
                        src = [{ ID: ROLE_SHARED_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true }];
                        break;
                    case 'MJ_BizApps_Collaboration: Space Type Status':
                        src = [{ ID: STATUS_OPEN_ID, Visible: true, ReadOnly: false }];
                        break;
                    case SPACE_NOTICE_EVENT_ENTITY:
                        src = [
                            {
                                ID: '80000001-0000-4000-8000-000000000401',
                                SpaceID: SPACE_ID,
                                ActorUserID: ADMIN_USER_ID,
                                EventKind: 'Share',
                                Band: 'Shared',
                                Title: 'Shared quarterly memo',
                                Body: 'Please review before Friday.',
                                TargetEntityID: null,
                                TargetRecordID: null,
                                MetadataJSON: null,
                                EventTimestamp: '2026-11-23T08:00:00.000Z',
                            },
                            {
                                ID: '80000001-0000-4000-8000-000000000402',
                                SpaceID: SPACE_ID,
                                ActorUserID: ADMIN_USER_ID,
                                EventKind: 'Task',
                                Band: 'Team',
                                Title: 'Internal review task',
                                Body: null,
                                TargetEntityID: null,
                                TargetRecordID: null,
                                MetadataJSON: null,
                                EventTimestamp: '2026-11-23T08:05:00.000Z',
                            },
                        ];
                        break;
                    case SPACE_DIGEST_CHECKPOINT_ENTITY:
                        src = checkpoints;
                        break;
                    case USERS_ENTITY:
                        src = [
                            { ID: ADMIN_USER_ID, Name: 'Admin', Email: 'admin@example.com', Type: 'Owner', IsActive: true },
                            { ID: MEMBER_USER_ID, Name: 'Member', Email: 'member@example.com', Type: 'User', IsActive: true },
                        ];
                        break;
                    case USER_NOTIFICATION_TYPES_ENTITY:
                        src = [
                            {
                                ID: TYPE_DIGEST_ID,
                                Name: COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME,
                                DefaultInApp: true,
                                DefaultEmail: true,
                                DefaultSMS: false,
                                AllowUserPreference: true,
                            },
                        ];
                        break;
                    case USER_NOTIFICATION_PREFERENCES_ENTITY:
                    case USER_SETTINGS_ENTITY:
                        src = [];
                        break;
                }
                return {
                    Success: true,
                    Results: src.map((r) => ({ ...r }) as T),
                    UserViewRunID: '',
                    RowCount: src.length,
                    TotalRowCount: src.length,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            },
            GetEntityObject: async <T>(entityName: string): Promise<T> => {
                if (entityName === SPACE_DIGEST_CHECKPOINT_ENTITY) {
                    return new ServerCheckpointProxy(
                        checkpoints,
                        () => `90000001-0000-4000-8000-${(++seq).toString(16).padStart(12, '0')}`,
                    ) as T;
                }
                throw new Error(`Unexpected entity '${entityName}'`);
            },
        };

        const admin = makeUser(ADMIN_USER_ID, 'Owner');
        const result = await CollaborationEngine.Instance.RunScopedSpaceDigests(
            {
                Cadence: 'Daily',
                RecipientUserIDs: [MEMBER_USER_ID],
                Now: '2026-11-23T12:00:00.000Z',
            },
            admin,
            providerImpl as IMetadataProvider,
        );

        assert.equal(result.Success, true);
        assert.equal(result.DeliveredCount, 1);
        assert.equal(result.CheckpointsAdvancedCount, 1);
        assert.equal(sentCalls.length, 1);
        assert.equal(sentCalls[0].typeNameOrId, COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME);
        assert.equal(result.Outcomes[0].ItemsIncludedCount, 1);
        assert.equal(result.Outcomes[0].Items[0].Title, 'Shared quarterly memo');
        assert.equal(checkpoints.length, 1);
        assert.equal(checkpoints[0].ItemsIncludedCount, 1);

        // UpdateSpaceDigestCheckpoint rejects non-reachable space and cursor regression via CollaborationEngine
        const unreachableSpaceId = '22222222-2222-4222-8222-222222222499';
        const memberUser = makeUser(MEMBER_USER_ID, 'User');
        await assert.rejects(
            () =>
                CollaborationEngine.Instance.UpdateSpaceDigestCheckpoint(
                    { SpaceID: unreachableSpaceId, Cadence: 'Daily', Status: 'Paused' },
                    memberUser,
                    providerImpl as IMetadataProvider,
                ),
            /active reach/i,
        );
    });

    it('registers RunScopedSpaceDigestsAction, validates parameters, and delegates to CollaborationEngine', async () => {
        LoadRunScopedSpaceDigestsAction();
        const action = MJGlobal.Instance.ClassFactory.CreateInstance<BaseAction>(
            BaseAction,
            RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
        );
        assert.ok(action instanceof RunScopedSpaceDigestsAction);

        type RunParamType = Parameters<BaseAction['Run']>[0];
        const actionMeta = { ID: 'act-1', Name: RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME } as RunParamType['Action'];

        const unauthParams: Partial<RunParamType> = {
            Params: [{ Name: 'Cadence', Type: 'Input', Value: 'Daily' }],
            Filters: [],
            Action: actionMeta,
        };
        const missingUserRes: ActionResultSimple = await action.Run(unauthParams as RunParamType);
        assert.equal(missingUserRes.Success, false);
        assert.equal(missingUserRes.ResultCode, 'UNAUTHORIZED');

        const nonAdminMember = makeUser(MEMBER_USER_ID, 'User');
        const nonAdminRes = await action.Run({
            Params: [{ Name: 'Cadence', Type: 'Input', Value: 'Daily' }],
            Filters: [],
            ContextUser: nonAdminMember,
            Action: actionMeta,
        });
        assert.equal(nonAdminRes.Success, false);
        assert.equal(nonAdminRes.ResultCode, 'UNAUTHORIZED');

        // Caller holding only Administer Spaces (without Owner, Access Every Space, or Administer Spaces of Every Organization) is refused
        const origMayAdmin = CollaborationEngine.Instance.UserMayAdministerSpaces;
        const origEveryOrg = CollaborationEngine.Instance.UserMayAdministerEveryOrganization;
        CollaborationEngine.Instance.UserMayAdministerSpaces = () => true;
        CollaborationEngine.Instance.UserMayAdministerEveryOrganization = () => false;
        try {
            const uiOnlyRes = await action.Run({
                Params: [{ Name: 'Cadence', Type: 'Input', Value: 'Daily' }],
                Filters: [],
                ContextUser: nonAdminMember,
                Action: actionMeta,
            });
            assert.equal(uiOnlyRes.Success, false);
            assert.equal(uiOnlyRes.ResultCode, 'UNAUTHORIZED');
        } finally {
            CollaborationEngine.Instance.UserMayAdministerSpaces = origMayAdmin;
            CollaborationEngine.Instance.UserMayAdministerEveryOrganization = origEveryOrg;
        }

        // System-typed user without Administer Spaces authorization is also rejected (matches space-digests.ts gate)
        const systemWithoutAuth = { ...makeUser(SYSTEM_USER_ID, 'User'), Type: 'System' } as UserInfo;
        const sysUnauthorizedRes = await action.Run({
            Params: [{ Name: 'Cadence', Type: 'Input', Value: 'Daily' }],
            Filters: [],
            ContextUser: systemWithoutAuth,
            Action: actionMeta,
        });
        assert.equal(sysUnauthorizedRes.Success, false);
        assert.equal(sysUnauthorizedRes.ResultCode, 'UNAUTHORIZED');

        const admin = makeUser(ADMIN_USER_ID, 'Owner');
        const badCadenceRes = await action.Run({
            Params: [{ Name: 'Cadence', Type: 'Input', Value: 'Hourly' }],
            Filters: [],
            ContextUser: admin,
            Action: actionMeta,
        });
        assert.equal(badCadenceRes.Success, false);
        assert.equal(badCadenceRes.ResultCode, 'VALIDATION_ERROR');

        const badSpaceRes = await action.Run({
            Params: [
                { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
                { Name: 'SpaceID', Type: 'Input', Value: 'not-a-uuid' },
            ],
            Filters: [],
            ContextUser: admin,
            Action: actionMeta,
        });
        assert.equal(badSpaceRes.Success, false);
        assert.equal(badSpaceRes.ResultCode, 'VALIDATION_ERROR');

        const badDryRunRes = await action.Run({
            Params: [
                { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
                { Name: 'DryRun', Type: 'Input', Value: 'maybe' },
            ],
            Filters: [],
            ContextUser: admin,
            Action: actionMeta,
        });
        assert.equal(badDryRunRes.Success, false);
        assert.equal(badDryRunRes.ResultCode, 'VALIDATION_ERROR');

        const badForceWindowRes = await action.Run({
            Params: [
                { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
                { Name: 'ForceWindow', Type: 'Input', Value: 'yes' },
            ],
            Filters: [],
            ContextUser: admin,
            Action: actionMeta,
        });
        assert.equal(badForceWindowRes.Success, false);
        assert.equal(badForceWindowRes.ResultCode, 'VALIDATION_ERROR');

        const origRun = CollaborationEngine.Instance.RunScopedSpaceDigests.bind(CollaborationEngine.Instance);
        let capturedCadence: string | undefined;
        let capturedDryRun: boolean | undefined;
        let capturedForceWindow: boolean | undefined;
        CollaborationEngine.Instance.RunScopedSpaceDigests = async (input) => {
            capturedCadence = input?.Cadence;
            capturedDryRun = input?.DryRun;
            capturedForceWindow = input?.ForceWindow;
            return {
                Success: true,
                Cadence: input?.Cadence ?? 'Daily',
                WindowEndIso: '2026-12-01T08:00:00.000Z',
                PagesTraversed: 1,
                TotalEventsScanned: 5,
                TotalCandidateRecipients: 3,
                DeliveredCount: 2,
                SuppressedCount: 3,
                EmptySuppressedCount: 2,
                FailedCount: 0,
                CheckpointsAdvancedCount: 2,
                BatchedQueryCount: 4,
                Outcomes: [],
            };
        };

        try {
            const actionParams: ActionParam[] = [
                { Name: 'Cadence', Type: 'Input', Value: 'Weekly' },
                { Name: 'DryRun', Type: 'Input', Value: 'false' },
                { Name: 'ForceWindow', Type: 'Input', Value: 'true' },
            ];
            const okRes = await action.Run({
                Params: actionParams,
                Filters: [],
                ContextUser: admin,
                Action: actionMeta,
            });
            assert.equal(okRes.Success, true);
            assert.equal(okRes.ResultCode, 'SUCCESS');
            assert.equal(capturedCadence, 'Weekly');
            assert.equal(capturedDryRun, false);
            assert.equal(capturedForceWindow, true);
            assert.equal(actionParams.find((p) => p.Name === 'DeliveredCount')?.Value, 2);
            // SkippedCount must NOT double-count EmptySuppressedCount (already inside SuppressedCount)
            assert.equal(actionParams.find((p) => p.Name === 'SkippedCount')?.Value, 3);
            assert.equal(actionParams.find((p) => p.Name === 'CheckpointsAdvancedCount')?.Value, 2);

            CollaborationEngine.Instance.RunScopedSpaceDigests = async () => {
                throw new Error('Synthetic provider failure');
            };
            const throwRes = await action.Run({
                Params: [{ Name: 'Cadence', Type: 'Input', Value: 'Daily' }],
                Filters: [],
                ContextUser: admin,
                Action: actionMeta,
            });
            assert.equal(throwRes.Success, false);
            assert.equal(throwRes.ResultCode, 'FAILED');
            assert.match(throwRes.Message ?? '', /Synthetic provider failure/);
        } finally {
            CollaborationEngine.Instance.RunScopedSpaceDigests = origRun;
        }
    });
});
