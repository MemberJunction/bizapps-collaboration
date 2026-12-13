import { describe, expect, it } from 'vitest';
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

    constructor(private readonly rows: MockRow[]) {}

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        this.ID = found.ID;
        this.Configuration = found.Configuration ?? null;
        this.PriorityLevel = found.PriorityLevel ?? 'Normal';
        this.ObjectiveSummary = found.ObjectiveSummary ?? null;
        this.KpiTargetSummary = found.KpiTargetSummary ?? null;
        return true;
    }

    public async Save(): Promise<boolean> {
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

function createHarness() {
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
                UserID: STAFF_ID,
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
                return new MockSpaceEntity(tables['MJ_BizApps_Collaboration: Spaces']) as T;
            }
            if (entityName === USER_SETTINGS_ENTITY) {
                return new MockUserSettingEntity(tables[USER_SETTINGS_ENTITY], nextId) as T;
            }
            throw new Error(`Unexpected entity ${entityName}`);
        },
    };

    return { tables, provider: provider as IMetadataProvider & IRunViewProvider };
}

describe('Priorities, OKRs & KPI Scorecard BaseRemotableOperation RPCs', () => {
    it('registers priorities operations in ClassFactory', () => {
        LoadCollaborationPrioritiesOperations();
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, GET_SPACE_PRIORITIES_OPERATION_KEY),
        ).toBeInstanceOf(GetSpacePrioritiesAndKpisOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, SAVE_SPACE_PRIORITY_OPERATION_KEY),
        ).toBeInstanceOf(SaveSpacePriorityOrKpiOperation);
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
});
