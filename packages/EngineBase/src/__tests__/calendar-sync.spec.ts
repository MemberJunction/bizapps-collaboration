import { afterEach, describe, expect, it } from 'vitest';
import {
    AuthorizationInfo,
    BaseRemotableOperation,
    type EntityInfo,
    type EntityUserPermissionInfo,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    RemoteOperationError,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { MJGlobal, UUIDsEqual } from '@memberjunction/global';
import { UserInfoEngine } from '@memberjunction/core-entities';
import {
    CALENDAR_PEOPLE_ENTITY,
    COMPANY_INTEGRATIONS_ENTITY,
    CREDENTIALS_ENTITY,
    GET_CALENDAR_CONNECTION_OPERATION_KEY,
    GetCalendarConnectionOperation,
    GetCollaborationMeetingCalendarBridge,
    LoadCollaborationCalendarOperations,
    MEETING_LINKS_ENTITY,
    MEETINGS_ENTITY,
    PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
    ProvisionMeetingJoinLinkOperation,
    RegisterCollaborationCalendarProvisioner,
    RegisterCollaborationMeetingCalendarBridge,
    ResetCollaborationCalendarProvisioner,
    ResetCollaborationMeetingCalendarBridge,
    ResolveCollaborationCalendarProvisioner,
    runGetCalendarConnection,
    runProvisionMeetingJoinLink,
    runUpdateCalendarConnection,
    sanitizeProvisionedJoinUrl,
    TasksMeetingCalendarJoinLinkProvisioner,
    type TasksMeetingCalendarSyncOutcome,
    type TasksMeetingCalendarSyncRequest,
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
    Visible?: boolean;
    ReadOnly?: boolean;
    OrganizerPersonID?: string | null;
    SeriesID?: string | null;
    Visibility?: string | null;
    VideoJoinURL?: string | null;
    MeetingID?: string | null;
    EntityID?: string | null;
    RecordID?: string | null;
    LinkedUserID?: string | null;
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
        const lowerInMatch = /^LOWER\s*\(\s*[\["]?([A-Za-z0-9_]+)[\]"]?\s*\)\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (lowerInMatch) {
            const field = lowerInMatch[1];
            const allowed = lowerInMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, '').toLowerCase());
            const actual = String(row[field as keyof MockRow] ?? '').toLowerCase();
            if (!allowed.includes(actual)) return false;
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
        [MEETINGS_ENTITY]: buildEntityInfo('99999999-0000-4000-8000-000000000004', MEETINGS_ENTITY),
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
        ResetCollaborationMeetingCalendarBridge();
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

    it('delegates ProvisionMeetingJoinLink to canonical TasksMeetingCalendarJoinLinkProvisioner with MeetingID correlation, respects custom provisioner override precedence, and fails closed on unsafe URLs or bridge errors', async () => {
        const MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
        const OTHER_SPACE_ID = '44444444-4444-4444-8444-444444444499';
        const OTHER_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02';
        const CANCELLED_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03';
        const ORGANIZER_PERSON_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccc01';
        const OTHER_PERSON_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccc02';
        const CRED_ID = '88888888-8888-4888-8888-888888888801';
        const COLLAB_SPACES_ENTITY_ID = '3648dc35-1dc4-4ed6-a1a6-5d87271a54db';

        const tables: Record<string, MockRow[]> = {
            [USER_SETTINGS_ENTITY]: [],
            [COMPANY_INTEGRATIONS_ENTITY]: [],
            [CREDENTIALS_ENTITY]: [
                { ID: CRED_ID, Name: 'Microsoft Graph OAuth', Category: 'OAuth2', IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Spaces': [
                {
                    ID: SPACE_ID,
                    OwnerID: OWNER_ID,
                    ParentID: null,
                    InheritsMembership: false,
                    StatusID: null,
                    CalendarSyncProvider: 'Outlook',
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
                    ID: '66666666-6666-4666-8666-666666666602',
                    SpaceID: SPACE_ID,
                    UserID: PARTICIPANT_ID,
                    SpaceRoleTypeID: ROLE_SHARED_ID,
                    Band: 'Shared',
                    Status: 'Active',
                },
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
                { ID: ROLE_SHARED_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
                { ID: ROLE_GUEST_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: false, IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Space Type Status': [
                { ID: READONLY_STATUS_ID, Visible: true, ReadOnly: true },
            ],
            [MEETINGS_ENTITY]: [
                {
                    ID: MEETING_ID,
                    OrganizerPersonID: ORGANIZER_PERSON_ID,
                    SeriesID: null,
                    Status: 'Scheduled',
                    Visibility: 'Standard',
                    VideoJoinURL: null,
                },
                {
                    ID: OTHER_MEETING_ID,
                    OrganizerPersonID: OTHER_PERSON_ID,
                    SeriesID: null,
                    Status: 'Scheduled',
                    Visibility: 'Standard',
                    VideoJoinURL: null,
                },
                {
                    ID: CANCELLED_MEETING_ID,
                    OrganizerPersonID: ORGANIZER_PERSON_ID,
                    SeriesID: null,
                    Status: 'Cancelled',
                    Visibility: 'Standard',
                    VideoJoinURL: null,
                },
            ],
            [MEETING_LINKS_ENTITY]: [
                {
                    ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',
                    MeetingID: MEETING_ID,
                    SeriesID: null,
                    EntityID: COLLAB_SPACES_ENTITY_ID,
                    RecordID: `ID|${SPACE_ID}`,
                },
                {
                    ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd02',
                    MeetingID: OTHER_MEETING_ID,
                    SeriesID: null,
                    EntityID: COLLAB_SPACES_ENTITY_ID,
                    RecordID: `ID|${OTHER_SPACE_ID}`,
                },
                {
                    ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd03',
                    MeetingID: CANCELLED_MEETING_ID,
                    SeriesID: null,
                    EntityID: COLLAB_SPACES_ENTITY_ID,
                    RecordID: `ID|${SPACE_ID}`,
                },
            ],
            [CALENDAR_PEOPLE_ENTITY]: [
                { ID: ORGANIZER_PERSON_ID, LinkedUserID: OWNER_ID },
                { ID: OTHER_PERSON_ID, LinkedUserID: PARTICIPANT_ID },
            ],
        };

        const provider = createMockProvider(tables, {
            canReadEntity: (entityName, user) =>
                entityName !== COMPANY_INTEGRATIONS_ENTITY && entityName !== CREDENTIALS_ENTITY
                    ? true
                    : UUIDsEqual(user.ID, OWNER_ID) || UUIDsEqual(user.ID, PARTICIPANT_ID),
        });
        const owner = makeUser(OWNER_ID);
        const member = makeUser(PARTICIPANT_ID);

        await runUpdateCalendarConnection(provider, owner, {
            Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@example.com' },
        });
        await runUpdateCalendarConnection(provider, member, {
            Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'member@example.com' },
        });

        const delegateCalls: TasksMeetingCalendarSyncRequest[] = [];
        let nextSyncOutcome: TasksMeetingCalendarSyncOutcome | null = {
            Success: true,
            OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/canonical-sync-room',
            CalendarSynced: true,
        };
        let throwOnSync = false;

        RegisterCollaborationMeetingCalendarBridge({
            Name: 'CanonicalTasksBridgeTest',
            SyncMeeting: async (req) => {
                delegateCalls.push(req);
                if (throwOnSync) {
                    throw new Error('Simulated Graph timeout');
                }
                return nextSyncOutcome;
            },
        });

        expect(GetCollaborationMeetingCalendarBridge()).toBeInstanceOf(TasksMeetingCalendarJoinLinkProvisioner);
        expect(ResolveCollaborationCalendarProvisioner()).toBe(GetCollaborationMeetingCalendarBridge());

        // 1. Canonical delegation succeeds with MeetingID correlation
        const canonicalResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            CalendarProviderName: 'Microsoft Graph',
            TimeZone: 'America/New_York',
            MeetingTitle: 'Quarterly Planning',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(canonicalResult.provider).toBe('Teams');
        expect(canonicalResult.calendarSynced).toBe(true);
        expect(canonicalResult.icsFallbackAvailable).toBe(true);
        expect(canonicalResult.joinUrl).toBe('https://teams.microsoft.com/l/meetup-join/canonical-sync-room');
        expect(delegateCalls).toHaveLength(1);
        expect(delegateCalls[0].MeetingID.toLowerCase()).toBe(MEETING_ID);
        expect(delegateCalls[0].OAuthCredentialID?.toLowerCase()).toBe(CRED_ID);
        expect(delegateCalls[0].ProviderName).toBe('Microsoft Graph');

        // 2. Without MeetingID and without standalone delegate, canonical bridge degrades cleanly to Manual + .ics
        const noMeetingIdResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingTitle: 'Pre-Creation Draft',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(noMeetingIdResult.joinUrl).toBeNull();
        expect(noMeetingIdResult.provider).toBe('Manual');
        expect(noMeetingIdResult.calendarSynced).toBe(false);
        expect(noMeetingIdResult.icsFallbackAvailable).toBe(true);
        expect(noMeetingIdResult.deferredToPostCreate).toBe(true);
        expect(delegateCalls).toHaveLength(1);

        // 3. Unsafe joinUrl schemes (javascript: and userinfo credential URLs) withhold URL while preserving confirmed calendarSynced state (M1)
        expect(sanitizeProvisionedJoinUrl('https://user:pass@teams.microsoft.com/l/meetup-join/phish')).toBeNull();
        nextSyncOutcome = {
            Success: true,
            OnlineMeetingUrl: 'javascript:alert(1)',
            CalendarSynced: true,
        };
        const unsafeBridgeResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'XSS Probe',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(unsafeBridgeResult.joinUrl).toBeNull();
        expect(unsafeBridgeResult.provider).toBe('Manual');
        expect(unsafeBridgeResult.calendarSynced).toBe(true);
        expect(unsafeBridgeResult.icsFallbackAvailable).toBe(false);

        // 4. Bridge returning null (no provider configured / Draft) or throwing degrades fail-closed to Manual + .ics
        nextSyncOutcome = null;
        const unconfiguredResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'No Provider',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(unconfiguredResult.joinUrl).toBeNull();
        expect(unconfiguredResult.provider).toBe('Manual');
        expect(unconfiguredResult.calendarSynced).toBe(false);
        expect(unconfiguredResult.icsFallbackAvailable).toBe(true);

        throwOnSync = true;
        const errorFallback = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Bridge Error',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(errorFallback.joinUrl).toBeNull();
        expect(errorFallback.provider).toBe('Manual');
        expect(errorFallback.calendarSynced).toBe(false);
        expect(errorFallback.icsFallbackAvailable).toBe(true);
        throwOnSync = false;
        nextSyncOutcome = {
            Success: true,
            OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/canonical-after-override',
            CalendarSynced: true,
        };

        // 5. Explicit RegisterCollaborationCalendarProvisioner takes strict precedence over canonical bridge and omits deferredToPostCreate
        let customOverrideCalls = 0;
        RegisterCollaborationCalendarProvisioner({
            Name: 'CustomHostOverride',
            ProvisionTeamsMeeting: async (req) => {
                customOverrideCalls += 1;
                return {
                    joinUrl: `https://teams.microsoft.com/l/meetup-join/override-${req.MeetingID ?? 'none'}`,
                    provider: 'Teams',
                    calendarSynced: true,
                    icsFallbackAvailable: true,
                    reason: 'Custom override won',
                };
            },
        });
        const overrideResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Override Test',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(customOverrideCalls).toBe(1);
        expect(overrideResult.joinUrl).toContain('override-');
        expect(overrideResult.reason).toBe('Custom override won');
        expect(overrideResult.deferredToPostCreate).toBeUndefined();

        // M4: Explicit host override returning unsafe URL alongside calendarSynced=true and icsFallbackAvailable=false
        // withholds the URL while preserving confirmed synchronization & fallback prohibition
        RegisterCollaborationCalendarProvisioner({
            Name: 'CustomSyncedNoFallbackOverride',
            ProvisionTeamsMeeting: async () => ({
                joinUrl: 'javascript:alert(1)',
                provider: 'Teams',
                calendarSynced: true,
                icsFallbackAvailable: false,
                reason: 'Synced externally',
            }),
        });
        const overrideUnsafeNoFallback = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Override Unsafe No Fallback',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(overrideUnsafeNoFallback.joinUrl).toBeNull();
        expect(overrideUnsafeNoFallback.provider).toBe('Manual');
        expect(overrideUnsafeNoFallback.calendarSynced).toBe(true);
        expect(overrideUnsafeNoFallback.icsFallbackAvailable).toBe(false);

        // Clearing explicit override restores canonical bridge automatically
        ResetCollaborationCalendarProvisioner();
        const restoredCanonical = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Restored Canonical',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(restoredCanonical.joinUrl).toBe('https://teams.microsoft.com/l/meetup-join/canonical-after-override');

        // 6. MeetingID security & validation guards: SpaceID required (H1), malformed UUID, Cancelled status, cross-space link, non-organizer, outsider/guest/read-only
        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: null,
                MeetingID: MEETING_ID,
                MeetingTitle: 'Missing SpaceID Probe',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: SPACE_ID,
                MeetingID: 'not-a-uuid',
                MeetingTitle: 'Bad MeetingID',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: SPACE_ID,
                MeetingID: CANCELLED_MEETING_ID,
                MeetingTitle: 'Cancelled Meeting',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        // Cross-space MeetingID (linked to OTHER_SPACE_ID, not SPACE_ID) rejected at Space-link gate with 0 sync calls
        const syncCallsBeforeAuthGates = delegateCalls.length;
        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: SPACE_ID,
                MeetingID: OTHER_MEETING_ID,
                MeetingTitle: 'Cross-Space Probe',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN', message: expect.stringContaining('not linked to space') });
        expect(delegateCalls.length).toBe(syncCallsBeforeAuthGates);

        // Install elevated system user BEFORE non-organizer check so Shared-band Space Items verification
        // succeeds and the rejection explicitly proves the organizer-identity gate (M5)!
        const savedSystemUserForAuthGates = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        const observedAuthReads: Array<{
            via: 'RunView' | 'RunViews';
            entity: string;
            userId: string | undefined;
            cacheLocal: boolean | undefined;
        }> = [];
        const origProviderRunView = provider.RunView.bind(provider);
        const origProviderRunViews = provider.RunViews.bind(provider);
        provider.RunView = async <T>(params: Parameters<typeof origProviderRunView>[0], contextUser?: UserInfo) => {
            observedAuthReads.push({
                via: 'RunView',
                entity: params.EntityName ?? '',
                userId: contextUser?.ID,
                cacheLocal: params.CacheLocal,
            });
            return origProviderRunView<T>(params, contextUser);
        };
        provider.RunViews = async (paramsList: Parameters<typeof origProviderRunViews>[0], contextUser?: UserInfo) => {
            for (const params of paramsList) {
                observedAuthReads.push({
                    via: 'RunViews',
                    entity: params.EntityName ?? '',
                    userId: contextUser?.ID,
                    cacheLocal: params.CacheLocal,
                });
            }
            return origProviderRunViews(paramsList, contextUser);
        };
        try {
            const SYSTEM_ID_M5 = '00000000-0000-4000-8000-000000000000';
            WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYSTEM_ID_M5, 'Owner');
            // Explicit Shared-band SpaceItem for MEETING_ID so Shared-band member passes band gate and hits organizer gate
            tables['MJ_BizApps_Collaboration: Space Items'] = [
                {
                    ID: 'eeee0000-0000-4000-8000-000000000001',
                    SpaceID: SPACE_ID,
                    EntityID: '99999999-0000-4000-8000-000000000004',
                    Band: 'Shared',
                    RecordID: MEETING_ID,
                },
            ];

            // Contributing Shared-band member who is NOT the organizer of MEETING_ID is rejected at organizer gate
            await expect(
                runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: MEETING_ID,
                    MeetingTitle: 'Non-Organizer Tamper',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN', message: expect.stringContaining('organizer') });
            expect(delegateCalls.length).toBe(syncCallsBeforeAuthGates);

            // L-01: Verify query execution identities and CacheLocal: false on BOTH RunView AND batched RunViews (Meeting Links)!
            const meetingRead = observedAuthReads.find((r) => r.entity === MEETINGS_ENTITY);
            const meetingLinkRead = observedAuthReads.find((r) => r.entity === MEETING_LINKS_ENTITY);
            const spaceItemsRead = observedAuthReads.find((r) => r.entity === 'MJ_BizApps_Collaboration: Space Items');
            const personRead = observedAuthReads.find((r) => r.entity === CALENDAR_PEOPLE_ENTITY);
            expect(meetingRead).toEqual({ via: 'RunView', entity: MEETINGS_ENTITY, userId: PARTICIPANT_ID, cacheLocal: false });
            expect(meetingLinkRead).toEqual({
                via: 'RunViews',
                entity: MEETING_LINKS_ENTITY,
                userId: PARTICIPANT_ID,
                cacheLocal: false,
            });
            expect(spaceItemsRead).toEqual({
                via: 'RunView',
                entity: 'MJ_BizApps_Collaboration: Space Items',
                userId: SYSTEM_ID_M5,
                cacheLocal: false,
            });
            expect(personRead).toEqual({
                via: 'RunView',
                entity: CALENDAR_PEOPLE_ENTITY,
                userId: PARTICIPANT_ID,
                cacheLocal: false,
            });

            // M-05: Missing/null Visibility AND missing Space Item filing MUST both fail closed for Shared-band organizer!
            const NULL_VIS_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa07';
            const UNFILED_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa08';
            tables[MEETINGS_ENTITY].push(
                {
                    ID: NULL_VIS_MEETING_ID,
                    OrganizerPersonID: OTHER_PERSON_ID,
                    SeriesID: null,
                    Status: 'Scheduled',
                    Visibility: null,
                    VideoJoinURL: null,
                },
                {
                    ID: UNFILED_MEETING_ID,
                    OrganizerPersonID: OTHER_PERSON_ID,
                    SeriesID: null,
                    Status: 'Scheduled',
                    Visibility: 'Standard',
                    VideoJoinURL: null,
                },
            );
            tables[MEETING_LINKS_ENTITY].push(
                {
                    ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd07',
                    MeetingID: NULL_VIS_MEETING_ID,
                    SeriesID: null,
                    EntityID: COLLAB_SPACES_ENTITY_ID,
                    RecordID: SPACE_ID,
                },
                {
                    ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd08',
                    MeetingID: UNFILED_MEETING_ID,
                    SeriesID: null,
                    EntityID: COLLAB_SPACES_ENTITY_ID,
                    RecordID: SPACE_ID,
                },
            );
            tables['MJ_BizApps_Collaboration: Space Items'].push({
                ID: 'eeee0000-0000-4000-8000-000000000007',
                SpaceID: SPACE_ID,
                EntityID: '99999999-0000-4000-8000-000000000004',
                Band: 'Shared',
                RecordID: NULL_VIS_MEETING_ID,
            });
            await expect(
                runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: NULL_VIS_MEETING_ID,
                    MeetingTitle: 'Null Visibility Rejected',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN', message: expect.stringContaining('non-standard') });
            await expect(
                runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: UNFILED_MEETING_ID,
                    MeetingTitle: 'Unfiled Space Item Rejected',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN', message: expect.stringContaining('Shared Space Item') });
            expect(delegateCalls.length).toBe(syncCallsBeforeAuthGates);

            // Positive Shared-band organizer test: Shared-band contributor who IS the organizer on a Shared-band
            // Standard meeting succeeds and invokes the canonical bridge once!
            const SHARED_ORG_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa09';
            tables[MEETINGS_ENTITY].push({
                ID: SHARED_ORG_MEETING_ID,
                OrganizerPersonID: OTHER_PERSON_ID,
                SeriesID: null,
                Status: 'Scheduled',
                Visibility: 'Standard',
                VideoJoinURL: null,
            });
            tables[MEETING_LINKS_ENTITY].push({
                ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd09',
                MeetingID: SHARED_ORG_MEETING_ID,
                SeriesID: null,
                EntityID: COLLAB_SPACES_ENTITY_ID,
                RecordID: SPACE_ID,
            });
            tables['MJ_BizApps_Collaboration: Space Items'].push({
                ID: 'eeee0000-0000-4000-8000-000000000009',
                SpaceID: SPACE_ID,
                EntityID: '99999999-0000-4000-8000-000000000004',
                Band: 'Shared',
                RecordID: SHARED_ORG_MEETING_ID,
            });
            await runUpdateCalendarConnection(provider, member, {
                Patch: { outlookConnected: true, teamsAutoLink: true },
            });
            const credsEntity = provider.EntityByName(CREDENTIALS_ENTITY);
            const origCredsPerm = credsEntity?.GetUserPermisions;
            if (credsEntity) {
                credsEntity.GetUserPermisions = () =>
                    ({
                        CanRead: true,
                        CanCreate: false,
                        CanUpdate: false,
                        CanDelete: false,
                    }) as ReturnType<NonNullable<typeof origCredsPerm>>;
            }
            try {
                nextSyncOutcome = {
                    Success: true,
                    OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/shared-organizer-ok',
                    CalendarSynced: true,
                };
                const sharedOrgResult = await runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: SHARED_ORG_MEETING_ID,
                    MeetingTitle: 'Shared Band Organizer Meeting',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                });
                expect(sharedOrgResult.joinUrl).toBe('https://teams.microsoft.com/l/meetup-join/shared-organizer-ok');
                expect(sharedOrgResult.calendarSynced).toBe(true);
                expect(delegateCalls.length).toBe(syncCallsBeforeAuthGates + 1);
                const credRead = observedAuthReads.filter((r) => r.entity === CREDENTIALS_ENTITY).at(-1);
                expect(credRead?.cacheLocal).toBe(false);

                // H-03: Recurring series meeting for Shared-band organizer fails closed when Meeting Series metadata is missing
                const SERIES_M05_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa55';
                const OCCURRENCE_M05_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa56';
                tables[MEETINGS_ENTITY].push({
                    ID: OCCURRENCE_M05_ID,
                    OrganizerPersonID: OTHER_PERSON_ID,
                    SeriesID: SERIES_M05_ID,
                    Status: 'Scheduled',
                    Visibility: 'Standard',
                    VideoJoinURL: null,
                });
                tables[MEETING_LINKS_ENTITY].push({
                    ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd56',
                    MeetingID: OCCURRENCE_M05_ID,
                    SeriesID: SERIES_M05_ID,
                    EntityID: COLLAB_SPACES_ENTITY_ID,
                    RecordID: SPACE_ID,
                });
                tables['MJ_BizApps_Collaboration: Space Items'].push({
                    ID: 'eeee0000-0000-4000-8000-000000000056',
                    SpaceID: SPACE_ID,
                    EntityID: '99999999-0000-4000-8000-000000000004',
                    Band: 'Shared',
                    RecordID: OCCURRENCE_M05_ID,
                });
                await expect(
                    runProvisionMeetingJoinLink(provider, member, {
                        SpaceID: SPACE_ID,
                        MeetingID: OCCURRENCE_M05_ID,
                        MeetingTitle: 'Series Missing Metadata',
                        StartsAtIso: '2026-12-14T15:00:00.000Z',
                        EndsAtIso: '2026-12-14T15:30:00.000Z',
                    }),
                ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN', message: expect.stringContaining('Meeting Series') });

                // H-05 / H-01: Multiple active M365 credentials refuse ambiguous automatic binding (OAuthCredentialID === null)
                tables[CREDENTIALS_ENTITY].push({
                    ID: '77777777-7777-4777-8777-777777777799',
                    Name: 'Second Microsoft Graph OAuth',
                    Category: 'OAuth2',
                    IsActive: true,
                });
                await runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: SHARED_ORG_MEETING_ID,
                    MeetingTitle: 'Ambiguous Credentials Check',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                });
                expect(delegateCalls.at(-1)?.OAuthCredentialID).toBeNull();
                tables[CREDENTIALS_ENTITY].pop();

                // M-06: Legacy explicit host provisioner throwing RemoteOperationError degrades to Manual fallback (never rethrown)
                RegisterCollaborationCalendarProvisioner({
                    Name: 'LegacyThrowingOverride',
                    ProvisionTeamsMeeting: async () => {
                        throw new RemoteOperationError('EXECUTION_ERROR', 'Legacy transient Graph error');
                    },
                });
                const legacyErrFallback = await runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: SHARED_ORG_MEETING_ID,
                    MeetingTitle: 'Legacy Hook RemoteOperationError Fallback',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                });
                expect(legacyErrFallback.joinUrl).toBeNull();
                expect(legacyErrFallback.provider).toBe('Manual');
                expect(legacyErrFallback.calendarSynced).toBe(false);
                expect(legacyErrFallback.icsFallbackAvailable).toBe(true);
                ResetCollaborationCalendarProvisioner();
            } finally {
                if (credsEntity && origCredsPerm) {
                    credsEntity.GetUserPermisions = origCredsPerm;
                }
            }
        } finally {
            provider.RunView = origProviderRunView;
            provider.RunViews = origProviderRunViews;
            WellKnownUserSource.Instance.GetSystemUser = savedSystemUserForAuthGates;
        }

        // Outsider, Guest, and ReadOnly space remain rejected with canonical bridge active
        await expect(
            runProvisionMeetingJoinLink(provider, makeUser(OUTSIDER_ID), {
                SpaceID: SPACE_ID,
                MeetingID: MEETING_ID,
                MeetingTitle: 'Outsider Probe',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runProvisionMeetingJoinLink(provider, makeUser(GUEST_ID), {
                SpaceID: SPACE_ID,
                MeetingID: MEETING_ID,
                MeetingTitle: 'Guest Probe',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: READONLY_SPACE_ID,
                MeetingID: MEETING_ID,
                MeetingTitle: 'ReadOnly Probe',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 7. Partial calendar sync (external event created, local metadata save failed) preserves calendarSynced: true and disables duplicate .ics recommendation
        nextSyncOutcome = {
            Success: false,
            ErrorMessage: 'Local CalendarEventLinks row save failed',
            OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/partial-created-room',
            CalendarSynced: true,
            PartialCalendarSync: true,
        };
        const partialResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Partial Sync Probe',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(partialResult.calendarSynced).toBe(true);
        expect(partialResult.icsFallbackAvailable).toBe(false);
        expect(partialResult.joinUrl).toBe('https://teams.microsoft.com/l/meetup-join/partial-created-room');
        expect(partialResult.provider).toBe('Teams');
        expect(partialResult.reason).toContain('External calendar event was created');

        // 8. Non-Teams URLs (Google Meet, Zoom) preserve joinUrl & calendarSynced without mislabeling as 'Teams'
        nextSyncOutcome = {
            Success: true,
            OnlineMeetingUrl: 'https://meet.google.com/abc-defg-hij',
            CalendarSynced: true,
        };
        const googleMeetResult = await runProvisionMeetingJoinLink(provider, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            CalendarProviderName: 'Gmail',
            MeetingTitle: 'Google Meet Sync',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        expect(googleMeetResult.joinUrl).toBe('https://meet.google.com/abc-defg-hij');
        expect(googleMeetResult.provider).toBe('Manual');
        expect(googleMeetResult.calendarSynced).toBe(true);
        expect(googleMeetResult.reason).toContain('Google Meet');

        // 9. H2: Team-band isolation — organizer downgraded to Shared band is refused on Private meeting AND Team-band SpaceItem
        const PRIVATE_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10';
        const TEAM_ITEM_MEETING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11';
        tables[MEETINGS_ENTITY].push(
            {
                ID: PRIVATE_MEETING_ID,
                OrganizerPersonID: OTHER_PERSON_ID,
                SeriesID: null,
                Status: 'Scheduled',
                Visibility: 'Private',
                VideoJoinURL: null,
            },
            {
                ID: TEAM_ITEM_MEETING_ID,
                OrganizerPersonID: OTHER_PERSON_ID,
                SeriesID: null,
                Status: 'Scheduled',
                Visibility: 'Standard',
                VideoJoinURL: null,
            },
        );
        tables[MEETING_LINKS_ENTITY].push(
            {
                ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd10',
                MeetingID: PRIVATE_MEETING_ID,
                SeriesID: null,
                EntityID: COLLAB_SPACES_ENTITY_ID,
                RecordID: `ID|${SPACE_ID}`,
            },
            {
                ID: 'dddddddd-dddd-4ddd-8ddd-dddddddddd11',
                MeetingID: TEAM_ITEM_MEETING_ID,
                SeriesID: null,
                EntityID: COLLAB_SPACES_ENTITY_ID,
                RecordID: `ID|${SPACE_ID}`,
            },
        );
        tables['MJ_BizApps_Collaboration: Space Items'] = [
            {
                ID: 'eeee0000-0000-4000-8000-000000000011',
                SpaceID: SPACE_ID,
                EntityID: '99999999-0000-4000-8000-000000000004',
                Band: 'Team',
                // H2: lowercase `id|` prefix + mixed-case UUID must match case-insensitively on PostgreSQL and SQL Server
                RecordID: 'id|AAAAAAAA-aaaa-4AaA-8aAa-aaaaaaaaaa11',
            },
        ];

        const savedGetSystemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        try {
            // H1: Without an elevated system user, Shared-band verification MUST fail closed — even for an Owner-type acting user!
            WellKnownUserSource.Instance.GetSystemUser = async () => null;
            await expect(
                runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: TEAM_ITEM_MEETING_ID,
                    MeetingTitle: 'No System User Fail Closed',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

            const sharedOwnerTypeUser = makeUser(PARTICIPANT_ID, 'Owner');
            await expect(
                runProvisionMeetingJoinLink(provider, sharedOwnerTypeUser, {
                    SpaceID: SPACE_ID,
                    MeetingID: TEAM_ITEM_MEETING_ID,
                    MeetingTitle: 'Shared Band Owner Type Without System User',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

            // With elevated system user available, Team-band SpaceItem and Private visibility are both refused for Shared-band organizer
            WellKnownUserSource.Instance.GetSystemUser = async () => makeUser('00000000-0000-4000-8000-000000000000', 'Owner');
            await expect(
                runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: PRIVATE_MEETING_ID,
                    MeetingTitle: 'Private Meeting After Band Downgrade',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

            await expect(
                runProvisionMeetingJoinLink(provider, member, {
                    SpaceID: SPACE_ID,
                    MeetingID: TEAM_ITEM_MEETING_ID,
                    MeetingTitle: 'Team-Band Filed Meeting After Band Downgrade',
                    StartsAtIso: '2026-12-14T15:00:00.000Z',
                    EndsAtIso: '2026-12-14T15:30:00.000Z',
                }),
            ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

            // M1: Standalone delegate returning confirmed calendarSynced=true with an unsafe URL withholds URL while preserving calendarSynced=true & icsFallbackAvailable=false
            RegisterCollaborationMeetingCalendarBridge({
                Name: 'StandaloneUnsafeBridgeTest',
                SyncMeeting: async () => null,
                ProvisionStandaloneJoinLink: async () => ({
                    joinUrl: 'javascript:alert(1)',
                    provider: 'Teams',
                    calendarSynced: true,
                    icsFallbackAvailable: true,
                    reason: 'Standalone synced',
                }),
            });
            const standaloneUnsafe = await runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: SPACE_ID,
                MeetingTitle: 'Standalone Unsafe Synced',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            });
            expect(standaloneUnsafe.joinUrl).toBeNull();
            expect(standaloneUnsafe.provider).toBe('Manual');
            expect(standaloneUnsafe.calendarSynced).toBe(true);
            expect(standaloneUnsafe.icsFallbackAvailable).toBe(false);
        } finally {
            WellKnownUserSource.Instance.GetSystemUser = savedGetSystemUser;
        }

        // 10. H3: Access Every Space grants Space reach ONLY, NEVER meeting administration authority over another organizer's meeting
        const ROOT_AUTH_ID = '1AB4325C-EBD6-44D3-BA0D-2916DCD3320E';
        const ACCESS_EVERY_AUTH_ID = 'DCC5261D-7200-47DC-B19B-E51D42D20A4D';
        const ROLE_EVERY_ID = 'bbbbbbbb-0000-4000-8000-0000000000aa';
        const rootAuth = new AuthorizationInfo();
        rootAuth.ID = ROOT_AUTH_ID;
        rootAuth.Name = 'Collaboration';
        rootAuth.ParentID = '';
        rootAuth.IsActive = true;
        Object.defineProperty(rootAuth, 'UserCanExecute', { value: () => false });
        const accessEveryAuth = new AuthorizationInfo();
        accessEveryAuth.ID = ACCESS_EVERY_AUTH_ID;
        accessEveryAuth.Name = 'Access Every Space';
        accessEveryAuth.ParentID = ROOT_AUTH_ID;
        accessEveryAuth.IsActive = true;
        Object.defineProperty(accessEveryAuth, 'UserCanExecute', {
            value: (u: UserInfo) =>
                (u.UserRoles ?? []).some((ur) => ur.RoleID?.toLowerCase() === ROLE_EVERY_ID.toLowerCase()),
        });
        Object.defineProperty(provider, 'Authorizations', {
            value: [rootAuth, accessEveryAuth],
            configurable: true,
        });
        const spaceReachOnlyUser = makeUser(OUTSIDER_ID, 'User');
        Object.defineProperty(spaceReachOnlyUser, 'UserRoles', {
            value: [{ RoleID: ROLE_EVERY_ID, Role: 'Reader' }],
            configurable: true,
        });
        await expect(
            runProvisionMeetingJoinLink(provider, spaceReachOnlyUser, {
                SpaceID: SPACE_ID,
                MeetingID: MEETING_ID,
                MeetingTitle: 'Non-Organizer AccessEverySpace Attempt',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });

    it('supports dual-dialect SQL Server and PostgreSQL filters including series-linked recurring meetings with hex-letter UUID casing', async () => {
        const HEX_SPACE_ID = '44444444-aaaa-4bbb-8ccc-4444444444ab';
        expect(HEX_SPACE_ID.toUpperCase()).not.toBe(HEX_SPACE_ID.toLowerCase());
        const SERIES_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01';
        const OCCURRENCE_MEETING_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02';
        const ORGANIZER_PERSON_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccc99';
        const COLLAB_SPACES_ENTITY_ID = '3648dc35-1dc4-4ed6-a1a6-5d87271a54db';

        for (const platformKey of ['mssql', 'postgresql'] as const) {
            ResetCollaborationCalendarProvisioner();
            ResetCollaborationMeetingCalendarBridge();

            const capturedFilters: Array<{ entity: string; filter: string }> = [];
            const tables: Record<string, MockRow[]> = {
                [USER_SETTINGS_ENTITY]: [],
                [COMPANY_INTEGRATIONS_ENTITY]: [],
                [CREDENTIALS_ENTITY]: [
                    { ID: '88888888-8888-4888-8888-888888888801', Name: 'Microsoft Graph OAuth', Category: 'OAuth2', IsActive: true },
                ],
                'MJ_BizApps_Collaboration: Spaces': [
                    {
                        ID: HEX_SPACE_ID,
                        OwnerID: OWNER_ID,
                        ParentID: null,
                        InheritsMembership: false,
                        StatusID: null,
                        CalendarSyncProvider: 'Outlook',
                        CalendarSyncBindingID: null,
                    },
                ],
                'MJ_BizApps_Collaboration: Space Members': [],
                'MJ_BizApps_Collaboration: Space Role Types': [],
                'MJ_BizApps_Collaboration: Space Type Status': [],
                [MEETINGS_ENTITY]: [
                    {
                        ID: OCCURRENCE_MEETING_ID,
                        OrganizerPersonID: ORGANIZER_PERSON_ID,
                        SeriesID: SERIES_ID,
                        Status: 'Scheduled',
                        Visibility: 'Standard',
                        VideoJoinURL: null,
                    },
                ],
                // Linked ONLY via SeriesID with lowercase `id|` prefix and mixed-case hex UUID
                [MEETING_LINKS_ENTITY]: [
                    {
                        ID: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
                        MeetingID: null,
                        SeriesID: SERIES_ID,
                        EntityID: COLLAB_SPACES_ENTITY_ID,
                        RecordID: `id|${HEX_SPACE_ID.toUpperCase()}`,
                    },
                ],
                [CALENDAR_PEOPLE_ENTITY]: [
                    { ID: ORGANIZER_PERSON_ID, LinkedUserID: OWNER_ID },
                ],
            };

            const baseProvider = createMockProvider(tables);
            const origRunView = baseProvider.RunView.bind(baseProvider);
            const origRunViews = baseProvider.RunViews.bind(baseProvider);

            // Enforce exact LOWER("RecordID") IN (...) evaluation on PostgreSQL
            const filterRowForDialect = (row: MockRow, filter: string | undefined): boolean => {
                if (!filter || platformKey !== 'postgresql') {
                    return matchesFilter(row, filter);
                }
                const lowerRecordIn = /LOWER\("RecordID"\)\s+IN\s*\(([^)]+)\)/.exec(filter);
                if (lowerRecordIn) {
                    const allowedExact = lowerRecordIn[1]
                        .split(',')
                        .map((s) => s.trim().replace(/^'/, '').replace(/'$/, ''));
                    if (!allowedExact.includes(String(row.RecordID ?? '').toLowerCase())) {
                        return false;
                    }
                }
                return matchesFilter(row, filter);
            };

            Object.defineProperty(baseProvider, 'PlatformKey', { value: platformKey, configurable: true });
            baseProvider.RunView = async <T>(params: RunViewParams): Promise<RunViewResult<T>> => {
                if (params.EntityName && typeof params.ExtraFilter === 'string') {
                    capturedFilters.push({ entity: params.EntityName, filter: params.ExtraFilter });
                }
                if (platformKey === 'postgresql' && params.EntityName === MEETING_LINKS_ENTITY) {
                    const extra = typeof params.ExtraFilter === 'string' ? params.ExtraFilter : undefined;
                    const rows = (tables[MEETING_LINKS_ENTITY] ?? []).filter((r) => filterRowForDialect(r, extra));
                    return {
                        Success: true,
                        Results: rows as T[],
                        UserViewRunID: '',
                        RowCount: rows.length,
                        TotalRowCount: rows.length,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                    };
                }
                return origRunView<T>(params);
            };
            baseProvider.RunViews = async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => {
                for (const p of paramsList) {
                    if (p.EntityName && typeof p.ExtraFilter === 'string') {
                        capturedFilters.push({ entity: p.EntityName, filter: p.ExtraFilter });
                    }
                }
                if (platformKey === 'postgresql') {
                    return Promise.all(
                        paramsList.map((p) => {
                            if (p.EntityName === MEETING_LINKS_ENTITY) {
                                const extra = typeof p.ExtraFilter === 'string' ? p.ExtraFilter : undefined;
                                const rows = (tables[MEETING_LINKS_ENTITY] ?? []).filter((r) => filterRowForDialect(r, extra));
                                return Promise.resolve({
                                    Success: true,
                                    Results: rows,
                                    UserViewRunID: '',
                                    RowCount: rows.length,
                                    TotalRowCount: rows.length,
                                    ExecutionTime: 1,
                                    ErrorMessage: '',
                                });
                            }
                            return origRunView(p);
                        }),
                    );
                }
                return origRunViews(paramsList);
            };

            const owner = makeUser(OWNER_ID);
            await runUpdateCalendarConnection(baseProvider, owner, {
                Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@example.com' },
            });

            RegisterCollaborationMeetingCalendarBridge({
                Name: `DialectBridge-${platformKey}`,
                SyncMeeting: async () => ({
                    Success: true,
                    OnlineMeetingUrl: `https://teams.microsoft.com/l/meetup-join/series-${platformKey}`,
                    CalendarSynced: true,
                }),
            });

            const res = await runProvisionMeetingJoinLink(baseProvider, owner, {
                SpaceID: HEX_SPACE_ID,
                MeetingID: OCCURRENCE_MEETING_ID,
                MeetingTitle: 'Recurring Sync',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            });

            expect(res.provider).toBe('Teams');
            expect(res.calendarSynced).toBe(true);
            expect(res.joinUrl).toBe(`https://teams.microsoft.com/l/meetup-join/series-${platformKey}`);

            const linkFilters = capturedFilters.filter((f) => f.entity === MEETING_LINKS_ENTITY).map((f) => f.filter);
            expect(linkFilters.length).toBeGreaterThanOrEqual(2);
            expect(linkFilters.some((f) => f.includes(`'id|${HEX_SPACE_ID.toLowerCase()}'`))).toBe(true);
            if (platformKey === 'postgresql') {
                expect(linkFilters.some((f) => f.includes('"SeriesID"') && f.includes('LOWER("RecordID") IN ('))).toBe(true);
            } else {
                expect(linkFilters.some((f) => f.includes('[SeriesID]') && f.includes('LOWER([RecordID]) IN ('))).toBe(true);
            }
        }
    });
});
