import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AuthorizationInfo,
    BaseRemotableOperation,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { MJGlobal, UUIDsEqual } from '@memberjunction/global';
import { PRIORITIES_OKRS_CONFIG_KEY, type SpacePrioritiesPayload } from '@mj-biz-apps/collaboration-core';
import {
    buildSpaceTeamPrioritiesSettingKey,
    GET_SPACE_PRIORITIES_OPERATION_KEY,
    GetSpacePrioritiesAndKpisOperation,
    LoadCollaborationPrioritiesOperations,
    runGetSpacePrioritiesAndKpis,
    runSaveSpacePriorityOrKpi,
    SAVE_SPACE_PRIORITY_OPERATION_KEY,
    SaveSpacePriorityOrKpiOperation,
    USER_SETTINGS_ENTITY,
} from '../index.js';

interface MockRow {
    ID: string;
    SpaceID?: string;
    ParentID?: string | null;
    OrganizationID?: string | null;
    SpaceTypeID?: string;
    OwnerID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    ClosedAt?: string | Date | null;
    Configuration?: string | null;
    PriorityLevel?: 'Low' | 'Normal' | 'High' | 'Critical';
    ObjectiveSummary?: string | null;
    KpiTargetSummary?: string | null;
    UserID?: string;
    Setting?: string;
    Value?: string | null;
    SpaceRoleTypeID?: string;
    Band?: 'Shared' | 'Team';
    Status?: string;
    CanSeeTeamBand?: boolean;
    CanPromoteBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
    IsActive?: boolean;
    RecordID?: string;
}

const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';
const STAFF_ID = '11111111-1111-4111-8111-111111111101';
const TEAM_CONTRIBUTOR_ID = '11111111-1111-4111-8111-111111111103';
const CLIENT_ID = '11111111-1111-4111-8111-111111111102';
const OUTSIDER_ID = '11111111-1111-4111-8111-111111111199';
const SPACE_ID = '44444444-4444-4444-8444-444444444401';
const ROLE_STAFF_ID = '22222222-2222-4222-8222-222222222201';
const ROLE_TEAM_NOPROMOTE_ID = '22222222-2222-4222-8222-222222222203';
const ROLE_CLIENT_ID = '22222222-2222-4222-8222-222222222202';
const TASK_SHARED_ID = 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TASK_TEAM_ID = 'aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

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

class MockSpaceEntity implements MockRow {
    public ID = '';
    public Configuration: string | null = null;
    public PriorityLevel: 'Low' | 'Normal' | 'High' | 'Critical' = 'Normal';
    public ObjectiveSummary: string | null = null;
    public KpiTargetSummary: string | null = null;
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;

    constructor(
        private readonly rows: MockRow[],
        private readonly opts?: {
            failSpaceSave?: boolean;
            onSpaceLoad?: (row: MockRow) => void;
            onSpaceSave?: () => void;
        },
    ) {}

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        this.opts?.onSpaceLoad?.(found);
        this.ID = found.ID;
        this.Configuration = found.Configuration ?? null;
        this.PriorityLevel = found.PriorityLevel ?? 'Normal';
        this.ObjectiveSummary = found.ObjectiveSummary ?? null;
        this.KpiTargetSummary = found.KpiTargetSummary ?? null;
        return true;
    }

    public async Save(): Promise<boolean> {
        this.opts?.onSpaceSave?.();
        if (this.opts?.failSpaceSave) {
            this.LatestResult = { CompleteMessage: 'Simulated Space save failure' };
            return false;
        }
        const existing = this.rows.find((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (!existing) return false;
        existing.Configuration = this.Configuration;
        existing.PriorityLevel = this.PriorityLevel;
        existing.ObjectiveSummary = this.ObjectiveSummary;
        existing.KpiTargetSummary = this.KpiTargetSummary;
        return true;
    }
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
        private readonly opts?: {
            failUserSettingSave?: boolean;
            onUserSettingSave?: () => void;
        },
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
        this.opts?.onUserSettingSave?.();
        if (this.opts?.failUserSettingSave) {
            this.LatestResult = { CompleteMessage: 'Simulated UserSetting save failure' };
            return false;
        }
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

    public async Delete(): Promise<boolean> {
        const idx = this.rows.findIndex((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (idx >= 0) {
            this.rows.splice(idx, 1);
            return true;
        }
        return false;
    }
}

function createHarness(opts?: {
    failSpaceSave?: boolean;
    failUserSettingSave?: boolean;
    onSpaceLoad?: (row: MockRow) => void;
    onSpaceSave?: () => void;
    onUserSettingSave?: () => void;
}) {
    let seq = 1;
    const nextId = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

    const sharedInitialPayload: SpacePrioritiesPayload = {
        metrics: [
            {
                id: 'kpi-shared',
                title: 'Client Launch Readiness',
                group: 'Delivery',
                current: 85,
                target: 100,
                prefix: '',
                suffix: '%',
                band: 'Shared',
                updatedAtIso: '2026-12-11T10:00:00.000Z',
            },
        ],
        priorities: [
            {
                id: 'okr-shared',
                title: 'Complete Phase 1 Rollout',
                group: 'Q1',
                band: 'Shared',
                rollupMode: 'tasks',
                current: 0,
                target: 100,
                unit: '%',
                linkedTaskIds: [TASK_SHARED_ID, TASK_TEAM_ID],
            },
        ],
    };

    const teamInitialPayload = {
        version: 1,
        metrics: [
            {
                id: 'kpi-team',
                title: 'Confidential Gross Margin',
                group: 'Finance',
                current: 43,
                target: 40,
                prefix: '',
                suffix: '%',
                band: 'Team',
                updatedAtIso: '2026-12-11T10:00:00.000Z',
            },
        ],
        priorities: [
            {
                id: 'okr-team',
                title: 'Protect Partner Utilization',
                group: 'Internal',
                band: 'Team',
                rollupMode: 'metric',
                current: 78,
                target: 80,
                unit: '%',
                linkedTaskIds: [TASK_TEAM_ID],
            },
        ],
    };

    const tables: Record<string, MockRow[]> = {
        'MJ_BizApps_Collaboration: Spaces': [
            {
                ID: SPACE_ID,
                ParentID: null,
                SpaceTypeID: '55555555-5555-4555-8555-555555555501',
                OwnerID: STAFF_ID,
                InheritsMembership: false,
                StatusID: null,
                Configuration: JSON.stringify({
                    StorageAccountID: 'keep-me',
                    [PRIORITIES_OKRS_CONFIG_KEY]: sharedInitialPayload,
                }),
                PriorityLevel: 'High',
                ObjectiveSummary: 'Complete Phase 1 Rollout',
                KpiTargetSummary: 'Client Launch Readiness: 85% / 100%',
            },
        ],
        'MJ_BizApps_Collaboration: Space Members': [
            {
                ID: '88888888-8888-4888-8888-888888888801',
                SpaceID: SPACE_ID,
                UserID: STAFF_ID,
                SpaceRoleTypeID: ROLE_STAFF_ID,
                Band: 'Team',
                Status: 'Active',
            },
            {
                ID: '88888888-8888-4888-8888-888888888803',
                SpaceID: SPACE_ID,
                UserID: TEAM_CONTRIBUTOR_ID,
                SpaceRoleTypeID: ROLE_TEAM_NOPROMOTE_ID,
                Band: 'Team',
                Status: 'Active',
            },
            {
                ID: '88888888-8888-4888-8888-888888888802',
                SpaceID: SPACE_ID,
                UserID: CLIENT_ID,
                SpaceRoleTypeID: ROLE_CLIENT_ID,
                Band: 'Shared',
                Status: 'Active',
            },
        ],
        'MJ_BizApps_Collaboration: Space Role Types': [
            {
                ID: ROLE_STAFF_ID,
                CanSeeTeamBand: true,
                CanPromoteBand: true,
                IsOwnerRole: true,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_TEAM_NOPROMOTE_ID,
                CanSeeTeamBand: true,
                CanPromoteBand: false,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_CLIENT_ID,
                CanSeeTeamBand: false,
                CanPromoteBand: false,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
        ],
        'MJ_BizApps_Collaboration: Space Type Status': [],
        'MJ_BizApps_Collaboration: Space Items': [
            {
                ID: '99999999-9999-4999-8999-000000000001',
                SpaceID: SPACE_ID,
                Band: 'Team',
                RecordID: `ID|${TASK_TEAM_ID}`,
            },
            {
                ID: '99999999-9999-4999-8999-000000000002',
                SpaceID: SPACE_ID,
                Band: 'Shared',
                RecordID: `ID|${TASK_SHARED_ID}`,
            },
        ],
        [USER_SETTINGS_ENTITY]: [
            {
                ID: '77777777-7777-4777-8777-000000000001',
                UserID: SYSTEM_USER_ID,
                Setting: buildSpaceTeamPrioritiesSettingKey(SPACE_ID),
                Value: JSON.stringify(teamInitialPayload),
            },
        ],
    };

    const runOne = <T>(params: RunViewParams): RunViewResult<T> => {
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
                return new MockSpaceEntity(tables['MJ_BizApps_Collaboration: Spaces'], opts) as T;
            }
            if (entityName === USER_SETTINGS_ENTITY) {
                return new MockUserSettingEntity(tables[USER_SETTINGS_ENTITY], nextId, opts) as T;
            }
            throw new Error(`Unexpected entity ${entityName}`);
        },
    };

    return { tables, provider: provider as IMetadataProvider & IRunViewProvider };
}

describe('Priorities, OKRs & KPI Scorecard BaseRemotableOperation RPCs', () => {
    beforeEach(() => {
        vi.spyOn(WellKnownUserSource.Instance, 'GetSystemUser').mockResolvedValue(makeUser(SYSTEM_USER_ID));
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('registers priorities operations in ClassFactory and declares MJ: User Settings in AuthorizedWriteEntities', () => {
        LoadCollaborationPrioritiesOperations();
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, GET_SPACE_PRIORITIES_OPERATION_KEY),
        ).toBeInstanceOf(GetSpacePrioritiesAndKpisOperation);
        const saveOp = MJGlobal.Instance.ClassFactory.CreateInstance<SaveSpacePriorityOrKpiOperation>(
            BaseRemotableOperation,
            SAVE_SPACE_PRIORITY_OPERATION_KEY,
        );
        expect(saveOp).toBeInstanceOf(SaveSpacePriorityOrKpiOperation);
        expect(saveOp?.AuthorizedWriteEntities).toContain('MJ_BizApps_Collaboration: Spaces');
        expect(saveOp?.AuthorizedWriteEntities).toContain(USER_SETTINGS_ENTITY);
    });

    it('strictly strips Team metrics, Team priorities, and linked Team tasks for Shared-band viewers server-side', async () => {
        const { provider } = createHarness();

        const clientView = await runGetSpacePrioritiesAndKpis(provider, makeUser(CLIENT_ID), { SpaceID: SPACE_ID });
        expect(clientView.CanSeeTeamBand).toBe(false);
        expect(clientView.Payload.metrics.map((m) => m.id)).toEqual(['kpi-shared']);
        expect(clientView.Payload.priorities.map((p) => p.id)).toEqual(['okr-shared']);
        expect(clientView.Payload.priorities[0].linkedTaskIds).toEqual([TASK_SHARED_ID]);

        const staffView = await runGetSpacePrioritiesAndKpis(provider, makeUser(STAFF_ID), { SpaceID: SPACE_ID });
        expect(staffView.CanSeeTeamBand).toBe(true);
        expect(staffView.Payload.metrics.length).toBe(2);
        expect(staffView.Payload.priorities.length).toBe(2);
        expect(staffView.Payload.priorities[0].linkedTaskIds).toEqual([TASK_SHARED_ID, TASK_TEAM_ID]);

        await expect(
            runGetSpacePrioritiesAndKpis(provider, makeUser(OUTSIDER_ID), { SpaceID: SPACE_ID }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });

    it('persists into Space.Configuration preserving other keys, syncs Shared-only summaries, and blocks Team mutations by Shared callers', async () => {
        const { tables, provider } = createHarness();

        // Shared caller cannot create or delete Team-band items
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(CLIENT_ID), {
                SpaceID: SPACE_ID,
                Action: 'upsert-metric',
                Metric: {
                    id: 'kpi-sneaky',
                    title: 'Sneaky Team Metric',
                    group: 'Finance',
                    current: 1,
                    target: 2,
                    prefix: '',
                    suffix: '',
                    band: 'Team',
                    updatedAtIso: '2026-12-11T12:00:00.000Z',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(CLIENT_ID), {
                SpaceID: SPACE_ID,
                Action: 'delete-priority',
                PriorityID: 'okr-team',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Staff saves a new Shared metric with F-P0-6 metadata -> Space.Configuration holds ONLY Shared items!
        const saved = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            PriorityLevel: 'Critical',
            Metric: {
                id: 'kpi-nps',
                title: 'Client NPS',
                group: 'Success',
                current: 72,
                target: 75,
                prefix: '',
                metricPrefix: '+',
                suffix: ' pts',
                band: 'Shared',
                updatedAtIso: '2026-12-11T14:00:00.000Z',
            },
        });
        expect(saved.Success).toBe(true);
        expect(saved.PriorityLevel).toBe('Critical');
        expect(saved.Payload.metrics.length).toBe(3);

        const spaceRow = tables['MJ_BizApps_Collaboration: Spaces'][0];
        const persistedConfig = JSON.parse(spaceRow.Configuration ?? '{}') as Record<string, object | string>;
        expect(persistedConfig['StorageAccountID']).toBe('keep-me');
        // Critical B-P0-2 assertion: Space.Configuration MUST NEVER store Team items!
        const storedPrioritiesConfig = persistedConfig[PRIORITIES_OKRS_CONFIG_KEY] as SpacePrioritiesPayload;
        expect(storedPrioritiesConfig.metrics.every((m) => m.band === 'Shared')).toBe(true);
        expect(storedPrioritiesConfig.metrics.map((m) => m.id)).toEqual(['kpi-shared', 'kpi-nps']);
        expect(storedPrioritiesConfig.priorities.every((p) => p.band === 'Shared')).toBe(true);
        expect(spaceRow.ObjectiveSummary).toBe('Complete Phase 1 Rollout');
        expect(spaceRow.ObjectiveSummary).not.toContain('Partner Utilization');
        expect(spaceRow.KpiTargetSummary).toContain('Client NPS: +72 pts / +75 pts');
        expect(spaceRow.KpiTargetSummary).not.toContain('Confidential Gross Margin');

        // Client (Shared contributor without CanPromoteBand) is FORBIDDEN from editing PriorityLevel or Shared items!
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(CLIENT_ID), {
                SpaceID: SPACE_ID,
                Action: 'upsert-priority',
                PriorityLevel: 'Low',
                Priority: {
                    id: 'okr-client-hijack',
                    title: 'Unauthorized Shared OKR',
                    group: 'Q1',
                    band: 'Shared',
                    rollupMode: 'metric',
                    current: 1,
                    target: 10,
                    unit: '%',
                    linkedTaskIds: [],
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });

    it('isolates Team-band priorities strictly into System MJ: User Settings and supports extended OKR fields (F-P0-6)', async () => {
        const { tables, provider } = createHarness();
        const settingKey = buildSpaceTeamPrioritiesSettingKey(SPACE_ID);

        // Team contributor WITHOUT CanPromoteBand CANNOT change PriorityLevel or Shared items
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(TEAM_CONTRIBUTOR_ID), {
                SpaceID: SPACE_ID,
                Action: 'upsert-priority',
                PriorityLevel: 'Low',
                Priority: {
                    id: 'okr-shared-escalate',
                    title: 'Should Be Forbidden',
                    group: 'Q1',
                    band: 'Shared',
                    rollupMode: 'metric',
                    current: 0,
                    target: 10,
                    unit: '%',
                    linkedTaskIds: [],
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Owner/Staff writes Team-band OKR with F-P0-6 description, ownerName, dueDate, metricPrefix
        const teamSaved = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-priority',
            Priority: {
                id: 'okr-team-margin',
                title: 'Confidential Margin Target',
                group: 'Internal',
                band: 'Team',
                rollupMode: 'metric',
                current: 42,
                target: 50,
                unit: 'k',
                linkedTaskIds: [],
                description: 'Internal profitability target',
                ownerName: 'Ada Vance',
                dueDate: '2026-12-31',
                metricPrefix: '$',
            },
        });
        expect(teamSaved.Success).toBe(true);
        const createdTeamOkr = teamSaved.Payload.priorities.find((p) => p.id === 'okr-team-margin');
        expect(createdTeamOkr?.description).toBe('Internal profitability target');
        expect(createdTeamOkr?.ownerName).toBe('Ada Vance');
        expect(createdTeamOkr?.dueDate).toBe('2026-12-31');
        expect(createdTeamOkr?.metricPrefix).toBe('$');

        // Verify Space.Configuration contains ZERO Team items while System User Settings holds Team items
        const spaceRow = tables['MJ_BizApps_Collaboration: Spaces'][0];
        const persistedConfig = JSON.parse(spaceRow.Configuration ?? '{}') as Record<string, SpacePrioritiesPayload>;
        expect(persistedConfig[PRIORITIES_OKRS_CONFIG_KEY].priorities.map((p) => p.id)).toEqual(['okr-shared']);
        expect(persistedConfig[PRIORITIES_OKRS_CONFIG_KEY].metrics.map((m) => m.id)).toEqual(['kpi-shared']);

        const settingRow = tables[USER_SETTINGS_ENTITY].find((r) => r.Setting === settingKey);
        expect(settingRow).toBeDefined();
        expect(settingRow?.Value).toContain('okr-team-margin');
        expect(settingRow?.Value).toContain('Confidential Margin Target');

        // Client still receives ZERO Team items and zero leaked summaries
        const clientView = await runGetSpacePrioritiesAndKpis(provider, makeUser(CLIENT_ID), { SpaceID: SPACE_ID });
        expect(clientView.CanSeeTeamBand).toBe(false);
        expect(clientView.Payload.priorities.map((p) => p.id)).toEqual(['okr-shared']);
        expect(clientView.Payload.metrics.map((m) => m.id)).toEqual(['kpi-shared']);
    });

    it('strips Team-band linkedTaskIds before saving Space.Configuration on upsert-priority and replace-all (REQ #6)', async () => {
        const { tables, provider } = createHarness();

        // 1. Upserting a Shared priority containing a Team task ID strips TASK_TEAM_ID before persisting Space.Configuration
        const upserted = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-priority',
            Priority: {
                id: 'okr-shared-new',
                title: 'Joint Onboarding',
                group: 'Delivery',
                band: 'Shared',
                rollupMode: 'tasks',
                current: 0,
                target: 100,
                unit: '%',
                linkedTaskIds: [TASK_SHARED_ID, TASK_TEAM_ID],
            },
        });
        expect(upserted.Success).toBe(true);
        const spaceConfigAfterUpsert = tables['MJ_BizApps_Collaboration: Spaces'][0].Configuration ?? '';
        expect(spaceConfigAfterUpsert).not.toContain(TASK_TEAM_ID);
        expect(spaceConfigAfterUpsert).toContain(TASK_SHARED_ID);

        // 2. replace-all with a Team task ID on a Shared priority ALSO strips it from Space.Configuration
        //    while preserving Team task IDs on Team priorities in MJ: User Settings
        await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'replace-all',
            Payload: {
                metrics: [],
                priorities: [
                    {
                        id: 'okr-shared-replace',
                        title: 'Replaced Shared OKR',
                        group: 'Delivery',
                        band: 'Shared',
                        rollupMode: 'tasks',
                        current: 0,
                        target: 100,
                        unit: '%',
                        linkedTaskIds: [TASK_SHARED_ID, TASK_TEAM_ID.toUpperCase()],
                    },
                    {
                        id: 'okr-team-replace',
                        title: 'Replaced Team OKR',
                        group: 'Internal',
                        band: 'Team',
                        rollupMode: 'tasks',
                        current: 0,
                        target: 100,
                        unit: '%',
                        linkedTaskIds: [TASK_TEAM_ID],
                    },
                ],
            },
        });
        const spaceConfigAfterReplace = tables['MJ_BizApps_Collaboration: Spaces'][0].Configuration ?? '';
        expect(spaceConfigAfterReplace.toLowerCase()).not.toContain(TASK_TEAM_ID.toLowerCase());
        expect(spaceConfigAfterReplace.toLowerCase()).toContain(TASK_SHARED_ID.toLowerCase());
        const teamSetting = tables[USER_SETTINGS_ENTITY].find(
            (r) => r.Setting === buildSpaceTeamPrioritiesSettingKey(SPACE_ID) && UUIDsEqual(String(r.UserID), SYSTEM_USER_ID),
        );
        expect(teamSetting?.Value?.toLowerCase()).toContain(TASK_TEAM_ID.toLowerCase());
    });

    it('preserves description, ownerName, and dueDate on KPI metrics in upsert-metric and replace-all (Smaller #3b)', async () => {
        const { tables, provider } = createHarness();

        const upserted = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            Metric: {
                id: 'kpi-rich-1',
                title: 'Customer Retention',
                group: 'Success',
                current: 94,
                target: 95,
                prefix: '',
                suffix: '%',
                band: 'Shared',
                updatedAtIso: '2026-12-13T10:00:00.000Z',
                description: 'Net logo retention across Q4 cohort',
                ownerName: 'Ada Vance',
                dueDate: '2026-12-31',
            },
        });
        const foundUpserted = upserted.Payload.metrics.find((m) => m.id === 'kpi-rich-1');
        expect(foundUpserted?.description).toBe('Net logo retention across Q4 cohort');
        expect(foundUpserted?.ownerName).toBe('Ada Vance');
        expect(foundUpserted?.dueDate).toBe('2026-12-31');

        const replaced = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'replace-all',
            Payload: {
                metrics: [
                    {
                        id: 'kpi-rich-team',
                        title: 'Internal CAC Payback',
                        group: 'Finance',
                        current: 9,
                        target: 12,
                        prefix: '',
                        suffix: ' mo',
                        band: 'Team',
                        updatedAtIso: '2026-12-13T11:00:00.000Z',
                        description: 'Confidential finance metric',
                        ownerName: 'CFO Team',
                        dueDate: '2027-01-15',
                    },
                ],
                priorities: [],
            },
        });
        const teamMetric = replaced.Payload.metrics.find((m) => m.id === 'kpi-rich-team');
        expect(teamMetric?.description).toBe('Confidential finance metric');
        expect(teamMetric?.ownerName).toBe('CFO Team');
        expect(teamMetric?.dueDate).toBe('2027-01-15');

        const settingRow = tables[USER_SETTINGS_ENTITY].find(
            (r) => r.Setting === buildSpaceTeamPrioritiesSettingKey(SPACE_ID),
        );
        expect(settingRow?.Value).toContain('Confidential finance metric');
        expect(settingRow?.Value).toContain('CFO Team');
        expect(settingRow?.Value).toContain('2027-01-15');
    });

    it('enforces System user fail-closed, fresh Space.Configuration merge, Array.isArray guard, and atomic cross-band / legacy Team migration (Smaller #7)', async () => {
        // 1. Fail closed (EXECUTION_ERROR) when GetSystemUser returns null (NEVER falls back to actingUser.ID!)
        vi.spyOn(WellKnownUserSource.Instance, 'GetSystemUser').mockResolvedValue(null);
        const { tables: nullSysTables, provider: nullSysProvider } = createHarness();
        await expect(
            runGetSpacePrioritiesAndKpis(nullSysProvider, makeUser(STAFF_ID), { SpaceID: SPACE_ID }),
        ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
        await expect(
            runSaveSpacePriorityOrKpi(nullSysProvider, makeUser(STAFF_ID), {
                SpaceID: SPACE_ID,
                Action: 'upsert-metric',
                Metric: {
                    id: 'kpi-team-fail',
                    title: 'Should Fail Closed',
                    group: 'Finance',
                    current: 1,
                    target: 2,
                    prefix: '',
                    suffix: '',
                    band: 'Team',
                    updatedAtIso: '2026-12-13T12:00:00.000Z',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
        expect(
            nullSysTables[USER_SETTINGS_ENTITY].some((r) => UUIDsEqual(String(r.UserID), STAFF_ID)),
        ).toBe(false);

        // Restore System user for remaining checks
        vi.spyOn(WellKnownUserSource.Instance, 'GetSystemUser').mockResolvedValue(makeUser(SYSTEM_USER_ID));

        // 2. replace-all guards Array.isArray on metrics and priorities
        const { provider } = createHarness();
        const nonArrayMetricsPayload = { metrics: [], priorities: [] };
        Reflect.set(nonArrayMetricsPayload, 'metrics', 'not-an-array');
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: nonArrayMetricsPayload,
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });
        const nonArrayPrioritiesPayload = { metrics: [], priorities: [] };
        Reflect.set(nonArrayPrioritiesPayload, 'priorities', null);
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: nonArrayPrioritiesPayload,
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        // 3. Builds nextConfigObj from freshly loaded spaceEntity.Configuration (preserving concurrent edits)
        let injectedConcurrentEdit = false;
        const { tables: concurrentTables, provider: concurrentProvider } = createHarness({
            onSpaceLoad: (row) => {
                if (!injectedConcurrentEdit) {
                    injectedConcurrentEdit = true;
                    const parsed = JSON.parse(String(row.Configuration ?? '{}')) as Record<string, string | object>;
                    parsed['ConcurrentOtherKey'] = 'preserve-concurrent-edit';
                    row.Configuration = JSON.stringify(parsed);
                }
            },
        });
        await runSaveSpacePriorityOrKpi(concurrentProvider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            Metric: {
                id: 'kpi-concurrent',
                title: 'Fresh Merge Check',
                group: 'Delivery',
                current: 10,
                target: 20,
                prefix: '',
                suffix: '',
                band: 'Shared',
                updatedAtIso: '2026-12-13T12:00:00.000Z',
            },
        });
        const mergedConfig = JSON.parse(
            String(concurrentTables['MJ_BizApps_Collaboration: Spaces'][0].Configuration),
        ) as Record<string, string | object>;
        expect(mergedConfig['ConcurrentOtherKey']).toBe('preserve-concurrent-edit');
        expect(mergedConfig['StorageAccountID']).toBe('keep-me');

        // 4. Legacy Team migration: migrates legacy Team items from Space.Configuration into Team MJ: User Settings
        //    BEFORE mutating Space.Configuration (saving Team MJ: User Settings first!)
        const saveOrder: string[] = [];
        const legacyHarness = createHarness({
            onUserSettingSave: () => saveOrder.push('user-setting'),
            onSpaceSave: () => saveOrder.push('space'),
        });
        legacyHarness.tables[USER_SETTINGS_ENTITY] = [];
        legacyHarness.tables['MJ_BizApps_Collaboration: Spaces'][0].Configuration = JSON.stringify({
            StorageAccountID: 'keep-me',
            [PRIORITIES_OKRS_CONFIG_KEY]: {
                metrics: [
                    {
                        id: 'kpi-legacy-team',
                        title: 'Legacy Team KPI',
                        group: 'Finance',
                        current: 30,
                        target: 40,
                        prefix: '',
                        suffix: '%',
                        band: 'Team',
                        updatedAtIso: '2026-12-10T00:00:00.000Z',
                    },
                ],
                priorities: [
                    {
                        id: 'okr-legacy-team',
                        title: 'Legacy Team OKR',
                        group: 'Internal',
                        band: 'Team',
                        rollupMode: 'metric',
                        current: 50,
                        target: 100,
                        unit: '%',
                        linkedTaskIds: [],
                    },
                ],
            },
        });

        const migratedResult = await runSaveSpacePriorityOrKpi(legacyHarness.provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            Metric: {
                id: 'kpi-new-shared',
                title: 'New Shared Metric',
                group: 'Delivery',
                current: 5,
                target: 10,
                prefix: '',
                suffix: '',
                band: 'Shared',
                updatedAtIso: '2026-12-13T12:00:00.000Z',
            },
        });
        expect(saveOrder).toEqual(['user-setting', 'space']);
        expect(migratedResult.Payload.metrics.map((m) => m.id)).toContain('kpi-legacy-team');
        expect(migratedResult.Payload.priorities.map((p) => p.id)).toContain('okr-legacy-team');
        const cleanedSpaceConfig = String(legacyHarness.tables['MJ_BizApps_Collaboration: Spaces'][0].Configuration);
        expect(cleanedSpaceConfig).not.toContain('kpi-legacy-team');
        expect(cleanedSpaceConfig).not.toContain('okr-legacy-team');
        const migratedTeamRow = legacyHarness.tables[USER_SETTINGS_ENTITY].find(
            (r) => r.Setting === buildSpaceTeamPrioritiesSettingKey(SPACE_ID) && UUIDsEqual(String(r.UserID), SYSTEM_USER_ID),
        );
        expect(migratedTeamRow?.Value).toContain('kpi-legacy-team');
        expect(migratedTeamRow?.Value).toContain('okr-legacy-team');

        // 5. Cross-band move (Shared -> Team): when Team User Settings save fails, Space.Configuration is untouched!
        const failUserSettingHarness = createHarness({ failUserSettingSave: true });
        const configBeforeFail = failUserSettingHarness.tables['MJ_BizApps_Collaboration: Spaces'][0].Configuration;
        await expect(
            runSaveSpacePriorityOrKpi(failUserSettingHarness.provider, makeUser(STAFF_ID), {
                SpaceID: SPACE_ID,
                Action: 'upsert-metric',
                Metric: {
                    id: 'kpi-shared',
                    title: 'Move Shared To Team',
                    group: 'Delivery',
                    current: 85,
                    target: 100,
                    prefix: '',
                    suffix: '%',
                    band: 'Team',
                    updatedAtIso: '2026-12-13T12:00:00.000Z',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
        expect(failUserSettingHarness.tables['MJ_BizApps_Collaboration: Spaces'][0].Configuration).toBe(configBeforeFail);

        // 6. Cross-band move (Shared -> Team): when Space save fails after Team save, Team User Settings rolls back!
        const failSpaceHarness = createHarness({ failSpaceSave: true });
        const teamValBeforeFail = failSpaceHarness.tables[USER_SETTINGS_ENTITY][0].Value;
        await expect(
            runSaveSpacePriorityOrKpi(failSpaceHarness.provider, makeUser(STAFF_ID), {
                SpaceID: SPACE_ID,
                Action: 'upsert-metric',
                Metric: {
                    id: 'kpi-shared',
                    title: 'Move Shared To Team',
                    group: 'Delivery',
                    current: 85,
                    target: 100,
                    prefix: '',
                    suffix: '%',
                    band: 'Team',
                    updatedAtIso: '2026-12-13T12:00:00.000Z',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
        expect(
            JSON.parse(String(failSpaceHarness.tables[USER_SETTINGS_ENTITY][0].Value)),
        ).toEqual(JSON.parse(String(teamValBeforeFail)));
    });

    it('persists save-key-roles under canWriteShared, strips Team evidenceFileIds, and preserves keyRoles on Team-only replace-all', async () => {
        const teamFileSpaceItemId = '88888888-8888-4888-8888-888888888881';
        const teamFileArtifactId = '88888888-8888-4888-8888-888888888882';
        const sharedFileArtifactId = '88888888-8888-4888-8888-888888888883';
        const { provider, tables } = createHarness();
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: teamFileSpaceItemId,
            SpaceID: SPACE_ID,
            Band: 'Team',
            RecordID: `ID|${teamFileArtifactId}`,
        });

        // 1. save-key-roles persists under staff with canWriteShared and refuses client
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(CLIENT_ID), {
                SpaceID: SPACE_ID,
                Action: 'save-key-roles',
                KeyRoles: [{ roleId: 'ad', personId: STAFF_ID }],
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        const savedRoles = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'save-key-roles',
            KeyRoles: [
                { roleId: 'ad', personId: STAFF_ID },
                { roleId: 'poc', personId: CLIENT_ID },
            ],
        });
        expect(savedRoles.Payload.keyRoles).toEqual([
            { roleId: 'ad', personId: STAFF_ID },
            { roleId: 'poc', personId: CLIENT_ID },
        ]);

        // 2. Team SpaceItem.ID and Artifact.ID are stripped from Shared evidenceFileIds before persisting
        const savedPri = await runSaveSpacePriorityOrKpi(provider, makeUser(STAFF_ID), {
            SpaceID: SPACE_ID,
            Action: 'upsert-priority',
            Priority: {
                id: 'pri-evidence',
                title: 'Shared outcome with evidence',
                group: 'Delivery',
                band: 'Shared',
                rollupMode: 'tasks',
                current: 1,
                target: 2,
                unit: 'tasks',
                linkedTaskIds: [],
                evidenceFileIds: [teamFileSpaceItemId, teamFileArtifactId, sharedFileArtifactId],
            },
        });
        const persisted = savedPri.Payload.priorities.find((p) => p.id === 'pri-evidence');
        expect(persisted?.evidenceFileIds).toEqual([sharedFileArtifactId]);
    });

    it('preserves subTeams, Team taskSignOffs, and keyRoles label/isClientRole; validates pinned conversations & task sign-off identity; allows Team-only replace-all (B-P1-1)', async () => {
        const systemUser = makeUser(SYSTEM_USER_ID);
        const convGeneralId = '99999991-9999-4999-8999-999999999901';
        const convPrivateId = '99999991-9999-4999-8999-999999999902';
        const convOtherSpaceId = '99999991-9999-4999-8999-999999999999';
        const { provider, tables } = createHarness();
        const mutableTables = tables as Record<string, Array<Record<string, string | boolean | null | undefined>>>;
        mutableTables['MJ_BizApps_Collaboration: Space Chats'] = [
            {
                ID: '99999992-9999-4999-8999-999999999901',
                SpaceID: SPACE_ID,
                ConversationID: convGeneralId,
                Kind: 'General',
                Status: 'Active',
            },
            {
                ID: '99999992-9999-4999-8999-999999999902',
                SpaceID: SPACE_ID,
                ConversationID: convPrivateId,
                Kind: 'Private',
                Status: 'Active',
            },
            {
                ID: '99999992-9999-4999-8999-999999999999',
                SpaceID: '44444444-4444-4444-8444-444444444499',
                ConversationID: convOtherSpaceId,
                Kind: 'General',
                Status: 'Active',
            },
        ];

        const actingStaff = makeUser(STAFF_ID);
        actingStaff.FirstLast = 'Staff Lead';

        // 1. keyRoles preserves label & isClientRole
        const rolesSaved = await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-key-roles',
            KeyRoles: [{ roleId: 'client-sponsor', personId: CLIENT_ID, label: 'Executive Sponsor', isClientRole: true }],
        });
        expect(rolesSaved.Payload.keyRoles).toEqual([
            { roleId: 'client-sponsor', personId: CLIENT_ID, label: 'Executive Sponsor', isClientRole: true },
        ]);

        // 2. save-pinned-conversations requires canWriteTeam and validates active General/Topic in spaceId
        await expect(
            runSaveSpacePriorityOrKpi(provider, makeUser(CLIENT_ID), {
                SpaceID: SPACE_ID,
                Action: 'save-pinned-conversations',
                PinnedConversationIds: [convGeneralId],
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'save-pinned-conversations',
                PinnedConversationIds: [convPrivateId],
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'save-pinned-conversations',
                PinnedConversationIds: [convOtherSpaceId],
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        const pinnedRes = await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-pinned-conversations',
            PinnedConversationIds: [convGeneralId],
        });
        expect(pinnedRes.Payload.pinnedConversationIds).toEqual([convGeneralId]);

        // 3. save-task-signoff binds server-side identity and rejects foreign taskId
        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'save-task-signoff',
                TaskSignOff: {
                    taskId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
                    state: 'approved',
                    byName: 'Spoofed Name',
                    byUserId: OUTSIDER_ID,
                    band: 'Shared',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });

        const sharedSignOffRes = await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-task-signoff',
            TaskSignOff: {
                taskId: TASK_SHARED_ID,
                state: 'approved',
                byName: 'Spoofed Name',
                byUserId: OUTSIDER_ID,
                band: 'Shared',
            },
        });
        expect(sharedSignOffRes.Payload.taskSignOffs?.find((s) => s.taskId === TASK_SHARED_ID)).toMatchObject({
            byUserId: STAFF_ID.toLowerCase(),
            byName: 'Staff Lead',
            band: 'Shared',
        });

        // 4. save-sub-teams + Team save-task-signoff MUST survive subsequent Team upsert-metric
        await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-sub-teams',
            SubTeams: [{ id: 'st-tax', name: 'Tax Desk', memberUserIds: [STAFF_ID, TEAM_CONTRIBUTOR_ID] }],
        });
        await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-task-signoff',
            TaskSignOff: {
                taskId: TASK_TEAM_ID,
                state: 'requested',
                byName: 'Spoofed',
                byUserId: OUTSIDER_ID,
                band: 'Team',
            },
        });
        const afterTeamMetric = await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            Metric: {
                id: 'kpi-team-after',
                title: 'Team Metric After SubTeam',
                group: 'Internal',
                current: 1,
                target: 2,
                prefix: '',
                suffix: '',
                band: 'Team',
                updatedAtIso: '2026-12-15T12:00:00.000Z',
            },
        });
        expect(afterTeamMetric.Payload.subTeams).toEqual([
            { id: 'st-tax', name: 'Tax Desk', memberUserIds: [STAFF_ID, TEAM_CONTRIBUTOR_ID] },
        ]);
        expect(afterTeamMetric.Payload.taskSignOffs?.find((s) => s.taskId === TASK_TEAM_ID)).toMatchObject({
            byUserId: STAFF_ID.toLowerCase(),
            byName: 'Staff Lead',
            band: 'Team',
        });

        // 5. Add customFolders to Shared and verify Team-only contributor replace-all does NOT falsely fail
        await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-custom-folders',
            CustomFolders: ['Tax', 'Audit'],
        });
        const beforeTeamContributorReplace = await runGetSpacePrioritiesAndKpis(provider, actingStaff, { SpaceID: SPACE_ID });
        const teamReplaceResult = await runSaveSpacePriorityOrKpi(provider, makeUser(TEAM_CONTRIBUTOR_ID), {
            SpaceID: SPACE_ID,
            Action: 'replace-all',
            Payload: beforeTeamContributorReplace.Payload,
        });
        expect(teamReplaceResult.Success).toBe(true);
        expect(teamReplaceResult.Payload.pinnedConversationIds).toEqual([convGeneralId]);
        expect(teamReplaceResult.Payload.customFolders).toEqual(['Tax', 'Audit']);
        expect(teamReplaceResult.Payload.subTeams).toEqual([
            { id: 'st-tax', name: 'Tax Desk', memberUserIds: [STAFF_ID, TEAM_CONTRIBUTOR_ID] },
        ]);
        void systemUser;
    });

    it('rejects any taskSignOffs mutation via replace-all while allowing unchanged echo-back or omitted taskSignOffs, and blocks Shared sign-offs on Team-filed tasks', async () => {
        const { provider, tables } = createHarness();
        const actingStaff = makeUser(STAFF_ID);
        actingStaff.FirstLast = 'Staff Lead';
        const teamContributor = makeUser(TEAM_CONTRIBUTOR_ID);

        // Pinning test: save-task-signoff MUST refuse Shared-band sign-off on a Team-filed task
        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'save-task-signoff',
                TaskSignOff: {
                    taskId: TASK_TEAM_ID,
                    state: 'approved',
                    byName: 'Staff Lead',
                    byUserId: STAFF_ID,
                    band: 'Shared',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Seed one legitimate Shared sign-off and one legitimate Team sign-off via save-task-signoff
        await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-task-signoff',
            TaskSignOff: {
                taskId: TASK_SHARED_ID,
                state: 'approved',
                byName: 'Ignored',
                byUserId: OUTSIDER_ID,
                band: 'Shared',
            },
        });
        await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'save-task-signoff',
            TaskSignOff: {
                taskId: TASK_TEAM_ID,
                state: 'requested',
                byName: 'Ignored',
                byUserId: OUTSIDER_ID,
                band: 'Team',
            },
        });

        const baseline = (await runGetSpacePrioritiesAndKpis(provider, actingStaff, { SpaceID: SPACE_ID })).Payload;
        expect(baseline.taskSignOffs?.length).toBe(2);

        // 1. Forged add via replace-all (unfiled task & spoofed identity) -> FORBIDDEN
        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: {
                    ...baseline,
                    taskSignOffs: [
                        ...(baseline.taskSignOffs ?? []),
                        {
                            taskId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
                            state: 'approved',
                            byName: 'CEO',
                            byUserId: OUTSIDER_ID,
                            band: 'Shared',
                        },
                    ],
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 2. Changed byUserId on an existing sign-off -> FORBIDDEN
        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: {
                    ...baseline,
                    taskSignOffs: (baseline.taskSignOffs ?? []).map((s) =>
                        s.taskId === TASK_SHARED_ID ? { ...s, byUserId: OUTSIDER_ID } : s,
                    ),
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 3. Changed state on an existing sign-off -> FORBIDDEN
        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: {
                    ...baseline,
                    taskSignOffs: (baseline.taskSignOffs ?? []).map((s) =>
                        s.taskId === TASK_SHARED_ID ? { ...s, state: 'changes-requested' } : s,
                    ),
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 4. Removal of an existing sign-off via replace-all -> FORBIDDEN
        await expect(
            runSaveSpacePriorityOrKpi(provider, actingStaff, {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: {
                    ...baseline,
                    taskSignOffs: [],
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 5. Team-band sign-off add via replace-all by a Team writer -> FORBIDDEN
        await expect(
            runSaveSpacePriorityOrKpi(provider, teamContributor, {
                SpaceID: SPACE_ID,
                Action: 'replace-all',
                Payload: {
                    ...baseline,
                    taskSignOffs: [
                        ...(baseline.taskSignOffs ?? []),
                        {
                            taskId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
                            state: 'approved',
                            byName: 'Forged Team Approver',
                            byUserId: OUTSIDER_ID,
                            band: 'Team',
                        },
                    ],
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 6. Unchanged echo-back from GetSpacePrioritiesAndKpis -> succeeds and preserves stored sign-offs
        const echoed = await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'replace-all',
            Payload: baseline,
        });
        expect(echoed.Success).toBe(true);
        expect(echoed.Payload.taskSignOffs).toEqual(baseline.taskSignOffs);

        // 7. taskSignOffs omitted (undefined) -> succeeds and keeps stored sign-offs intact
        const { taskSignOffs: _omitted, ...withoutSignOffs } = baseline;
        const omittedRes = await runSaveSpacePriorityOrKpi(provider, actingStaff, {
            SpaceID: SPACE_ID,
            Action: 'replace-all',
            Payload: withoutSignOffs,
        });
        expect(omittedRes.Success).toBe(true);
        expect(omittedRes.Payload.taskSignOffs).toEqual(baseline.taskSignOffs);

        // 8. Caller with canSeeTeamBand=true and canWriteTeam=false (non-contributing Team observer
        //    with CanPromoteBand=true) echoing unchanged Team taskSignOffs while editing Shared -> succeeds
        //    and does NOT write Team MJ: User Settings
        const TEAM_PROMOTE_ONLY_ROLE_ID = '99999999-9999-4999-8999-999999999998';
        const TEAM_PROMOTE_ONLY_USER_ID = '99999999-9999-4999-8999-999999999997';
        tables['MJ_BizApps_Collaboration: Space Role Types'].push({
            ID: TEAM_PROMOTE_ONLY_ROLE_ID,
            IsOwnerRole: false,
            CanPromoteBand: true,
            CanContribute: false,
            CanSeeTeamBand: true,
            IsActive: true,
        });
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '99999999-9999-4999-8999-999999999996',
            SpaceID: SPACE_ID,
            UserID: TEAM_PROMOTE_ONLY_USER_ID,
            SpaceRoleTypeID: TEAM_PROMOTE_ONLY_ROLE_ID,
            Band: 'Team',
            Status: 'Active',
        });
        const teamSettingBefore = JSON.stringify(tables[USER_SETTINGS_ENTITY]);
        const teamObserverPromoter = makeUser(TEAM_PROMOTE_ONLY_USER_ID);
        const echoedByTeamReadonly = await runSaveSpacePriorityOrKpi(provider, teamObserverPromoter, {
            SpaceID: SPACE_ID,
            Action: 'replace-all',
            Payload: {
                ...baseline,
                metrics: baseline.metrics.filter((m) => m.band === 'Shared'),
                priorities: baseline.priorities.filter((p) => p.band === 'Shared'),
                subTeams: undefined,
                taskSignOffs: baseline.taskSignOffs,
            },
        });
        expect(echoedByTeamReadonly.Success).toBe(true);
        expect(echoedByTeamReadonly.Payload.taskSignOffs).toEqual(baseline.taskSignOffs);
        expect(JSON.stringify(tables[USER_SETTINGS_ENTITY])).toBe(teamSettingBefore);
    });

    it('requires an active seat for Administer Spaces callers and honors organization boundaries on parent spaces', async () => {
        const ORG_MERIDIAN = 'aaaaaaaa-0000-4000-8000-000000000001';
        const ORG_NORTHSTAR = 'aaaaaaaa-0000-4000-8000-000000000002';
        const ROLE_UI_ID = 'bbbbbbbb-0000-4000-8000-000000000001';
        const ROLE_DEV_ID = 'bbbbbbbb-0000-4000-8000-000000000002';
        const ROOT_AUTH_ID = '1AB4325C-EBD6-44D3-BA0D-2916DCD3320E';
        const ADMIN_AUTH_ID = 'F22C7B81-D6F8-4439-A4EB-F4C88FC1C9F1';
        const ACCESS_EVERY_SPACE_AUTH_ID = 'DCC5261D-7200-47DC-B19B-E51D42D20A4D';

        const { provider, tables } = createHarness();
        const targetSpace = tables['MJ_BizApps_Collaboration: Spaces'].find((s) => s.ID === SPACE_ID)!;
        targetSpace.OrganizationID = ORG_MERIDIAN;

        const northstarParentId = '44444444-4444-4444-8444-444444444471';
        const meridianChildId = '44444444-4444-4444-8444-444444444472';
        tables['MJ_BizApps_Collaboration: Spaces'].push(
            {
                ID: northstarParentId,
                ParentID: null,
                OrganizationID: ORG_NORTHSTAR,
                OwnerID: OUTSIDER_ID,
                InheritsMembership: false,
                Configuration: JSON.stringify({}),
                PriorityLevel: 'Normal',
            },
            {
                ID: meridianChildId,
                ParentID: northstarParentId,
                OrganizationID: ORG_MERIDIAN,
                OwnerID: STAFF_ID,
                InheritsMembership: true,
                Configuration: JSON.stringify({}),
                PriorityLevel: 'Normal',
            },
        );
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '99999999-9999-4999-8999-999999999971',
            SpaceID: northstarParentId,
            UserID: OUTSIDER_ID,
            SpaceRoleTypeID: ROLE_STAFF_ID,
            Band: 'Team',
            Status: 'Active',
        });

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

        const accessEverySpaceAuth = new AuthorizationInfo();
        accessEverySpaceAuth.ID = ACCESS_EVERY_SPACE_AUTH_ID;
        accessEverySpaceAuth.Name = 'Access Every Space';
        accessEverySpaceAuth.ParentID = ROOT_AUTH_ID;
        accessEverySpaceAuth.IsActive = true;
        Object.defineProperty(accessEverySpaceAuth, 'UserCanExecute', {
            value: (u: UserInfo) =>
                (u.UserRoles ?? []).some((ur) => ur.RoleID?.toLowerCase() === ROLE_DEV_ID.toLowerCase()),
        });

        Object.defineProperty(provider, 'Authorizations', {
            value: [rootAuth, adminAuth, accessEverySpaceAuth],
            configurable: true,
        });

        const owner = makeUser(STAFF_ID);
        await runSaveSpacePriorityOrKpi(provider, owner, {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            Metric: {
                id: 'kpi-team-secret',
                title: 'Internal Margin',
                group: 'Finance',
                current: 42,
                target: 45,
                prefix: '',
                suffix: '%',
                band: 'Team',
                updatedAtIso: '2026-12-16T10:00:00.000Z',
            },
        });

        const unseatedUiUser = makeUser(OUTSIDER_ID);
        unseatedUiUser.UserRoles = [{ RoleID: ROLE_UI_ID, Role: 'UI' }] as UserInfo['UserRoles'];

        // 1. Reading Team KPIs without a seat is refused
        await expect(
            runGetSpacePrioritiesAndKpis(provider, unseatedUiUser, { SpaceID: SPACE_ID }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 2. Overwriting a Team KPI without a seat is refused and leaves the stored value intact
        await expect(
            runSaveSpacePriorityOrKpi(provider, unseatedUiUser, {
                SpaceID: SPACE_ID,
                Action: 'upsert-metric',
                Metric: {
                    id: 'kpi-team-secret',
                    title: 'Internal Margin',
                    group: 'Finance',
                    current: 0,
                    target: 45,
                    prefix: '',
                    suffix: '%',
                    band: 'Team',
                    updatedAtIso: '2026-12-16T10:05:00.000Z',
                },
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        const ownerRead = await runGetSpacePrioritiesAndKpis(provider, owner, { SpaceID: SPACE_ID });
        expect(ownerRead.Payload.metrics.find((m) => m.id === 'kpi-team-secret')?.current).toBe(42);

        // 3. Parent seat in Northstar does NOT grant reach into an inheriting child in Meridian
        await expect(
            runGetSpacePrioritiesAndKpis(provider, unseatedUiUser, { SpaceID: meridianChildId }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 4. Unseated caller holding Access Every Space can read Team KPIs
        const unseatedDevUser = makeUser('11111111-1111-4111-8111-111111111198');
        unseatedDevUser.UserRoles = [{ RoleID: ROLE_DEV_ID, Role: 'Developer' }] as UserInfo['UserRoles'];
        const devRead = await runGetSpacePrioritiesAndKpis(provider, unseatedDevUser, { SpaceID: SPACE_ID });
        expect(devRead.Success).toBe(true);
        expect(devRead.CanSeeTeamBand).toBe(true);
        expect(devRead.Payload.metrics.find((m) => m.id === 'kpi-team-secret')?.current).toBe(42);
    });
});
