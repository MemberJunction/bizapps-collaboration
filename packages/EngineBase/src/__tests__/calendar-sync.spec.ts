import { afterEach, describe, expect, it } from 'vitest';
import {
    BaseRemotableOperation,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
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

function makeUser(id: string): UserInfo {
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@meridian.com`,
        Type: 'User',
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
    opts?: { failEntityQuery?: string; failSpaceSave?: boolean },
): IMetadataProvider & IRunViewProvider {
    let seq = 1;
    const nextId = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

    const runOne = <T>(params: RunViewParams): RunViewResult<T> => {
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

    const provider: Partial<IMetadataProvider & IRunViewProvider> = {
        ProviderType: ProviderType.Database,
        Entities: [],
        Authorizations: [],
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
});
