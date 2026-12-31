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
import type {
    mjBizAppsCollaborationSpaceEntity,
    mjBizAppsCollaborationSpaceItemEntity,
} from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngineBase } from './CollaborationEngineBase.js';
import {
    USER_SETTINGS_ENTITY,
    type UserInfoEnginePreferenceBridge,
} from './notifications.js';
import {
    buildBatchedInFilter,
    buildStringEqualsFilter,
    buildUuidEqualsFilter,
    detectAuditSqlDialect,
    extractRecordUuid,
    quoteAuditIdentifier,
} from './security-audit-types.js';
import { resolveCollaborationSpaceAccess } from './share-check.js';

const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_ITEMS_ENTITY = 'MJ_BizApps_Collaboration: Space Items';
const COLLABORATION_SPACES_ENTITY_ID = '3648dc35-1dc4-4ed6-a1a6-5d87271a54db';
export const COMPANY_INTEGRATIONS_ENTITY = 'MJ: Company Integrations';
export const CREDENTIALS_ENTITY = 'MJ: Credentials';
export const MEETINGS_ENTITY = 'MJ_BizApps_Tasks: Meetings';
export const MEETING_SERIES_ENTITY = 'MJ_BizApps_Tasks: Meeting Series';
export const MEETING_LINKS_ENTITY = 'MJ_BizApps_Tasks: Meeting Links';
export const PEOPLE_ENTITY = 'MJ_BizApps_Common: People';

const MAX_CALENDAR_PROVIDER_NAME_LENGTH = 200;
const MAX_TIME_ZONE_LENGTH = 100;

export const GET_CALENDAR_CONNECTION_OPERATION_KEY = 'Collaboration.GetCalendarConnection';
export const UPDATE_CALENDAR_CONNECTION_OPERATION_KEY = 'Collaboration.UpdateCalendarConnection';
export const PROVISION_MEETING_JOIN_LINK_OPERATION_KEY = 'Collaboration.ProvisionMeetingJoinLink';

export interface ProvisionTeamsMeetingHookRequest {
    User: UserInfo;
    Provider: IMetadataProvider;
    SpaceID: string | null;
    /** Optional canonical `MJ_BizApps_Tasks: Meetings` ID for direct sync correlation. */
    MeetingID?: string | null;
    /** Optional expected calendar communication provider name for canonical sync (must match Tasks' configured default; custom provisioners may interpret independently). */
    CalendarProviderName?: string | null;
    /** Optional IANA or Windows time-zone identifier hint. */
    TimeZone?: string | null;
    MeetingTitle: string;
    StartsAtIso: string;
    EndsAtIso: string;
    AccountEmail: string | null;
    OAuthCredentialID: string | null;
    /**
     * Optional callback allowing serialized server delegates (such as `enqueueSync`) to
     * revalidate Space access, meeting status, band, and organizer authority immediately
     * before executing external calendar mutations.
     */
    RevalidateAuthorization?: () => Promise<void>;
}

export interface CalendarTeamsMeetingProvisioner {
    readonly Name: string;
    ProvisionTeamsMeeting(request: ProvisionTeamsMeetingHookRequest): Promise<ProvisionMeetingLinkResult>;
}

/**
 * Request payload handed to the canonical BizApps Tasks `MeetingCalendarSyncService`
 * delegate when provisioning or refreshing a meeting join link.
 */
export interface TasksMeetingCalendarSyncRequest {
    MeetingID: string;
    User: UserInfo;
    Provider: IMetadataProvider;
    OAuthCredentialID: string | null;
    ProviderName: string | null;
    /**
     * Optional callback revalidating Space access, meeting status, band, and organizer
     * authority inside `MeetingCalendarSyncService.enqueueSync` immediately before syncing.
     */
    RevalidateAuthorization?: () => Promise<void>;
}

/**
 * Normalized outcome returned by the canonical BizApps Tasks `MeetingCalendarSyncService`
 * delegate so browser-safe `EngineBase` stays decoupled from server-only Tasks packages.
 */
export interface TasksMeetingCalendarSyncOutcome {
    Success: boolean;
    ErrorMessage?: string | null;
    OnlineMeetingUrl?: string | null;
    CalendarSynced: boolean;
    /**
     * True when the external calendar event was created/updated (and invitations may already
     * have been sent), even though persisting local sync metadata failed (`Success: false`).
     */
    PartialCalendarSync?: boolean;
    /**
     * True when the external calendar event synced, but the returned `OnlineMeetingUrl` used
     * an unsupported/unsafe scheme and was withheld before persistence onto `Meeting.VideoJoinURL`.
     */
    WithheldUnsafeJoinUrl?: boolean;
}

/**
 * Injectable delegate contract backed on the server by BizApps Tasks'
 * `MeetingCalendarSyncService` (`@mj-biz-apps/tasks-entities-server`).
 */
export interface TasksMeetingCalendarSyncDelegate {
    readonly Name: string;
    /**
     * Synchronizes a canonical `MJ_BizApps_Tasks: Meetings` record via
     * `MeetingCalendarSyncService.syncMeeting(...)`. Returns `null` when no
     * calendar communication provider is configured or the meeting is still a `Draft`.
     */
    SyncMeeting(request: TasksMeetingCalendarSyncRequest): Promise<TasksMeetingCalendarSyncOutcome | null>;
    /**
     * Optional standalone join-link hook for hosts that support pre-creation link
     * provisioning before a canonical `MJ_BizApps_Tasks: Meetings` row exists.
     */
    ProvisionStandaloneJoinLink?(
        request: ProvisionTeamsMeetingHookRequest,
    ): Promise<ProvisionMeetingLinkResult | null>;
}

function isCalendarTeamsMeetingProvisioner(
    candidate: CalendarTeamsMeetingProvisioner | TasksMeetingCalendarSyncDelegate,
): candidate is CalendarTeamsMeetingProvisioner {
    return 'ProvisionTeamsMeeting' in candidate && typeof candidate.ProvisionTeamsMeeting === 'function';
}

function classifyProvisionedJoinLink(safeUrl: string): {
    provider: 'Teams' | 'Manual';
    label: string;
} {
    try {
        const host = new URL(safeUrl).hostname.toLowerCase();
        if (
            host === 'teams.microsoft.com' ||
            host.endsWith('.teams.microsoft.com') ||
            host === 'teams.live.com' ||
            host.endsWith('.teams.live.com')
        ) {
            return { provider: 'Teams', label: 'Microsoft Teams' };
        }
        if (host === 'meet.google.com' || host.endsWith('.meet.google.com')) {
            return { provider: 'Manual', label: 'Google Meet' };
        }
        if (host === 'zoom.us' || host.endsWith('.zoom.us')) {
            return { provider: 'Manual', label: 'Zoom' };
        }
    } catch {
        // Fallback to neutral external classification below.
    }
    return { provider: 'Manual', label: 'external meeting' };
}

/**
 * Canonical `CalendarTeamsMeetingProvisioner` adapter that delegates join-link provisioning
 * to BizApps Tasks' `MeetingCalendarSyncService` bridge without duplicating OAuth/Teams
 * provisioning logic inside Collaboration.
 */
/** Internal marker distinguishing queued authorization revalidation failures from legacy host provisioner exceptions. */
class QueuedAuthorizationRevalidationError extends Error {
    public constructor(public readonly causeError: RemoteOperationError) {
        super(causeError.message);
        this.name = 'QueuedAuthorizationRevalidationError';
    }
}

export class TasksMeetingCalendarJoinLinkProvisioner implements CalendarTeamsMeetingProvisioner {
    public readonly Name = 'TasksMeetingCalendarJoinLinkProvisioner';

    public constructor(public readonly Delegate: TasksMeetingCalendarSyncDelegate) {}

    public async ProvisionTeamsMeeting(request: ProvisionTeamsMeetingHookRequest): Promise<ProvisionMeetingLinkResult> {
        const meetingId = request.MeetingID ? normalizeNoticeUuid(request.MeetingID) : null;
        if (meetingId) {
            let syncOutcome: TasksMeetingCalendarSyncOutcome | null;
            try {
                syncOutcome = await this.Delegate.SyncMeeting({
                    MeetingID: NormalizeUUID(meetingId),
                    User: request.User,
                    Provider: request.Provider,
                    OAuthCredentialID: request.OAuthCredentialID,
                    ProviderName: request.CalendarProviderName ?? null,
                    RevalidateAuthorization: request.RevalidateAuthorization,
                });
            } catch (error) {
                if (error instanceof QueuedAuthorizationRevalidationError) {
                    throw error;
                }
                LogError(
                    `TasksMeetingCalendarJoinLinkProvisioner: delegate '${this.Delegate.Name}' threw for meeting ${meetingId}: ${error instanceof Error ? error.message : String(error)}`,
                );
                return {
                    joinUrl: null,
                    provider: 'Manual',
                    calendarSynced: false,
                    icsFallbackAvailable: true,
                    reason: 'Microsoft Teams link provisioning failed; use manual link entry or .ics calendar download.',
                };
            }
            if (syncOutcome === null) {
                return {
                    joinUrl: null,
                    provider: 'Manual',
                    calendarSynced: false,
                    icsFallbackAvailable: true,
                    reason: 'No calendar communication provider is configured in BizApps Tasks (or the meeting is still a Draft); use manual link entry or .ics calendar download.',
                };
            }
            if (!syncOutcome.Success) {
                LogError(
                    `TasksMeetingCalendarJoinLinkProvisioner: delegate '${this.Delegate.Name}' failed for meeting ${meetingId}: ${syncOutcome.ErrorMessage ?? 'unknown error'}`,
                );
                if (syncOutcome.PartialCalendarSync || syncOutcome.CalendarSynced) {
                    const rawPartialUrl =
                        typeof syncOutcome.OnlineMeetingUrl === 'string' &&
                        syncOutcome.OnlineMeetingUrl.trim().length > 0
                            ? syncOutcome.OnlineMeetingUrl.trim()
                            : null;
                    const safePartialUrl = rawPartialUrl ? sanitizeProvisionedJoinUrl(rawPartialUrl) : null;
                    if (rawPartialUrl && !safePartialUrl) {
                        LogError(
                            `TasksMeetingCalendarJoinLinkProvisioner: partial sync from '${this.Delegate.Name}' returned an invalid or unsafe joinUrl scheme; omitting link while preserving calendarSynced status.`,
                        );
                    }
                    const partialClass = safePartialUrl ? classifyProvisionedJoinLink(safePartialUrl) : null;
                    return {
                        joinUrl: safePartialUrl,
                        provider: partialClass ? partialClass.provider : 'Manual',
                        calendarSynced: true,
                        icsFallbackAvailable: false,
                        reason: 'External calendar event was created, but local sync metadata failed to save; check your calendar before retrying or sending another invite.',
                    };
                }
                return {
                    joinUrl: null,
                    provider: 'Manual',
                    calendarSynced: false,
                    icsFallbackAvailable: true,
                    reason: 'Microsoft Teams link provisioning failed; use manual link entry or .ics calendar download.',
                };
            }
            if (syncOutcome.WithheldUnsafeJoinUrl) {
                return {
                    joinUrl: null,
                    provider: 'Manual',
                    calendarSynced: syncOutcome.CalendarSynced,
                    icsFallbackAvailable: !syncOutcome.CalendarSynced,
                    reason: syncOutcome.CalendarSynced
                        ? 'Calendar event synced, but the returned meeting join link used an unsupported URL scheme and was withheld; paste a verified join link manually.'
                        : 'Microsoft Teams link returned an unsupported URL scheme; use manual link entry or .ics calendar download.',
                };
            }
            if (syncOutcome.OnlineMeetingUrl != null && syncOutcome.OnlineMeetingUrl.trim().length > 0) {
                const safeJoinUrl = sanitizeProvisionedJoinUrl(syncOutcome.OnlineMeetingUrl);
                if (!safeJoinUrl) {
                    LogError(
                        `TasksMeetingCalendarJoinLinkProvisioner: delegate '${this.Delegate.Name}' returned an invalid or unsafe joinUrl scheme; withholding URL while preserving calendarSynced=${String(syncOutcome.CalendarSynced)}.`,
                    );
                    return {
                        joinUrl: null,
                        provider: 'Manual',
                        calendarSynced: syncOutcome.CalendarSynced,
                        icsFallbackAvailable: !syncOutcome.CalendarSynced,
                        reason: syncOutcome.CalendarSynced
                            ? 'Calendar event synced, but the returned meeting join link used an unsupported URL scheme and was withheld; paste a verified join link manually.'
                            : 'Microsoft Teams link returned an unsupported URL scheme; use manual link entry or .ics calendar download.',
                    };
                }
                const classified = classifyProvisionedJoinLink(safeJoinUrl);
                return {
                    joinUrl: safeJoinUrl,
                    provider: classified.provider,
                    calendarSynced: syncOutcome.CalendarSynced,
                    icsFallbackAvailable: true,
                    reason:
                        classified.provider === 'Teams'
                            ? `Provisioned via ${this.Delegate.Name}.`
                            : `Synced non-Teams join link (${classified.label}) via ${this.Delegate.Name}.`,
                };
            }
            return {
                joinUrl: null,
                provider: 'Manual',
                calendarSynced: syncOutcome.CalendarSynced,
                icsFallbackAvailable: true,
                reason: syncOutcome.CalendarSynced
                    ? `Calendar event synced via ${this.Delegate.Name}, but no online meeting join URL was returned; use manual link entry or .ics calendar download.`
                    : `No online meeting join URL was returned by ${this.Delegate.Name}; use manual link entry or .ics calendar download.`,
            };
        }

        if (typeof this.Delegate.ProvisionStandaloneJoinLink === 'function') {
            let standalone: ProvisionMeetingLinkResult | null;
            try {
                standalone = await this.Delegate.ProvisionStandaloneJoinLink(request);
            } catch (error) {
                LogError(
                    `TasksMeetingCalendarJoinLinkProvisioner: standalone delegate '${this.Delegate.Name}' threw: ${error instanceof Error ? error.message : String(error)}`,
                );
                return {
                    joinUrl: null,
                    provider: 'Manual',
                    calendarSynced: false,
                    icsFallbackAvailable: true,
                    reason: 'Microsoft Teams link provisioning failed; use manual link entry or .ics calendar download.',
                };
            }
            if (standalone) {
                if (standalone.joinUrl != null) {
                    const safeJoinUrl = sanitizeProvisionedJoinUrl(standalone.joinUrl);
                    if (!safeJoinUrl) {
                        const synced = standalone.calendarSynced === true;
                        LogError(
                            `TasksMeetingCalendarJoinLinkProvisioner: standalone delegate '${this.Delegate.Name}' returned an invalid or unsafe joinUrl scheme; withholding URL while preserving calendarSynced=${String(synced)}.`,
                        );
                        return {
                            joinUrl: null,
                            provider: 'Manual',
                            calendarSynced: synced,
                            icsFallbackAvailable: !synced,
                            reason: synced
                                ? 'Calendar event synced, but the returned meeting join link used an unsupported URL scheme and was withheld; paste a verified join link manually.'
                                : 'Microsoft Teams link returned an unsupported URL scheme; use manual link entry or .ics calendar download.',
                        };
                    }
                    return {
                        ...standalone,
                        joinUrl: safeJoinUrl,
                    };
                }
                return standalone;
            }
        }

        return {
            joinUrl: null,
            provider: 'Manual',
            calendarSynced: false,
            icsFallbackAvailable: true,
            deferredToPostCreate: true,
            reason: 'Provide a canonical MeetingID (MJ_BizApps_Tasks: Meetings) to provision a synced Microsoft Teams link via MeetingCalendarSyncService, or use manual link entry / .ics calendar download.',
        };
    }
}

/**
 * Process-scoped registry (`BaseSingleton`) for server-side Microsoft Teams meeting provisioning.
 *
 * Maintains two tiers with strict override precedence:
 * 1. Explicit host/test override registered via `RegisterCollaborationCalendarProvisioner(...)` (highest precedence).
 * 2. Canonical BizApps Tasks `MeetingCalendarSyncService` bridge installed on server startup via
 *    `RegisterCollaborationMeetingCalendarBridge(...)`.
 *
 * Without either registered, `ProvisionMeetingJoinLink` degrades cleanly to manual link entry + `.ics` fallback.
 */
export class CollaborationCalendarProvisionerRegistry extends BaseSingleton<CollaborationCalendarProvisionerRegistry> {
    private provisioner: CalendarTeamsMeetingProvisioner | null = null;
    private canonicalBridge: CalendarTeamsMeetingProvisioner | null = null;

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

    public RegisterCanonicalBridge(provisioner: CalendarTeamsMeetingProvisioner | null): void {
        this.canonicalBridge = provisioner;
    }

    public GetCanonicalBridge(): CalendarTeamsMeetingProvisioner | null {
        return this.canonicalBridge;
    }

    public ResetCanonicalBridge(): void {
        this.canonicalBridge = null;
    }

    /** Returns the explicit override provisioner when set, else the canonical Tasks bridge. */
    public ResolveEffectiveProvisioner(): CalendarTeamsMeetingProvisioner | null {
        return this.provisioner ?? this.canonicalBridge;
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

export function RegisterCollaborationMeetingCalendarBridge(
    bridge: CalendarTeamsMeetingProvisioner | TasksMeetingCalendarSyncDelegate | null,
): void {
    if (bridge === null) {
        CollaborationCalendarProvisionerRegistry.Instance.RegisterCanonicalBridge(null);
        return;
    }
    const resolved = isCalendarTeamsMeetingProvisioner(bridge)
        ? bridge
        : new TasksMeetingCalendarJoinLinkProvisioner(bridge);
    CollaborationCalendarProvisionerRegistry.Instance.RegisterCanonicalBridge(resolved);
}

export function GetCollaborationMeetingCalendarBridge(): CalendarTeamsMeetingProvisioner | null {
    return CollaborationCalendarProvisionerRegistry.Instance.GetCanonicalBridge();
}

export function ResetCollaborationMeetingCalendarBridge(): void {
    CollaborationCalendarProvisionerRegistry.Instance.ResetCanonicalBridge();
}

export function ResolveCollaborationCalendarProvisioner(): CalendarTeamsMeetingProvisioner | null {
    return CollaborationCalendarProvisionerRegistry.Instance.ResolveEffectiveProvisioner();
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
    /** Optional canonical `MJ_BizApps_Tasks: Meetings` ID to sync via `MeetingCalendarSyncService`. */
    MeetingID?: string | null;
    meetingId?: string | null;
    /** Optional expected calendar communication provider name for canonical sync (must match Tasks' configured default; custom provisioners may interpret independently). */
    CalendarProviderName?: string | null;
    /** Optional IANA or Windows time-zone identifier hint. */
    TimeZone?: string | null;
    MeetingTitle: string;
    StartsAtIso: string;
    EndsAtIso: string;
}

interface SimpleMeetingAuthorizationRow {
    ID: string;
    OrganizerPersonID: string | null;
    SeriesID: string | null;
    Status: string | null;
    Visibility?: string | null;
    VideoJoinURL: string | null;
}

interface SimpleMeetingLinkRow {
    ID: string;
    MeetingID: string | null;
    SeriesID: string | null;
    RecordID: string | null;
}

interface SimpleMeetingSpaceItemRow {
    ID: string;
    Band: mjBizAppsCollaborationSpaceItemEntity['Band'] | null;
    RecordID?: string | null;
}

interface SimplePersonRow {
    ID: string;
    LinkedUserID?: string | null;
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

export function sanitizeProvisionedJoinUrl(rawUrl: string | null | undefined): string | null {
    if (typeof rawUrl !== 'string') {
        return null;
    }
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return null;
    }
    try {
        const parsed = new URL(trimmed);
        if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password) {
            return trimmed;
        }
        return null;
    } catch {
        return null;
    }
}

/**
 * Encapsulates canonical `MJ_BizApps_Tasks: Meetings` authorization for
 * `Collaboration.ProvisionMeetingJoinLink` (Space link, affirmative Shared-band/Standard
 * visibility including recurring `Meeting Series` filings, and organizer/admin authority).
 */
class MeetingProvisioningAuthorizer {
    public static CallerAdministersCanonicalMeetings(actingUser: UserInfo): boolean {
        return (
            WellKnownUserSource.Instance.IsSystemUser(actingUser) ||
            actingUser.Type?.trim().toLowerCase() === 'owner'
        );
    }

    private static isPeopleOrSubtypeEntity(provider: IMetadataProvider, entityId: string): boolean {
        if (typeof provider.EntityByID !== 'function') {
            return false;
        }
        const entity = provider.EntityByID(entityId);
        if (!entity) {
            return false;
        }
        return entity.Name === PEOPLE_ENTITY || (entity.ParentChain ?? []).some((parent) => parent.Name === PEOPLE_ENTITY);
    }

    private static async isCallerMeetingOrganizer(
        provider: IMetadataProvider,
        actingUser: UserInfo,
        actingUserId: string,
        organizerPersonId: string | null | undefined,
        dialect: 'mssql' | 'postgresql',
    ): Promise<boolean> {
        const cleanOrganizerId = normalizeNoticeUuid(organizerPersonId);
        if (!cleanOrganizerId) {
            return false;
        }

        const linkedEntityId =
            typeof actingUser.LinkedEntityID === 'string' ? normalizeNoticeUuid(actingUser.LinkedEntityID) : null;
        const linkedRecordId =
            typeof actingUser.LinkedEntityRecordID === 'string'
                ? normalizeNoticeUuid(actingUser.LinkedEntityRecordID)
                : null;
        if (linkedEntityId && linkedRecordId && MeetingProvisioningAuthorizer.isPeopleOrSubtypeEntity(provider, linkedEntityId)) {
            return UUIDsEqual(linkedRecordId, cleanOrganizerId);
        }

        const rv = RunView.FromMetadataProvider(provider);
        const personRes = await rv.RunView<SimplePersonRow>(
            {
                EntityName: PEOPLE_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('LinkedUserID', actingUserId, dialect),
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: 1,
                CacheLocal: false,
            },
            actingUser,
        );
        if (!personRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to verify meeting organizer identity: ${personRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const callerPersonId = normalizeNoticeUuid(personRes.Results?.[0]?.ID);
        return callerPersonId !== null && UUIDsEqual(callerPersonId, cleanOrganizerId);
    }

    private static buildNormalizedRecordKeyInFilter(
        fieldName: string,
        normalizedUuid: string,
        dialect: 'mssql' | 'postgresql',
    ): string {
        const lower = normalizedUuid.toLowerCase();
        return `LOWER(${quoteAuditIdentifier(fieldName, dialect)}) IN ('${lower}', 'id|${lower}')`;
    }

    private static async resolveVerifiedSystemUser(provider: IMetadataProvider): Promise<UserInfo | null> {
        try {
            return (await WellKnownUserSource.Instance.GetSystemUser(provider)) ?? null;
        } catch {
            return null;
        }
    }

    public static async Verify(
        provider: IMetadataProvider,
        actingUser: UserInfo,
        actingUserId: string,
        meetingId: string,
        spaceId: string,
        canSeeTeamBand: boolean,
        dialect: 'mssql' | 'postgresql',
    ): Promise<void> {
        const rv = RunView.FromMetadataProvider(provider);
        const meetingRes = await rv.RunView<SimpleMeetingAuthorizationRow>(
            {
                EntityName: MEETINGS_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('ID', meetingId, dialect),
                Fields: ['ID', 'OrganizerPersonID', 'SeriesID', 'Status', 'Visibility', 'VideoJoinURL'],
                ResultType: 'simple',
                MaxRows: 1,
                CacheLocal: false,
            },
            actingUser,
        );
        if (!meetingRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load meeting ${meetingId} for join-link provisioning: ${meetingRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const meeting = meetingRes.Results?.[0];
        if (!meeting) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                `Caller does not have access to meeting ${meetingId}.`,
            );
        }

        if (meeting.Status === 'Cancelled' || meeting.Status === 'Completed') {
            throw new RemoteOperationError(
                'VALIDATION_ERROR',
                'Cannot provision a join link for a cancelled or completed meeting.',
            );
        }

        if (!canSeeTeamBand) {
            const normalizedVisibility =
                typeof meeting.Visibility === 'string' ? meeting.Visibility.trim().toLowerCase() : '';
            if (normalizedVisibility !== 'standard') {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Caller does not have Team-band access required for this private or non-standard meeting.',
                );
            }
        }

        const providerSpacesEntityId =
            typeof provider.EntityByName === 'function'
                ? normalizeNoticeUuid(provider.EntityByName(SPACES_ENTITY)?.ID)
                : null;
        const spaceEntityIds =
            providerSpacesEntityId && providerSpacesEntityId !== COLLABORATION_SPACES_ENTITY_ID
                ? [providerSpacesEntityId, COLLABORATION_SPACES_ENTITY_ID]
                : [providerSpacesEntityId ?? COLLABORATION_SPACES_ENTITY_ID];
        const entityFilter =
            spaceEntityIds.length === 1
                ? buildUuidEqualsFilter('EntityID', spaceEntityIds[0], dialect)
                : buildBatchedInFilter('EntityID', spaceEntityIds, dialect);
        const recordFilter = MeetingProvisioningAuthorizer.buildNormalizedRecordKeyInFilter('RecordID', spaceId, dialect);

        const linkQueries: Array<{
            EntityName: string;
            ExtraFilter: string;
            Fields: string[];
            ResultType: 'simple';
            MaxRows: number;
            CacheLocal: false;
        }> = [
            {
                EntityName: MEETING_LINKS_ENTITY,
                ExtraFilter: `${entityFilter} AND ${buildUuidEqualsFilter('MeetingID', meetingId, dialect)} AND ${recordFilter}`,
                Fields: ['ID', 'MeetingID', 'SeriesID', 'RecordID'],
                ResultType: 'simple',
                MaxRows: 1,
                CacheLocal: false,
            },
        ];
        const seriesId = normalizeNoticeUuid(meeting.SeriesID);
        if (seriesId) {
            linkQueries.push({
                EntityName: MEETING_LINKS_ENTITY,
                ExtraFilter: `${entityFilter} AND ${buildUuidEqualsFilter('SeriesID', seriesId, dialect)} AND ${recordFilter}`,
                Fields: ['ID', 'MeetingID', 'SeriesID', 'RecordID'],
                ResultType: 'simple',
                MaxRows: 1,
                CacheLocal: false,
            });
        }

        const linkResults = await rv.RunViews(linkQueries, actingUser);
        if (linkResults.length !== linkQueries.length) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Incomplete meeting link verification batch for space ${spaceId}.`,
            );
        }
        let linkedToSpace = false;
        for (const res of linkResults) {
            if (!res?.Success) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    `Failed to verify meeting link for space ${spaceId}: ${res?.ErrorMessage ?? 'unknown error'}`,
                );
            }
            const rows = (res.Results as SimpleMeetingLinkRow[] | undefined) ?? [];
            if (rows.some((row) => extractRecordUuid(row.RecordID) === spaceId)) {
                linkedToSpace = true;
            }
        }
        if (!linkedToSpace) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                `Meeting ${meetingId} is not linked to space ${spaceId}.`,
            );
        }

        // Enforce affirmative SpaceItem Shared-band isolation fail-closed even if the caller sees the meeting via Tasks organizer RLS.
        // Always resolve the elevated system identity (never fall back to the acting user, including Owner accounts).
        if (!canSeeTeamBand) {
            const elevatedBandReader = WellKnownUserSource.Instance.IsSystemUser(actingUser)
                ? actingUser
                : await MeetingProvisioningAuthorizer.resolveVerifiedSystemUser(provider);
            if (!elevatedBandReader) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Unable to verify space item band isolation without an elevated system context.',
                );
            }
            const meetingsEntityId =
                typeof provider.EntityByName === 'function'
                    ? normalizeNoticeUuid(provider.EntityByName(MEETINGS_ENTITY)?.ID)
                    : null;
            if (!meetingsEntityId) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Unable to verify Meetings entity metadata for space item band isolation.',
                );
            }
            const meetingRecordFilter = MeetingProvisioningAuthorizer.buildNormalizedRecordKeyInFilter(
                'RecordID',
                meetingId,
                dialect,
            );
            const spaceItemBandCap = 10;
            const spaceItemQueries: Array<{
                EntityName: string;
                ExtraFilter: string;
                Fields: string[];
                ResultType: 'simple';
                MaxRows: number;
                CacheLocal: false;
            }> = [
                {
                    EntityName: SPACE_ITEMS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('SpaceID', spaceId, dialect)} AND ${buildUuidEqualsFilter('EntityID', meetingsEntityId, dialect)} AND ${meetingRecordFilter}`,
                    Fields: ['ID', 'Band', 'RecordID'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded space items for one meeting in one space; fails closed when full page returned
                    MaxRows: spaceItemBandCap,
                    CacheLocal: false,
                },
            ];
            if (seriesId) {
                const seriesEntityId =
                    typeof provider.EntityByName === 'function'
                        ? normalizeNoticeUuid(provider.EntityByName(MEETING_SERIES_ENTITY)?.ID)
                        : null;
                // H-03: Fail closed when a meeting belongs to a series and Meeting Series entity metadata is unavailable.
                if (!seriesEntityId) {
                    throw new RemoteOperationError(
                        'FORBIDDEN',
                        'Unable to verify Meeting Series entity metadata for space item band isolation.',
                    );
                }
                const seriesRecordFilter = MeetingProvisioningAuthorizer.buildNormalizedRecordKeyInFilter(
                    'RecordID',
                    seriesId,
                    dialect,
                );
                spaceItemQueries.push({
                    EntityName: SPACE_ITEMS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('SpaceID', spaceId, dialect)} AND ${buildUuidEqualsFilter('EntityID', seriesEntityId, dialect)} AND ${seriesRecordFilter}`,
                    Fields: ['ID', 'Band', 'RecordID'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded space items for one meeting series in one space; fails closed when full page returned
                    MaxRows: spaceItemBandCap,
                    CacheLocal: false,
                });
            }
            const spaceItemResults =
                spaceItemQueries.length === 1
                    ? [await rv.RunView<SimpleMeetingSpaceItemRow>(spaceItemQueries[0], elevatedBandReader)]
                    : await rv.RunViews(spaceItemQueries, elevatedBandReader);
            // H-03: Reject incomplete batch responses before evaluating combined filings.
            if (spaceItemResults.length !== spaceItemQueries.length) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    `Incomplete space item band verification batch for meeting ${meetingId}.`,
                );
            }
            const filedItems: SimpleMeetingSpaceItemRow[] = [];
            for (const spaceItemRes of spaceItemResults) {
                if (!spaceItemRes?.Success) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        `Failed to verify space item band for meeting ${meetingId}: ${spaceItemRes?.ErrorMessage ?? 'unknown error'}`,
                    );
                }
                const batch = (spaceItemRes.Results as SimpleMeetingSpaceItemRow[] | undefined) ?? [];
                if (batch.length >= spaceItemBandCap) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        `Space item band verification exceeded bounded page size for meeting ${meetingId}.`,
                    );
                }
                filedItems.push(...batch);
            }
            if (filedItems.some((item) => item.Band !== 'Shared')) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Caller does not have Team-band access required for this meeting.',
                );
            }
            if (!filedItems.some((item) => item.Band === 'Shared')) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Shared-band access requires an explicit Shared Space Item filing for this meeting.',
                );
            }
        }

        // Meeting-level write authority is separate from Space reach (`Access Every Space`):
        // only the meeting's organizer or an Owner/System administrator may trigger calendar sync.
        if (!MeetingProvisioningAuthorizer.CallerAdministersCanonicalMeetings(actingUser)) {
            const isOrganizer = await MeetingProvisioningAuthorizer.isCallerMeetingOrganizer(
                provider,
                actingUser,
                actingUserId,
                meeting.OrganizerPersonID,
                dialect,
            );
            if (!isOrganizer) {
                throw new RemoteOperationError(
                    'FORBIDDEN',
                    'Only the meeting organizer or an administrator may provision a calendar join link for this meeting.',
                );
            }
        }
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
        if (!access.hasReach) {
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
        if (!access.hasReach) {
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

    const rawMeetingId = input.MeetingID ?? input.meetingId ?? null;
    const meetingId = rawMeetingId ? normalizeNoticeUuid(rawMeetingId) : null;
    if (rawMeetingId && !meetingId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'MeetingID must be a valid UUID when provided.');
    }
    if (meetingId && !spaceId) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            'SpaceID is required when provisioning a join link for a canonical MeetingID.',
        );
    }

    const rawProviderName = input.CalendarProviderName;
    const calendarProviderName =
        typeof rawProviderName === 'string' && rawProviderName.trim().length > 0 ? rawProviderName.trim() : null;
    if (calendarProviderName && calendarProviderName.length > MAX_CALENDAR_PROVIDER_NAME_LENGTH) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            `CalendarProviderName must not exceed ${MAX_CALENDAR_PROVIDER_NAME_LENGTH} characters.`,
        );
    }

    const rawTimeZone = input.TimeZone;
    const timeZone = typeof rawTimeZone === 'string' && rawTimeZone.trim().length > 0 ? rawTimeZone.trim() : null;
    if (timeZone && timeZone.length > MAX_TIME_ZONE_LENGTH) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            `TimeZone must not exceed ${MAX_TIME_ZONE_LENGTH} characters.`,
        );
    }

    const dialect = detectAuditSqlDialect(provider);
    let resolvedPrivilegedUser: UserInfo | null = null;
    let canSeeTeamBandInSpace = false;
    if (spaceId) {
        resolvedPrivilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
        const access = await resolveCollaborationSpaceAccess(
            provider,
            resolvedPrivilegedUser,
            actingUser,
            spaceId,
            dialect,
            {
                throwIfNotFound: true,
            },
        );
        if (!access.hasReach) {
            throw new RemoteOperationError('FORBIDDEN', `Caller does not have active reach to space ${spaceId}.`);
        }
        if (access.isReadOnlyStatus || !(access.canContribute || access.isOwner || access.isAdmin)) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                'Caller cannot provision meeting links in a read-only or non-contributable space.',
            );
        }
        canSeeTeamBandInSpace = access.canSeeTeamBand || access.isOwner || access.isAdmin;
    }

    if (meetingId && spaceId) {
        await MeetingProvisioningAuthorizer.Verify(
            provider,
            actingUser,
            auth.userId,
            meetingId,
            spaceId,
            canSeeTeamBandInSpace,
            dialect,
        );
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
    const isCredentialPrivileged = meetingId
        ? MeetingProvisioningAuthorizer.CallerAdministersCanonicalMeetings(actingUser)
        : actingUser.Type?.trim() === 'Owner' ||
          CollaborationEngineBase.Instance.UserMayAccessEverySpace(actingUser, provider);

    if (!canReadCredentials && !isCredentialPrivileged) {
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
        const credPageCap = 100;
        const credRes = await rv.RunView<SimpleCredentialRow>(
            {
                EntityName: CREDENTIALS_ENTITY,
                Fields: ['ID', 'Name', 'Category', 'IsActive'],
                ResultType: 'simple',
                // row-cap-ok: bounded active credential metadata lookup; refuses automatic binding when full page is returned
                MaxRows: credPageCap,
                CacheLocal: false,
            },
            actingUser,
        );
        if (!credRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load OAuth credential metadata: ${credRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const rows = credRes.Results ?? [];
        const isIncompleteCredentialSet =
            rows.length >= credPageCap ||
            (typeof credRes.TotalRowCount === 'number' && credRes.TotalRowCount > rows.length);
        if (isIncompleteCredentialSet) {
            LogError(
                `ProvisionMeetingJoinLink: credential catalog returned ${rows.length} rows (total=${String(credRes.TotalRowCount)}); refusing automatic credential binding from an incomplete set.`,
            );
            oauthCredentialId = null;
        } else {
            const matches = rows.filter(
                (c) =>
                    c.IsActive !== false &&
                    (matchesMicrosoft365Label(c.Name) || matchesMicrosoft365Label(c.Category)),
            );
            if (matches.length === 1 && matches[0]?.ID) {
                oauthCredentialId = NormalizeUUID(matches[0].ID);
            } else if (matches.length > 1) {
                LogError(
                    `ProvisionMeetingJoinLink: found ${matches.length} active Microsoft 365 credentials; refusing ambiguous automatic credential binding.`,
                );
                oauthCredentialId = null;
            }
        }
    }

    const revalidateAuthorization =
        meetingId && spaceId
            ? async (): Promise<void> => {
                  try {
                      const recheckPrivileged =
                          resolvedPrivilegedUser ?? (await resolvePrivilegedContextUser(provider, actingUser));
                      const recheckAccess = await resolveCollaborationSpaceAccess(
                          provider,
                          recheckPrivileged,
                          actingUser,
                          spaceId,
                          dialect,
                          {
                              throwIfNotFound: true,
                          },
                      );
                      if (!recheckAccess.hasReach) {
                          throw new RemoteOperationError(
                              'FORBIDDEN',
                              `Caller does not have active reach to space ${spaceId}.`,
                          );
                      }
                      if (
                          recheckAccess.isReadOnlyStatus ||
                          !(recheckAccess.canContribute || recheckAccess.isOwner || recheckAccess.isAdmin)
                      ) {
                          throw new RemoteOperationError(
                              'FORBIDDEN',
                              'Caller cannot provision meeting links in a read-only or non-contributable space.',
                          );
                      }
                      const recheckTeamBand =
                          recheckAccess.canSeeTeamBand || recheckAccess.isOwner || recheckAccess.isAdmin;
                      await MeetingProvisioningAuthorizer.Verify(
                          provider,
                          actingUser,
                          auth.userId,
                          meetingId,
                          spaceId,
                          recheckTeamBand,
                          dialect,
                      );
                  } catch (error) {
                      if (error instanceof RemoteOperationError) {
                          throw new QueuedAuthorizationRevalidationError(error);
                      }
                      throw error;
                  }
              }
            : undefined;

    // Precedence: explicit host/test provisioner override first, then canonical BizApps Tasks bridge.
    const provisioner = ResolveCollaborationCalendarProvisioner();
    if (provisioner) {
        try {
            const hookResult = await provisioner.ProvisionTeamsMeeting({
                User: actingUser,
                Provider: provider,
                SpaceID: spaceId ? NormalizeUUID(spaceId) : null,
                MeetingID: meetingId ? NormalizeUUID(meetingId) : null,
                CalendarProviderName: calendarProviderName,
                TimeZone: timeZone,
                MeetingTitle: title,
                StartsAtIso: startsAt.toISOString(),
                EndsAtIso: endsAt.toISOString(),
                AccountEmail: connection.Preferences.accountEmail,
                OAuthCredentialID: oauthCredentialId,
                RevalidateAuthorization: revalidateAuthorization,
            });
            if (hookResult.joinUrl != null) {
                const safeJoinUrl = sanitizeProvisionedJoinUrl(hookResult.joinUrl);
                if (!safeJoinUrl) {
                    const preserveNoFallback = hookResult.icsFallbackAvailable === false;
                    const preservedSynced = preserveNoFallback && hookResult.calendarSynced === true;
                    LogError(
                        `ProvisionMeetingJoinLink provisioner '${provisioner.Name}' returned an invalid or unsafe joinUrl scheme; withholding URL.`,
                    );
                    return {
                        joinUrl: null,
                        provider: 'Manual',
                        calendarSynced: preservedSynced,
                        icsFallbackAvailable: !preserveNoFallback,
                        reason: preservedSynced
                            ? 'Calendar event synced, but the returned meeting join link used an unsupported URL scheme and was withheld; paste a verified join link manually.'
                            : 'Microsoft Teams link returned an unsupported URL scheme; use manual link entry or .ics calendar download.',
                    };
                }
                return {
                    ...hookResult,
                    joinUrl: safeJoinUrl,
                };
            }
            return hookResult;
        } catch (err) {
            if (err instanceof QueuedAuthorizationRevalidationError) {
                throw err.causeError;
            }
            LogError(
                `ProvisionMeetingJoinLink provisioner '${provisioner.Name}' failed: ${err instanceof Error ? err.message : String(err)}`,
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
