import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
    BaseCommunicationProvider,
    type CalendarEvent,
    type CalendarEventResult,
    type CancelEventParams,
    type CreateDraftParams,
    type CreateDraftResult,
    type CreateEventParams,
    type DeleteMessageParams,
    type DeleteMessageResult,
    type ForwardMessageParams,
    type ForwardMessageResult,
    type GetMessagesParams,
    type GetMessagesResult,
    type MessageResult,
    type MoveMessageParams,
    type MoveMessageResult,
    type ProcessedMessage,
    type ProviderCredentialsBase,
    type ReplyToMessageParams,
    type ReplyToMessageResult,
    type UpdateEventParams,
} from '@memberjunction/communication-types';
import {
    type ApplicationInfo,
    CompositeKey,
    type EntityInfo,
    type EntityUserPermissionInfo,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { MJGlobal, UUIDsEqual } from '@memberjunction/global';
import {
    CALENDAR_PEOPLE_ENTITY,
    COMPANY_INTEGRATIONS_ENTITY,
    CREDENTIALS_ENTITY,
    GetCollaborationMeetingCalendarBridge,
    MEETING_LINKS_ENTITY,
    MEETINGS_ENTITY,
    RegisterCollaborationCalendarProvisioner,
    ResetCollaborationCalendarProvisioner,
    ResetCollaborationMeetingCalendarBridge,
    ResolveCollaborationCalendarProvisioner,
    runProvisionMeetingJoinLink,
    runUpdateCalendarConnection,
    TasksMeetingCalendarJoinLinkProvisioner,
    USER_SETTINGS_ENTITY,
} from '@mj-biz-apps/collaboration-engine-base';
import {
    MeetingCalendarSyncService,
    type MeetingCalendarSyncOptions,
} from '@mj-biz-apps/tasks-entities-server';
import {
    BizAppsTasksMeetingCalendarSyncDelegate,
    CollaborationPartialCalendarSyncGuard,
    EnsureCollaborationMeetingCalendarBridgeRegistered,
    InstallMeetingCalendarPartialSyncGuard,
    IsMeetingCalendarGuardHealthy,
    ResetUnresolvedPartialCalendarSyncs,
    resolveTasksDefaultCalendarProviderName,
    type MeetingCalendarLinkedEventResultLike,
} from '../../dist/index.js';

interface StoredRow {
    ID: string;
    UserID?: string;
    ApplicationID?: string | null;
    Setting?: string;
    Value?: string | null;
    Values?: string | null;
    ExpiresAt?: Date | null;
    LastUsedAt?: Date | null;
    Name?: string;
    Integration?: string | null;
    Category?: string | null;
    IsActive?: boolean;
    OwnerID?: string;
    SpaceID?: string;
    RoleTypeID?: string;
    Band?: string;
    ParentID?: string | null;
    SpaceTypeID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    CalendarSyncProvider?: string;
    CalendarSyncBindingID?: string | null;
    OrganizerPersonID?: string | null;
    SeriesID?: string | null;
    Status?: string | null;
    Visibility?: string | null;
    VideoJoinURL?: string | null;
    MeetingID?: string | null;
    EntityID?: string | null;
    Entity?: string | null;
    RecordID?: string | null;
    CommunicationProviderID?: string | null;
    AccountIdentifier?: string | null;
    ExternalEventID?: string | null;
    CalendarID?: string | null;
    LinkedUserID?: string | null;
    Email?: string | null;
    Save?: () => Promise<boolean>;
}

const SYSTEM_USER_ID = '00000000-0000-4000-8000-000000000000';
const OWNER_ID = '11111111-1111-4111-8111-111111111501';
const ORGANIZER_USER_ID = '11111111-1111-4111-8111-111111111502';
const ORGANIZER_PERSON_ID = '22222222-2222-4222-8222-222222222501';
const SECOND_ORGANIZER_PERSON_ID = '22222222-2222-4222-8222-222222222502';
const SPACE_ID = '33333333-aaaa-4333-8bbb-333333333501';
const MEETING_ID = '44444444-cccc-4444-8ddd-444444444501';
const MEETING_COMPACT_KEY = CompositeKey.FromID(MEETING_ID).ToCompactURLSegment();
const CREDENTIAL_ID = '55555555-5555-4555-8555-555555555501';
const CREDENTIAL_B_ID = '55555555-5555-4555-8555-555555555502';
const TASKS_APP_ID = '66666666-6666-4666-8666-666666666601';
const MEETINGS_ENTITY_ID = '99999999-0000-4000-8000-000000000004';
const COLLAB_SPACES_ENTITY_ID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB';
const COMM_PROVIDER_MS_GRAPH_ID = '77777777-0000-4000-8000-000000000001';
const COMM_PROVIDER_GMAIL_ID = '77777777-0000-4000-8000-000000000002';
const COMM_PROVIDER_MS_GRAPH_B_ID = '77777777-0000-4000-8000-000000000099';
const CALENDAR_EVENT_LINKS_ENTITY = 'MJ: Calendar Event Links';
const APPLICATION_SETTINGS_ENTITY = 'MJ: Application Settings';
const COMMUNICATION_PROVIDERS_ENTITY = 'MJ: Communication Providers';
const MEETING_ATTENDEES_ENTITY = 'MJ_BizApps_Tasks: Meeting Attendees';
const TEST_DRIVER_NAME = 'BridgeRealTestGraphProvider';

/** Explicit UUID-typed SQL columns (excluding text/nvarchar columns such as `RecordID` so PostgreSQL text case sensitivity is enforced accurately — L-01). */
const UUID_TYPED_COLUMNS = new Set<string>([
    'ID',
    'ApplicationID',
    'EntityID',
    'CommunicationProviderID',
    'MeetingID',
    'SeriesID',
    'UserID',
    'OwnerID',
    'ParentID',
    'SpaceTypeID',
    'StatusID',
    'OrganizerPersonID',
    'LinkedUserID',
]);

function makeUser(id: string, type: 'User' | 'Owner' = 'User'): UserInfo {
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@example.com`,
        Type: type,
        IsActive: true,
        IsMagicLinkAnonymous: false,
        UserRoles: [],
    };
    return u as UserInfo;
}

/**
 * Column-typed SQL filter evaluator:
 * - On PostgreSQL, ONLY genuine UUID columns compare case-insensitively; `text`/`nvarchar` columns
 *   (including `RecordID`) compare with exact case sensitivity unless wrapped in `LOWER(...)`.
 * - Rejects unsupported/unrecognized filter clauses rather than silently passing them (L-01).
 */
function matchesFilter(
    row: StoredRow,
    rawFilter: string | undefined,
    platformKey: 'mssql' | 'postgresql' = 'mssql',
): boolean {
    if (!rawFilter || rawFilter.trim() === '') return true;
    const compareColumn = (field: string, actual: string, expected: string): boolean => {
        if (platformKey === 'postgresql') {
            if (UUID_TYPED_COLUMNS.has(field)) {
                return actual.toLowerCase() === expected.toLowerCase();
            }
            return actual === expected;
        }
        return actual.toLowerCase() === expected.toLowerCase();
    };

    const clauses = rawFilter.split(/\s+AND\s+/i).map((c) => c.trim());
    for (const clause of clauses) {
        if (clause === '1 = 0') return false;
        const isNotNullMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IS\s+NOT\s+NULL$/i.exec(clause);
        if (isNotNullMatch) {
            const field = isNotNullMatch[1];
            const actual = row[field as keyof StoredRow];
            if (actual === null || actual === undefined) return false;
            continue;
        }
        const isNullMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IS\s+NULL$/i.exec(clause);
        if (isNullMatch) {
            const field = isNullMatch[1];
            const actual = row[field as keyof StoredRow];
            if (actual !== null && actual !== undefined) return false;
            continue;
        }
        const lowerInMatch = /^LOWER\s*\(\s*[\["]?([A-Za-z0-9_]+)[\]"]?\s*\)\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (lowerInMatch) {
            const field = lowerInMatch[1];
            const allowed = lowerInMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, ''));
            const actual = String(row[field as keyof StoredRow] ?? '').toLowerCase();
            if (!allowed.some((candidate) => (platformKey === 'postgresql' ? actual === candidate : actual === candidate.toLowerCase()))) {
                return false;
            }
            continue;
        }
        const eq = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s*=\s*(.+)$/.exec(clause);
        if (eq) {
            const field = eq[1];
            const rawVal = eq[2].trim();
            const val = rawVal.startsWith("'") && rawVal.endsWith("'") ? rawVal.slice(1, -1).replace(/''/g, "'") : rawVal;
            const actual = row[field as keyof StoredRow];
            if (typeof actual === 'boolean') {
                if ((val === '1' || val.toLowerCase() === 'true') !== actual) return false;
            } else if (!compareColumn(field, String(actual ?? ''), val)) {
                return false;
            }
            continue;
        }
        const inMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (inMatch) {
            const field = inMatch[1];
            const allowed = inMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, ''));
            const actual = String(row[field as keyof StoredRow] ?? '');
            if (!allowed.some((candidate) => compareColumn(field, actual, candidate))) return false;
            continue;
        }
        throw new Error(`Unsupported SQL filter clause in strict bridge fixture: ${clause}`);
    }
    return true;
}

class MockUserSettingEntity implements StoredRow {
    public ID = '';
    public UserID = '';
    public Setting = '';
    public Value: string | null = null;
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;
    private readonly rows: StoredRow[];
    private readonly nextId: () => string;

    constructor(rows: StoredRow[], nextId: () => string) {
        this.rows = rows;
        this.nextId = nextId;
    }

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

class MockCalendarEventLinkEntity implements StoredRow {
    public ID = '';
    public CommunicationProviderID: string | null = null;
    public AccountIdentifier: string | null = null;
    public CalendarID: string | null = null;
    public EntityID: string | null = null;
    public Entity: string | null = MEETINGS_ENTITY;
    public RecordID: string | null = null;
    public ExternalEventID: string | null = null;
    public ExternalSeriesID: string | null = null;
    public ICalUID: string | null = null;
    public Status: string | null = 'Active';
    public LastSyncedAt: Date | null = null;
    public LatestResult: { CompleteMessage?: string } | null = null;
    private readonly rows: StoredRow[];
    private readonly nextId: () => string;
    private readonly onSave?: (entity: MockCalendarEventLinkEntity) => Promise<boolean>;

    constructor(
        rows: StoredRow[],
        nextId: () => string,
        onSave?: (entity: MockCalendarEventLinkEntity) => Promise<boolean>,
    ) {
        this.rows = rows;
        this.nextId = nextId;
        this.onSave = onSave;
    }

    public async Save(): Promise<boolean> {
        if (this.onSave) {
            const ok = await this.onSave(this);
            if (!ok) return false;
        }
        if (!this.ID) {
            this.ID = this.nextId();
            this.rows.push({
                ID: this.ID,
                CommunicationProviderID: this.CommunicationProviderID,
                AccountIdentifier: this.AccountIdentifier,
                CalendarID: this.CalendarID,
                EntityID: this.EntityID,
                Entity: this.Entity,
                RecordID: this.RecordID,
                ExternalEventID: this.ExternalEventID,
                Status: this.Status,
            });
            return true;
        }
        const existing = this.rows.find((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (existing) {
            existing.Status = this.Status;
            existing.ExternalEventID = this.ExternalEventID;
        }
        return true;
    }
}

interface RealDriverState {
    createCalls: Array<{ params: CreateEventParams; credentials: ProviderCredentialsBase | undefined }>;
    updateCalls: Array<{ params: UpdateEventParams; credentials: ProviderCredentialsBase | undefined }>;
    cancelCalls: Array<{ params: CancelEventParams; credentials: ProviderCredentialsBase | undefined }>;
    nextCreateResult: () => CalendarEventResult;
    nextUpdateResult: () => CalendarEventResult;
}

const makeDefaultCalendarEvent = (overrides?: Partial<CalendarEvent>): CalendarEvent => ({
    ExternalEventID: 'ext-default-1',
    Subject: 'Default',
    Start: new Date('2026-12-14T15:00:00.000Z'),
    End: new Date('2026-12-14T15:30:00.000Z'),
    IsAllDay: false,
    Attendees: [],
    OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/real-driver-room',
    ICalUID: 'ical-default-1',
    SeriesID: null,
    IsCancelled: false,
    Location: null,
    Body: '',
    Organizer: null,
    LastModified: null,
    ...overrides,
});

const sharedTestDriverState: RealDriverState = {
    createCalls: [],
    updateCalls: [],
    cancelCalls: [],
    nextCreateResult: () => ({ Success: true, Event: makeDefaultCalendarEvent() }),
    nextUpdateResult: () => ({ Success: true }),
};

class SimulatedRealCalendarProvider extends BaseCommunicationProvider {
    public async SendSingleMessage(m: ProcessedMessage): Promise<MessageResult> {
        return { Message: m, Success: false, Error: 'Not implemented in test' };
    }
    public async GetMessages(_p: GetMessagesParams): Promise<GetMessagesResult> {
        return { Success: false, Messages: [], ErrorMessage: 'Not implemented in test' };
    }
    public async ForwardMessage(_p: ForwardMessageParams): Promise<ForwardMessageResult> {
        return { Success: false, ErrorMessage: 'Not implemented in test' };
    }
    public async ReplyToMessage(_p: ReplyToMessageParams): Promise<ReplyToMessageResult> {
        return { Success: false, ErrorMessage: 'Not implemented in test' };
    }
    public async CreateDraft(_p: CreateDraftParams): Promise<CreateDraftResult> {
        return { Success: false, ErrorMessage: 'Not implemented in test' };
    }
    public async DeleteMessage(_p: DeleteMessageParams): Promise<DeleteMessageResult> {
        return { Success: false, ErrorMessage: 'Not implemented in test' };
    }
    public async MoveMessage(_p: MoveMessageParams): Promise<MoveMessageResult> {
        return { Success: false, ErrorMessage: 'Not implemented in test' };
    }
    public override async CreateEvent(
        params: CreateEventParams,
        credentials?: ProviderCredentialsBase,
    ): Promise<CalendarEventResult> {
        sharedTestDriverState.createCalls.push({ params, credentials });
        return sharedTestDriverState.nextCreateResult();
    }
    public override async UpdateEvent(
        params: UpdateEventParams,
        credentials?: ProviderCredentialsBase,
    ): Promise<CalendarEventResult> {
        sharedTestDriverState.updateCalls.push({ params, credentials });
        return sharedTestDriverState.nextUpdateResult();
    }
    public override async CancelEvent(
        params: CancelEventParams,
        credentials?: ProviderCredentialsBase,
    ): Promise<CalendarEventResult> {
        sharedTestDriverState.cancelCalls.push({ params, credentials });
        return { Success: true };
    }
}

MJGlobal.Instance.ClassFactory.Register(
    BaseCommunicationProvider,
    SimulatedRealCalendarProvider,
    TEST_DRIVER_NAME,
    100,
    true,
);

function createMockProvider(
    tables: Record<string, StoredRow[]>,
    options?: {
        platformKey?: 'mssql' | 'postgresql';
        instanceConnectionString?: string;
        applications?: Array<{ ID: string; Name: string }>;
        failCalendarLinkLookup?: () => boolean;
        failPeopleLookup?: () => boolean;
        failMeetingSnapshotLookup?: () => boolean;
        throwOnPersistedUrlLookup?: () => boolean;
        onFilter?: (entityName: string, filter: string | undefined) => void;
        meetingEntityFactory?: () => object;
        onCalendarLinkSave?: (entity: MockCalendarEventLinkEntity) => Promise<boolean>;
    },
): IMetadataProvider & IRunViewProvider {
    let seq = 1;
    const nextId = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;
    const platformKey = options?.platformKey ?? 'mssql';

    const runOne = <T>(params: RunViewParams): RunViewResult<T> => {
        const entityName = params.EntityName ?? '';
        const extraFilter = typeof params.ExtraFilter === 'string' ? params.ExtraFilter : undefined;
        options?.onFilter?.(entityName, extraFilter);
        if (entityName === CALENDAR_EVENT_LINKS_ENTITY && options?.failCalendarLinkLookup?.()) {
            return {
                Success: false,
                Results: [] as T[],
                UserViewRunID: '',
                RowCount: 0,
                TotalRowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: 'Simulated Calendar Event Links outage',
            };
        }
        if (entityName === CALENDAR_PEOPLE_ENTITY && options?.failPeopleLookup?.()) {
            return {
                Success: false,
                Results: [] as T[],
                UserViewRunID: '',
                RowCount: 0,
                TotalRowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: 'Simulated People lookup outage',
            };
        }
        if (
            entityName === MEETINGS_ENTITY &&
            params.Fields?.includes('OrganizerPersonID') &&
            params.Fields?.length === 4 &&
            options?.failMeetingSnapshotLookup?.()
        ) {
            return {
                Success: false,
                Results: [] as T[],
                UserViewRunID: '',
                RowCount: 0,
                TotalRowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: 'Simulated snapshot lookup failure',
            };
        }
        if (
            entityName === MEETINGS_ENTITY &&
            params.Fields?.length === 2 &&
            params.Fields.includes('VideoJoinURL') &&
            options?.throwOnPersistedUrlLookup?.()
        ) {
            throw new Error('Simulated persisted VideoJoinURL lookup failure');
        }
        const rows = (tables[entityName] ?? []).filter((r: StoredRow) => matchesFilter(r, extraFilter, platformKey));
        const limited = typeof params.MaxRows === 'number' && params.MaxRows > 0 ? rows.slice(0, params.MaxRows) : rows;
        const results =
            params.ResultType === 'entity_object' && entityName === CALENDAR_EVENT_LINKS_ENTITY
                ? limited.map((row) => {
                      const ent = new MockCalendarEventLinkEntity(
                          tables[CALENDAR_EVENT_LINKS_ENTITY],
                          nextId,
                          options?.onCalendarLinkSave,
                      );
                      ent.ID = row.ID;
                      ent.CommunicationProviderID = row.CommunicationProviderID ?? null;
                      ent.AccountIdentifier = row.AccountIdentifier ?? null;
                      ent.CalendarID = row.CalendarID ?? null;
                      ent.EntityID = row.EntityID ?? null;
                      ent.Entity = row.Entity ?? MEETINGS_ENTITY;
                      ent.RecordID = row.RecordID ?? null;
                      ent.ExternalEventID = row.ExternalEventID ?? null;
                      ent.Status = row.Status ?? 'Active';
                      return ent;
                  })
                : limited;
        return {
            Success: true,
            Results: results as T[],
            UserViewRunID: '',
            RowCount: results.length,
            TotalRowCount: rows.length,
            ExecutionTime: 1,
            ErrorMessage: '',
        };
    };

    const buildEntityInfo = (id: string, name: string): EntityInfo =>
        ({
            ID: id,
            Name: name,
            GetUserPermisions: (user: UserInfo) =>
                ({
                    CanRead:
                        name !== COMPANY_INTEGRATIONS_ENTITY && name !== CREDENTIALS_ENTITY
                            ? true
                            : UUIDsEqual(user.ID, OWNER_ID) || UUIDsEqual(user.ID, SYSTEM_USER_ID),
                    CanCreate: true,
                    CanUpdate: UUIDsEqual(user.ID, OWNER_ID) || UUIDsEqual(user.ID, SYSTEM_USER_ID),
                    CanDelete: false,
                }) as Partial<EntityUserPermissionInfo> as EntityUserPermissionInfo,
        }) as Partial<EntityInfo> as EntityInfo;

    const entityInfos: Record<string, EntityInfo> = {
        [COMPANY_INTEGRATIONS_ENTITY]: buildEntityInfo('99999999-0000-4000-8000-000000000001', COMPANY_INTEGRATIONS_ENTITY),
        [CREDENTIALS_ENTITY]: buildEntityInfo('99999999-0000-4000-8000-000000000002', CREDENTIALS_ENTITY),
        'MJ_BizApps_Collaboration: Spaces': buildEntityInfo(COLLAB_SPACES_ENTITY_ID, 'MJ_BizApps_Collaboration: Spaces'),
        [MEETINGS_ENTITY]: buildEntityInfo(MEETINGS_ENTITY_ID, MEETINGS_ENTITY),
    };

    const provider: Partial<IMetadataProvider & IRunViewProvider> & { PlatformKey?: string } = {
        ProviderType: ProviderType.Database,
        PlatformKey: platformKey,
        InstanceConnectionString: options?.instanceConnectionString ?? '',
        Applications: (options?.applications ?? [{ ID: TASKS_APP_ID, Name: 'Tasks' }]) as ApplicationInfo[],
        Entities: Object.values(entityInfos),
        Authorizations: [],
        EntityByName: (name: string) => entityInfos[name],
        RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => runOne<T>(params),
        RunViews: async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => paramsList.map((p) => runOne(p)),
        GetEntityObject: async <T>(entityName: string): Promise<T> => {
            if (entityName === USER_SETTINGS_ENTITY) {
                if (!tables[USER_SETTINGS_ENTITY]) tables[USER_SETTINGS_ENTITY] = [];
                return new MockUserSettingEntity(tables[USER_SETTINGS_ENTITY], nextId) as T;
            }
            if (entityName === CALENDAR_EVENT_LINKS_ENTITY) {
                if (!tables[CALENDAR_EVENT_LINKS_ENTITY]) tables[CALENDAR_EVENT_LINKS_ENTITY] = [];
                return new MockCalendarEventLinkEntity(
                    tables[CALENDAR_EVENT_LINKS_ENTITY],
                    nextId,
                    options?.onCalendarLinkSave,
                ) as T;
            }
            if (entityName === MEETINGS_ENTITY && options?.meetingEntityFactory) {
                return options.meetingEntityFactory() as T;
            }
            throw new Error(`Unexpected entity ${entityName}`);
        },
    };
    return provider as IMetadataProvider & IRunViewProvider;
}

function buildBaseTables(
    defaultCalendarProviderName: string | null = 'Microsoft Graph',
    globalSetting = false,
): Record<string, StoredRow[]> {
    return {
        [USER_SETTINGS_ENTITY]: [],
        [COMPANY_INTEGRATIONS_ENTITY]: [],
        [CREDENTIALS_ENTITY]: [
            {
                ID: CREDENTIAL_ID,
                Name: 'Microsoft Graph OAuth',
                Category: 'OAuth2',
                IsActive: true,
                Values: JSON.stringify({ tenantId: 'tenant-a', clientId: 'client-a' }),
                ExpiresAt: null,
            },
        ],
        [COMMUNICATION_PROVIDERS_ENTITY]: [
            { ID: COMM_PROVIDER_MS_GRAPH_ID, Name: 'Microsoft Graph' },
            { ID: COMM_PROVIDER_GMAIL_ID, Name: 'Gmail' },
            { ID: '77777777-0000-4000-8000-000000000003', Name: TEST_DRIVER_NAME },
        ],
        [APPLICATION_SETTINGS_ENTITY]:
            defaultCalendarProviderName !== null
                ? [
                      {
                          ID: '88888888-8888-4888-8888-888888888801',
                          ApplicationID: globalSetting ? null : TASKS_APP_ID,
                          Name: 'DefaultCalendarProviderName',
                          Value: defaultCalendarProviderName,
                      },
                  ]
                : [],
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
        ],
        'MJ_BizApps_Collaboration: Space Members': [],
        'MJ_BizApps_Collaboration: Space Role Types': [],
        'MJ_BizApps_Collaboration: Space Type Status': [],
        [MEETINGS_ENTITY]: [
            {
                ID: MEETING_ID,
                OrganizerPersonID: ORGANIZER_PERSON_ID,
                SeriesID: null,
                Status: 'Scheduled',
                Visibility: 'Standard',
                VideoJoinURL: null,
            },
        ],
        [MEETING_ATTENDEES_ENTITY]: [],
        [MEETING_LINKS_ENTITY]: [
            {
                ID: '66666666-6666-4666-8666-666666666501',
                MeetingID: MEETING_ID,
                SeriesID: null,
                EntityID: COLLAB_SPACES_ENTITY_ID,
                RecordID: SPACE_ID,
            },
        ],
        [CALENDAR_PEOPLE_ENTITY]: [
            { ID: ORGANIZER_PERSON_ID, LinkedUserID: OWNER_ID, Email: 'organizer@example.com' },
            { ID: SECOND_ORGANIZER_PERSON_ID, LinkedUserID: ORGANIZER_USER_ID, Email: 'other-org@example.com' },
        ],
        [CALENDAR_EVENT_LINKS_ENTITY]: [],
    };
}

function makeMeetingEntity(
    tables: Record<string, StoredRow[]>,
    opts?: {
        onSave?: (url: string | null) => Promise<boolean> | boolean;
    },
): object {
    let joinUrl: string | null = tables[MEETINGS_ENTITY][0].VideoJoinURL ?? null;
    return {
        ID: MEETING_ID,
        Name: 'Real Stack Meeting',
        Status: tables[MEETINGS_ENTITY][0].Status ?? 'Scheduled',
        OrganizerPersonID: tables[MEETINGS_ENTITY][0].OrganizerPersonID ?? ORGANIZER_PERSON_ID,
        StartsAt: new Date('2026-12-14T15:00:00.000Z'),
        EndsAt: new Date('2026-12-14T15:30:00.000Z'),
        TimeZone: 'UTC',
        LocationType: 'Virtual',
        Location: null,
        Description: null,
        DialInDetails: null,
        MeetingProviderID: null,
        MaintainedByCalendarSync: false,
        get VideoJoinURL() {
            return joinUrl;
        },
        set VideoJoinURL(v: string | null) {
            joinUrl = v;
        },
        Load: async () => true,
        Save: async () => {
            const ok = opts?.onSave ? await opts.onSave(joinUrl) : true;
            if (ok) {
                tables[MEETINGS_ENTITY][0].VideoJoinURL = joinUrl;
            }
            return ok;
        },
    };
}

describe('CoreEntitiesServer BizAppsTasksMeetingCalendarSyncDelegate', () => {
    const savedGetSystemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);

    afterEach(() => {
        WellKnownUserSource.Instance.GetSystemUser = savedGetSystemUser;
        ResetCollaborationCalendarProvisioner();
        ResetCollaborationMeetingCalendarBridge();
        ResetUnresolvedPartialCalendarSyncs();
        sharedTestDriverState.createCalls = [];
        sharedTestDriverState.updateCalls = [];
        sharedTestDriverState.cancelCalls = [];
        sharedTestDriverState.nextCreateResult = () => ({ Success: true, Event: makeDefaultCalendarEvent() });
        sharedTestDriverState.nextUpdateResult = () => ({ Success: true });
    });

    it('enforces H-04 (explicit blank disablement, caller override refusal, missing Tasks app fail-closed), binds exact M365 credentials safely, classifies non-Teams links, and preserves custom provisioner precedence', async () => {
        WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYSTEM_USER_ID, 'Owner');

        const tablesM365 = buildBaseTables('Microsoft Graph');
        const tablesGmail = buildBaseTables('Gmail', true);
        const tablesUnconfigured = buildBaseTables(null);
        const tablesBlankDisabled = buildBaseTables(null);
        tablesBlankDisabled[APPLICATION_SETTINGS_ENTITY] = [
            {
                ID: '88888888-8888-4888-8888-888888888810',
                ApplicationID: TASKS_APP_ID,
                Name: 'DefaultCalendarProviderName',
                Value: '   ',
            },
            {
                ID: '88888888-8888-4888-8888-888888888811',
                ApplicationID: null,
                Name: 'DefaultCalendarProviderName',
                Value: 'Gmail',
            },
        ];

        const providerM365 = createMockProvider(tablesM365);
        const providerGmail = createMockProvider(tablesGmail);
        const providerUnconfigured = createMockProvider(tablesUnconfigured);
        const providerBlankDisabled = createMockProvider(tablesBlankDisabled);
        // H-04: Missing Tasks application metadata MUST fail closed (never fall through to global row!)
        const providerNoTasksApp = createMockProvider(tablesGmail, { applications: [] });
        const owner = makeUser(OWNER_ID);

        for (const p of [providerM365, providerGmail, providerUnconfigured, providerBlankDisabled, providerNoTasksApp]) {
            await runUpdateCalendarConnection(p, owner, {
                Patch: { outlookConnected: true, teamsAutoLink: true, accountEmail: 'spoofed-target@example.com' },
            });
        }

        assert.equal(await resolveTasksDefaultCalendarProviderName(providerM365, owner), 'Microsoft Graph');
        assert.equal(await resolveTasksDefaultCalendarProviderName(providerGmail, owner), 'Gmail');
        assert.equal(await resolveTasksDefaultCalendarProviderName(providerUnconfigured, owner), null);
        assert.equal(await resolveTasksDefaultCalendarProviderName(providerBlankDisabled, owner), null);
        assert.equal(await resolveTasksDefaultCalendarProviderName(providerNoTasksApp, owner), null);

        const syncCalls: Array<{
            provider: IMetadataProvider;
            meetingId: string;
            userId: string;
            options: MeetingCalendarSyncOptions | undefined;
        }> = [];
        let nextResult: MeetingCalendarLinkedEventResultLike | null = {
            Success: true,
            Event: { OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/tasks-service-link' },
        };

        const delegate = new BizAppsTasksMeetingCalendarSyncDelegate({
            serviceFactory: (prov) => ({
                syncMeeting: async (meetingId, contextUser, options) => {
                    syncCalls.push({ provider: prov, meetingId, userId: contextUser.ID, options });
                    return nextResult;
                },
            }),
        });
        EnsureCollaborationMeetingCalendarBridgeRegistered(delegate);
        assert.equal(IsMeetingCalendarGuardHealthy(), true);
        assert.ok(GetCollaborationMeetingCalendarBridge() instanceof TasksMeetingCalendarJoinLinkProvisioner);

        // 1. Configured Microsoft Graph provider binds BOTH providerName and M365 CredentialID
        const res = await runProvisionMeetingJoinLink(providerM365, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Weekly Sync',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(res.provider, 'Teams');
        assert.equal(res.calendarSynced, true);
        assert.equal(res.joinUrl, 'https://teams.microsoft.com/l/meetup-join/tasks-service-link');
        assert.equal(syncCalls[0].options?.providerName, 'Microsoft Graph');
        assert.equal(syncCalls[0].options?.CredentialID?.toLowerCase(), CREDENTIAL_ID);
        assert.equal(syncCalls[0].options?.target, undefined);

        // 2. H-04: Caller-supplied CalendarProviderName CANNOT bypass explicit blank disablement or missing Tasks app!
        for (const p of [providerUnconfigured, providerBlankDisabled, providerNoTasksApp]) {
            const bypassAttempt = await runProvisionMeetingJoinLink(p, owner, {
                SpaceID: SPACE_ID,
                MeetingID: MEETING_ID,
                CalendarProviderName: 'Microsoft Graph',
                MeetingTitle: 'Override Bypass Attempt',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            });
            assert.equal(syncCalls.length, 1);
            assert.equal(bypassAttempt.joinUrl, null);
            assert.equal(bypassAttempt.calendarSynced, false);
        }

        // 3. H-04: Mismatched caller CalendarProviderName ('Microsoft Graph' when Tasks configured 'Gmail') is refused!
        const mismatchOverride = await runProvisionMeetingJoinLink(providerGmail, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            CalendarProviderName: 'Microsoft Graph',
            MeetingTitle: 'Mismatched Override Attempt',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(syncCalls.length, 1);
        assert.equal(mismatchOverride.calendarSynced, false);

        // 4. Configured Gmail provider omits M365 CredentialID and classifies Google Meet as non-Teams
        nextResult = {
            Success: true,
            Event: { OnlineMeetingUrl: 'https://meet.google.com/abc-defg-hij' },
        };
        const gmailDefaultRes = await runProvisionMeetingJoinLink(providerGmail, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Default Gmail Sync',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(syncCalls[1].options?.providerName, 'Gmail');
        assert.equal(syncCalls[1].options?.CredentialID, undefined);
        assert.equal(gmailDefaultRes.joinUrl, 'https://meet.google.com/abc-defg-hij');
        assert.equal(gmailDefaultRes.provider, 'Manual');
        assert.equal(gmailDefaultRes.calendarSynced, true);

        // 5. Explicit custom provisioner retains highest precedence
        RegisterCollaborationCalendarProvisioner({
            Name: 'CustomOverrideHook',
            ProvisionTeamsMeeting: async () => ({
                joinUrl: 'https://teams.microsoft.com/l/meetup-join/custom-override',
                provider: 'Teams',
                calendarSynced: true,
                icsFallbackAvailable: true,
                reason: 'Custom override',
            }),
        });
        EnsureCollaborationMeetingCalendarBridgeRegistered(delegate);
        assert.equal(ResolveCollaborationCalendarProvisioner()?.Name, 'CustomOverrideHook');
        const customRes = await runProvisionMeetingJoinLink(providerM365, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Override Wins',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(customRes.joinUrl, 'https://teams.microsoft.com/l/meetup-join/custom-override');
    });

    it('enforces H-01 (case-preserving InstanceConnectionString), H-05 (implicit credential resolution without env fallback & 0/2 credential fail-closed), M-01 (structured exception mutation propagation), M-02 (merged UnpersistedJoinUrl across failed eventless updates), and M-04 (organizer ownerUserId acceptance)', async () => {
        WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYSTEM_USER_ID, 'Owner');
        assert.equal(InstallMeetingCalendarPartialSyncGuard(), true);
        const owner = makeUser(OWNER_ID);
        const organizerUser = makeUser(ORGANIZER_USER_ID, 'User');

        // H-01: Case-distinct PostgreSQL database names MUST NOT share partial-sync records!
        const tablesUpper = buildBaseTables(TEST_DRIVER_NAME);
        const tablesLower = buildBaseTables(TEST_DRIVER_NAME);
        const provUpper = createMockProvider(tablesUpper, {
            instanceConnectionString: 'postgresql://pg.internal:5432/TenantA',
        });
        const provLower = createMockProvider(tablesLower, {
            instanceConnectionString: 'postgresql://pg.internal:5432/tenanta',
        });
        CollaborationPartialCalendarSyncGuard.Instance.Record(provUpper, MEETING_ID, {
            ProviderName: TEST_DRIVER_NAME,
            AccountIdentifier: 'organizer@example.com',
            ErrorMessage: 'Upper DB partial',
            OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/upper-db-secret',
            LinkSaveFailed: true,
            DetectedAtIso: new Date().toISOString(),
        });
        assert.ok(CollaborationPartialCalendarSyncGuard.Instance.Get(provUpper, MEETING_ID, TEST_DRIVER_NAME));
        assert.equal(
            CollaborationPartialCalendarSyncGuard.Instance.Get(provLower, MEETING_ID, TEST_DRIVER_NAME),
            null,
            'case-distinct PostgreSQL database names must stay strictly isolated',
        );
        ResetUnresolvedPartialCalendarSyncs();

        // H-05 & M-04: Two connections invoking syncMeeting() WITHOUT explicit CredentialID:
        // - Each resolves its own unique DB credential with disableEnvironmentFallback: true
        // - Organizer-owned credential (`ownerUserId === actingUser.ID`) is accepted (M-04!)
        // - Connection with 0 matching credentials fails closed (0 CreateEvent calls)
        // - Connection with 2 ambiguous credentials fails closed (0 CreateEvent calls)
        const tablesConnA = buildBaseTables(TEST_DRIVER_NAME);
        tablesConnA[CALENDAR_PEOPLE_ENTITY] = [{ ID: ORGANIZER_PERSON_ID, LinkedUserID: null, Email: null }];
        tablesConnA[APPLICATION_SETTINGS_ENTITY].push({
            ID: '88888888-8888-4888-8888-888888888821',
            ApplicationID: TASKS_APP_ID,
            Name: 'SharedCalendarMailbox',
            Value: 'shared-a@example.com',
        });
        tablesConnA[COMMUNICATION_PROVIDERS_ENTITY] = [{ ID: COMM_PROVIDER_MS_GRAPH_ID, Name: TEST_DRIVER_NAME }];
        tablesConnA[CREDENTIALS_ENTITY] = [
            {
                ID: CREDENTIAL_ID,
                Name: `${TEST_DRIVER_NAME} Conn A`,
                IsActive: true,
                Values: JSON.stringify({ tenantKey: 'implicit-A', ownerUserId: ORGANIZER_USER_ID }),
                ExpiresAt: null,
            },
        ];

        const tablesConnB = buildBaseTables(TEST_DRIVER_NAME);
        tablesConnB[CALENDAR_PEOPLE_ENTITY] = [{ ID: ORGANIZER_PERSON_ID, LinkedUserID: null, Email: null }];
        tablesConnB[APPLICATION_SETTINGS_ENTITY].push({
            ID: '88888888-8888-4888-8888-888888888822',
            ApplicationID: TASKS_APP_ID,
            Name: 'SharedCalendarMailbox',
            Value: 'shared-b@example.com',
        });
        tablesConnB[COMMUNICATION_PROVIDERS_ENTITY] = [{ ID: COMM_PROVIDER_MS_GRAPH_B_ID, Name: TEST_DRIVER_NAME }];
        tablesConnB[CREDENTIALS_ENTITY] = [
            {
                ID: CREDENTIAL_B_ID,
                Name: `${TEST_DRIVER_NAME} Conn B`,
                IsActive: true,
                Values: JSON.stringify({ tenantKey: 'implicit-B' }),
                ExpiresAt: null,
            },
        ];

        const tablesNoCred = buildBaseTables(TEST_DRIVER_NAME);
        tablesNoCred[CREDENTIALS_ENTITY] = [];

        const tablesAmbiguousCred = buildBaseTables(TEST_DRIVER_NAME);
        tablesAmbiguousCred[CREDENTIALS_ENTITY] = [
            { ID: CREDENTIAL_ID, Name: `${TEST_DRIVER_NAME} Primary`, IsActive: true, Values: JSON.stringify({ a: '1' }), ExpiresAt: null },
            { ID: CREDENTIAL_B_ID, Name: `${TEST_DRIVER_NAME} Secondary`, IsActive: true, Values: JSON.stringify({ a: '2' }), ExpiresAt: null },
        ];

        const connA = createMockProvider(tablesConnA, {
            instanceConnectionString: 'Server=conn-a;Database=TenantA',
            meetingEntityFactory: () => makeMeetingEntity(tablesConnA),
        });
        const connB = createMockProvider(tablesConnB, {
            instanceConnectionString: 'Server=conn-b;Database=TenantB',
            meetingEntityFactory: () => makeMeetingEntity(tablesConnB),
        });
        const connNoCred = createMockProvider(tablesNoCred, {
            instanceConnectionString: 'Server=conn-c;Database=NoCred',
            meetingEntityFactory: () => makeMeetingEntity(tablesNoCred),
        });
        const connAmbigCred = createMockProvider(tablesAmbiguousCred, {
            instanceConnectionString: 'Server=conn-d;Database=AmbigCred',
            meetingEntityFactory: () => makeMeetingEntity(tablesAmbiguousCred),
        });

        // No explicit CredentialID passed! Conn A succeeds for organizerUser (ownerUserId === ORGANIZER_USER_ID)!
        const implicitResA = await new MeetingCalendarSyncService(connA).syncMeeting(MEETING_ID, organizerUser);
        const implicitResB = await new MeetingCalendarSyncService(connB).syncMeeting(MEETING_ID, owner);
        assert.equal(implicitResA?.Success, true);
        assert.equal(implicitResB?.Success, true);
        assert.equal(sharedTestDriverState.createCalls.length, 2);
        assert.equal((sharedTestDriverState.createCalls[0].credentials as { tenantKey?: string } | undefined)?.tenantKey, 'implicit-A');
        assert.equal((sharedTestDriverState.createCalls[1].credentials as { tenantKey?: string } | undefined)?.tenantKey, 'implicit-B');
        assert.equal(sharedTestDriverState.createCalls[0].credentials?.disableEnvironmentFallback, true);
        assert.equal(sharedTestDriverState.createCalls[1].credentials?.disableEnvironmentFallback, true);
        assert.equal(tablesConnA[CALENDAR_EVENT_LINKS_ENTITY][0].CommunicationProviderID, COMM_PROVIDER_MS_GRAPH_ID);
        assert.equal(tablesConnB[CALENDAR_EVENT_LINKS_ENTITY][0].CommunicationProviderID, COMM_PROVIDER_MS_GRAPH_B_ID);

        // 0 credentials and 2 ambiguous credentials BOTH fail closed with 0 CreateEvent calls (never falling back to process.env)
        const noCredRes = await new MeetingCalendarSyncService(connNoCred).syncMeeting(MEETING_ID, owner);
        const ambigCredRes = await new MeetingCalendarSyncService(connAmbigCred).syncMeeting(MEETING_ID, owner);
        assert.equal(noCredRes?.Success, false);
        assert.equal(ambigCredRes?.Success, false);
        assert.equal(sharedTestDriverState.createCalls.length, 2);

        // M-01 Case A: CreateEvent + link.Save() succeed, then Meeting.Save() THROWS ->
        // Delegate MUST return CalendarSynced: true, PartialCalendarSync: true, and LinkSaveFailed: false!
        ResetUnresolvedPartialCalendarSyncs();
        sharedTestDriverState.createCalls = [];
        const tablesMeetingSaveThrow = buildBaseTables(TEST_DRIVER_NAME);
        tablesMeetingSaveThrow[CREDENTIALS_ENTITY] = [
            { ID: CREDENTIAL_ID, Name: `${TEST_DRIVER_NAME} Cred`, IsActive: true, Values: JSON.stringify({ k: 'v' }), ExpiresAt: null },
        ];
        const provMeetingThrow = createMockProvider(tablesMeetingSaveThrow, {
            instanceConnectionString: 'Server=m01-a;Database=Test',
            meetingEntityFactory: () =>
                makeMeetingEntity(tablesMeetingSaveThrow, {
                    onSave: async () => {
                        throw new Error('Simulated Meeting.Save() deadlock');
                    },
                }),
        });
        await runUpdateCalendarConnection(provMeetingThrow, owner, { Patch: { outlookConnected: true, teamsAutoLink: true } });
        EnsureCollaborationMeetingCalendarBridgeRegistered();
        const m01CaseA = await runProvisionMeetingJoinLink(provMeetingThrow, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'M01 Meeting.Save Throw',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(m01CaseA.calendarSynced, true);
        assert.equal(m01CaseA.icsFallbackAvailable, false);
        assert.equal(m01CaseA.joinUrl, 'https://teams.microsoft.com/l/meetup-join/real-driver-room');
        const guardAfterMeetingThrow = CollaborationPartialCalendarSyncGuard.Instance.Get(
            provMeetingThrow,
            MEETING_ID,
            TEST_DRIVER_NAME,
            'organizer@example.com',
        );
        assert.equal(guardAfterMeetingThrow?.LinkSaveFailed, false, 'link save succeeded before Meeting.Save threw');
        assert.equal(guardAfterMeetingThrow?.UnpersistedJoinUrl, 'https://teams.microsoft.com/l/meetup-join/real-driver-room');

        // M-01 Case B & M-02: Eventless UpdateEvent() succeeds, then link.Save() THROWS ->
        // (1) M-01: Delegate MUST still report calendarSynced: true, icsFallbackAvailable: false!
        // (2) M-02: UnpersistedJoinUrl from earlier step MUST NOT be erased by the failed eventless update!
        let throwOnNextLinkSave = true;
        const provUpdateThrow = createMockProvider(tablesMeetingSaveThrow, {
            instanceConnectionString: 'Server=m01-a;Database=Test',
            onCalendarLinkSave: async () => {
                if (throwOnNextLinkSave) {
                    throw new Error('Simulated link.Save() timeout on eventless update');
                }
                return true;
            },
            meetingEntityFactory: () => makeMeetingEntity(tablesMeetingSaveThrow, { onSave: async () => false }),
        });
        sharedTestDriverState.nextUpdateResult = () => ({ Success: true }); // Eventless update!
        const updateThrowRes = await new MeetingCalendarSyncService(provUpdateThrow).syncMeeting(MEETING_ID, owner);
        assert.equal(updateThrowRes?.Success, false);
        const guardAfterFailedEventlessUpdate = CollaborationPartialCalendarSyncGuard.Instance.Get(
            provUpdateThrow,
            MEETING_ID,
            TEST_DRIVER_NAME,
            'organizer@example.com',
        );
        assert.equal(
            guardAfterFailedEventlessUpdate?.UnpersistedJoinUrl,
            'https://teams.microsoft.com/l/meetup-join/real-driver-room',
            'M-02: failed eventless update MUST NOT erase prior unresolved UnpersistedJoinUrl',
        );

        // Subsequent successful eventless update STILL retains unresolved UnpersistedJoinUrl while DB URL is null
        throwOnNextLinkSave = false;
        const subsequentSuccess = await new MeetingCalendarSyncService(provUpdateThrow).syncMeeting(MEETING_ID, owner);
        assert.equal(subsequentSuccess?.Success, false);
        assert.equal(
            CollaborationPartialCalendarSyncGuard.Instance.Get(
                provUpdateThrow,
                MEETING_ID,
                TEST_DRIVER_NAME,
                'organizer@example.com',
            )?.UnpersistedJoinUrl,
            'https://teams.microsoft.com/l/meetup-join/real-driver-room',
        );
    });

    it('enforces H-02 (queued authorization revalidation & failed snapshot fail-closed), H-03 (organizer lookup failure does not redirect to SharedCalendarMailbox or unscoped active link), and M-03 (provider-scoped cancel cleanup & explicit ambiguity preservation)', async () => {
        WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYSTEM_USER_ID, 'Owner');
        assert.equal(InstallMeetingCalendarPartialSyncGuard(), true);
        const owner = makeUser(OWNER_ID);
        const memberOrg = makeUser(ORGANIZER_USER_ID, 'User');

        // H-02: Request waits in enqueueSync while meeting becomes Completed -> revalidation rejects with VALIDATION_ERROR and 0 syncMeeting calls!
        const tablesH02 = buildBaseTables('Microsoft Graph');
        const provH02 = createMockProvider(tablesH02);
        await runUpdateCalendarConnection(provH02, owner, { Patch: { outlookConnected: true, teamsAutoLink: true } });

        let h02ServiceCalls = 0;
        let releaseBlocker!: () => void;
        const blockerPromise = new Promise<void>((resolve) => {
            releaseBlocker = resolve;
        });
        EnsureCollaborationMeetingCalendarBridgeRegistered(
            new BizAppsTasksMeetingCalendarSyncDelegate({
                serviceFactory: () => ({
                    syncMeeting: async () => {
                        h02ServiceCalls += 1;
                        return { Success: true };
                    },
                }),
            }),
        );
        // Occupy MeetingCalendarSyncService.enqueueSync(MEETING_ID) while we queue runProvisionMeetingJoinLink
        const queueBlocker = MeetingCalendarSyncService.enqueueSync(MEETING_ID, async () => {
            await blockerPromise;
        });
        const queuedProvisionPromise = runProvisionMeetingJoinLink(provH02, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Queued Before Completed',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        // While queued, transition the meeting to Completed AND change organizer!
        await new Promise((r) => setTimeout(r, 10));
        tablesH02[MEETINGS_ENTITY][0].Status = 'Completed';
        releaseBlocker();
        await queueBlocker;
        await assert.rejects(queuedProvisionPromise, (err: { ResultCode?: string }) => err?.ResultCode === 'VALIDATION_ERROR');
        assert.equal(h02ServiceCalls, 0, 'H-02: queued request must not execute after meeting became Completed');

        // H-02b: Request waits in enqueueSync while organizer changes -> revalidation rejects with FORBIDDEN and 0 syncMeeting calls!
        tablesH02[MEETINGS_ENTITY][0].Status = 'Scheduled';
        tablesH02[MEETINGS_ENTITY][0].OrganizerPersonID = ORGANIZER_PERSON_ID;
        let releaseOrgBlocker!: () => void;
        const orgBlockerPromise = new Promise<void>((resolve) => {
            releaseOrgBlocker = resolve;
        });
        const orgQueueBlocker = MeetingCalendarSyncService.enqueueSync(MEETING_ID, async () => {
            await orgBlockerPromise;
        });
        const queuedOrgPromise = runProvisionMeetingJoinLink(provH02, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Queued Before Organizer Transfer',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        await new Promise((r) => setTimeout(r, 10));
        tablesH02[MEETINGS_ENTITY][0].OrganizerPersonID = SECOND_ORGANIZER_PERSON_ID;
        releaseOrgBlocker();
        await orgQueueBlocker;
        await assert.rejects(queuedOrgPromise, (err: { ResultCode?: string }) => err?.ResultCode === 'FORBIDDEN');
        assert.equal(h02ServiceCalls, 0, 'H-02: queued request must not execute after organizer changed');

        // H-02: Failed meeting snapshot read inside delegate fails closed (0 service calls)
        const tablesSnapErr = buildBaseTables('Microsoft Graph');
        const provSnapErr = createMockProvider(tablesSnapErr, { failMeetingSnapshotLookup: () => true });
        await runUpdateCalendarConnection(provSnapErr, owner, { Patch: { outlookConnected: true, teamsAutoLink: true } });
        let snapErrServiceCalls = 0;
        EnsureCollaborationMeetingCalendarBridgeRegistered(
            new BizAppsTasksMeetingCalendarSyncDelegate({
                serviceFactory: () => ({
                    syncMeeting: async () => {
                        snapErrServiceCalls += 1;
                        return { Success: true };
                    },
                }),
            }),
        );
        const snapErrRes = await runProvisionMeetingJoinLink(provSnapErr, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Snapshot Failure',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(snapErrServiceCalls, 0);
        assert.equal(snapErrRes.calendarSynced, false);

        // H-03: Organizer People lookup failure MUST NOT redirect to SharedCalendarMailbox OR match another account's link!
        const tablesH03 = buildBaseTables('Microsoft Graph');
        tablesH03[APPLICATION_SETTINGS_ENTITY].push({
            ID: '88888888-8888-4888-8888-888888888831',
            ApplicationID: TASKS_APP_ID,
            Name: 'SharedCalendarMailbox',
            Value: 'shared-fallback@example.com',
        });
        tablesH03[CALENDAR_EVENT_LINKS_ENTITY].push({
            ID: '77777777-7777-4777-8777-777777777781',
            CommunicationProviderID: COMM_PROVIDER_MS_GRAPH_ID,
            EntityID: MEETINGS_ENTITY_ID,
            Entity: MEETINGS_ENTITY,
            AccountIdentifier: 'someone-else@example.com',
            Status: 'Active',
            RecordID: MEETING_COMPACT_KEY,
        });
        const provH03 = createMockProvider(tablesH03, { failPeopleLookup: () => true });
        const adminOwner = makeUser(OWNER_ID, 'Owner');
        await runUpdateCalendarConnection(provH03, adminOwner, { Patch: { outlookConnected: true, teamsAutoLink: true } });
        let h03ServiceCalls = 0;
        EnsureCollaborationMeetingCalendarBridgeRegistered(
            new BizAppsTasksMeetingCalendarSyncDelegate({
                serviceFactory: () => ({
                    syncMeeting: async () => {
                        h03ServiceCalls += 1;
                        return { Success: true };
                    },
                }),
            }),
        );
        const h03Res = await runProvisionMeetingJoinLink(provH03, adminOwner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Organizer Lookup Error',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(h03ServiceCalls, 0);
        assert.equal(h03Res.calendarSynced, false, 'H-03: failed organizer lookup must never match another account link');

        // M-03: Cancelling Microsoft Graph clears ONLY Microsoft Graph partial record (preserving Gmail partial record!)
        // AND direct cancelMeetingEvent with 2 matching active links surfaces explicit ambiguity error (never null)!
        ResetUnresolvedPartialCalendarSyncs();
        const tablesM03 = buildBaseTables(TEST_DRIVER_NAME);
        tablesM03[CREDENTIALS_ENTITY] = [
            { ID: CREDENTIAL_ID, Name: `${TEST_DRIVER_NAME} Cred`, IsActive: true, Values: JSON.stringify({ k: 'v' }), ExpiresAt: null },
        ];
        tablesM03[CALENDAR_EVENT_LINKS_ENTITY] = [
            {
                ID: '77777777-7777-4777-8777-777777777791',
                CommunicationProviderID: '77777777-0000-4000-8000-000000000003',
                EntityID: MEETINGS_ENTITY_ID,
                Entity: MEETINGS_ENTITY,
                AccountIdentifier: 'organizer@example.com',
                ExternalEventID: 'ext-cancel-1',
                Status: 'Active',
                RecordID: MEETING_COMPACT_KEY,
            },
        ];
        const provM03 = createMockProvider(tablesM03, {
            instanceConnectionString: 'Server=m03;Database=Test',
        });
        CollaborationPartialCalendarSyncGuard.Instance.Record(provM03, MEETING_ID, {
            ProviderName: TEST_DRIVER_NAME,
            AccountIdentifier: 'organizer@example.com',
            ErrorMessage: 'Graph partial',
            OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/graph-partial',
            LinkSaveFailed: true,
            DetectedAtIso: new Date().toISOString(),
        });
        CollaborationPartialCalendarSyncGuard.Instance.Record(provM03, MEETING_ID, {
            ProviderName: 'Gmail',
            AccountIdentifier: 'organizer@example.com',
            ErrorMessage: 'Gmail partial',
            OnlineMeetingUrl: 'https://meet.google.com/aaa-bbbb-ccc',
            LinkSaveFailed: true,
            DetectedAtIso: new Date().toISOString(),
        });
        const cancelService = new MeetingCalendarSyncService(provM03);
        const cancelGraphRes = await cancelService.cancelMeetingEvent(MEETING_ID, owner, {
            providerName: TEST_DRIVER_NAME,
            target: { Identifier: 'organizer@example.com' },
        });
        assert.equal(cancelGraphRes?.Success, true);
        assert.equal(
            CollaborationPartialCalendarSyncGuard.Instance.Get(provM03, MEETING_ID, TEST_DRIVER_NAME, 'organizer@example.com'),
            null,
        );
        assert.ok(
            CollaborationPartialCalendarSyncGuard.Instance.Get(provM03, MEETING_ID, 'Gmail', 'organizer@example.com'),
            'M-03: cancelling one provider must NOT erase an unrelated provider partial record',
        );

        // M-01: Targetless direct cancellation clears ONLY the actual cancelled link's account (never an unrelated second account!)
        CollaborationPartialCalendarSyncGuard.Instance.Record(provM03, MEETING_ID, {
            ProviderName: TEST_DRIVER_NAME,
            AccountIdentifier: 'acct-other@example.com',
            ErrorMessage: 'Other account partial',
            OnlineMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/other-account',
            LinkSaveFailed: true,
            DetectedAtIso: new Date().toISOString(),
        });
        tablesM03[CALENDAR_EVENT_LINKS_ENTITY] = [
            {
                ID: '77777777-7777-4777-8777-777777777794',
                CommunicationProviderID: '77777777-0000-4000-8000-000000000003',
                EntityID: MEETINGS_ENTITY_ID,
                Entity: MEETINGS_ENTITY,
                AccountIdentifier: 'organizer@example.com',
                ExternalEventID: 'ext-cancel-targetless',
                Status: 'Active',
                RecordID: MEETING_COMPACT_KEY,
            },
        ];
        const targetlessCancelRes = await cancelService.cancelMeetingEvent(MEETING_ID, owner, {
            providerName: TEST_DRIVER_NAME,
        });
        assert.equal(targetlessCancelRes?.Success, true);
        assert.ok(
            CollaborationPartialCalendarSyncGuard.Instance.Get(provM03, MEETING_ID, TEST_DRIVER_NAME, 'acct-other@example.com'),
            'M-01: targetless cancellation must NOT clear an unrelated account guard record',
        );

        // Ambiguous direct cancellation (2 active links without target Identifier) reaches CalendarEventLinks.findActiveLink ambiguity error!
        tablesM03[CALENDAR_EVENT_LINKS_ENTITY] = [
            {
                ID: '77777777-7777-4777-8777-777777777792',
                CommunicationProviderID: '77777777-0000-4000-8000-000000000003',
                EntityID: MEETINGS_ENTITY_ID,
                Entity: MEETINGS_ENTITY,
                AccountIdentifier: 'acct-1@example.com',
                ExternalEventID: 'ext-1',
                Status: 'Active',
                RecordID: MEETING_COMPACT_KEY,
            },
            {
                ID: '77777777-7777-4777-8777-777777777793',
                CommunicationProviderID: '77777777-0000-4000-8000-000000000003',
                EntityID: MEETINGS_ENTITY_ID,
                Entity: MEETINGS_ENTITY,
                AccountIdentifier: 'acct-2@example.com',
                ExternalEventID: 'ext-2',
                Status: 'Active',
                RecordID: MEETING_COMPACT_KEY,
            },
        ];
        const ambigCancelRes = await cancelService.cancelMeetingEvent(MEETING_ID, owner, {
            providerName: TEST_DRIVER_NAME,
        });
        assert.notEqual(ambigCancelRes, null, 'M-03: ambiguous links must surface explicit error, not null');
        assert.equal(ambigCancelRes?.Success, false);
        assert.match(ambigCancelRes?.ErrorMessage ?? '', /2 active calendar links/i);

        // H-04 (queued disablement): When DefaultCalendarProviderName becomes blank while queued, 0 external calls run!
        ResetUnresolvedPartialCalendarSyncs();
        const tablesQueuedDisable = buildBaseTables('Microsoft Graph');
        const provQueuedDisable = createMockProvider(tablesQueuedDisable);
        await runUpdateCalendarConnection(provQueuedDisable, owner, { Patch: { outlookConnected: true, teamsAutoLink: true } });
        let queuedDisableSyncCalls = 0;
        EnsureCollaborationMeetingCalendarBridgeRegistered(
            new BizAppsTasksMeetingCalendarSyncDelegate({
                serviceFactory: () => ({
                    syncMeeting: async () => {
                        queuedDisableSyncCalls += 1;
                        return { Success: true };
                    },
                }),
            }),
        );
        let releaseDisableBlocker!: () => void;
        const disableBlockerPromise = new Promise<void>((resolve) => {
            releaseDisableBlocker = resolve;
        });
        const disableBlocker = MeetingCalendarSyncService.enqueueSync(MEETING_ID, async () => {
            await disableBlockerPromise;
        });
        const queuedDisablePromise = runProvisionMeetingJoinLink(provQueuedDisable, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Queued Before Provider Disabled',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        await new Promise((r) => setTimeout(r, 10));
        tablesQueuedDisable[APPLICATION_SETTINGS_ENTITY][0].Value = '';
        releaseDisableBlocker();
        await disableBlocker;
        const queuedDisableRes = await queuedDisablePromise;
        assert.equal(queuedDisableSyncCalls, 0, 'H-04: queued request must observe concurrent provider disablement');
        assert.equal(queuedDisableRes.calendarSynced, false);

        // H-02: Credential owned by SYSTEM_USER_ID (elevated linkUser) MUST be rejected when actingUser is a different user!
        const tablesOwnerStrict = buildBaseTables(TEST_DRIVER_NAME);
        tablesOwnerStrict[CREDENTIALS_ENTITY] = [
            {
                ID: CREDENTIAL_ID,
                Name: `${TEST_DRIVER_NAME} System Owned`,
                IsActive: true,
                Values: JSON.stringify({ tenantKey: 'sys', ownerUserId: SYSTEM_USER_ID }),
                ExpiresAt: null,
            },
        ];
        const provOwnerStrict = createMockProvider(tablesOwnerStrict, {
            instanceConnectionString: 'Server=h02-owner;Database=Strict',
            meetingEntityFactory: () => makeMeetingEntity(tablesOwnerStrict),
        });
        const sysOwnedRes = await new MeetingCalendarSyncService(provOwnerStrict).syncMeeting(MEETING_ID, memberOrg);
        assert.equal(sysOwnedRes?.Success, false, 'H-02: credential owned by elevated system user must not be usable by another acting user');

        // M-03 & M-05: Eventless successful CreateEvent records externalCreated & blocks duplicate retry without fabricating partial Event!
        ResetUnresolvedPartialCalendarSyncs();
        sharedTestDriverState.createCalls = [];
        const tablesEventlessCreate = buildBaseTables(TEST_DRIVER_NAME);
        tablesEventlessCreate[CREDENTIALS_ENTITY] = [
            { ID: CREDENTIAL_ID, Name: `${TEST_DRIVER_NAME} Cred`, IsActive: true, Values: JSON.stringify({ k: 'v' }), ExpiresAt: null },
        ];
        const provEventlessCreate = createMockProvider(tablesEventlessCreate, {
            instanceConnectionString: 'Server=m03-eventless;Database=Test',
            meetingEntityFactory: () => makeMeetingEntity(tablesEventlessCreate),
        });
        sharedTestDriverState.nextCreateResult = () => ({ Success: true }); // No Event!
        const eventlessSvc = new MeetingCalendarSyncService(provEventlessCreate);
        const evCreate1 = await eventlessSvc.syncMeeting(MEETING_ID, owner);
        const evCreate2 = await eventlessSvc.syncMeeting(MEETING_ID, owner);
        assert.equal(evCreate1?.Success, false);
        assert.equal(evCreate2?.Success, false);
        assert.equal(evCreate2?.Event, undefined, 'M-05: duplicate-blocked result must not fabricate an incomplete Event');
        assert.equal(sharedTestDriverState.createCalls.length, 1, 'M-03: eventless successful CreateEvent must block duplicate retry');

        // M-04: Failed update on an already-linked meeting preserves calendarSynced: true and icsFallbackAvailable: false!
        ResetUnresolvedPartialCalendarSyncs();
        const tablesM04 = buildBaseTables('Microsoft Graph');
        tablesM04[MEETINGS_ENTITY][0].VideoJoinURL = 'https://teams.microsoft.com/l/meetup-join/existing-synced';
        tablesM04[CALENDAR_EVENT_LINKS_ENTITY] = [
            {
                ID: '77777777-7777-4777-8777-777777777795',
                CommunicationProviderID: COMM_PROVIDER_MS_GRAPH_ID,
                EntityID: MEETINGS_ENTITY_ID,
                Entity: MEETINGS_ENTITY,
                AccountIdentifier: 'organizer@example.com',
                Status: 'Active',
                RecordID: MEETING_COMPACT_KEY,
            },
        ];
        const provM04 = createMockProvider(tablesM04, { instanceConnectionString: 'Server=m04;Database=Test' });
        await runUpdateCalendarConnection(provM04, owner, { Patch: { outlookConnected: true, teamsAutoLink: true } });
        CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
            provM04,
            MEETING_ID,
            'Prior transient update error',
            'Microsoft Graph',
            'organizer@example.com',
        );
        EnsureCollaborationMeetingCalendarBridgeRegistered(
            new BizAppsTasksMeetingCalendarSyncDelegate({
                serviceFactory: () => ({
                    syncMeeting: async () => ({ Success: false, ErrorMessage: 'Graph 503 on attendee update' }),
                }),
            }),
        );
        const failedUpdateOnActiveRes = await runProvisionMeetingJoinLink(provM04, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Failed Update On Already Linked Meeting',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(failedUpdateOnActiveRes.calendarSynced, true, 'M-04: failed update on existing active link must keep calendarSynced=true');
        assert.equal(failedUpdateOnActiveRes.icsFallbackAvailable, false, 'M-04: failed update on existing active link must not offer duplicate .ics');
        assert.equal(failedUpdateOnActiveRes.joinUrl, 'https://teams.microsoft.com/l/meetup-join/existing-synced');

        // M-07: True LRU eviction — accessing the oldest entry refreshes its recency so the next-oldest unused entry evicts first!
        ResetUnresolvedPartialCalendarSyncs();
        const lruProv = createMockProvider(buildBaseTables('Microsoft Graph'), {
            instanceConnectionString: 'Server=lru;Database=Test',
        });
        const firstId = '10000000-0000-4000-8000-000000000000';
        const secondId = '10000000-0000-4000-8000-000000000001';
        for (let i = 0; i < 500; i++) {
            const id = `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
            CollaborationPartialCalendarSyncGuard.Instance.Record(lruProv, id, {
                ProviderName: 'Microsoft Graph',
                AccountIdentifier: 'organizer@example.com',
                ErrorMessage: `e-${i}`,
                OnlineMeetingUrl: null,
                LinkSaveFailed: true,
                DetectedAtIso: new Date().toISOString(),
            });
        }
        // Touch firstId -> becomes most-recently-used; secondId is now least-recently-used!
        assert.ok(CollaborationPartialCalendarSyncGuard.Instance.Get(lruProv, firstId, 'Microsoft Graph', 'organizer@example.com'));
        CollaborationPartialCalendarSyncGuard.Instance.Record(lruProv, '10000000-0000-4000-8000-000000000501', {
            ProviderName: 'Microsoft Graph',
            AccountIdentifier: 'organizer@example.com',
            ErrorMessage: 'overflow',
            OnlineMeetingUrl: null,
            LinkSaveFailed: true,
            DetectedAtIso: new Date().toISOString(),
        });
        assert.ok(
            CollaborationPartialCalendarSyncGuard.Instance.Get(lruProv, firstId, 'Microsoft Graph', 'organizer@example.com'),
            'M-07: recently accessed entry must survive LRU eviction',
        );
        assert.equal(
            CollaborationPartialCalendarSyncGuard.Instance.Get(lruProv, secondId, 'Microsoft Graph', 'organizer@example.com'),
            null,
            'M-07: least-recently-used entry must be evicted first',
        );
    });

    it('enforces strict column-typed PostgreSQL text case sensitivity (L-01), withholds unsafe OnlineMeetingUrl BEFORE Meeting.Save(), and fails closed on null/failure/throw', async () => {
        WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYSTEM_USER_ID, 'Owner');
        const owner = makeUser(OWNER_ID);

        // L-01: Verify strict PostgreSQL fixture rejects mismatched case on text RecordID and throws on unknown filter syntax!
        assert.equal(
            matchesFilter({ ID: MEETING_ID, RecordID: MEETING_ID.toUpperCase() }, `"RecordID" = '${MEETING_ID.toLowerCase()}'`, 'postgresql'),
            false,
        );
        assert.throws(() => matchesFilter({ ID: MEETING_ID }, 'UNSUPPORTED_OP(ID)', 'postgresql'));

        // M4: Unsafe OnlineMeetingUrl withheld BEFORE Meeting.Save()
        const tablesUnsafe = buildBaseTables(TEST_DRIVER_NAME);
        tablesUnsafe[CREDENTIALS_ENTITY] = [
            { ID: CREDENTIAL_ID, Name: `${TEST_DRIVER_NAME} Cred`, IsActive: true, Values: JSON.stringify({ k: 'v' }), ExpiresAt: null },
        ];
        let unsafeSaveCalls = 0;
        const provUnsafe = createMockProvider(tablesUnsafe, {
            instanceConnectionString: 'Server=unsafe;Database=Test',
            meetingEntityFactory: () =>
                makeMeetingEntity(tablesUnsafe, {
                    onSave: () => {
                        unsafeSaveCalls += 1;
                        return true;
                    },
                }),
        });
        await runUpdateCalendarConnection(provUnsafe, owner, { Patch: { outlookConnected: true, teamsAutoLink: true } });
        sharedTestDriverState.nextCreateResult = () => ({
            Success: true,
            Event: makeDefaultCalendarEvent({ OnlineMeetingUrl: 'javascript:alert(1)' }),
        });
        EnsureCollaborationMeetingCalendarBridgeRegistered();
        const unsafeRes = await runProvisionMeetingJoinLink(provUnsafe, owner, {
            SpaceID: SPACE_ID,
            MeetingID: MEETING_ID,
            MeetingTitle: 'Unsafe URL Pre-Save',
            StartsAtIso: '2026-12-14T15:00:00.000Z',
            EndsAtIso: '2026-12-14T15:30:00.000Z',
        });
        assert.equal(unsafeSaveCalls, 0);
        assert.equal(tablesUnsafe[MEETINGS_ENTITY][0].VideoJoinURL, null);
        assert.equal(unsafeRes.joinUrl, null);
        assert.equal(unsafeRes.calendarSynced, true);
        assert.equal(unsafeRes.icsFallbackAvailable, false);

        // Dual-dialect filter verification (SQL Server & strict PostgreSQL)
        for (const platformKey of ['mssql', 'postgresql'] as const) {
            ResetCollaborationCalendarProvisioner();
            ResetCollaborationMeetingCalendarBridge();
            ResetUnresolvedPartialCalendarSyncs();

            const observedFilters: Array<{ entity: string; filter: string | undefined }> = [];
            const tables = buildBaseTables('Microsoft Graph');
            const provider = createMockProvider(tables, {
                platformKey,
                throwOnPersistedUrlLookup: () => true,
                onFilter: (entity, filter) => observedFilters.push({ entity, filter }),
            });
            await runUpdateCalendarConnection(provider, owner, {
                Patch: { outlookConnected: true, teamsAutoLink: true },
            });

            EnsureCollaborationMeetingCalendarBridgeRegistered(
                new BizAppsTasksMeetingCalendarSyncDelegate({
                    serviceFactory: () => ({
                        syncMeeting: async () => ({ Success: true, Event: {} }),
                    }),
                }),
            );

            const lookupThrowRes = await runProvisionMeetingJoinLink(provider, owner, {
                SpaceID: SPACE_ID,
                MeetingID: MEETING_ID,
                MeetingTitle: 'Lookup Throw',
                StartsAtIso: '2026-12-14T15:00:00.000Z',
                EndsAtIso: '2026-12-14T15:30:00.000Z',
            });
            assert.equal(lookupThrowRes.calendarSynced, true);
            assert.equal(lookupThrowRes.joinUrl, null);
            assert.equal(lookupThrowRes.provider, 'Manual');

            const meetingFilters = observedFilters
                .filter((entry) => entry.entity === MEETINGS_ENTITY && typeof entry.filter === 'string')
                .map((entry) => entry.filter as string);
            if (platformKey === 'postgresql') {
                assert.ok(meetingFilters.some((f) => f.includes('"ID" = ')));
            } else {
                assert.ok(meetingFilters.some((f) => f.includes('[ID] = ')));
            }
        }
    });
});
