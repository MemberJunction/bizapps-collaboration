import { afterEach, describe, expect, it } from 'vitest';
import {
    AuthorizationInfo,
    BaseRemotableOperation,
    type EntityInfo,
    type EntityUserPermissionInfo,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { MJGlobal, UUIDsEqual } from '@memberjunction/global';
import { UserInfoEngine } from '@memberjunction/core-entities';
import {
    COMPANY_INTEGRATIONS_ENTITY,
    CREDENTIALS_ENTITY,
    GET_CALENDAR_CONNECTION_OPERATION_KEY,
    GetCalendarConnectionOperation,
    LoadCollaborationCalendarOperations,
    PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
    ProvisionMeetingJoinLinkOperation,
    RegisterCollaborationCalendarProvisioner,
    ResetCollaborationCalendarProvisioner,
    runGetCalendarConnection,
    runProvisionMeetingJoinLink,
    runUpdateCalendarConnection,
    UPDATE_CALENDAR_CONNECTION_OPERATION_KEY,
    UpdateCalendarConnectionOperation,
    USER_SETTINGS_ENTITY,
    type UserInfoEnginePreferenceBridge,
} from '../index.js';

interface MockRow {
    ID: string;
    UserID?: string;
    Setting?: string;
    Value?: string | null;
    Name?: string;
    Integration?: string | null;
    Category?: string | null;
    IsActive?: boolean;
    OwnerID?: string;
    ParentID?: string | null;
    SpaceTypeID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    CalendarSyncProvider?: string;
    CalendarSyncBindingID?: string | null;
    SpaceID?: string;
    SpaceRoleTypeID?: string;
    Band?: string;
    Status?: string;
    CanSeeTeamBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
}

const OWNER_ID = '11111111-1111-4111-8111-111111111101';
const PARTICIPANT_ID = '11111111-1111-4111-8111-111111111102';
const OUTSIDER_ID = '11111111-1111-4111-8111-111111111199';
const GUEST_ID = '11111111-1111-4111-8111-111111111103';
const SPACE_ID = '44444444-4444-4444-8444-444444444401';
const READONLY_SPACE_ID = '44444444-4444-4444-8444-444444444402';
const READONLY_STATUS_ID = '77777777-7777-4777-8777-777777777799';
const ROLE_SHARED_ID = '22222222-2222-4222-8222-222222222202';
const ROLE_GUEST_ID = '22222222-2222-4222-8222-222222222203';

function makeUser(id: string, type: 'User' | 'Owner' = 'User'): UserInfo {
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@meridian.com`,
        Type: type,
        IsActive: true,
        IsMagicLinkAnonymous: false,
        UserRoles: [],
    };
    return u as UserInfo;
}

function matchesFilter(row: MockRow, rawFilter: string | undefined): boolean {
    if (!rawFilter || rawFilter.trim() === '') return true;
    const clauses = rawFilter.split(/\s+AND\s+/i).map((c) => c.trim());
    for (const clause of clauses) {
        if (clause === '1 = 0') return false;
        const eq = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s*=\s*(.+)$/.exec(clause);
        if (eq) {
            const field = eq[1];
            const rawVal = eq[2].trim();
            const val = rawVal.startsWith("'") && rawVal.endsWith("'") ? rawVal.slice(1, -1).replace(/''/g, "'") : rawVal;
            const actual = row[field as keyof MockRow];
            if (typeof actual === 'boolean') {
                if ((val === '1' || val.toLowerCase() === 'true') !== actual) return false;
            } else if (String(actual ?? '').toLowerCase() !== val.toLowerCase()) {
                return false;
            }
            continue;
        }
        const inMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (inMatch) {
            const field = inMatch[1];
            const allowed = inMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, '').toLowerCase());
            const actual = String(row[field as keyof MockRow] ?? '').toLowerCase();
            if (!allowed.includes(actual)) return false;
        }
    }
    return true;
}

class MockUserSettingEntity implements MockRow {
    public ID = '';
    public UserID = '';
    public Setting = '';
    public Value: string | null = null;
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;

    constructor(
        private readonly rows: MockRow[],
        private readonly nextId: () => string,
    ) {}

    public NewRecord(): void {
        this.ID = '';
    }

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        this.ID = found.ID;
        this.UserID = found.UserID ?? '';
        this.Setting = found.Setting ?? '';
        this.Value = found.Value ?? null;
        return true;
    }

    public async Save(): Promise<boolean> {
        if (!this.ID) {
            this.ID = this.nextId();
            this.rows.push({
                ID: this.ID,
                UserID: this.UserID,
                Setting: this.Setting,
                Value: this.Value,
            });
            return true;
        }
        const existing = this.rows.find((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (existing) {
            existing.Value = this.Value;
        }
        return true;
    }
}

class MockSpaceEntity implements MockRow {
    public ID = '';
    public CalendarSyncProvider = 'None';
    public CalendarSyncBindingID: string | null = null;
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;

    constructor(
        private readonly rows: MockRow[],
        private readonly failSave?: boolean,
    ) {}

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        this.ID = found.ID;
        this.CalendarSyncProvider = found.CalendarSyncProvider ?? 'None';
        this.CalendarSyncBindingID = found.CalendarSyncBindingID ?? null;
        return true;
    }

    public async Save(): Promise<boolean> {
        if (this.failSave) {
            this.LatestResult = { CompleteMessage: 'SpaceEntityServer refused save' };
            return false;
        }
        const existing = this.rows.find((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (!existing) return false;
        existing.CalendarSyncProvider = this.CalendarSyncProvider;
        existing.CalendarSyncBindingID = this.CalendarSyncBindingID;
        return true;
    }
}

function createMockProvider(
    tables: Record<string, MockRow[]>,
    opts?: {
        failEntityQuery?: string;
        failSpaceSave?: boolean;
        canReadEntity?: (entityName: string, user: UserInfo) => boolean;
        onRunView?: (entityName: string) => void;
    },
): IMetadataProvider & IRunViewProvider {
    let seq = 1;
    const nextId = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

    const runOne = <T>(params: RunViewParams): RunViewResult<T> => {
        if (params.EntityName) {
            opts?.onRunView?.(params.EntityName);
        }
        if (opts?.failEntityQuery && params.EntityName === opts.failEntityQuery) {
            return {
                Success: false,
                Results: [] as T[],
                UserViewRunID: '',
                RowCount: 0,
                TotalRowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: `Simulated RunView failure for ${params.EntityName}`,
            };
        }
        const rows = (tables[params.EntityName] ?? []).filter((r) => matchesFilter(r, params.ExtraFilter));
        const limited = typeof params.MaxRows === 'number' && params.MaxRows > 0 ? rows.slice(0, params.MaxRows) : rows;
        return {
            Success: true,
            Results: limited as T[],
            UserViewRunID: '',
            RowCount: limited.length,
            TotalRowCount: rows.length,
            ExecutionTime: 1,
            ErrorMessage: '',
        };
    };

    const defaultCanRead = (entityName: string, user: UserInfo): boolean => {
        if (opts?.canReadEntity) {
            return opts.canReadEntity(entityName, user);
        }
        if (entityName === COMPANY_INTEGRATIONS_ENTITY || entityName === CREDENTIALS_ENTITY) {
            return UUIDsEqual(user.ID, OWNER_ID);
        }
        return true;
    };

    const buildEntityInfo = (id: string, name: string): EntityInfo =>
        ({
            ID: id,
            Name: name,
            GetUserPermisions: (user: UserInfo) =>
                ({
                    CanRead: defaultCanRead(name, user),
                    CanCreate: true,
                    CanUpdate: UUIDsEqual(user.ID, OWNER_ID),
                    CanDelete: false,
                }) as Partial<EntityUserPermissionInfo> as EntityUserPermissionInfo,
        }) as Partial<EntityInfo> as EntityInfo;

    const entityInfos: Record<string, EntityInfo> = {
        [COMPANY_INTEGRATIONS_ENTITY]: buildEntityInfo('99999999-0000-4000-8000-000000000001', COMPANY_INTEGRATIONS_ENTITY),
        [CREDENTIALS_ENTITY]: buildEntityInfo('99999999-0000-4000-8000-000000000002', CREDENTIALS_ENTITY),
        'MJ_BizApps_Collaboration: Spaces': buildEntityInfo(
            '99999999-0000-4000-8000-000000000003',
            'MJ_BizApps_Collaboration: Spaces',
        ),
    };

    const provider: Partial<IMetadataProvider & IRunViewProvider> = {
        ProviderType: ProviderType.Database,
        Entities: Object.values(entityInfos),
        Authorizations: [],
        EntityByName: (name: string) => entityInfos[name],
        RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => runOne<T>(params),
        RunViews: async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => paramsList.map((p) => runOne(p)),
        GetEntityObject: async <T>(entityName: string): Promise<T> => {
            if (entityName === 'MJ_BizApps_Collaboration: Spaces') {
                return new MockSpaceEntity(tables['MJ_BizApps_Collaboration: Spaces'], opts?.failSpaceSave) as T;
            }
            if (entityName === USER_SETTINGS_ENTITY) {
                if (!tables[USER_SETTINGS_ENTITY]) tables[USER_SETTINGS_ENTITY] = [];
                return new MockUserSettingEntity(tables[USER_SETTINGS_ENTITY], nextId) as T;
            }
            throw new Error(`Unexpected entity ${entityName}`);
        },
    };
    return provider as IMetadataProvider & IRunViewProvider;
}

describe('Calendar Sync & Teams Auto-Link BaseRemotableOperation RPCs', () => {
    afterEach(() => {
        ResetCollaborationCalendarProvisioner();
    });

    it('registers calendar operations in ClassFactory', () => {
        LoadCollaborationCalendarOperations();
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance<GetCalendarConnectionOperation>(
                BaseRemotableOperation,
                GET_CALENDAR_CONNECTION_OPERATION_KEY,
            ),
        ).toBeInstanceOf(GetCalendarConnectionOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance<UpdateCalendarConnectionOperation>(
                BaseRemotableOperation,
                UPDATE_CALENDAR_CONNECTION_OPERATION_KEY,
            ),
        ).toBeInstanceOf(UpdateCalendarConnectionOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance<ProvisionMeetingJoinLinkOperation>(
                BaseRemotableOperation,
                PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
            ),
        ).toBeInstanceOf(ProvisionMeetingJoinLinkOperation);
    });

    it('loads active M365 integration, saves owner Space calendar binding, and refuses non-owner binding updates', async () => {
        const store = new Map<string, string>();
        const ownerBridge: UserInfoEnginePreferenceBridge = {
            LoadedForUserId: OWNER_ID,
            GetSetting: (k) => store.get(k),
            SetSettingDebounced: (k, v) => store.set(k, v),
            FlushPendingSettings: async () => {},
        };

        const spaceRows: MockRow[] = [
            {
                ID: SPACE_ID,
                OwnerID: OWNER_ID,
                ParentID: null,
                SpaceTypeID: '55555555-5555-4555-8555-555555555501',
                InheritsMembership: false,
                CalendarSyncProvider: 'None',
                CalendarSyncBindingID: null,
            },
        ];

        const provider = createMockProvider({
            [USER_SETTINGS_ENTITY]: [],
            [COMPANY_INTEGRATIONS_ENTITY]: [
                { ID: '77777777-7777-4777-8777-777777777701', Name: 'Microsoft 365 Outlook', Integration: 'Microsoft Graph', IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Spaces': spaceRows,
            'MJ_BizApps_Collaboration: Space Members': [
                {
                    ID: '66666666-6666-4666-8666-666666666602',
                    SpaceID: SPACE_ID,
                    UserID: PARTICIPANT_ID,
                    SpaceRoleTypeID: ROLE_SHARED_ID,
                    Band: 'Shared',
                    Status: 'Active',
                },
            ],
            'MJ_BizApps_Collaboration: Space Role Types': [
                { ID: ROLE_SHARED_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Space Type Status': [],
        });

        const updated = await runUpdateCalendarConnection(
            provider,
            makeUser(OWNER_ID),
            {
                Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@meridian.com' },
                SpaceID: SPACE_ID,
                SpaceCalendarSyncProvider: 'Outlook',
                SpaceCalendarSyncBindingID: 'cal-binding-42',
            },
            ownerBridge,
        );
        expect(updated.Success).toBe(true);
        expect(updated.SpaceUpdated).toBe(true);
        expect(updated.SpaceCalendarSyncProvider).toBe('Outlook');
        expect(updated.SpaceCalendarSyncBindingID).toBe('cal-binding-42');
        expect(updated.EffectiveMode.statusSummary).toBe('Microsoft 365 · Syncing every 5 min');
        expect(updated.EffectiveMode.teamsLinkSummary).toBe('Microsoft Teams links enabled');

        const loaded = await runGetCalendarConnection(provider, makeUser(OWNER_ID), { SpaceID: SPACE_ID }, ownerBridge);
        expect(loaded.HasActiveM365Integration).toBe(true);
        expect(loaded.ActiveM365IntegrationName).toBe('Microsoft 365 Outlook');
        expect(loaded.SpaceCalendarSyncProvider).toBe('Outlook');

        await expect(
            runUpdateCalendarConnection(
                provider,
                makeUser(PARTICIPANT_ID),
                {
                    Patch: { outlookConnected: true },
                    SpaceID: SPACE_ID,
                    SpaceCalendarSyncProvider: 'Teams',
                },
                ownerBridge,
            ),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runUpdateCalendarConnection(
                provider,
                makeUser(OWNER_ID),
                {
                    Patch: { outlookConnected: true },
                    SpaceID: SPACE_ID,
                    SpaceCalendarSyncBindingID: 'b'.repeat(451),
                },
                ownerBridge,
            ),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });
    });

    it('degrades cleanly to Manual + ICS fallback without live Teams hook, and invokes registered hook when present', async () => {
        const store = new Map<string, string>();
        const bridge: UserInfoEnginePreferenceBridge = {
            LoadedForUserId: OWNER_ID,
            GetSetting: (k) => store.get(k),
            SetSettingDebounced: (k, v) => store.set(k, v),
            FlushPendingSettings: async () => {},
        };

        const provider = createMockProvider({
            [USER_SETTINGS_ENTITY]: [],
            [COMPANY_INTEGRATIONS_ENTITY]: [],
            [CREDENTIALS_ENTITY]: [
                { ID: '88888888-8888-4888-8888-888888888801', Name: 'Microsoft Graph OAuth', Category: 'OAuth2', IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Spaces': [],
        });

        await runUpdateCalendarConnection(
            provider,
            makeUser(OWNER_ID),
            { Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@meridian.com' } },
            bridge,
        );

        const fallback = await runProvisionMeetingJoinLink(
            provider,
            makeUser(OWNER_ID),
            {
                MeetingTitle: 'Weekly Sync',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            },
            bridge,
        );
        expect(fallback.joinUrl).toBeNull();
        expect(fallback.provider).toBe('Manual');
        expect(fallback.calendarSynced).toBe(false);
        expect(fallback.icsFallbackAvailable).toBe(true);

        RegisterCollaborationCalendarProvisioner({
            Name: 'TestTeamsHook',
            ProvisionTeamsMeeting: async (req) => ({
                joinUrl: `https://teams.microsoft.com/l/meetup-join/${encodeURIComponent(req.MeetingTitle)}`,
                provider: 'Teams',
                calendarSynced: true,
                icsFallbackAvailable: true,
                reason: `Provisioned via ${req.OAuthCredentialID ?? 'none'}`,
            }),
        });

        const live = await runProvisionMeetingJoinLink(
            provider,
            makeUser(OWNER_ID),
            {
                MeetingTitle: 'Weekly Sync',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            },
            bridge,
        );
        expect(live.provider).toBe('Teams');
        expect(live.calendarSynced).toBe(true);
        expect(live.joinUrl).toContain('teams.microsoft.com');
    });

    it('refuses SpaceID for outsiders/guests/read-only on ProvisionMeetingJoinLink & GetCalendarConnection, ignores UserInfoEngine.Instance singleton on server, and fails closed on RunView error or Space refusal', async () => {
        const singletonSpy = UserInfoEngine.Instance;
        const originalGetSetting = singletonSpy.GetSetting.bind(singletonSpy);
        let singletonTouched = false;
        (singletonSpy as { GetSetting: (key: string) => string | undefined }).GetSetting = (key: string) => {
            singletonTouched = true;
            return originalGetSetting(key);
        };

        try {
            const tables: Record<string, MockRow[]> = {
                [USER_SETTINGS_ENTITY]: [],
                [COMPANY_INTEGRATIONS_ENTITY]: [],
                [CREDENTIALS_ENTITY]: [],
                'MJ_BizApps_Collaboration: Spaces': [
                    {
                        ID: SPACE_ID,
                        OwnerID: OWNER_ID,
                        ParentID: null,
                        InheritsMembership: false,
                        StatusID: null,
                        CalendarSyncProvider: 'None',
                        CalendarSyncBindingID: null,
                    },
                    {
                        ID: READONLY_SPACE_ID,
                        OwnerID: OWNER_ID,
                        ParentID: null,
                        InheritsMembership: false,
                        StatusID: READONLY_STATUS_ID,
                    },
                ],
                'MJ_BizApps_Collaboration: Space Members': [
                    {
                        ID: '66666666-6666-4666-8666-666666666603',
                        SpaceID: SPACE_ID,
                        UserID: GUEST_ID,
                        SpaceRoleTypeID: ROLE_GUEST_ID,
                        Band: 'Shared',
                        Status: 'Active',
                    },
                ],
                'MJ_BizApps_Collaboration: Space Role Types': [
                    { ID: ROLE_GUEST_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: false, IsActive: true },
                ],
                'MJ_BizApps_Collaboration: Space Type Status': [
                    { ID: READONLY_STATUS_ID, Visible: true, ReadOnly: true },
                ],
            };
            const provider = createMockProvider(tables);

            // B-P1-2: server read/write without injected double reads/writes MJ: User Settings directly without touching UserInfoEngine.Instance
            const savedDirect = await runUpdateCalendarConnection(provider, makeUser(OWNER_ID), {
                Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@meridian.com' },
            });
            expect(savedDirect.SavedVia).toBe('entity-save');
            expect(tables[USER_SETTINGS_ENTITY].length).toBe(1);
            const loadedDirect = await runGetCalendarConnection(provider, makeUser(OWNER_ID), { SpaceID: SPACE_ID });
            expect(loadedDirect.Source).toBe('run-view');
            expect(singletonTouched).toBe(false);

            // B-P0-4: outsider rejected on GetCalendarConnection & ProvisionMeetingJoinLink
            await expect(
                runGetCalendarConnection(provider, makeUser(OUTSIDER_ID), { SpaceID: SPACE_ID }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
            await expect(
                runProvisionMeetingJoinLink(provider, makeUser(OUTSIDER_ID), {
                    SpaceID: SPACE_ID,
                    MeetingTitle: 'Hijacked Sync',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

            // B-P0-4: non-contributing Guest & ReadOnly space refused on ProvisionMeetingJoinLink
            await expect(
                runProvisionMeetingJoinLink(provider, makeUser(GUEST_ID), {
                    SpaceID: SPACE_ID,
                    MeetingTitle: 'Guest Sync',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
            await expect(
                runProvisionMeetingJoinLink(provider, makeUser(OWNER_ID), {
                    SpaceID: READONLY_SPACE_ID,
                    MeetingTitle: 'Closed Space Sync',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

            // B-P0-1: failed Space save leaves MJ: User Settings completely clean (Space written BEFORE User Settings)
            const cleanTables: Record<string, MockRow[]> = {
                ...tables,
                [USER_SETTINGS_ENTITY]: [],
            };
            const failingSpaceProvider = createMockProvider(cleanTables, { failSpaceSave: true });
            await expect(
                runUpdateCalendarConnection(failingSpaceProvider, makeUser(OWNER_ID), {
                    Patch: { outlookConnected: true, accountEmail: 'dirty@meridian.com' },
                    SpaceID: SPACE_ID,
                    SpaceCalendarSyncProvider: 'Teams',
                }),
            ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
            expect(cleanTables[USER_SETTINGS_ENTITY].length).toBe(0);

            // B-P2-2: RunView Success: false fails closed
            const failingIntegrationProvider = createMockProvider(tables, {
                failEntityQuery: COMPANY_INTEGRATIONS_ENTITY,
            });
            await expect(
                runGetCalendarConnection(failingIntegrationProvider, makeUser(OWNER_ID), {}),
            ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });

            const failingCredProvider = createMockProvider(tables, { failEntityQuery: CREDENTIALS_ENTITY });
            await expect(
                runProvisionMeetingJoinLink(failingCredProvider, makeUser(OWNER_ID), {
                    SpaceID: SPACE_ID,
                    MeetingTitle: 'Failing Cred Check',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
        } finally {
            (singletonSpy as { GetSetting: (key: string) => string | undefined }).GetSetting = originalGetSetting;
        }
    });

    it('degrades cleanly across all 3 Calendar Sync RPCs when Space Participant lacks CanRead on Company Integrations and Credentials (REQ #5)', async () => {
        const queriedStaffEntities: string[] = [];
        const tables: Record<string, MockRow[]> = {
            [USER_SETTINGS_ENTITY]: [],
            [COMPANY_INTEGRATIONS_ENTITY]: [
                { ID: '77777777-7777-4777-8777-777777777701', Name: 'Internal Org M365 Tenant', Integration: 'Microsoft Graph', IsActive: true },
            ],
            [CREDENTIALS_ENTITY]: [
                { ID: '88888888-8888-4888-8888-888888888801', Name: 'Microsoft Graph OAuth', Category: 'OAuth2', IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Spaces': [
                {
                    ID: SPACE_ID,
                    OwnerID: OWNER_ID,
                    ParentID: null,
                    InheritsMembership: false,
                    StatusID: null,
                    CalendarSyncProvider: 'None',
                    CalendarSyncBindingID: null,
                },
            ],
            'MJ_BizApps_Collaboration: Space Members': [
                {
                    ID: '66666666-6666-4666-8666-666666666602',
                    SpaceID: SPACE_ID,
                    UserID: PARTICIPANT_ID,
                    SpaceRoleTypeID: ROLE_SHARED_ID,
                    Band: 'Shared',
                    Status: 'Active',
                },
            ],
            'MJ_BizApps_Collaboration: Space Role Types': [
                { ID: ROLE_SHARED_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Space Type Status': [],
        };

        // Simulate real MJ RLS/entity permissions: RunView throws/fails with Permission denied if Company Integrations or Credentials is queried!
        const participantProvider = createMockProvider(tables, {
            canReadEntity: (entityName, user) =>
                entityName !== COMPANY_INTEGRATIONS_ENTITY && entityName !== CREDENTIALS_ENTITY
                    ? true
                    : UUIDsEqual(user.ID, OWNER_ID),
            onRunView: (entityName) => {
                if (entityName === COMPANY_INTEGRATIONS_ENTITY || entityName === CREDENTIALS_ENTITY) {
                    queriedStaffEntities.push(entityName);
                }
            },
        });
        // Wrap RunView/RunViews to return Permission denied on staff entities if ever reached
        const origRunViews = participantProvider.RunViews.bind(participantProvider);
        participantProvider.RunViews = async (paramsList: RunViewParams[]) => {
            const results = await origRunViews(paramsList);
            return results.map((res, idx) => {
                const name = paramsList[idx]?.EntityName;
                if (name === COMPANY_INTEGRATIONS_ENTITY || name === CREDENTIALS_ENTITY) {
                    return { ...res, Success: false, Results: [], ErrorMessage: 'Permission denied' };
                }
                return res;
            });
        };
        const origRunView = participantProvider.RunView.bind(participantProvider);
        participantProvider.RunView = async <T>(params: RunViewParams) => {
            if (params.EntityName === COMPANY_INTEGRATIONS_ENTITY || params.EntityName === CREDENTIALS_ENTITY) {
                return {
                    Success: false,
                    Results: [] as T[],
                    UserViewRunID: '',
                    RowCount: 0,
                    TotalRowCount: 0,
                    ExecutionTime: 1,
                    ErrorMessage: 'Permission denied',
                };
            }
            return origRunView<T>(params);
        };

        let hookCalls = 0;
        RegisterCollaborationCalendarProvisioner({
            Name: 'OrgTeamsProvisioner',
            ProvisionTeamsMeeting: async () => {
                hookCalls += 1;
                return {
                    joinUrl: 'https://teams.microsoft.com/l/meetup-join/should-not-run',
                    provider: 'Teams',
                    calendarSynced: true,
                    icsFallbackAvailable: true,
                    reason: 'ok',
                };
            },
        });

        const participant = makeUser(PARTICIPANT_ID);

        // 1. GetCalendarConnection succeeds without exposing org integration name or crashing
        const conn = await runGetCalendarConnection(participantProvider, participant, { SpaceID: SPACE_ID });
        expect(conn.Success).toBe(true);
        expect(conn.HasActiveM365Integration).toBe(false);
        expect(conn.ActiveM365IntegrationName).toBeNull();

        // 2. UpdateCalendarConnection (personal user prefs) succeeds cleanly without crashing on GetCalendarConnection
        const updated = await runUpdateCalendarConnection(participantProvider, participant, {
            Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'client@external.com' },
            SpaceID: SPACE_ID,
        });
        expect(updated.Success).toBe(true);
        expect(updated.EffectiveMode.canAutoCreateTeamsLink).toBe(true);

        // 3. ProvisionMeetingJoinLink degrades cleanly to Manual + .ics fallback without querying Credentials or invoking org hook
        const provisioned = await runProvisionMeetingJoinLink(participantProvider, participant, {
            SpaceID: SPACE_ID,
            MeetingTitle: 'Client Check-In',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(provisioned.joinUrl).toBeNull();
        expect(provisioned.provider).toBe('Manual');
        expect(provisioned.calendarSynced).toBe(false);
        expect(provisioned.icsFallbackAvailable).toBe(true);
        expect(queriedStaffEntities).toEqual([]);
        expect(hookCalls).toBe(0);
    });

    it('validates ISO timestamps, rejects unsafe joinUrl schemes fail-closed, and gates SpaceID: null hook invocation on Credentials CanRead or Owner/Admin (Smaller #8)', async () => {
        const tables: Record<string, MockRow[]> = {
            [USER_SETTINGS_ENTITY]: [],
            [COMPANY_INTEGRATIONS_ENTITY]: [],
            [CREDENTIALS_ENTITY]: [
                { ID: '88888888-8888-4888-8888-888888888801', Name: 'Microsoft Graph OAuth', Category: 'OAuth2', IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Spaces': [],
        };
        const provider = createMockProvider(tables);
        const owner = makeUser(OWNER_ID);
        const unprivilegedCaller = makeUser(PARTICIPANT_ID);

        await runUpdateCalendarConnection(provider, owner, {
            Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@meridian.com' },
        });
        await runUpdateCalendarConnection(provider, unprivilegedCaller, {
            Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'client@external.com' },
        });

        // 1. Timestamp validation
        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                MeetingTitle: 'Bad Start',
                StartsAtIso: 'not-an-iso-date',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                MeetingTitle: 'Reversed Range',
                StartsAtIso: '2026-12-14T16:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                MeetingTitle: 'Zero Duration',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:00:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        // 2. SpaceID: null without CanRead on MJ: Credentials or Owner/Admin MUST NOT invoke org hook
        let hookCallCount = 0;
        let nextReturnedUrl = 'https://teams.microsoft.com/l/meetup-join/valid-room';
        RegisterCollaborationCalendarProvisioner({
            Name: 'ConfigurableUrlHook',
            ProvisionTeamsMeeting: async () => {
                hookCallCount += 1;
                return {
                    joinUrl: nextReturnedUrl,
                    provider: 'Teams',
                    calendarSynced: true,
                    icsFallbackAvailable: true,
                    reason: 'Provisioned',
                };
            },
        });

        const blockedNoSpace = await runProvisionMeetingJoinLink(provider, unprivilegedCaller, {
            SpaceID: null,
            MeetingTitle: 'Unscoped Caller Probe',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(blockedNoSpace.joinUrl).toBeNull();
        expect(blockedNoSpace.provider).toBe('Manual');
        expect(hookCallCount).toBe(0);

        // 3. Unsafe joinUrl scheme (javascript:) fails closed to joinUrl: null + Manual fallback
        nextReturnedUrl = 'javascript:alert(1)';
        const unsafeUrlResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: null,
            MeetingTitle: 'XSS Link Probe',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(hookCallCount).toBe(1);
        expect(unsafeUrlResult.joinUrl).toBeNull();
        expect(unsafeUrlResult.provider).toBe('Manual');
        expect(unsafeUrlResult.calendarSynced).toBe(false);
        expect(unsafeUrlResult.icsFallbackAvailable).toBe(true);

        // 4. Valid https: joinUrl passes cleanly for authorized caller
        nextReturnedUrl = 'https://teams.microsoft.com/l/meetup-join/valid-room';
        const safeUrlResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: null,
            MeetingTitle: 'Valid Sync',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(safeUrlResult.joinUrl).toBe('https://teams.microsoft.com/l/meetup-join/valid-room');
        expect(safeUrlResult.provider).toBe('Teams');
    });

    it('refuses an unseated caller holding Administer Spaces across calendar connection and join-link operations', async () => {
        const ROLE_UI_ID = 'bbbbbbbb-0000-4000-8000-000000000001';
        const ROOT_AUTH_ID = '1AB4325C-EBD6-44D3-BA0D-2916DCD3320E';
        const ADMIN_AUTH_ID = 'F22C7B81-D6F8-4439-A4EB-F4C88FC1C9F1';

        const tables: Record<string, MockRow[]> = {
            [USER_SETTINGS_ENTITY]: [],
            [COMPANY_INTEGRATIONS_ENTITY]: [],
            [CREDENTIALS_ENTITY]: [],
            'MJ_BizApps_Collaboration: Spaces': [
                {
                    ID: SPACE_ID,
                    ParentID: null,
                    OwnerID: OWNER_ID,
                    InheritsMembership: false,
                    CalendarSyncProvider: 'Outlook',
                    CalendarSyncBindingID: 'cal-secret-binding',
                },
            ],
            'MJ_BizApps_Collaboration: Space Members': [],
            'MJ_BizApps_Collaboration: Space Role Types': [],
        };

        const rootAuth = new AuthorizationInfo();
        rootAuth.ID = ROOT_AUTH_ID;
        rootAuth.Name = 'Collaboration';
        rootAuth.ParentID = '';
        rootAuth.IsActive = true;
        Object.defineProperty(rootAuth, 'UserCanExecute', { value: () => false });

        const adminAuth = new AuthorizationInfo();
        adminAuth.ID = ADMIN_AUTH_ID;
        adminAuth.Name = 'Administer Spaces';
        adminAuth.ParentID = ROOT_AUTH_ID;
        adminAuth.IsActive = true;
        Object.defineProperty(adminAuth, 'UserCanExecute', {
            value: (u: UserInfo) =>
                (u.UserRoles ?? []).some((ur) => ur.RoleID?.toLowerCase() === ROLE_UI_ID.toLowerCase()),
        });

        const provider = createMockProvider(tables);
        Object.defineProperty(provider, 'Authorizations', { value: [rootAuth, adminAuth], configurable: true });

        const unseatedUiUser = makeUser(OUTSIDER_ID);
        unseatedUiUser.UserRoles = [{ RoleID: ROLE_UI_ID, Role: 'UI' }] as UserInfo['UserRoles'];

        await expect(
            runGetCalendarConnection(provider, unseatedUiUser, { SpaceID: SPACE_ID }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runUpdateCalendarConnection(provider, unseatedUiUser, {
                SpaceID: SPACE_ID,
                Patch: { outlookConnected: true },
                SpaceCalendarSyncProvider: 'Google',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runProvisionMeetingJoinLink(provider, unseatedUiUser, {
                SpaceID: SPACE_ID,
                MeetingTitle: 'Unseated Sync',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Read-only spaces refuse join-link provisioning even for callers holding Access Every Space
        const ROLE_DEV_ID = 'bbbbbbbb-0000-4000-8000-000000000002';
        const ACCESS_EVERY_AUTH_ID = 'DCC5261D-7200-47DC-B19B-E51D42D20A4D';
        const accessEveryAuth = new AuthorizationInfo();
        accessEveryAuth.ID = ACCESS_EVERY_AUTH_ID;
        accessEveryAuth.Name = 'Access Every Space';
        accessEveryAuth.ParentID = ROOT_AUTH_ID;
        accessEveryAuth.IsActive = true;
        Object.defineProperty(accessEveryAuth, 'UserCanExecute', {
            value: (u: UserInfo) =>
                (u.UserRoles ?? []).some((ur) => ur.RoleID?.toLowerCase() === ROLE_DEV_ID.toLowerCase()),
        });
        Object.defineProperty(provider, 'Authorizations', {
            value: [rootAuth, adminAuth, accessEveryAuth],
            configurable: true,
        });
        tables['MJ_BizApps_Collaboration: Spaces'][0]['ClosedAt'] = '2026-01-01T00:00:00.000Z';
        const devUser = makeUser('11111111-1111-4111-8111-111111111199');
        devUser.UserRoles = [{ RoleID: ROLE_DEV_ID, Role: 'Developer' }] as UserInfo['UserRoles'];
        await expect(
            runProvisionMeetingJoinLink(provider, devUser, {
                SpaceID: SPACE_ID,
                MeetingTitle: 'Closed Space Sync',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });
});
