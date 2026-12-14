import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    BaseRemotableOperation,
    type EntityInfo,
    type EntityUserPermissionInfo,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    ServerOperationScopeManager,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import {
    COLLABORATION_CONTACT_PRIVACY_SETTING_KEY,
    CONTACT_PRIVACY_MODES,
    SPACE_CONTACT_PRIVACY_LEVELS,
} from '@mj-biz-apps/collaboration-core';
import {
    GET_CONTACT_PRIVACY_OPERATION_KEY,
    GetContactPrivacyOperation,
    LoadCollaborationContactPrivacyOperations,
    runGetContactPrivacy,
    runUpdateContactPrivacy,
    UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
    UpdateContactPrivacyOperation,
    USER_SETTINGS_ENTITY,
    type UserInfoEnginePreferenceBridge,
} from '../index.js';

interface MockRow {
    ID: string;
    UserID?: string;
    Setting?: string;
    Value?: string | null;
    SpaceID?: string;
    ParentID?: string | null;
    OwnerID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    SpaceRoleTypeID?: string;
    Band?: string;
    Status?: string;
    HideContactEmailFromParticipants?: boolean;
    ContactPrivacyMode?: string;
    ContactPrivacyLevel?: string;
    CanSeeTeamBand?: boolean;
    CanPromoteBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
    IsActive?: boolean;
    Visible?: boolean;
    ReadOnly?: boolean;
}

const CALLER_ID = '11111111-1111-4111-8111-111111111101';
const OTHER_USER_ID = '11111111-1111-4111-8111-111111111102';
const OUTSIDER_ID = '11111111-1111-4111-8111-111111111199';
const SPACE_ID = '44444444-4444-4444-8444-444444444401';
const SECOND_SPACE_ID = '44444444-4444-4444-8444-444444444402';
const ROLE_ID = '22222222-2222-4222-8222-222222222201';
const MEMBER_ROW_ID = '55555555-5555-4555-8555-555555555501';
const SECOND_MEMBER_ROW_ID = '55555555-5555-4555-8555-555555555502';
const OTHER_MEMBER_ROW_ID = '55555555-5555-4555-8555-555555555503';

function makeUser(id: string, opts?: { isMagicLinkAnonymous?: boolean }): UserInfo {
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@meridian.com`,
        Type: 'User',
        IsActive: true,
        IsMagicLinkAnonymous: opts?.isMagicLinkAnonymous ?? false,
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

class MockSpaceMemberEntity implements MockRow {
    public ID = '';
    public SpaceID = '';
    public UserID = '';
    public HideContactEmailFromParticipants = false;
    public ContactPrivacyMode = 'Inherit';
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;

    constructor(private readonly rows: MockRow[]) {}

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        this.ID = found.ID;
        this.SpaceID = found.SpaceID ?? '';
        this.UserID = found.UserID ?? '';
        this.HideContactEmailFromParticipants = Boolean(found.HideContactEmailFromParticipants);
        this.ContactPrivacyMode = found.ContactPrivacyMode ?? 'Inherit';
        return true;
    }

    public async Save(): Promise<boolean> {
        const existing = this.rows.find((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (!existing) return false;
        existing.HideContactEmailFromParticipants = this.HideContactEmailFromParticipants;
        existing.ContactPrivacyMode = this.ContactPrivacyMode;
        return true;
    }
}

function createMockProvider(
    tables: Record<string, MockRow[]>,
    opts?: {
        failEntityQuery?: string;
        canUpdateSpaceMembers?: boolean;
        onGetEntityObject?: (entityName: string, contextUser?: UserInfo) => void;
    },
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
                ErrorMessage: `Simulated query failure for ${params.EntityName}`,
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

    const spaceMembersEntityInfo =
        opts?.canUpdateSpaceMembers !== undefined
            ? ({
                  ID: '77777777-7777-4777-8777-777777777702',
                  Name: 'MJ_BizApps_Collaboration: Space Members',
                  GetUserPermisions: () =>
                      ({ CanUpdate: opts.canUpdateSpaceMembers }) as Partial<EntityUserPermissionInfo> as EntityUserPermissionInfo,
              } as Partial<EntityInfo> as EntityInfo)
            : undefined;

    const provider: Partial<IMetadataProvider & IRunViewProvider> = {
        ProviderType: ProviderType.Database,
        Entities: spaceMembersEntityInfo ? [spaceMembersEntityInfo] : [],
        Authorizations: [],
        EntityByName: (name: string) =>
            name === 'MJ_BizApps_Collaboration: Space Members' ? spaceMembersEntityInfo : undefined,
        RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => runOne<T>(params),
        RunViews: async (paramsList: RunViewParams[]): Promise<RunViewResult[]> =>
            paramsList.map((p) => runOne(p)),
        GetEntityObject: (async <T>(entityName: string, contextUser?: UserInfo): Promise<T> => {
            const actor = contextUser instanceof Object && 'ID' in contextUser ? contextUser : undefined;
            opts?.onGetEntityObject?.(entityName, actor);
            if (entityName === USER_SETTINGS_ENTITY) {
                return new MockUserSettingEntity(tables[USER_SETTINGS_ENTITY], nextId) as T;
            }
            if (entityName === 'MJ_BizApps_Collaboration: Space Members') {
                return new MockSpaceMemberEntity(tables['MJ_BizApps_Collaboration: Space Members']) as T;
            }
            throw new Error(`Unexpected entity ${entityName}`);
        }) as IMetadataProvider['GetEntityObject'],
    };
    return provider as IMetadataProvider & IRunViewProvider;
}

describe('Contact Privacy BaseRemotableOperation RPCs', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });
    it('registers GetContactPrivacy and UpdateContactPrivacy in ClassFactory', () => {
        LoadCollaborationContactPrivacyOperations();
        const getOp = MJGlobal.Instance.ClassFactory.CreateInstance<GetContactPrivacyOperation>(
            BaseRemotableOperation,
            GET_CONTACT_PRIVACY_OPERATION_KEY,
        );
        const updateOp = MJGlobal.Instance.ClassFactory.CreateInstance<UpdateContactPrivacyOperation>(
            BaseRemotableOperation,
            UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
        );
        expect(getOp).toBeInstanceOf(GetContactPrivacyOperation);
        expect(updateOp).toBeInstanceOf(UpdateContactPrivacyOperation);
    });

    it('reads and writes via UserInfoEngine when loaded for caller and syncs SpaceMember.HideContactEmailFromParticipants', async () => {
        const store = new Map<string, string>();
        let flushed = 0;
        const bridge: UserInfoEnginePreferenceBridge = {
            LoadedForUserId: CALLER_ID.toUpperCase(),
            GetSetting: (k) => store.get(k),
            SetSettingDebounced: (k, v) => {
                store.set(k, v);
            },
            FlushPendingSettings: async () => {
                flushed += 1;
            },
        };

        const memberRows: MockRow[] = [
            {
                ID: MEMBER_ROW_ID,
                SpaceID: SPACE_ID,
                UserID: CALLER_ID,
                SpaceRoleTypeID: ROLE_ID,
                Band: 'Shared',
                Status: 'Active',
                    HideContactEmailFromParticipants: false,
                    ContactPrivacyMode: 'Inherit',
                },
            ];
        const teamOnlyMode = CONTACT_PRIVACY_MODES[1];
        const teamOnlyLevel = SPACE_CONTACT_PRIVACY_LEVELS[1];
        const provider = createMockProvider({
            [USER_SETTINGS_ENTITY]: [],
            'MJ_BizApps_Collaboration: Space Members': memberRows,
            'MJ_BizApps_Collaboration: Spaces': [
                {
                    ID: SPACE_ID,
                    ParentID: null,
                    OwnerID: CALLER_ID,
                    InheritsMembership: false,
                    StatusID: null,
                    ContactPrivacyLevel: teamOnlyLevel,
                },
            ],
            'MJ_BizApps_Collaboration: Space Role Types': [
                { ID: ROLE_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Space Type Status': [],
        });

        const caller = makeUser(CALLER_ID);
        const updated = await runUpdateContactPrivacy(
            provider,
            caller,
            {
                Patch: { shareEmail: false, sharePhone: false },
                SpaceID: SPACE_ID,
                ContactPrivacyMode: teamOnlyMode,
            },
            bridge,
        );

        expect(updated.Success).toBe(true);
        expect(updated.SavedVia).toBe('user-info-engine');
        expect(flushed).toBe(1);
        expect(store.has(COLLABORATION_CONTACT_PRIVACY_SETTING_KEY)).toBe(true);
        expect(updated.SpaceMemberSynced).toBe(true);
        expect(updated.SpaceMemberHideEmail).toBe(true);
        expect(memberRows[0].HideContactEmailFromParticipants).toBe(true);
        expect(memberRows[0].ContactPrivacyMode).toBe(teamOnlyMode);

        const loaded = await runGetContactPrivacy(provider, caller, { SpaceID: SPACE_ID }, bridge);
        expect(loaded.Source).toBe('user-info-engine');
        expect(loaded.Preferences.shareEmail).toBe(false);
        expect(loaded.Preferences.sharePhone).toBe(false);
        expect(loaded.SpaceMemberHideEmail).toBe(true);
        expect(loaded.SpaceContactPrivacyLevel).toBe(teamOnlyLevel);
    });

    it('falls back to MJ: User Settings entity save for different server caller and rejects anonymous magic-link sessions', async () => {
        const userSettingsRows: MockRow[] = [];
        const provider = createMockProvider({
            [USER_SETTINGS_ENTITY]: userSettingsRows,
            'MJ_BizApps_Collaboration: Space Members': [],
            'MJ_BizApps_Collaboration: Spaces': [],
        });

        const bridgeLoadedForOther: UserInfoEnginePreferenceBridge = {
            LoadedForUserId: OTHER_USER_ID,
            GetSetting: () => undefined,
            SetSettingDebounced: () => {},
            FlushPendingSettings: async () => {},
        };

        const res = await runUpdateContactPrivacy(
            provider,
            makeUser(CALLER_ID),
            { Patch: { shareEmail: false, hideContactOnMagicLink: true } },
            bridgeLoadedForOther,
        );
        expect(res.Success).toBe(true);
        expect(res.SavedVia).toBe('entity-save');
        expect(userSettingsRows.length).toBe(1);
        expect(userSettingsRows[0].Setting).toBe(COLLABORATION_CONTACT_PRIVACY_SETTING_KEY);

        const anon = makeUser(CALLER_ID, { isMagicLinkAnonymous: true });
        await expect(runGetContactPrivacy(provider, anon, {})).rejects.toMatchObject({
            ResultCode: 'FORBIDDEN',
        });
    });

    it('rejects outsider SpaceID (B-P0-4), supports ApplyToAllSpaces (F-P0-4), and fails closed on query error (B-P2-2)', async () => {
        const userSettingsRows: MockRow[] = [];
        const memberRows: MockRow[] = [
            {
                ID: MEMBER_ROW_ID,
                SpaceID: SPACE_ID,
                UserID: CALLER_ID,
                SpaceRoleTypeID: ROLE_ID,
                Band: 'Shared',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
            {
                ID: SECOND_MEMBER_ROW_ID,
                SpaceID: SECOND_SPACE_ID,
                UserID: CALLER_ID,
                SpaceRoleTypeID: ROLE_ID,
                Band: 'Shared',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
            {
                ID: OTHER_MEMBER_ROW_ID,
                SpaceID: SPACE_ID,
                UserID: OTHER_USER_ID,
                SpaceRoleTypeID: ROLE_ID,
                Band: 'Shared',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Visible',
            },
        ];
        const teamOnlyMode = CONTACT_PRIVACY_MODES[1];
        const teamOnlyLevel = SPACE_CONTACT_PRIVACY_LEVELS[1];
        const spacesRows: MockRow[] = [
            {
                ID: SPACE_ID,
                ParentID: null,
                OwnerID: OTHER_USER_ID,
                InheritsMembership: false,
                StatusID: null,
                ContactPrivacyLevel: teamOnlyLevel,
            },
            {
                ID: SECOND_SPACE_ID,
                ParentID: null,
                OwnerID: OTHER_USER_ID,
                InheritsMembership: false,
                StatusID: null,
                ContactPrivacyLevel: 'Standard',
            },
        ];
        const tables: Record<string, MockRow[]> = {
            [USER_SETTINGS_ENTITY]: userSettingsRows,
            'MJ_BizApps_Collaboration: Space Members': memberRows,
            'MJ_BizApps_Collaboration: Spaces': spacesRows,
            'MJ_BizApps_Collaboration: Space Role Types': [
                { ID: ROLE_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Space Type Status': [],
        };
        const provider = createMockProvider(tables);

        // B-P0-4: outsider passing SpaceID is rejected BEFORE writing any user setting
        await expect(
            runGetContactPrivacy(provider, makeUser(OUTSIDER_ID), { SpaceID: SPACE_ID }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        await expect(
            runUpdateContactPrivacy(provider, makeUser(OUTSIDER_ID), {
                Patch: { shareEmail: false },
                SpaceID: SPACE_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        expect(userSettingsRows.length).toBe(0);

        // Invalid ContactPrivacyMode (including 'Standard' which belongs only to Space.ContactPrivacyLevel) fails validation with exact message (Smaller #2c)
        await expect(
            runUpdateContactPrivacy(provider, makeUser(CALLER_ID), {
                Patch: { shareEmail: false },
                ContactPrivacyMode: 'Standard' as 'Inherit',
            }),
        ).rejects.toMatchObject({
            ResultCode: 'VALIDATION_ERROR',
            message: 'ContactPrivacyMode must be Inherit, Team Only, or Private.',
        });

        // F-P0-4: ApplyToAllSpaces with SpaceID: null updates ALL active SpaceMember rows for caller, never touching other users
        const bulk = await runUpdateContactPrivacy(provider, makeUser(CALLER_ID), {
            Patch: { shareEmail: false },
            ContactPrivacyMode: teamOnlyMode,
            ApplyToAllSpaces: true,
        });
        expect(bulk.Success).toBe(true);
        expect(bulk.SpaceMemberSynced).toBe(true);
        expect(bulk.SyncedSpaceCount).toBe(2);
        expect(bulk.SpaceMemberHideEmail).toBe(true);
        expect(bulk.SpaceMemberContactPrivacyMode).toBe(teamOnlyMode);
        expect(memberRows[0].HideContactEmailFromParticipants).toBe(true);
        expect(memberRows[1].HideContactEmailFromParticipants).toBe(true);
        expect(memberRows[1].ContactPrivacyMode).toBe(teamOnlyMode);
        expect(memberRows[2].HideContactEmailFromParticipants).toBe(false);
        expect(memberRows[2].ContactPrivacyMode).toBe('Visible');

        // B-P2-2: RunView failure on Space Members fails closed with EXECUTION_ERROR
        const failingMemberQueryProvider = createMockProvider(tables, {
            failEntityQuery: 'MJ_BizApps_Collaboration: Space Members',
        });
        await expect(
            runGetContactPrivacy(failingMemberQueryProvider, makeUser(CALLER_ID), { SpaceID: SPACE_ID }),
        ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
    });

    it('passes caller auth.userId (not System.ID) in RunWithAuthority under privilegedUser fallback (REQ #3 Part 2) and preserves HideContactEmailFromParticipants on unrelated patch (Smaller #2a)', async () => {
        const systemUserId = '00000000-0000-0000-0000-000000000000';
        vi.spyOn(WellKnownUserSource.Instance, 'GetSystemUser').mockResolvedValue(makeUser(systemUserId));

        const scopeSpy = vi.spyOn(ServerOperationScopeManager.Instance, 'RunWithAuthority');
        const entitySaveUsers: string[] = [];

        const memberRows: MockRow[] = [
            {
                ID: MEMBER_ROW_ID,
                SpaceID: SPACE_ID,
                UserID: CALLER_ID,
                SpaceRoleTypeID: ROLE_ID,
                Band: 'Shared',
                Status: 'Active',
                HideContactEmailFromParticipants: true,
                ContactPrivacyMode: 'Inherit',
            },
        ];
        const tables: Record<string, MockRow[]> = {
            [USER_SETTINGS_ENTITY]: [
                {
                    ID: '77777777-7777-4777-8777-777777777701',
                    UserID: CALLER_ID,
                    Setting: COLLABORATION_CONTACT_PRIVACY_SETTING_KEY,
                    Value: JSON.stringify({ shareEmail: true, sharePhone: true, hideContactOnMagicLink: true }),
                },
            ],
            'MJ_BizApps_Collaboration: Space Members': memberRows,
            'MJ_BizApps_Collaboration: Spaces': [
                {
                    ID: SPACE_ID,
                    ParentID: null,
                    OwnerID: OTHER_USER_ID,
                    InheritsMembership: false,
                    StatusID: null,
                    ContactPrivacyLevel: 'Standard',
                },
            ],
            'MJ_BizApps_Collaboration: Space Role Types': [
                { ID: ROLE_ID, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
            ],
            'MJ_BizApps_Collaboration: Space Type Status': [],
        };

        const provider = createMockProvider(tables, {
            canUpdateSpaceMembers: false,
            onGetEntityObject: (entityName, contextUser) => {
                if (entityName === 'MJ_BizApps_Collaboration: Space Members' && contextUser?.ID) {
                    entitySaveUsers.push(contextUser.ID);
                }
            },
        });

        // 1. Smaller #2a: Patching { sharePhone: false } when seat has HideContactEmailFromParticipants: true & user pref shareEmail: true
        // MUST preserve HideContactEmailFromParticipants: true untouched!
        const phoneOnly = await runUpdateContactPrivacy(provider, makeUser(CALLER_ID), {
            Patch: { sharePhone: false },
            SpaceID: SPACE_ID,
        });
        expect(phoneOnly.Success).toBe(true);
        expect(phoneOnly.Preferences.sharePhone).toBe(false);
        expect(phoneOnly.Preferences.shareEmail).toBe(true);
        expect(phoneOnly.SpaceMemberHideEmail).toBe(true);
        expect(memberRows[0].HideContactEmailFromParticipants).toBe(true);

        // 2. Patching { sharePhone: false } WITH ContactPrivacyMode: 'Private' under privilegedUser fallback:
        //    - GetEntityObject uses privilegedUser (systemUserId)
        //    - RunWithAuthority receives userId = CALLER_ID (NOT systemUserId!) so SpaceMemberEntityServer self-only gate succeeds
        //    - HideContactEmailFromParticipants remains true untouched!
        const modeWithPhone = await runUpdateContactPrivacy(provider, makeUser(CALLER_ID), {
            Patch: { sharePhone: false },
            SpaceID: SPACE_ID,
            ContactPrivacyMode: 'Private',
        });
        expect(modeWithPhone.Success).toBe(true);
        expect(modeWithPhone.SpaceMemberSynced).toBe(true);
        expect(modeWithPhone.SpaceMemberHideEmail).toBe(true);
        expect(modeWithPhone.SpaceMemberContactPrivacyMode).toBe('Private');
        expect(memberRows[0].HideContactEmailFromParticipants).toBe(true);
        expect(memberRows[0].ContactPrivacyMode).toBe('Private');
        expect(entitySaveUsers).toContain(systemUserId);
        expect(scopeSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                operationKey: UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
                userId: CALLER_ID,
            }),
            expect.any(Function),
        );
    });
});
