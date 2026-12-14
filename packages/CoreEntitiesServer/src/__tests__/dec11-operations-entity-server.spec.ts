import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { seedAppSettings } from '../app-settings.test-support.ts';
import { grantAdministerToDefaultRoles } from '../administer.test-support.ts';
import { stubConfigurationFor } from '../configuration.test-support.ts';
import {
    BaseEntity,
    CompositeKey,
    type EntityDeleteOptions,
    EntityFieldInfo,
    EntityInfo,
    EntityPermissionInfo,
    type EntitySaveOptions,
    type GetEntityObjectOptions,
    type IEntityDataProvider,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RecordChange,
    type RunViewParams,
    type RunViewResult,
    ServerOperationScopeManager,
    type UserInfo,
    UserRoleInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { MJArtifactEntity, MJArtifactVersionEntity, MJUserSettingEntity } from '@memberjunction/core-entities';
import { MJGlobal, UUIDsEqual } from '@memberjunction/global';
import {
    COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY,
    COLLABORATION_CONTACT_PRIVACY_SETTING_KEY,
    DEFAULT_COLLABORATION_SETTINGS,
    PRIORITIES_OKRS_CONFIG_KEY,
} from '@mj-biz-apps/collaboration-core';
import {
    mjBizAppsCollaborationSpaceEntity,
    mjBizAppsCollaborationSpaceItemEntity,
    mjBizAppsCollaborationSpaceMemberEntity,
    mjBizAppsCollaborationSpaceNoticeEventEntity,
    mjBizAppsCollaborationSpaceTypeEntity,
} from '@mj-biz-apps/collaboration-entities';
import {
    buildSpaceTeamPrioritiesSettingKey,
    PARTICIPANT_ROLE_ID,
    runApplyShareCheckAndPromote,
    runCreateSpaceDoc,
    runGetSpacePrioritiesAndKpis,
    runRollbackSpaceDocVersion,
    runSaveSpacePriorityOrKpi,
    runSetActiveArtifactVersionForAI,
    runUnshareSpaceItem,
    runUpdateCalendarConnection,
    runUpdateContactPrivacy,
    runUpdateSpaceDoc,
    SPACE_NOTICE_EVENT_ENTITY,
    USER_SETTINGS_ENTITY,
} from '@mj-biz-apps/collaboration-engine-base';
import {
    CollaborationEngine,
    LoadSpaceEntityServer,
    LoadSpaceItemEntityServer,
    LoadSpaceMemberEntityServer,
    LoadSpaceNoticeEventEntityServer,
    LoadSpaceTypeEntityServer,
    SpaceEntityServer,
    SpaceItemEntityServer,
    SpaceMemberEntityServer,
} from '../../dist/index.js';

const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';
const SYSTEM_ROLE_ID = '00000000-0000-0000-0000-000000000099';
const OWNER_USER_ID = '11111111-1111-4111-8111-111111111301';
const PROMOTER_STAFF_ID = '11111111-1111-4111-8111-111111111302';
const TEAM_MEMBER_ID = '11111111-1111-4111-8111-111111111303';
const SHARED_CLIENT_ID = '11111111-1111-4111-8111-111111111304';

const SPACE_ID = '22222222-2222-4222-8222-222222222301';
const SECOND_SPACE_ID = '22222222-2222-4222-8222-222222222302';
const SPACE_TYPE_ID = '33333333-3333-4333-8333-333333333301';
const STATUS_OPEN_ID = '44444444-4444-4444-8444-444444444301';
const ROLE_OWNER_ID = '55555555-5555-4555-8555-555555555301';
const ROLE_PROMOTER_ID = '55555555-5555-4555-8555-555555555302';
const ROLE_TEAM_ID = '55555555-5555-4555-8555-555555555303';
const ROLE_CLIENT_ID = '55555555-5555-4555-8555-555555555304';
const MARKDOWN_TYPE_ID = '66666666-6666-4666-8666-666666666301';

const SPACES_ENTITY_ID = '77777777-7777-4777-8777-777777777301';
const SPACE_MEMBERS_ENTITY_ID = '77777777-7777-4777-8777-777777777302';
const SPACE_ITEMS_ENTITY_ID = '77777777-7777-4777-8777-777777777303';
const SPACE_TYPES_ENTITY_ID = '77777777-7777-4777-8777-777777777304';
const ARTIFACTS_ENTITY_ID = '77777777-7777-4777-8777-777777777305';
const ARTIFACT_VERSIONS_ENTITY_ID = '77777777-7777-4777-8777-777777777306';
const USER_SETTINGS_ENTITY_ID = '77777777-7777-4777-8777-777777777307';
const NOTICE_EVENTS_ENTITY_ID = '77777777-7777-4777-8777-777777777308';

type FieldScalar = string | number | boolean | Date | null | undefined;
type TableRow = Record<string, FieldScalar>;

interface FieldSpec {
    Name: string;
    Type?: string;
    Length?: number;
    AllowsNull?: boolean;
    IsPrimaryKey?: boolean;
    DefaultValue?: string | null;
}

function makeUser(id: string, type: 'Owner' | 'User' = 'User', roleId: string = PARTICIPANT_ROLE_ID, roleName = 'Space Participant'): UserInfo {
    const userRole = new UserRoleInfo({ UserID: id, RoleID: roleId, Role: roleName });
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@meridian.com`,
        Type: type,
        IsActive: true,
        IsMagicLinkAnonymous: false,
        UserRoles: [userRole],
    };
    return u as UserInfo;
}

function makeEntityInfo(
    id: string,
    name: string,
    fields: FieldSpec[],
    participantCanWriteArtifacts: boolean,
): EntityInfo {
    const info = new EntityInfo({
        ID: id,
        Name: name,
        IncludeInAPI: true,
        AllowCreateAPI: true,
        AllowUpdateAPI: true,
        AllowDeleteAPI: true,
        AllowAllRowsAPI: false,
    });
    const builtFields = fields.map(
        (f, idx) =>
            new EntityFieldInfo({
                EntityID: id,
                Sequence: idx + 1,
                Name: f.Name,
                DisplayName: f.Name,
                Type: f.Type ?? 'uniqueidentifier',
                Length: f.Length ?? 16,
                AllowsNull: f.AllowsNull ?? false,
                IsPrimaryKey: f.IsPrimaryKey ?? false,
                DefaultValue: f.DefaultValue ?? null,
                AllowUpdateAPI: f.Name !== 'ID',
            }),
    );
    const systemPerm = new EntityPermissionInfo({
        EntityID: id,
        RoleID: SYSTEM_ROLE_ID,
        CanRead: true,
        CanCreate: true,
        CanUpdate: true,
        CanDelete: true,
    });
    const participantPerm = new EntityPermissionInfo({
        EntityID: id,
        RoleID: PARTICIPANT_ROLE_ID,
        CanRead: true,
        CanCreate: participantCanWriteArtifacts,
        CanUpdate: participantCanWriteArtifacts,
        CanDelete: false,
    });
    Object.defineProperty(info, 'Fields', { value: builtFields, writable: true, configurable: true });
    Object.defineProperty(info, 'Permissions', {
        value: [systemPerm, participantPerm],
        writable: true,
        configurable: true,
    });
    return info;
}

function buildMetadataEntities(): Record<string, EntityInfo> {
    const defs: Array<[string, string, FieldSpec[], boolean]> = [
        [
            SPACES_ENTITY_ID,
            'MJ_BizApps_Collaboration: Spaces',
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'Name', Type: 'nvarchar', Length: 255, AllowsNull: true },
                { Name: 'ParentID', AllowsNull: true },
                { Name: 'SpaceTypeID' },
                { Name: 'OwnerID' },
                { Name: 'InheritsMembership', Type: 'bit', Length: 1, DefaultValue: '0' },
                { Name: 'StatusID', AllowsNull: true },
                { Name: 'ClosedAt', Type: 'datetime', AllowsNull: true },
                { Name: 'Configuration', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'PriorityLevel', Type: 'nvarchar', Length: 50, AllowsNull: true, DefaultValue: 'Normal' },
                { Name: 'ObjectiveSummary', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'KpiTargetSummary', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'CalendarSyncProvider', Type: 'nvarchar', Length: 50, AllowsNull: true, DefaultValue: 'None' },
                { Name: 'CalendarSyncBindingID', Type: 'nvarchar', Length: 255, AllowsNull: true },
                { Name: 'AgentRetrieval', Type: 'nvarchar', Length: 50, AllowsNull: true, DefaultValue: 'Included' },
                { Name: 'AllowParentAssignees', Type: 'bit', Length: 1, AllowsNull: true, DefaultValue: '1' },
                { Name: 'AssistantIndexingPolicy', Type: 'nvarchar', Length: 20, AllowsNull: true, DefaultValue: 'Included' },
                { Name: 'ContactPrivacyLevel', Type: 'nvarchar', Length: 50, AllowsNull: true, DefaultValue: 'Team Only' },
            ],
            true,
        ],
        [
            SPACE_MEMBERS_ENTITY_ID,
            'MJ_BizApps_Collaboration: Space Members',
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'SpaceID' },
                { Name: 'UserID' },
                { Name: 'SpaceRoleTypeID' },
                { Name: 'Band', Type: 'nvarchar', Length: 50 },
                { Name: 'Status', Type: 'nvarchar', Length: 50 },
                { Name: 'HideContactEmailFromParticipants', Type: 'bit', Length: 1, AllowsNull: true, DefaultValue: '0' },
                { Name: 'ContactPrivacyMode', Type: 'nvarchar', Length: 50, AllowsNull: true, DefaultValue: 'Inherit' },
            ],
            true,
        ],
        [
            SPACE_ITEMS_ENTITY_ID,
            'MJ_BizApps_Collaboration: Space Items',
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'SpaceID' },
                { Name: 'EntityID' },
                { Name: 'RecordID', Type: 'nvarchar', Length: 255 },
                { Name: 'Band', Type: 'nvarchar', Length: 50 },
                { Name: 'Folder', Type: 'nvarchar', Length: 255, AllowsNull: true },
                { Name: 'ArtifactVersionID', AllowsNull: true },
                { Name: 'PromotedAt', Type: 'datetime', AllowsNull: true },
                { Name: 'PromotedByUserID', AllowsNull: true },
            ],
            true,
        ],
        [
            SPACE_TYPES_ENTITY_ID,
            'MJ_BizApps_Collaboration: Space Types',
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'Code', Type: 'nvarchar', Length: 100, AllowsNull: true },
                { Name: 'Name', Type: 'nvarchar', Length: 200 },
                { Name: 'ServerDriverClass', Type: 'nvarchar', Length: 255, AllowsNull: true },
                { Name: 'Configuration', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'DefaultAllowParentAssignees', Type: 'bit', Length: 1, AllowsNull: true },
                { Name: 'DefaultAgentRetrieval', Type: 'nvarchar', Length: 50, AllowsNull: true },
                { Name: 'DefaultAssistantIndexingPolicy', Type: 'nvarchar', Length: 20, AllowsNull: true },
                { Name: 'DefaultContactPrivacyLevel', Type: 'nvarchar', Length: 50, AllowsNull: true },
            ],
            false,
        ],
        [
            ARTIFACTS_ENTITY_ID,
            'MJ: Artifacts',
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'Name', Type: 'nvarchar', Length: 255 },
                { Name: 'Description', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'TypeID' },
                { Name: 'UserID' },
                { Name: 'Visibility', Type: 'nvarchar', Length: 50, AllowsNull: true, DefaultValue: 'Always' },
                { Name: 'DelegateEntityID', AllowsNull: true },
                { Name: 'DelegateRecordID', Type: 'nvarchar', Length: 255, AllowsNull: true },
            ],
            false,
        ],
        [
            ARTIFACT_VERSIONS_ENTITY_ID,
            'MJ: Artifact Versions',
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'ArtifactID' },
                { Name: 'VersionNumber', Type: 'int', Length: 4 },
                { Name: 'Name', Type: 'nvarchar', Length: 255, AllowsNull: true },
                { Name: 'Description', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'ContentMode', Type: 'nvarchar', Length: 50, AllowsNull: true },
                { Name: 'Content', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'UserID' },
                { Name: '__mj_CreatedAt', Type: 'datetime', AllowsNull: true },
            ],
            false,
        ],
        [
            USER_SETTINGS_ENTITY_ID,
            USER_SETTINGS_ENTITY,
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'UserID' },
                { Name: 'Setting', Type: 'nvarchar', Length: 255 },
                { Name: 'Value', Type: 'nvarchar', Length: -1, AllowsNull: true },
            ],
            true,
        ],
        [
            NOTICE_EVENTS_ENTITY_ID,
            SPACE_NOTICE_EVENT_ENTITY,
            [
                { Name: 'ID', IsPrimaryKey: true },
                { Name: 'SpaceID' },
                { Name: 'ActorUserID' },
                { Name: 'EventKind', Type: 'nvarchar', Length: 50 },
                { Name: 'Band', Type: 'nvarchar', Length: 50 },
                { Name: 'Title', Type: 'nvarchar', Length: 255 },
                { Name: 'Body', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'TargetEntityID', AllowsNull: true },
                { Name: 'TargetRecordID', Type: 'nvarchar', Length: 255, AllowsNull: true },
                { Name: 'MetadataJSON', Type: 'nvarchar', Length: -1, AllowsNull: true },
                { Name: 'EventTimestamp', Type: 'datetime' },
            ],
            false,
        ],
    ];

    const map: Record<string, EntityInfo> = {};
    for (const [id, name, fields, participantWrite] of defs) {
        map[name] = makeEntityInfo(id, name, fields, participantWrite);
    }
    return map;
}

function matchesFilter(row: TableRow, rawFilter: string | undefined): boolean {
    if (!rawFilter || rawFilter.trim() === '') return true;
    const clauses = rawFilter.split(/\s+AND\s+/i).map((c) => c.trim());
    for (const clause of clauses) {
        if (clause === '1 = 0') return false;
        const eq = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s*=\s*(.+)$/.exec(clause);
        if (eq) {
            const field = eq[1];
            const rawVal = eq[2].trim();
            const val = rawVal.startsWith("'") && rawVal.endsWith("'") ? rawVal.slice(1, -1).replace(/''/g, "'") : rawVal;
            const actual = row[field];
            if (typeof actual === 'boolean') {
                if ((val === '1' || val.toLowerCase() === 'true') !== actual) return false;
            } else if (String(actual ?? '').toLowerCase() !== val.toLowerCase()) {
                return false;
            }
            continue;
        }
        const neq = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s*<>\s*(.+)$/.exec(clause);
        if (neq) {
            const field = neq[1];
            const rawVal = neq[2].trim();
            const val = rawVal.startsWith("'") && rawVal.endsWith("'") ? rawVal.slice(1, -1).replace(/''/g, "'") : rawVal;
            if (String(row[field] ?? '').toLowerCase() === val.toLowerCase()) return false;
            continue;
        }
        const inMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (inMatch) {
            const field = inMatch[1];
            const allowed = inMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, '').toLowerCase());
            const actual = String(row[field] ?? '').toLowerCase();
            if (!allowed.includes(actual)) return false;
        }
    }
    return true;
}

function createEntityServerHarness() {
    let seq = 1;
    const nextUuid = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;
    const entityMap = buildMetadataEntities();
    const entitiesById = new Map<string, EntityInfo>(
        Object.values(entityMap).map((info) => [info.ID.toLowerCase(), info]),
    );

    const tables: Record<string, TableRow[]> = {
        'MJ_BizApps_Collaboration: Space Types': [
            {
                ID: SPACE_TYPE_ID,
                Code: 'project',
                Name: 'Project',
                ServerDriverClass: null,
                Configuration: JSON.stringify({
                    ...DEFAULT_COLLABORATION_SETTINGS,
                    SpaceOverridable: ['Extensions', 'prioritiesOkrs'],
                }),
                DefaultAllowParentAssignees: true,
                DefaultAgentRetrieval: 'Included',
                DefaultAssistantIndexingPolicy: 'Included',
                DefaultContactPrivacyLevel: 'Team Only',
            },
        ],
        'MJ_BizApps_Collaboration: Space Type Status': [
            {
                ID: STATUS_OPEN_ID,
                SpaceTypeID: SPACE_TYPE_ID,
                Code: 'active',
                Name: 'Active',
                Sequence: 1,
                IsDefault: true,
                ReadOnly: false,
                Visible: true,
                AgentRetrieval: true,
                CanChangeAfter: true,
                NotifyMembersOnEnter: false,
                IsTerminal: false,
            },
        ],
        'MJ_BizApps_Collaboration: Space Role Types': [
            {
                ID: ROLE_OWNER_ID,
                Level: 40,
                MaxGrantableLevel: 40,
                CanInvite: true,
                CanPromoteBand: true,
                CanSeeTeamBand: true,
                IsOwnerRole: true,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_PROMOTER_ID,
                Level: 30,
                MaxGrantableLevel: 20,
                CanInvite: false,
                CanPromoteBand: true,
                CanSeeTeamBand: true,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_TEAM_ID,
                Level: 20,
                MaxGrantableLevel: 10,
                CanInvite: false,
                CanPromoteBand: false,
                CanSeeTeamBand: true,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_CLIENT_ID,
                Level: 10,
                MaxGrantableLevel: 0,
                CanInvite: false,
                CanPromoteBand: false,
                CanSeeTeamBand: false,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
        ],
        'MJ_BizApps_Collaboration: Spaces': [
            {
                ID: SPACE_ID,
                Name: 'Meridian Deal Room',
                ParentID: null,
                SpaceTypeID: SPACE_TYPE_ID,
                OwnerID: OWNER_USER_ID,
                InheritsMembership: false,
                StatusID: STATUS_OPEN_ID,
                ClosedAt: null,
                Configuration: JSON.stringify({
                    Extensions: { retainSetting: true },
                }),
                PriorityLevel: 'Normal',
                ObjectiveSummary: null,
                KpiTargetSummary: null,
                CalendarSyncProvider: 'None',
                CalendarSyncBindingID: null,
                AgentRetrieval: 'Included',
                AllowParentAssignees: true,
                AssistantIndexingPolicy: 'Included',
                ContactPrivacyLevel: 'Team Only',
            },
            {
                ID: SECOND_SPACE_ID,
                Name: 'Meridian Secondary Room',
                ParentID: null,
                SpaceTypeID: SPACE_TYPE_ID,
                OwnerID: OWNER_USER_ID,
                InheritsMembership: false,
                StatusID: STATUS_OPEN_ID,
                ClosedAt: null,
                Configuration: null,
                PriorityLevel: 'Normal',
                ObjectiveSummary: null,
                KpiTargetSummary: null,
                CalendarSyncProvider: 'None',
                CalendarSyncBindingID: null,
                AgentRetrieval: 'Included',
                AllowParentAssignees: true,
                AssistantIndexingPolicy: 'Included',
                ContactPrivacyLevel: 'Standard',
            },
        ],
        'MJ_BizApps_Collaboration: Space Members': [
            {
                ID: '88888888-8888-4888-8888-888888888301',
                SpaceID: SPACE_ID,
                UserID: OWNER_USER_ID,
                SpaceRoleTypeID: ROLE_OWNER_ID,
                Band: 'Team',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
            {
                ID: '88888888-8888-4888-8888-888888888302',
                SpaceID: SPACE_ID,
                UserID: PROMOTER_STAFF_ID,
                SpaceRoleTypeID: ROLE_PROMOTER_ID,
                Band: 'Team',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
            {
                ID: '88888888-8888-4888-8888-888888888303',
                SpaceID: SPACE_ID,
                UserID: TEAM_MEMBER_ID,
                SpaceRoleTypeID: ROLE_TEAM_ID,
                Band: 'Team',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
            {
                ID: '88888888-8888-4888-8888-888888888304',
                SpaceID: SECOND_SPACE_ID,
                UserID: TEAM_MEMBER_ID,
                SpaceRoleTypeID: ROLE_TEAM_ID,
                Band: 'Team',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
            {
                ID: '88888888-8888-4888-8888-888888888305',
                SpaceID: SPACE_ID,
                UserID: SHARED_CLIENT_ID,
                SpaceRoleTypeID: ROLE_CLIENT_ID,
                Band: 'Shared',
                Status: 'Active',
                HideContactEmailFromParticipants: false,
                ContactPrivacyMode: 'Inherit',
            },
        ],
        'MJ_BizApps_Collaboration: Space Items': [],
        'MJ: Artifacts': [],
        'MJ: Artifact Versions': [],
        'MJ: Artifact Types': [{ ID: MARKDOWN_TYPE_ID, Name: 'Markdown Document' }],
        [USER_SETTINGS_ENTITY]: [],
        [SPACE_NOTICE_EVENT_ENTITY]: [],
    };

    const runOne = <T>(params: RunViewParams): RunViewResult<T> => {
        const entityKey = params.EntityName ?? '';
        const filterStr = typeof params.ExtraFilter === 'string' ? params.ExtraFilter : undefined;
        const orderByStr = typeof params.OrderBy === 'string' ? params.OrderBy : undefined;
        let rows = (tables[entityKey] ?? []).filter((r: TableRow) => matchesFilter(r, filterStr));
        if (orderByStr?.toLowerCase().includes('versionnumber desc')) {
            rows = [...rows].sort((a: TableRow, b: TableRow) => Number(b.VersionNumber ?? 0) - Number(a.VersionNumber ?? 0));
        }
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

    const canUserReadArtifact = (artifactRow: TableRow, user: UserInfo | undefined): boolean => {
        if (!user) return false;
        if (UUIDsEqual(user.ID, SYSTEM_USER_ID)) return true;
        if (typeof artifactRow.UserID === 'string' && UUIDsEqual(artifactRow.UserID, user.ID)) return true;
        const item = tables['MJ_BizApps_Collaboration: Space Items'].find(
            (i) => String(i.RecordID ?? '').toLowerCase() === `id|${String(artifactRow.ID).toLowerCase()}`,
        );
        if (!item) return false;
        return tables['MJ_BizApps_Collaboration: Space Members'].some(
            (m) =>
                UUIDsEqual(String(m.SpaceID), String(item.SpaceID)) &&
                UUIDsEqual(String(m.UserID), user.ID) &&
                m.Status === 'Active',
        );
    };

    const defaultUser = makeUser(OWNER_USER_ID);
    const providerImpl: Partial<IMetadataProvider & IRunViewProvider & IEntityDataProvider> = {
        ProviderType: ProviderType.Database,
        Entities: Object.values(entityMap),
        Authorizations: [],
        CurrentUser: defaultUser,
        Config: async () => true,
        EntityByName: (name: string) => entityMap[name],
        EntityByID: (id: string) => entitiesById.get(id.toLowerCase()),
        Refresh: async () => true,
        Load: async (entity: BaseEntity, key: CompositeKey, _rels: string[], user: UserInfo) => {
            const tableName = entity.EntityInfo.Name;
            const idVal = String(key.KeyValuePairs[0]?.Value ?? '');
            const row = (tables[tableName] ?? []).find((r) => UUIDsEqual(String(r.ID), idVal));
            if (!row) {
                return {};
            }
            if (tableName === 'MJ: Artifacts' && !canUserReadArtifact(row, user)) {
                return {};
            }
            return { ...row };
        },
        Save: async (entity: BaseEntity, _user: UserInfo, _options: EntitySaveOptions) => {
            const tableName = entity.EntityInfo.Name;
            if (!tables[tableName]) tables[tableName] = [];
            const row: TableRow = {};
            for (const f of entity.Fields) {
                row[f.Name] = f.Value as FieldScalar;
            }
            if (!row.ID || String(row.ID).trim().length === 0) {
                row.ID = nextUuid();
            }
            if (tableName === 'MJ: Artifact Versions' && !row.__mj_CreatedAt) {
                row.__mj_CreatedAt = new Date().toISOString();
            }
            const existingIdx = tables[tableName].findIndex((r) => UUIDsEqual(String(r.ID), String(row.ID)));
            if (existingIdx >= 0) {
                tables[tableName][existingIdx] = { ...tables[tableName][existingIdx], ...row };
                return tables[tableName][existingIdx];
            }
            tables[tableName].push(row);
            return row;
        },
        Delete: async (entity: BaseEntity, _options: EntityDeleteOptions, _user: UserInfo) => {
            const tableName = entity.EntityInfo.Name;
            const idField = entity.Fields.find((f) => f.Name === 'ID');
            const idVal = String(idField?.Value ?? '');
            const list = tables[tableName] ?? [];
            const idx = list.findIndex((r) => UUIDsEqual(String(r.ID), idVal));
            if (idx >= 0) {
                list.splice(idx, 1);
                return true;
            }
            return false;
        },
        GetRecordChanges: async () => [] as RecordChange[],
        RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => runOne<T>(params),
        RunViews: async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => paramsList.map((p) => runOne(p)),
        GetRecordFavoriteStatus: async () => false,
        SetRecordFavoriteStatus: async () => {},
    };

    const provider = providerImpl as IMetadataProvider & IRunViewProvider & IEntityDataProvider;
    async function getEntityObjectImpl<T extends BaseEntity>(
        entityName: string,
        loadKeyOrOptionsOrUser?: CompositeKey | GetEntityObjectOptions | UserInfo,
        contextUser?: UserInfo,
    ): Promise<T> {
        const info = entityMap[entityName];
        if (!info) {
            throw new Error(`Unknown entity '${entityName}' in test provider.`);
        }
        const isKey = loadKeyOrOptionsOrUser instanceof CompositeKey;
        const resolvedUser = isKey
            ? (contextUser ?? defaultUser)
            : ((loadKeyOrOptionsOrUser as UserInfo | undefined) ?? contextUser ?? defaultUser);
        const instance = MJGlobal.Instance.ClassFactory.CreateInstance<T>(
            BaseEntity,
            entityName,
            info,
            provider,
        );
        if (!instance) {
            throw new Error(`ClassFactory returned null for entity '${entityName}'.`);
        }
        instance.BindProvider(provider);
        await instance.Config(resolvedUser);
        if (isKey) {
            await instance.InnerLoad(loadKeyOrOptionsOrUser);
        }
        return instance;
    }
    providerImpl.GetEntityObject = getEntityObjectImpl as IMetadataProvider['GetEntityObject'];

    return { tables, provider };
}

describe('Dec11 EngineBase RPCs wired through REAL *EntityServer.ValidateAsync() (B-P0-1)', () => {
    let restoreAppSettings: () => void;
    let restoreConfigStub: () => void;
    let restoreAdminister: () => void;
    let origGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;

    before(() => {
        void MJArtifactEntity;
        void MJArtifactVersionEntity;
        void MJUserSettingEntity;
        void mjBizAppsCollaborationSpaceEntity;
        void mjBizAppsCollaborationSpaceItemEntity;
        void mjBizAppsCollaborationSpaceMemberEntity;
        void mjBizAppsCollaborationSpaceNoticeEventEntity;
        void mjBizAppsCollaborationSpaceTypeEntity;
        LoadSpaceEntityServer();
        LoadSpaceMemberEntityServer();
        LoadSpaceItemEntityServer();
        LoadSpaceTypeEntityServer();
        LoadSpaceNoticeEventEntityServer();

        restoreAppSettings = seedAppSettings();
        restoreConfigStub = stubConfigurationFor();
        restoreAdminister = grantAdministerToDefaultRoles();
        const src = WellKnownUserSource.Instance;
        origGetSystemUser = src.GetSystemUser.bind(src);
        src.GetSystemUser = async () => makeUser(SYSTEM_USER_ID, 'Owner', SYSTEM_ROLE_ID, 'System');
    });

    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
        restoreAdminister();
        restoreConfigStub();
        restoreAppSettings();
    });

    it('passes REAL SpaceEntityServer.ValidateAsync() for SaveSpacePriorityOrKpi (scoped) and keeps Team OKRs strictly in System MJ: User Settings', async () => {
        const { tables, provider } = createEntityServerHarness();
        await CollaborationEngine.Instance.Config(true, makeUser(SYSTEM_USER_ID, 'Owner', SYSTEM_ROLE_ID, 'System'), provider);

        const promoter = makeUser(PROMOTER_STAFF_ID);
        const teamMember = makeUser(TEAM_MEMBER_ID);
        const sharedClient = makeUser(SHARED_CLIENT_ID);

        // Non-owner promoter CAN save Shared priority/metric through scoped SaveSpacePriorityOrKpi (passes SpaceEntityServer.ValidateAsync!)
        const sharedSave = await runSaveSpacePriorityOrKpi(provider, promoter, {
            SpaceID: SPACE_ID,
            Action: 'upsert-priority',
            PriorityLevel: 'High',
            Priority: {
                id: 'okr-shared-1',
                title: 'Joint Rollout Milestone',
                group: 'Delivery',
                band: 'Shared',
                rollupMode: 'metric',
                current: 60,
                target: 100,
                unit: '%',
                linkedTaskIds: [],
                description: 'Shared milestone visible to participants',
                ownerName: 'Ada Promoter',
                dueDate: '2026-12-20',
                metricPrefix: '',
            },
        });
        assert.equal(sharedSave.Success, true);
        assert.equal(sharedSave.PriorityLevel, 'High');

        // Team-only member writes Team KPI -> passes without touching SpaceEntityServer & persists exclusively in System MJ: User Settings
        const teamSave = await runSaveSpacePriorityOrKpi(provider, teamMember, {
            SpaceID: SPACE_ID,
            Action: 'upsert-metric',
            Metric: {
                id: 'kpi-team-1',
                title: 'Internal Gross Margin',
                group: 'Finance',
                current: 44,
                target: 40,
                prefix: '',
                metricPrefix: '$',
                suffix: 'k',
                band: 'Team',
                updatedAtIso: '2026-12-12T10:00:00.000Z',
            },
        });
        assert.equal(teamSave.Success, true);
        assert.ok(teamSave.Payload.metrics.some((m) => m.id === 'kpi-team-1'));

        // Verify Space.Configuration NEVER contains Team items, while System User Settings holds them
        const spaceRow = tables['MJ_BizApps_Collaboration: Spaces'][0];
        const parsedConfig = JSON.parse(String(spaceRow.Configuration)) as Record<string, { metrics?: object[]; priorities?: object[]; retainSetting?: boolean }>;
        assert.equal(parsedConfig['Extensions']?.retainSetting, true);
        assert.equal(parsedConfig[PRIORITIES_OKRS_CONFIG_KEY]?.metrics?.length ?? 0, 0);
        assert.equal(parsedConfig[PRIORITIES_OKRS_CONFIG_KEY]?.priorities?.length, 1);

        const teamSetting = tables[USER_SETTINGS_ENTITY].find(
            (r) => r.Setting === buildSpaceTeamPrioritiesSettingKey(SPACE_ID) && UUIDsEqual(String(r.UserID), SYSTEM_USER_ID),
        );
        assert.ok(teamSetting, 'Team priorities must live in System User Settings');
        assert.ok(String(teamSetting?.Value).includes('kpi-team-1'));

        // Client view sees ZERO Team items
        const clientView = await runGetSpacePrioritiesAndKpis(provider, sharedClient, { SpaceID: SPACE_ID });
        assert.equal(clientView.CanSeeTeamBand, false);
        assert.equal(clientView.Payload.metrics.length, 0);
        assert.equal(clientView.Payload.priorities.length, 1);

        // Proof of B-P0-1: direct client CRUD edit of Space.Configuration (outside ServerOperationScope) by non-owner promoter FAILS SpaceEntityServer.ValidateAsync!
        const directSpace = await provider.GetEntityObject<SpaceEntityServer>('MJ_BizApps_Collaboration: Spaces', promoter);
        assert.equal(await directSpace.Load(SPACE_ID), true);
        directSpace.Configuration = JSON.stringify({ Extensions: { retainSetting: false } });
        const directSaved = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() => directSpace.Save());
        assert.equal(directSaved, false);
        assert.ok(
            directSpace.LatestResult?.Errors?.some((e) => e.Source === 'Configuration'),
            'Direct non-owner Configuration save must fail SpaceEntityServer.ValidateAsync()',
        );
    });

    it('passes REAL SpaceEntityServer.ValidateAsync() for UpdateCalendarConnection and refuses non-owner before touching MJ: User Settings', async () => {
        const { tables, provider } = createEntityServerHarness();
        const owner = makeUser(OWNER_USER_ID);
        const nonOwner = makeUser(TEAM_MEMBER_ID);

        const updated = await runUpdateCalendarConnection(provider, owner, {
            Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'owner@meridian.com' },
            SpaceID: SPACE_ID,
            SpaceCalendarSyncProvider: 'Outlook',
            SpaceCalendarSyncBindingID: 'cal-binding-es-1',
        });
        assert.equal(updated.Success, true);
        assert.equal(updated.SpaceUpdated, true);
        assert.equal(updated.SpaceCalendarSyncProvider, 'Outlook');
        assert.equal(tables['MJ_BizApps_Collaboration: Spaces'][0].CalendarSyncProvider, 'Outlook');
        assert.ok(
            tables[USER_SETTINGS_ENTITY].some((r) => r.Setting === COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY),
        );

        const countBeforeRefusal = tables[USER_SETTINGS_ENTITY].filter(
            (r) => r.Setting === COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY && UUIDsEqual(String(r.UserID), TEAM_MEMBER_ID),
        ).length;
        await assert.rejects(
            () =>
                runUpdateCalendarConnection(provider, nonOwner, {
                    Patch: { outlookConnected: true },
                    SpaceID: SPACE_ID,
                    SpaceCalendarSyncProvider: 'Teams',
                }),
            { ResultCode: 'FORBIDDEN' },
        );
        const countAfterRefusal = tables[USER_SETTINGS_ENTITY].filter(
            (r) => r.Setting === COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY && UUIDsEqual(String(r.UserID), TEAM_MEMBER_ID),
        ).length;
        assert.equal(countAfterRefusal, countBeforeRefusal);
    });

    it('passes REAL SpaceMemberEntityServer.ValidateAsync() for UpdateContactPrivacy (single space & ApplyToAllSpaces) without triggering invite validation', async () => {
        const { tables, provider } = createEntityServerHarness();
        const member = makeUser(TEAM_MEMBER_ID);

        const bulkRes = await runUpdateContactPrivacy(provider, member, {
            Patch: { shareEmail: false, sharePhone: false },
            ContactPrivacyMode: 'Team Only',
            ApplyToAllSpaces: true,
        });
        assert.equal(bulkRes.Success, true);
        assert.equal(bulkRes.SpaceMemberSynced, true);
        assert.equal(bulkRes.SyncedSpaceCount, 2);

        const memberRows = tables['MJ_BizApps_Collaboration: Space Members'].filter((m) =>
            UUIDsEqual(String(m.UserID), TEAM_MEMBER_ID),
        );
        assert.equal(memberRows.length, 2);
        assert.equal(memberRows.every((m) => m.HideContactEmailFromParticipants === true && m.ContactPrivacyMode === 'Team Only'), true);
        assert.ok(
            tables[USER_SETTINGS_ENTITY].some(
                (r) => r.Setting === COLLABORATION_CONTACT_PRIVACY_SETTING_KEY && UUIDsEqual(String(r.UserID), TEAM_MEMBER_ID),
            ),
        );

        // Negative SpaceMemberEntityServer check: client user saving another member's privacy row is rejected!
        const directMember = await provider.GetEntityObject<SpaceMemberEntityServer>(
            'MJ_BizApps_Collaboration: Space Members',
            makeUser(SHARED_CLIENT_ID),
        );
        assert.equal(await directMember.Load('88888888-8888-4888-8888-888888888303'), true);
        directMember.HideContactEmailFromParticipants = false;
        const hijackedSave = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() => directMember.Save());
        assert.equal(hijackedSave, false);
    });

    it('passes REAL SpaceItemEntityServer.ValidateAsync() across CreateSpaceDoc, UpdateSpaceDoc, ApplyShareCheckAndPromote (fork), Rollback, SetActiveAI, and Unshare', async () => {
        const { tables, provider } = createEntityServerHarness();
        const promoter = makeUser(PROMOTER_STAFF_ID);
        const teamNoPromote = makeUser(TEAM_MEMBER_ID);
        const sharedClient = makeUser(SHARED_CLIENT_ID);

        // 1. CreateSpaceDoc -> saves SpaceItem as promoter -> passes SpaceItemEntityServer (including callerCanReadTarget RLS!)
        const created = await runCreateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            Title: 'Server Validated Doc',
            Content: '[INTERNAL] Secret discount 15%.\nClient summary ready.',
            Band: 'Team',
        });
        assert.equal(created.Success, true);
        assert.equal(created.Band, 'Team');
        const createdItem = tables['MJ_BizApps_Collaboration: Space Items'].find((i) =>
            UUIDsEqual(String(i.ID), created.SpaceItemID),
        );
        assert.ok(createdItem);

        // 2. UpdateSpaceDoc -> v2 saved & SpaceItem.ArtifactVersionID updated as promoter through SpaceItemEntityServer
        const updated = await runUpdateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            SpaceItemID: created.SpaceItemID,
            Content: '[INTERNAL] Secret discount 18%.\nContact: lead@meridian.com\nClient summary v2 ready.',
            Title: 'Server Validated Doc v2',
        });
        assert.equal(updated.Success, true);
        assert.equal(updated.VersionNumber, 2);

        // 3. ApplyShareCheckAndPromote with redactions -> forks new MJ: Artifacts record + clean v1, passes SpaceItemEntityServer (ADV-5 + callerCanReadTarget + Promote!)
        const promoted = await runApplyShareCheckAndPromote(provider, promoter, {
            SpaceItemID: created.SpaceItemID,
            Findings: [
                { saysNow: '[INTERNAL] Secret discount 18%.', becomes: '[REDACTED]', apply: true },
                { saysNow: 'lead@meridian.com', becomes: '[REDACTED EMAIL]', apply: true },
            ],
        });
        assert.equal(promoted.Success, true);
        assert.equal(promoted.Band, 'Shared');
        assert.equal(promoted.VersionNumber, 1);
        assert.notEqual(promoted.ArtifactID.toLowerCase(), created.ArtifactID.toLowerCase());

        // Pre-fork unredacted Team v1 & v2 are unreachable by Shared participant via Rollback or SetActiveAI
        await assert.rejects(
            () =>
                runRollbackSpaceDocVersion(provider, sharedClient, {
                    SpaceItemID: created.SpaceItemID,
                    TargetVersionID: created.VersionID,
                }),
            { ResultCode: 'FORBIDDEN' },
        );
        await assert.rejects(
            () =>
                runSetActiveArtifactVersionForAI(provider, sharedClient, {
                    SpaceItemID: created.SpaceItemID,
                    ArtifactVersionID: updated.ArtifactVersionID,
                }),
            { ResultCode: 'FORBIDDEN' },
        );

        // 4. Post-fork Shared edit via UpdateSpaceDoc creates clean v2 on forked artifact, then Rollback & SetActiveAI succeed through SpaceItemEntityServer!
        const sharedEdit = await runUpdateSpaceDoc(provider, sharedClient, {
            SpaceID: SPACE_ID,
            SpaceItemID: created.SpaceItemID,
            Content: 'Client summary v2 edited safely.',
        });
        assert.equal(sharedEdit.VersionNumber, 2);
        assert.equal(sharedEdit.ArtifactID.toLowerCase(), promoted.ArtifactID.toLowerCase());

        const rolledBack = await runRollbackSpaceDocVersion(provider, sharedClient, {
            SpaceItemID: created.SpaceItemID,
            TargetVersionID: promoted.VersionID,
        });
        assert.equal(rolledBack.NewVersionNumber, 3);

        const pinned = await runSetActiveArtifactVersionForAI(provider, sharedClient, {
            SpaceItemID: created.SpaceItemID,
            ArtifactVersionID: sharedEdit.ArtifactVersionID,
        });
        assert.equal(pinned.VersionNumber, 2);

        // 5. UnshareSpaceItem passes SpaceItemEntityServer.ValidateAsync()
        const unshared = await runUnshareSpaceItem(provider, promoter, {
            SpaceItemID: created.SpaceItemID,
            Reason: 'Pull back to Team',
        });
        assert.equal(unshared.Band, 'Team');

        // 6. Team contributor without CanPromoteBand cannot create directly in Shared band
        await assert.rejects(
            () =>
                runCreateSpaceDoc(provider, teamNoPromote, {
                    SpaceID: SPACE_ID,
                    Title: 'Unauthorized Shared Doc',
                    Band: 'Shared',
                }),
            { ResultCode: 'FORBIDDEN' },
        );

        // 7. Negative direct SpaceItemEntityServer proof: teamNoPromote trying to Promote directly via EntityServer is refused!
        const directItem = await provider.GetEntityObject<SpaceItemEntityServer>(
            'MJ_BizApps_Collaboration: Space Items',
            teamNoPromote,
        );
        assert.equal(await directItem.Load(created.SpaceItemID), true);
        directItem.Band = 'Shared';
        const directItemSaved = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() => directItem.Save());
        assert.equal(directItemSaved, false);
    });
});
