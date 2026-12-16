/**
 * Outlook / Microsoft 365 Calendar Connection & Microsoft Teams Auto-Link
 * `BaseRemotableOperation` RPCs (`Collaboration.GetCalendarConnection`,
 * `Collaboration.UpdateCalendarConnection`, `Collaboration.ProvisionMeetingJoinLink`).
 */

import {
    BaseRemotableOperation,
    type IMetadataProvider,
    type IRemoteOperationProvider,
    LogError,
    type RemoteOpServerContext,
    RemoteOperationError,
    RunView,
    ServerOperationScopeManager,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { type MJUserSettingEntity, UserInfoEngine } from '@memberjunction/core-entities';
import { BaseSingleton, MJGlobal, NormalizeUUID, RegisterClass, UUIDsEqual } from '@memberjunction/global';
import {
    type CalendarConnectionPreferences,
    type CalendarConnectionPreferencesPatch,
    type CalendarSyncProvider,
    canAutoCreateTeamsLink,
    COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY,
    createDefaultCalendarConnectionPreferences,
    type EffectiveCalendarMode,
    isCalendarSyncProvider,
    mergeCalendarConnectionPreferences,
    normalizeCalendarConnectionPreferences,
    normalizeNoticeUuid,
    parseCalendarConnectionPreferences,
    type ProvisionMeetingLinkResult,
    resolveEffectiveCalendarMode,
    serializeCalendarConnectionPreferences,
} from '@mj-biz-apps/collaboration-core';
import type { mjBizAppsCollaborationSpaceEntity } from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngineBase } from './CollaborationEngineBase.js';
import {
    USER_SETTINGS_ENTITY,
    type UserInfoEnginePreferenceBridge,
} from './notifications.js';
import {
    buildStringEqualsFilter,
    buildUuidEqualsFilter,
    detectAuditSqlDialect,
} from './security-audit-types.js';
import { resolveCollaborationSpaceAccess } from './share-check.js';

const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
export const COMPANY_INTEGRATIONS_ENTITY = 'MJ: Company Integrations';
export const CREDENTIALS_ENTITY = 'MJ: Credentials';

export const GET_CALENDAR_CONNECTION_OPERATION_KEY = 'Collaboration.GetCalendarConnection';
export const UPDATE_CALENDAR_CONNECTION_OPERATION_KEY = 'Collaboration.UpdateCalendarConnection';
export const PROVISION_MEETING_JOIN_LINK_OPERATION_KEY = 'Collaboration.ProvisionMeetingJoinLink';

export interface ProvisionTeamsMeetingHookRequest {
    User: UserInfo;
    Provider: IMetadataProvider;
    SpaceID: string | null;
    MeetingTitle: string;
    StartsAtIso: string;
    EndsAtIso: string;
    AccountEmail: string | null;
    OAuthCredentialID: string | null;
}

export interface CalendarTeamsMeetingProvisioner {
    readonly Name: string;
    ProvisionTeamsMeeting(request: ProvisionTeamsMeetingHookRequest): Promise<ProvisionMeetingLinkResult>;
}

/**
 * Process-scoped registry (`BaseSingleton`) for server-side Microsoft Teams meeting provisioning.
 * Hosts with Microsoft Graph OAuth wired register a live provisioner; without one,
 * `ProvisionMeetingJoinLink` degrades cleanly to manual link entry + `.ics` fallback.
 */
export class CollaborationCalendarProvisionerRegistry extends BaseSingleton<CollaborationCalendarProvisionerRegistry> {
    private provisioner: CalendarTeamsMeetingProvisioner | null = null;

    protected constructor() {
        super();
    }

    public static get Instance(): CollaborationCalendarProvisionerRegistry {
        return super.getInstance<CollaborationCalendarProvisionerRegistry>();
    }

    public RegisterProvisioner(provisioner: CalendarTeamsMeetingProvisioner | null): void {
        this.provisioner = provisioner;
    }

    public GetProvisioner(): CalendarTeamsMeetingProvisioner | null {
        return this.provisioner;
    }

    public ResetProvisioner(): void {
        this.provisioner = null;
    }
}

export function RegisterCollaborationCalendarProvisioner(
    provisioner: CalendarTeamsMeetingProvisioner | null,
): void {
    CollaborationCalendarProvisionerRegistry.Instance.RegisterProvisioner(provisioner);
}

export function GetCollaborationCalendarProvisioner(): CalendarTeamsMeetingProvisioner | null {
    return CollaborationCalendarProvisionerRegistry.Instance.GetProvisioner();
}

export function ResetCollaborationCalendarProvisioner(): void {
    CollaborationCalendarProvisionerRegistry.Instance.ResetProvisioner();
}

export interface GetCalendarConnectionInput {
    SpaceID?: string | null;
    spaceId?: string | null;
}

export interface GetCalendarConnectionResult {
    Success: boolean;
    UserID: string;
    Preferences: CalendarConnectionPreferences;
    EffectiveMode: EffectiveCalendarMode;
    SpaceID: string | null;
    SpaceCalendarSyncProvider: CalendarSyncProvider | null;
    SpaceCalendarSyncBindingID: string | null;
    HasActiveM365Integration: boolean;
    ActiveM365IntegrationName: string | null;
    Source: 'user-info-engine' | 'run-view' | 'default';
    ErrorMessage?: string;
}

export interface UpdateCalendarConnectionInput {
    Patch: CalendarConnectionPreferencesPatch;
    SpaceID?: string | null;
    spaceId?: string | null;
    SpaceCalendarSyncProvider?: CalendarSyncProvider;
    SpaceCalendarSyncBindingID?: string | null;
    Flush?: boolean;
}

export interface UpdateCalendarConnectionResult {
    Success: boolean;
    UserID: string;
    Preferences: CalendarConnectionPreferences;
    EffectiveMode: EffectiveCalendarMode;
    SpaceID: string | null;
    SpaceUpdated: boolean;
    SpaceCalendarSyncProvider: CalendarSyncProvider | null;
    SpaceCalendarSyncBindingID: string | null;
    SavedVia: 'user-info-engine' | 'entity-save';
    ErrorMessage?: string;
}

export interface ProvisionMeetingJoinLinkInput {
    SpaceID?: string | null;
    spaceId?: string | null;
    MeetingTitle: string;
    StartsAtIso: string;
    EndsAtIso: string;
}

interface SimpleUserSettingRow {
    ID: string;
    UserID: string;
    Setting: string;
    Value: string | null;
}

interface SimpleSpaceCalendarRow {
    ID: string;
    OwnerID: string;
    CalendarSyncProvider: string;
    CalendarSyncBindingID: string | null;
}

interface SimpleCompanyIntegrationRow {
    ID: string;
    Name: string;
    Integration?: string | null;
    IsActive?: boolean | null;
}

interface SimpleCredentialRow {
    ID: string;
    Name: string;
    Category?: string | null;
    IsActive?: boolean | null;
}

function isRemoteOperationCapableProvider(
    provider: IMetadataProvider | undefined,
): provider is IMetadataProvider & IRemoteOperationProvider {
    return Boolean(provider && 'RouteOperation' in provider && typeof provider.RouteOperation === 'function');
}

function validateAuthenticatedCaller(
    user: UserInfo | undefined,
): { ok: true; userId: string } | { ok: false; reason: string } {
    if (!user) {
        return { ok: false, reason: 'Authentication required: no acting user context.' };
    }
    if (user.IsMagicLinkAnonymous === true) {
        return { ok: false, reason: 'Anonymous magic-link sessions cannot access calendar sync settings.' };
    }
    const cleanId = normalizeNoticeUuid(user.ID);
    if (!cleanId) {
        return { ok: false, reason: 'Authenticated user context does not carry a valid user ID.' };
    }
    return { ok: true, userId: cleanId };
}

async function resolvePrivilegedContextUser(
    provider: IMetadataProvider,
    fallbackUser: UserInfo,
): Promise<UserInfo> {
    try {
        const system = await WellKnownUserSource.Instance.GetSystemUser(provider);
        return system ?? fallbackUser;
    } catch {
        return fallbackUser;
    }
}

function isUserInfoEngineLoadedForUser(
    bridge: UserInfoEnginePreferenceBridge,
    userId: string,
): boolean {
    if (!bridge.LoadedForUserId) {
        return false;
    }
    return UUIDsEqual(bridge.LoadedForUserId, userId);
}

function matchesMicrosoft365Label(label: string | null | undefined): boolean {
    if (typeof label !== 'string') {
        return false;
    }
    const lower = label.toLowerCase();
    return (
        lower.includes('microsoft 365') ||
        lower.includes('m365') ||
        lower.includes('outlook') ||
        lower.includes('microsoft graph') ||
        lower.includes('microsoft teams') ||
        lower.includes('office 365')
    );
}

export function readCalendarConnectionFromUserInfoEngine(
    bridge: UserInfoEnginePreferenceBridge = UserInfoEngine.Instance,
): CalendarConnectionPreferences {
    try {
        const raw = bridge.GetSetting(COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY);
        return parseCalendarConnectionPreferences(raw);
    } catch {
        return createDefaultCalendarConnectionPreferences();
    }
}

export async function writeCalendarConnectionToUserInfoEngine(
    patch: CalendarConnectionPreferencesPatch,
    options?: {
        contextUser?: UserInfo;
        flush?: boolean;
        userInfoEngine?: UserInfoEnginePreferenceBridge;
    },
): Promise<CalendarConnectionPreferences> {
    const bridge = options?.userInfoEngine ?? UserInfoEngine.Instance;
    const current = readCalendarConnectionFromUserInfoEngine(bridge);
    const merged = mergeCalendarConnectionPreferences(current, patch);
    const serialized = serializeCalendarConnectionPreferences(merged);
    bridge.SetSettingDebounced(COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY, serialized, options?.contextUser);
    if (options?.flush !== false) {
        await bridge.FlushPendingSettings();
    }
    return merged;
}

function resolveSpaceWriteUser(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    privilegedUser: UserInfo,
): UserInfo {
    const spacesEntityInfo = typeof provider.EntityByName === 'function' ? provider.EntityByName(SPACES_ENTITY) : undefined;
    if (!spacesEntityInfo) {
        return actingUser;
    }
    return spacesEntityInfo.GetUserPermisions(actingUser)?.CanUpdate ? actingUser : privilegedUser;
}

function canReadStaffEntity(
    provider: IMetadataProvider,
    entityName: string,
    actingUser: UserInfo,
): boolean {
    if (typeof provider.EntityByName !== 'function') {
        return false;
    }
    const entityInfo = provider.EntityByName(entityName);
    if (!entityInfo || typeof entityInfo.GetUserPermisions !== 'function') {
        return false;
    }
    return Boolean(entityInfo.GetUserPermisions(actingUser)?.CanRead);
}

function parseIsoTimestamp(raw: string | null | undefined): Date | null {
    if (typeof raw !== 'string') {
        return null;
    }
    const trimmed = raw.trim();
    if (!/^\d{4}-\d{2}-\d{2}(?:$|[T ]\d{2}:\d{2})/.test(trimmed)) {
        return null;
    }
    const parsedMs = Date.parse(trimmed);
    if (!Number.isFinite(parsedMs)) {
        return null;
    }
    const date = new Date(parsedMs);
    return Number.isFinite(date.getTime()) ? date : null;
}

function sanitizeProvisionedJoinUrl(rawUrl: string | null | undefined): string | null {
    if (typeof rawUrl !== 'string') {
        return null;
    }
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return null;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return trimmed;
        }
        return null;
    } catch {
        return null;
    }
}

export async function runGetCalendarConnection(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: GetCalendarConnectionInput = {},
    userInfoEngine?: UserInfoEnginePreferenceBridge,
): Promise<GetCalendarConnectionResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const rawSpaceId = input.SpaceID ?? input.spaceId ?? null;
    const spaceId = rawSpaceId ? normalizeNoticeUuid(rawSpaceId) : null;
    if (rawSpaceId && !spaceId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceID must be a valid UUID when provided.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const rv = RunView.FromMetadataProvider(provider);
    if (spaceId) {
        const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
        const access = await resolveCollaborationSpaceAccess(provider, privilegedUser, actingUser, spaceId, dialect, {
            throwIfNotFound: true,
        });
        if (!access.hasReach && !access.isAdmin) {
            throw new RemoteOperationError('FORBIDDEN', `Caller does not have active reach to space ${spaceId}.`);
        }
    }

    let source: 'user-info-engine' | 'run-view' | 'default' = 'default';
    let preferences = createDefaultCalendarConnectionPreferences();

    if (userInfoEngine && isUserInfoEngineLoadedForUser(userInfoEngine, auth.userId)) {
        const raw = userInfoEngine.GetSetting(COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY);
        if (raw !== undefined) {
            preferences = parseCalendarConnectionPreferences(raw);
            source = 'user-info-engine';
        }
    }

    const queries: Array<{
        EntityName: string;
        ExtraFilter?: string;
        Fields: string[];
        ResultType: 'simple';
        MaxRows: number;
    }> = [];

    const settingQueryIndex = source === 'default' ? queries.length : -1;
    if (source === 'default') {
        queries.push({
            EntityName: USER_SETTINGS_ENTITY,
            ExtraFilter: `${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Setting', COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY, dialect)}`,
            Fields: ['ID', 'UserID', 'Setting', 'Value'],
            ResultType: 'simple',
            MaxRows: 1,
        });
    }

    const canReadIntegrations = canReadStaffEntity(provider, COMPANY_INTEGRATIONS_ENTITY, actingUser);
    const integrationQueryIndex = canReadIntegrations ? queries.length : -1;
    if (canReadIntegrations) {
        queries.push({
            EntityName: COMPANY_INTEGRATIONS_ENTITY,
            Fields: ['ID', 'Name', 'Integration', 'IsActive'],
            ResultType: 'simple',
            // row-cap-ok: bounded company integration registry check
            MaxRows: 100,
        });
    }

    const spaceQueryIndex = spaceId ? queries.length : -1;
    if (spaceId) {
        queries.push({
            EntityName: SPACES_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', spaceId, dialect),
            Fields: ['ID', 'OwnerID', 'CalendarSyncProvider', 'CalendarSyncBindingID'],
            ResultType: 'simple',
            MaxRows: 1,
        });
    }

    const batch = queries.length > 0 ? await rv.RunViews(queries, actingUser) : [];

    if (settingQueryIndex >= 0) {
        const settingRes = batch[settingQueryIndex];
        if (!settingRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load calendar connection setting: ${settingRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const row = (settingRes.Results as SimpleUserSettingRow[] | undefined)?.[0];
        if (row?.Value) {
            preferences = parseCalendarConnectionPreferences(row.Value);
            source = 'run-view';
        }
    }

    let hasActiveM365Integration = false;
    let activeM365IntegrationName: string | null = null;
    if (integrationQueryIndex >= 0) {
        const integrationRes = batch[integrationQueryIndex];
        if (!integrationRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load company integrations: ${integrationRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const integrationRows = (integrationRes.Results as SimpleCompanyIntegrationRow[] | undefined) ?? [];
        const match = integrationRows.find(
            (r) =>
                r.IsActive !== false &&
                (matchesMicrosoft365Label(r.Name) || matchesMicrosoft365Label(r.Integration)),
        );
        if (match) {
            hasActiveM365Integration = true;
            activeM365IntegrationName = match.Name;
        }
    }

    let spaceCalendarSyncProvider: CalendarSyncProvider | null = null;
    let spaceCalendarSyncBindingID: string | null = null;
    if (spaceQueryIndex >= 0) {
        const spaceRes = batch[spaceQueryIndex];
        if (!spaceRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space calendar sync binding: ${spaceRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const spaceRow = (spaceRes.Results as SimpleSpaceCalendarRow[] | undefined)?.[0];
        if (spaceRow) {
            spaceCalendarSyncProvider = isCalendarSyncProvider(spaceRow.CalendarSyncProvider)
                ? spaceRow.CalendarSyncProvider
                : 'None';
            spaceCalendarSyncBindingID = spaceRow.CalendarSyncBindingID ?? null;
        }
    }

    const normalized = normalizeCalendarConnectionPreferences(preferences);
    return {
        Success: true,
        UserID: NormalizeUUID(auth.userId),
        Preferences: normalized,
        EffectiveMode: resolveEffectiveCalendarMode(normalized),
        SpaceID: spaceId ? NormalizeUUID(spaceId) : null,
        SpaceCalendarSyncProvider: spaceCalendarSyncProvider,
        SpaceCalendarSyncBindingID: spaceCalendarSyncBindingID,
        HasActiveM365Integration: hasActiveM365Integration,
        ActiveM365IntegrationName: activeM365IntegrationName,
        Source: source,
    };
}

export async function runUpdateCalendarConnection(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: UpdateCalendarConnectionInput,
    userInfoEngine?: UserInfoEnginePreferenceBridge,
): Promise<UpdateCalendarConnectionResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    if (!input || !input.Patch) {
        const defaults = createDefaultCalendarConnectionPreferences();
        return {
            Success: false,
            UserID: NormalizeUUID(auth.userId),
            Preferences: defaults,
            EffectiveMode: resolveEffectiveCalendarMode(defaults),
            SpaceID: null,
            SpaceUpdated: false,
            SpaceCalendarSyncProvider: null,
            SpaceCalendarSyncBindingID: null,
            SavedVia: 'entity-save',
            ErrorMessage: 'Calendar connection Patch payload is required.',
        };
    }

    const rawSpaceId = input.SpaceID ?? input.spaceId ?? null;
    const spaceId = rawSpaceId ? normalizeNoticeUuid(rawSpaceId) : null;
    if (rawSpaceId && !spaceId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceID must be a valid UUID when provided.');
    }

    const wantsSpaceUpdate =
        spaceId !== null &&
        (input.SpaceCalendarSyncProvider !== undefined || input.SpaceCalendarSyncBindingID !== undefined);
    if (
        input.SpaceCalendarSyncBindingID !== undefined &&
        input.SpaceCalendarSyncBindingID !== null &&
        input.SpaceCalendarSyncBindingID.trim().length > 450
    ) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            'SpaceCalendarSyncBindingID must not exceed 450 characters.',
        );
    }

    if (wantsSpaceUpdate && input.SpaceCalendarSyncProvider !== undefined && !isCalendarSyncProvider(input.SpaceCalendarSyncProvider)) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceCalendarSyncProvider must be None, Outlook, Teams, or Google.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const rv = RunView.FromMetadataProvider(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);

    if (spaceId) {
        const access = await resolveCollaborationSpaceAccess(provider, privilegedUser, actingUser, spaceId, dialect, {
            throwIfNotFound: true,
        });
        if (!access.hasReach && !access.isAdmin) {
            throw new RemoteOperationError('FORBIDDEN', `Caller does not have active reach to space ${spaceId}.`);
        }
        if (wantsSpaceUpdate) {
            const canConfigSpace = await CollaborationEngineBase.Instance.UserCanConfigureSpaces(
                actingUser,
                spaceId,
                provider,
            );
            const canManageSpace = access.isAdmin || access.isOwner || canConfigSpace;
            if (!canManageSpace) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Only space owners or administrators may update space calendar sync bindings.',
                );
            }
            if (access.isReadOnlyStatus && !access.isAdmin) {
                throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
            }
        }
    }

    const current = await runGetCalendarConnection(provider, actingUser, {}, userInfoEngine);
    const merged = mergeCalendarConnectionPreferences(current.Preferences, input.Patch);
    const serialized = serializeCalendarConnectionPreferences(merged);

    // Save Space binding BEFORE writing User Settings so a refused Space write never leaves partial User Settings.
    let spaceUpdated = false;
    let spaceProvider: CalendarSyncProvider | null = null;
    let spaceBindingId: string | null = null;

    if (wantsSpaceUpdate && spaceId) {
        const spaceSaveUser = resolveSpaceWriteUser(provider, actingUser, privilegedUser);
        const savedSpace = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: UPDATE_CALENDAR_CONNECTION_OPERATION_KEY,
                source: 'ServerEngine',
                allowedEntities: [SPACES_ENTITY],
                userId: spaceSaveUser.ID,
            },
            async () => {
                const spaceEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceEntity>(
                    SPACES_ENTITY,
                    spaceSaveUser,
                );
                const loaded = await spaceEntity.Load(spaceId);
                if (!loaded) {
                    throw new RemoteOperationError('NOT_FOUND', `Space ${spaceId} was not found.`);
                }
                if (input.SpaceCalendarSyncProvider !== undefined) {
                    spaceEntity.CalendarSyncProvider = input.SpaceCalendarSyncProvider;
                }
                if (input.SpaceCalendarSyncBindingID !== undefined) {
                    const cleanBinding = input.SpaceCalendarSyncBindingID?.trim() || null;
                    spaceEntity.CalendarSyncBindingID = cleanBinding;
                }
                const saved = await spaceEntity.Save();
                if (!saved) {
                    const msg =
                        spaceEntity.LatestResult?.CompleteMessage ||
                        spaceEntity.LatestResult?.Message ||
                        'Failed to update space calendar sync binding.';
                    throw new RemoteOperationError('EXECUTION_ERROR', msg);
                }
                return spaceEntity;
            },
        );
        spaceUpdated = true;
        spaceProvider = isCalendarSyncProvider(savedSpace.CalendarSyncProvider)
            ? savedSpace.CalendarSyncProvider
            : 'None';
        spaceBindingId = savedSpace.CalendarSyncBindingID ?? null;
    }

    let savedVia: 'user-info-engine' | 'entity-save' = 'entity-save';
    if (userInfoEngine && isUserInfoEngineLoadedForUser(userInfoEngine, auth.userId)) {
        userInfoEngine.SetSettingDebounced(
            COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY,
            serialized,
            actingUser,
        );
        if (input.Flush !== false) {
            await userInfoEngine.FlushPendingSettings();
        }
        savedVia = 'user-info-engine';
    } else {
        const existingRes = await rv.RunView<SimpleUserSettingRow>(
            {
                EntityName: USER_SETTINGS_ENTITY,
                ExtraFilter: `${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Setting', COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY, dialect)}`,
                Fields: ['ID', 'UserID', 'Setting', 'Value'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            actingUser,
        );
        if (!existingRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to query existing calendar setting: ${existingRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const existingRow = existingRes.Results?.[0];
        const entity = await provider.GetEntityObject<MJUserSettingEntity>(USER_SETTINGS_ENTITY, actingUser);
        if (existingRow) {
            const loaded = await entity.Load(existingRow.ID);
            if (!loaded) {
                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to load user setting ${existingRow.ID}.`);
            }
        } else {
            entity.NewRecord();
            entity.UserID = auth.userId;
            entity.Setting = COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY;
        }
        entity.Value = serialized;
        const saved = await entity.Save();
        if (!saved) {
            const msg = entity.LatestResult?.CompleteMessage || entity.LatestResult?.Message || 'Failed to save calendar setting.';
            throw new RemoteOperationError('EXECUTION_ERROR', msg);
        }
    }

    return {
        Success: true,
        UserID: NormalizeUUID(auth.userId),
        Preferences: merged,
        EffectiveMode: resolveEffectiveCalendarMode(merged),
        SpaceID: spaceId ? NormalizeUUID(spaceId) : null,
        SpaceUpdated: spaceUpdated,
        SpaceCalendarSyncProvider: spaceProvider,
        SpaceCalendarSyncBindingID: spaceBindingId,
        SavedVia: savedVia,
    };
}

export async function runProvisionMeetingJoinLink(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: ProvisionMeetingJoinLinkInput,
    userInfoEngine?: UserInfoEnginePreferenceBridge,
): Promise<ProvisionMeetingLinkResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const title = (input?.MeetingTitle ?? '').trim();
    if (!title) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'MeetingTitle is required.');
    }

    const startsAt = parseIsoTimestamp(input?.StartsAtIso);
    const endsAt = parseIsoTimestamp(input?.EndsAtIso);
    if (!startsAt || !endsAt) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            'StartsAtIso and EndsAtIso must be valid ISO-8601 timestamps.',
        );
    }
    if (endsAt.getTime() <= startsAt.getTime()) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            'EndsAtIso must be strictly after StartsAtIso.',
        );
    }

    const rawSpaceId = input.SpaceID ?? input.spaceId ?? null;
    const spaceId = rawSpaceId ? normalizeNoticeUuid(rawSpaceId) : null;
    if (rawSpaceId && !spaceId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceID must be a valid UUID when provided.');
    }

    const dialect = detectAuditSqlDialect(provider);
    if (spaceId) {
        const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
        const access = await resolveCollaborationSpaceAccess(provider, privilegedUser, actingUser, spaceId, dialect, {
            throwIfNotFound: true,
        });
        if (!access.hasReach && !access.isAdmin) {
            throw new RemoteOperationError('FORBIDDEN', `Caller does not have active reach to space ${spaceId}.`);
        }
        if (access.isReadOnlyStatus || !(access.canContribute || access.isOwner || access.isAdmin)) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                'Caller cannot provision meeting links in a read-only or non-contributable space.',
            );
        }
    }

    const connection = await runGetCalendarConnection(provider, actingUser, { SpaceID: spaceId }, userInfoEngine);
    if (!canAutoCreateTeamsLink(connection.Preferences)) {
        return {
            joinUrl: null,
            provider: 'Manual',
            calendarSynced: false,
            icsFallbackAvailable: true,
            reason: 'Outlook / Microsoft 365 connection and Teams auto-link must both be enabled to auto-create a Teams link.',
        };
    }

    const canReadCredentials = canReadStaffEntity(provider, CREDENTIALS_ENTITY, actingUser);
    const isOwnerOrAdmin =
        actingUser.Type?.trim() === 'Owner' ||
        CollaborationEngineBase.Instance.UserMayAdministerSpaces(actingUser, provider);

    if (!canReadCredentials && !isOwnerOrAdmin) {
        return {
            joinUrl: null,
            provider: 'Manual',
            calendarSynced: false,
            icsFallbackAvailable: true,
            reason: 'Microsoft Graph OAuth credentials are not accessible to this caller; use manual link entry or .ics calendar download.',
        };
    }

    // Look up whether an active Microsoft Graph / OAuth credential exists (never reading secret Values).
    let oauthCredentialId: string | null = null;
    if (canReadCredentials) {
        const rv = RunView.FromMetadataProvider(provider);
        const credRes = await rv.RunView<SimpleCredentialRow>(
            {
                EntityName: CREDENTIALS_ENTITY,
                Fields: ['ID', 'Name', 'Category', 'IsActive'],
                ResultType: 'simple',
                // row-cap-ok: bounded active credential metadata lookup
                MaxRows: 100,
            },
            actingUser,
        );
        if (!credRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load OAuth credential metadata: ${credRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const match = (credRes.Results ?? []).find(
            (c) =>
                c.IsActive !== false &&
                (matchesMicrosoft365Label(c.Name) || matchesMicrosoft365Label(c.Category)),
        );
        oauthCredentialId = match?.ID ? NormalizeUUID(match.ID) : null;
    }

    const hook = GetCollaborationCalendarProvisioner();
    if (hook) {
        try {
            const hookResult = await hook.ProvisionTeamsMeeting({
                User: actingUser,
                Provider: provider,
                SpaceID: spaceId ? NormalizeUUID(spaceId) : null,
                MeetingTitle: title,
                StartsAtIso: startsAt.toISOString(),
                EndsAtIso: endsAt.toISOString(),
                AccountEmail: connection.Preferences.accountEmail,
                OAuthCredentialID: oauthCredentialId,
            });
            if (hookResult.joinUrl != null) {
                const safeJoinUrl = sanitizeProvisionedJoinUrl(hookResult.joinUrl);
                if (!safeJoinUrl) {
                    LogError(
                        `ProvisionMeetingJoinLink hook '${hook.Name}' returned an invalid or unsafe joinUrl scheme; failing closed to Manual fallback.`,
                    );
                    return {
                        joinUrl: null,
                        provider: 'Manual',
                        calendarSynced: false,
                        icsFallbackAvailable: true,
                        reason: 'Microsoft Teams link returned an unsupported URL scheme; use manual link entry or .ics calendar download.',
                    };
                }
                return {
                    ...hookResult,
                    joinUrl: safeJoinUrl,
                };
            }
            return hookResult;
        } catch (err) {
            LogError(
                `ProvisionMeetingJoinLink hook '${hook.Name}' failed: ${err instanceof Error ? err.message : String(err)}`,
            );
            return {
                joinUrl: null,
                provider: 'Manual',
                calendarSynced: false,
                icsFallbackAvailable: true,
                reason: 'Microsoft Teams link provisioning failed; use manual link entry or .ics calendar download.',
            };
        }
    }

    return {
        joinUrl: null,
        provider: 'Manual',
        calendarSynced: false,
        icsFallbackAvailable: true,
        reason: oauthCredentialId
            ? 'Microsoft Graph OAuth credential is configured, but no live Teams provisioning hook is registered on this host. Use manual link entry or .ics download.'
            : 'No live Microsoft Graph OAuth token is bound for Teams auto-link provisioning. Use manual link entry or .ics download.',
    };
}

export async function invokeCollaborationCalendarOperation<TInput, TOutput>(
    operationKey: string,
    input: TInput,
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<TOutput> {
    LoadCollaborationCalendarOperations();
    const op = MJGlobal.Instance.ClassFactory.CreateInstance<BaseRemotableOperation<TInput, TOutput>>(
        BaseRemotableOperation,
        operationKey,
    );
    if (!op) {
        throw new RemoteOperationError('EXECUTION_ERROR', `Operation '${operationKey}' is not registered.`);
    }
    const result = isRemoteOperationCapableProvider(provider)
        ? await op.Execute(input, { provider, user })
        : await op.ExecuteServer(input, { provider, user, emitProgress: () => {} });
    if (!result.Success || result.Output === undefined) {
        throw new RemoteOperationError(
            result.ResultCode ?? 'EXECUTION_ERROR',
            result.ErrorMessage ?? `Operation '${operationKey}' failed.`,
        );
    }
    return result.Output;
}

@RegisterClass(BaseRemotableOperation, GET_CALENDAR_CONNECTION_OPERATION_KEY)
export class GetCalendarConnectionOperation extends BaseRemotableOperation<
    GetCalendarConnectionInput,
    GetCalendarConnectionResult
> {
    public override readonly OperationKey = GET_CALENDAR_CONNECTION_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return false;
    }

    protected override async Authorize(
        _input: GetCalendarConnectionInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: GetCalendarConnectionInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<GetCalendarConnectionResult> {
        return runGetCalendarConnection(provider, user, input ?? {});
    }
}

@RegisterClass(BaseRemotableOperation, UPDATE_CALENDAR_CONNECTION_OPERATION_KEY)
export class UpdateCalendarConnectionOperation extends BaseRemotableOperation<
    UpdateCalendarConnectionInput,
    UpdateCalendarConnectionResult
> {
    public override readonly OperationKey = UPDATE_CALENDAR_CONNECTION_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [SPACES_ENTITY] as const;

    protected override async Authorize(
        _input: UpdateCalendarConnectionInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: UpdateCalendarConnectionInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<UpdateCalendarConnectionResult> {
        return runUpdateCalendarConnection(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, PROVISION_MEETING_JOIN_LINK_OPERATION_KEY)
export class ProvisionMeetingJoinLinkOperation extends BaseRemotableOperation<
    ProvisionMeetingJoinLinkInput,
    ProvisionMeetingLinkResult
> {
    public override readonly OperationKey = PROVISION_MEETING_JOIN_LINK_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return false;
    }

    protected override async Authorize(
        _input: ProvisionMeetingJoinLinkInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: ProvisionMeetingJoinLinkInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<ProvisionMeetingLinkResult> {
        return runProvisionMeetingJoinLink(provider, user, input);
    }
}

export function LoadCollaborationCalendarOperations(): void {
    void GetCalendarConnectionOperation;
    void UpdateCalendarConnectionOperation;
    void ProvisionMeetingJoinLinkOperation;
}
