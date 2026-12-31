/**
 * Canonical BizApps Tasks `MeetingCalendarSyncService` bridge for Collaboration's
 * `Collaboration.ProvisionMeetingJoinLink` remote operation.
 *
 * Delegates actual calendar event sync and online-meeting join-link creation
 * (Microsoft Teams via Microsoft Graph, etc.) to `@mj-biz-apps/tasks-entities-server`'s
 * `MeetingCalendarSyncService` rather than duplicating OAuth / Teams URL provisioning
 * inside Collaboration.
 *
 * Note on scope: `CollaborationPartialCalendarSyncGuard` is a bounded, process-local
 * in-memory registry keyed by exact `IMetadataProvider.InstanceConnectionString` (surviving
 * separate per-request GraphQL providers within a server process while isolating distinct
 * connections). Cross-process / post-restart durability depends on durable idempotency in
 * upstream `CalendarEventLinks` and external calendar providers.
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import {
    CalendarEventLinks,
    type CalendarCredentialSource,
    type CreateLinkedEventParams,
    type LinkedEventResult,
    type UpdateLinkedEventParams,
} from '@memberjunction/communication-engine';
import {
    BaseCommunicationProvider,
    type CalendarEvent,
    type CalendarEventResult,
    type CalendarTarget,
    type CreateEventParams,
    type ProviderCredentialsBase,
    type UpdateEventParams,
} from '@memberjunction/communication-types';
import {
    CompositeKey,
    type IMetadataProvider,
    LogError,
    RunView,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import type { MJAuditLogEntity, MJCredentialEntity } from '@memberjunction/core-entities';
import {
    CredentialExpiredError,
    CredentialNotFoundError,
    CredentialOwnerMismatchError,
    CredentialValuesUnreadableError,
    EvaluateExpiration,
} from '@memberjunction/credentials';
import { BaseSingleton, IsValueEncrypted, MJGlobal, UUIDsEqual } from '@memberjunction/global';
import {
    buildStringEqualsFilter,
    buildUuidEqualsFilter,
    detectAuditSqlDialect,
    GetCollaborationMeetingCalendarBridge,
    LoadCollaborationCalendarOperations,
    MEETINGS_ENTITY,
    quoteAuditIdentifier,
    RegisterCollaborationMeetingCalendarBridge,
    sanitizeProvisionedJoinUrl,
    TasksMeetingCalendarJoinLinkProvisioner,
    type TasksMeetingCalendarSyncDelegate,
    type TasksMeetingCalendarSyncOutcome,
    type TasksMeetingCalendarSyncRequest,
} from '@mj-biz-apps/collaboration-engine-base';
import { ResolvePersonIDForUser, ResolveUserIDForPerson } from '@mj-biz-apps/common-entities';
import type { mjBizAppsTasksMeetingEntity } from '@mj-biz-apps/tasks-entities';
import {
    MeetingCalendarSyncService,
    type MeetingCalendarSyncOptions,
} from '@mj-biz-apps/tasks-entities-server';

const CALENDAR_EVENT_LINKS_ENTITY = 'MJ: Calendar Event Links';
const APPLICATION_SETTINGS_ENTITY = 'MJ: Application Settings';
const COMMUNICATION_PROVIDERS_ENTITY = 'MJ: Communication Providers';
const CREDENTIALS_ENTITY = 'MJ: Credentials';
const AUDIT_LOGS_ENTITY = 'MJ: Audit Logs';
const USERS_ENTITY = 'MJ: Users';
const PEOPLE_ENTITY = 'MJ_BizApps_Common: People';
const TASKS_APPLICATION_NAME = 'Tasks';
const TASKS_DEFAULT_CALENDAR_PROVIDER_SETTING = 'DefaultCalendarProviderName';
const TASKS_SHARED_CALENDAR_MAILBOX_SETTING = 'SharedCalendarMailbox';
const CREDENTIAL_ACCESS_AUDIT_LOG_TYPE_ID = '9375C9F9-1A58-44D6-9B09-8C6AF0714383';
const PARTIAL_SYNC_GUARD_INSTALLED = Symbol.for('mj.bizapps.collaboration.meetingCalendarPartialSyncGuard');
const CALENDAR_LINKS_GUARD_INSTALLED = Symbol.for('mj.bizapps.collaboration.calendarEventLinksProviderGuard');
const WILD_KEY = '*';

const MAX_GUARD_SCOPES = 64;
const MAX_GUARD_ENTRIES_PER_SCOPE = 500;
const GUARD_ENTRY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Exact canonical Microsoft calendar communication provider names eligible for M365 OAuth
 * credentials. Matched with trimmed case-insensitive equality (no internal whitespace
 * normalization) to match `CommunicationEngine`'s exact provider lookup semantics.
 */
const CANONICAL_MICROSOFT_CALENDAR_PROVIDER_NAMES = new Set<string>([
    'microsoft graph',
    'microsoft 365',
    'microsoft 365 outlook',
    'outlook',
    'office 365',
    'ms graph',
]);

/** Thrown internally when link state cannot be determined safely. */
class IndeterminateCalendarLinkError extends Error {
    public constructor(
        message: string,
        public readonly systemUserMissing: boolean,
    ) {
        super(message);
        this.name = 'IndeterminateCalendarLinkError';
    }
}

/** Thrown internally when no link exists but a prior creation mutated externally. */
class DuplicateCalendarEventBlockedError extends Error {
    public constructor(public readonly partialRecord: UnresolvedPartialCalendarSyncRecord) {
        super(partialRecord.ErrorMessage);
        this.name = 'DuplicateCalendarEventBlockedError';
    }
}

/** Thrown internally when organizer mailbox lookup fails (must not redirect to shared mailbox). */
class OrganizerTargetLookupError extends Error {
    public constructor(message: string) {
        super(message);
        this.name = 'OrganizerTargetLookupError';
    }
}

/** Structural subset of `@memberjunction/communication-engine`'s `LinkedEventResult`. */
export interface MeetingCalendarLinkedEventResultLike {
    Success: boolean;
    ErrorMessage?: string;
    Link?: { ID?: string | null } | null;
    Event?: {
        ExternalEventID?: string | null;
        OnlineMeetingUrl?: string | null;
    } | null;
}

/** Structural subset of `@mj-biz-apps/tasks-entities-server`'s `MeetingCalendarSyncService`. */
export interface MeetingCalendarSyncServiceLike {
    syncMeeting(
        meetingId: string,
        contextUser: UserInfo,
        options?: MeetingCalendarSyncOptions,
    ): Promise<MeetingCalendarLinkedEventResultLike | null>;
}

export type MeetingCalendarSyncServiceFactory = (
    provider: IMetadataProvider,
) => MeetingCalendarSyncServiceLike;

export type MeetingCalendarSyncEnqueueFn = <T>(
    meetingId: string,
    task: () => Promise<T>,
) => Promise<T>;

export type MeetingCalendarDefaultProviderResolver = (
    provider: IMetadataProvider,
    user: UserInfo,
) => Promise<string | null>;

export interface BizAppsTasksMeetingCalendarSyncDelegateOptions {
    /** Factory creating a `MeetingCalendarSyncService` for the active metadata provider. */
    serviceFactory?: MeetingCalendarSyncServiceFactory;
    /** Per-meeting serialization queue (defaults to `MeetingCalendarSyncService.enqueueSync`). */
    enqueueSync?: MeetingCalendarSyncEnqueueFn;
    /**
     * Resolver returning the host's configured default calendar provider name
     * (defaults to {@link resolveTasksDefaultCalendarProviderName}).
     */
    resolveDefaultProviderName?: MeetingCalendarDefaultProviderResolver;
}

interface SimpleMeetingSyncSnapshotRow {
    ID: string;
    OrganizerPersonID: string | null;
    Status: mjBizAppsTasksMeetingEntity['Status'] | null;
    VideoJoinURL: string | null;
}

interface SimpleMeetingJoinUrlRow {
    ID: string;
    VideoJoinURL: string | null;
}

interface SimpleCalendarLinkRow {
    ID: string;
}

interface SimpleApplicationSettingRow {
    ID: string;
    ApplicationID?: string | null;
    Value: string | null;
}

interface SimpleCommunicationProviderRow {
    ID: string;
    Name: string;
}

interface SimplePersonEmailRow {
    ID: string;
    Email: string | null;
}

interface SimpleUserEmailRow {
    ID: string;
    Email: string | null;
}

interface ParsedCredentialValues extends ProviderCredentialsBase {
    ownerUserId?: string;
    [key: string]: string | number | boolean | null | undefined;
}

interface UnresolvedPartialCalendarSyncRecord {
    ErrorMessage: string;
    OnlineMeetingUrl: string | null;
    ProviderName: string | null;
    AccountIdentifier: string | null;
    /** True when `MJ: Calendar Event Links` persistence itself failed. */
    LinkSaveFailed: boolean;
    /** Exact sanitized join URL returned by the external event that failed to persist onto `Meeting.VideoJoinURL`. */
    UnpersistedJoinUrl: string | null;
    DetectedAtIso: string;
    RecordedAtMs: number;
}

interface FailedCalendarUpdateRecord {
    ErrorMessage: string;
    ProviderName: string | null;
    AccountIdentifier: string | null;
    DetectedAtIso: string;
    RecordedAtMs: number;
}

type ActiveCalendarLinkLookup =
    | { status: 'active' }
    | { status: 'absent' }
    | { status: 'indeterminate'; reason: string; systemUserMissing: boolean; ambiguous: boolean };

type MeetingSnapshotLookup =
    | { status: 'found'; row: SimpleMeetingSyncSnapshotRow }
    | { status: 'not_found' }
    | { status: 'error'; reason: string };

type OrganizerTargetLookup =
    | { status: 'resolved'; target: CalendarTarget }
    | { status: 'missing' }
    | { status: 'error'; reason: string };

type ApplicationSettingLookup =
    | { status: 'found'; value: string }
    | { status: 'missing' }
    | { status: 'error'; reason: string };

type CommunicationProviderLookup =
    | { status: 'found'; row: SimpleCommunicationProviderRow }
    | { status: 'not_found' }
    | { status: 'error'; reason: string };

interface StructuredPartialSyncMetadata {
    partialMutation: boolean;
    linkSaveFailed: boolean;
    onlineMeetingUrl: string | null;
    unpersistedJoinUrl: string | null;
    withheldUnsafeJoinUrl: boolean;
    errorMessage: string;
}

interface CalendarLinkGuardContext {
    provider: IMetadataProvider;
    actingUser: UserInfo;
    meetingId: string;
    providerName: string | null;
    accountIdentifier: string | null;
    operation: 'sync' | 'cancel';
    externalCreated: boolean;
    createdEvent: CalendarEvent | null;
    externalUpdated: boolean;
    updatedEvent: CalendarEvent | null;
    linkSaveSucceeded: boolean;
    withheldUnsafeJoinUrl: boolean;
    cancelledViaDelegatedCancel: boolean;
}

interface PreparedCalendarProvider {
    Provider: BaseCommunicationProvider;
    ProviderID: string;
    Credentials: ProviderCredentialsBase | undefined;
}

const calendarLinkGuardStorage = new AsyncLocalStorage<CalendarLinkGuardContext>();
const structuredOutcomeByResult = new WeakMap<object, StructuredPartialSyncMetadata>();

/**
 * Bounded, process-local registry tracking meetings whose external calendar event was created
 * or updated while local `MJ: Calendar Event Links` or `Meeting.VideoJoinURL` persistence failed,
 * as well as failed updates on already-linked meetings.
 *
 * - Scoped by exact (case-preserving) `IMetadataProvider.InstanceConnectionString` when available
 *   so protection survives separate per-request GraphQL provider instances against the same
 *   database connection while keeping case-distinct PostgreSQL database/user names isolated.
 * - Falls back to `WeakMap` object-identity scoping only for anonymous providers without a
 *   connection string (such as isolated unit-test mocks).
 * - Scopes entries by `(meetingId, providerName, accountIdentifier)`, merges partial records so
 *   failed eventless updates never erase an unresolved `UnpersistedJoinUrl`, and enforces bounded
 *   capacity + 24-hour TTL eviction.
 */
export class CollaborationPartialCalendarSyncGuard extends BaseSingleton<CollaborationPartialCalendarSyncGuard> {
    private unresolvedByConnectionKey = new Map<string, Map<string, UnresolvedPartialCalendarSyncRecord>>();
    private failedUpdatesByConnectionKey = new Map<string, Map<string, FailedCalendarUpdateRecord>>();
    private unresolvedByProvider = new WeakMap<IMetadataProvider, Map<string, UnresolvedPartialCalendarSyncRecord>>();
    private failedUpdatesByProvider = new WeakMap<IMetadataProvider, Map<string, FailedCalendarUpdateRecord>>();

    protected constructor() {
        super();
    }

    public static get Instance(): CollaborationPartialCalendarSyncGuard {
        return super.getInstance<CollaborationPartialCalendarSyncGuard>();
    }

    /** Exact case-preserving connection identity (never lowercased so PostgreSQL case-sensitive DB/user names never collide). */
    public static ResolveProviderScopeKey(provider: IMetadataProvider): string | null {
        const conn = provider.InstanceConnectionString;
        if (typeof conn === 'string' && conn.trim().length > 0) {
            return conn.trim();
        }
        return null;
    }

    private static normalizeSegment(value: string | null | undefined): string {
        if (typeof value !== 'string') {
            return WILD_KEY;
        }
        const trimmed = value.trim().toLowerCase();
        return trimmed.length > 0 ? trimmed : WILD_KEY;
    }

    private static buildEntryKey(
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): string {
        return `${meetingId.trim().toLowerCase()}|${CollaborationPartialCalendarSyncGuard.normalizeSegment(providerName)}|${CollaborationPartialCalendarSyncGuard.normalizeSegment(accountIdentifier)}`;
    }

    private static pruneExpired<T extends { RecordedAtMs: number }>(map: Map<string, T>): void {
        const now = Date.now();
        for (const [key, entry] of map.entries()) {
            if (now - entry.RecordedAtMs > GUARD_ENTRY_TTL_MS) {
                map.delete(key);
            }
        }
        while (map.size > MAX_GUARD_ENTRIES_PER_SCOPE) {
            const oldestKey = map.keys().next().value;
            if (oldestKey === undefined) break;
            map.delete(oldestKey);
        }
    }

    private static pruneScopes<T>(scopes: Map<string, Map<string, T>>): void {
        while (scopes.size > MAX_GUARD_SCOPES) {
            const oldestScope = scopes.keys().next().value;
            if (oldestScope === undefined) break;
            scopes.delete(oldestScope);
        }
    }

    private partialMapForScope(
        provider: IMetadataProvider,
        createIfMissing: boolean,
    ): Map<string, UnresolvedPartialCalendarSyncRecord> | undefined {
        const scopeKey = CollaborationPartialCalendarSyncGuard.ResolveProviderScopeKey(provider);
        if (scopeKey !== null) {
            let entries = this.unresolvedByConnectionKey.get(scopeKey);
            if (entries) {
                // M-07: Refresh connection recency on access (true LRU).
                this.unresolvedByConnectionKey.delete(scopeKey);
                this.unresolvedByConnectionKey.set(scopeKey, entries);
            } else if (createIfMissing) {
                entries = new Map<string, UnresolvedPartialCalendarSyncRecord>();
                this.unresolvedByConnectionKey.set(scopeKey, entries);
                CollaborationPartialCalendarSyncGuard.pruneScopes(this.unresolvedByConnectionKey);
            }
            if (entries) {
                CollaborationPartialCalendarSyncGuard.pruneExpired(entries);
            }
            return entries;
        }
        let entries = this.unresolvedByProvider.get(provider);
        if (!entries && createIfMissing) {
            entries = new Map<string, UnresolvedPartialCalendarSyncRecord>();
            this.unresolvedByProvider.set(provider, entries);
        }
        if (entries) {
            CollaborationPartialCalendarSyncGuard.pruneExpired(entries);
        }
        return entries;
    }

    private failedUpdateMapForScope(
        provider: IMetadataProvider,
        createIfMissing: boolean,
    ): Map<string, FailedCalendarUpdateRecord> | undefined {
        const scopeKey = CollaborationPartialCalendarSyncGuard.ResolveProviderScopeKey(provider);
        if (scopeKey !== null) {
            let entries = this.failedUpdatesByConnectionKey.get(scopeKey);
            if (entries) {
                // M-07: Refresh connection recency on access (true LRU).
                this.failedUpdatesByConnectionKey.delete(scopeKey);
                this.failedUpdatesByConnectionKey.set(scopeKey, entries);
            } else if (createIfMissing) {
                entries = new Map<string, FailedCalendarUpdateRecord>();
                this.failedUpdatesByConnectionKey.set(scopeKey, entries);
                CollaborationPartialCalendarSyncGuard.pruneScopes(this.failedUpdatesByConnectionKey);
            }
            if (entries) {
                CollaborationPartialCalendarSyncGuard.pruneExpired(entries);
            }
            return entries;
        }
        let entries = this.failedUpdatesByProvider.get(provider);
        if (!entries && createIfMissing) {
            entries = new Map<string, FailedCalendarUpdateRecord>();
            this.failedUpdatesByProvider.set(provider, entries);
        }
        if (entries) {
            CollaborationPartialCalendarSyncGuard.pruneExpired(entries);
        }
        return entries;
    }

    private static touchEntry<T>(entries: Map<string, T>, key: string, entry: T): T {
        // M-07: Refresh entry recency for true LRU eviction while keeping RecordedAtMs unchanged for independent TTL.
        entries.delete(key);
        entries.set(key, entry);
        return entry;
    }

    private findMatchingRecord<T extends { ProviderName: string | null; AccountIdentifier: string | null }>(
        entries: Map<string, T> | undefined,
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): T | null {
        if (!entries || entries.size === 0) {
            return null;
        }
        const mKey = meetingId.trim().toLowerCase();
        const pKey = CollaborationPartialCalendarSyncGuard.normalizeSegment(providerName);
        const aKey = CollaborationPartialCalendarSyncGuard.normalizeSegment(accountIdentifier);

        // 1. Exact (meeting, provider, account) match
        const exactKey = `${mKey}|${pKey}|${aKey}`;
        const exact = entries.get(exactKey);
        if (exact) return CollaborationPartialCalendarSyncGuard.touchEntry(entries, exactKey, exact);

        // 2. Wildcard account match for exact provider (or wildcard provider)
        if (aKey !== WILD_KEY) {
            const wildAccountKey = `${mKey}|${pKey}|${WILD_KEY}`;
            const wildAccount = entries.get(wildAccountKey);
            if (wildAccount) return CollaborationPartialCalendarSyncGuard.touchEntry(entries, wildAccountKey, wildAccount);
        }
        if (pKey !== WILD_KEY) {
            const wildProviderKey = `${mKey}|${WILD_KEY}|${aKey}`;
            const wildProvider = entries.get(wildProviderKey);
            if (wildProvider) return CollaborationPartialCalendarSyncGuard.touchEntry(entries, wildProviderKey, wildProvider);
            const wildBothKey = `${mKey}|${WILD_KEY}|${WILD_KEY}`;
            const wildBoth = entries.get(wildBothKey);
            if (wildBoth) return CollaborationPartialCalendarSyncGuard.touchEntry(entries, wildBothKey, wildBoth);
        }

        // 3. When caller omits provider or account, match first entry scoped to that meeting (+ provider if given)
        if (pKey === WILD_KEY || aKey === WILD_KEY) {
            for (const [key, entry] of entries.entries()) {
                const [em, ep, ea] = key.split('|');
                if (em !== mKey) continue;
                if (pKey !== WILD_KEY && ep !== pKey && ep !== WILD_KEY) continue;
                if (aKey !== WILD_KEY && ea !== aKey && ea !== WILD_KEY) continue;
                return CollaborationPartialCalendarSyncGuard.touchEntry(entries, key, entry);
            }
        }
        return null;
    }

    public Record(
        provider: IMetadataProvider,
        meetingId: string,
        record: {
            ErrorMessage: string;
            OnlineMeetingUrl: string | null;
            DetectedAtIso: string;
            ProviderName?: string | null;
            AccountIdentifier?: string | null;
            LinkSaveFailed?: boolean;
            UnpersistedJoinUrl?: string | null;
        },
    ): void {
        const entries = this.partialMapForScope(provider, true);
        if (entries) {
            const key = CollaborationPartialCalendarSyncGuard.buildEntryKey(
                meetingId,
                record.ProviderName,
                record.AccountIdentifier,
            );
            const existing =
                entries.get(key) ??
                this.findMatchingRecord(entries, meetingId, record.ProviderName, record.AccountIdentifier);
            // M-02: Merge with any prior partial record so failed eventless updates NEVER erase UnpersistedJoinUrl.
            const mergedUnpersistedUrl =
                record.UnpersistedJoinUrl !== undefined && record.UnpersistedJoinUrl !== null
                    ? record.UnpersistedJoinUrl
                    : (existing?.UnpersistedJoinUrl ?? null);
            const mergedOnlineUrl = record.OnlineMeetingUrl ?? existing?.OnlineMeetingUrl ?? mergedUnpersistedUrl;
            const mergedLinkSaveFailed = (record.LinkSaveFailed ?? false) || (existing?.LinkSaveFailed ?? false);
            entries.delete(key);
            entries.set(key, {
                ErrorMessage: record.ErrorMessage,
                OnlineMeetingUrl: mergedOnlineUrl,
                ProviderName: record.ProviderName?.trim() || existing?.ProviderName || null,
                AccountIdentifier: record.AccountIdentifier?.trim() || existing?.AccountIdentifier || null,
                LinkSaveFailed: mergedLinkSaveFailed,
                UnpersistedJoinUrl: mergedUnpersistedUrl,
                DetectedAtIso: record.DetectedAtIso,
                RecordedAtMs: Date.now(),
            });
            CollaborationPartialCalendarSyncGuard.pruneExpired(entries);
        }
        this.ClearFailedUpdate(provider, meetingId, record.ProviderName, record.AccountIdentifier);
    }

    public Get(
        provider: IMetadataProvider,
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): UnresolvedPartialCalendarSyncRecord | null {
        const entries = this.partialMapForScope(provider, false);
        return this.findMatchingRecord(entries, meetingId, providerName, accountIdentifier);
    }

    public RecordFailedUpdate(
        provider: IMetadataProvider,
        meetingId: string,
        errorMessage: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): void {
        const entries = this.failedUpdateMapForScope(provider, true);
        if (!entries) return;
        const key = CollaborationPartialCalendarSyncGuard.buildEntryKey(meetingId, providerName, accountIdentifier);
        entries.delete(key);
        entries.set(key, {
            ErrorMessage: errorMessage,
            ProviderName: providerName?.trim() || null,
            AccountIdentifier: accountIdentifier?.trim() || null,
            DetectedAtIso: new Date().toISOString(),
            RecordedAtMs: Date.now(),
        });
        CollaborationPartialCalendarSyncGuard.pruneExpired(entries);
    }

    public GetFailedUpdate(
        provider: IMetadataProvider,
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): FailedCalendarUpdateRecord | null {
        const entries = this.failedUpdateMapForScope(provider, false);
        return this.findMatchingRecord(entries, meetingId, providerName, accountIdentifier);
    }

    public ClearFailedUpdate(
        provider: IMetadataProvider,
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): void {
        const entries = this.failedUpdateMapForScope(provider, false);
        if (!entries) return;
        this.deleteMatchingEntries(entries, meetingId, providerName, accountIdentifier);
    }

    private deleteMatchingEntries<T>(
        entries: Map<string, T>,
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): void {
        const mKey = meetingId.trim().toLowerCase();
        const pKey = CollaborationPartialCalendarSyncGuard.normalizeSegment(providerName);
        const aKey = CollaborationPartialCalendarSyncGuard.normalizeSegment(accountIdentifier);
        for (const key of Array.from(entries.keys())) {
            const [em, ep, ea] = key.split('|');
            if (em !== mKey) continue;
            if (pKey !== WILD_KEY && ep !== pKey && ep !== WILD_KEY) continue;
            if (aKey !== WILD_KEY && ea !== aKey && ea !== WILD_KEY) continue;
            entries.delete(key);
        }
    }

    /** Clears ONLY the exact (meetingId, providerName, accountIdentifier) scope without touching other accounts or providers. */
    public ClearExact(
        provider: IMetadataProvider,
        meetingId: string,
        providerName: string,
        accountIdentifier: string,
    ): void {
        const key = CollaborationPartialCalendarSyncGuard.buildEntryKey(meetingId, providerName, accountIdentifier);
        this.partialMapForScope(provider, false)?.delete(key);
        this.failedUpdateMapForScope(provider, false)?.delete(key);
    }

    public Clear(
        provider: IMetadataProvider,
        meetingId: string,
        providerName?: string | null,
        accountIdentifier?: string | null,
    ): void {
        const partials = this.partialMapForScope(provider, false);
        if (partials) {
            this.deleteMatchingEntries(partials, meetingId, providerName, accountIdentifier);
        }
        const failures = this.failedUpdateMapForScope(provider, false);
        if (failures) {
            this.deleteMatchingEntries(failures, meetingId, providerName, accountIdentifier);
        }
    }

    public ClearAll(): void {
        this.unresolvedByConnectionKey.clear();
        this.failedUpdatesByConnectionKey.clear();
        this.unresolvedByProvider = new WeakMap<IMetadataProvider, Map<string, UnresolvedPartialCalendarSyncRecord>>();
        this.failedUpdatesByProvider = new WeakMap<IMetadataProvider, Map<string, FailedCalendarUpdateRecord>>();
    }
}

export function ClearUnresolvedPartialCalendarSync(
    provider: IMetadataProvider,
    meetingId: string,
    providerName?: string | null,
    accountIdentifier?: string | null,
): void {
    CollaborationPartialCalendarSyncGuard.Instance.Clear(provider, meetingId, providerName, accountIdentifier);
}

export function ResetUnresolvedPartialCalendarSyncs(): void {
    CollaborationPartialCalendarSyncGuard.Instance.ClearAll();
}

/**
 * Provider-bound metadata, setting, organizer-mailbox, link, and credential resolver
 * for Tasks calendar sync operations. Every query executes directly against the active
 * `IMetadataProvider` with `CacheLocal: false` and never reads cross-connection engine
 * singletons (`ApplicationSettingEngine`, `CommunicationEngine`, `CredentialEngine`).
 */
export class TasksCalendarProviderResolver {
    public static IsCanonicalMicrosoftProviderName(providerName: string | null | undefined): boolean {
        if (typeof providerName !== 'string') {
            return false;
        }
        return CANONICAL_MICROSOFT_CALENDAR_PROVIDER_NAMES.has(providerName.trim().toLowerCase());
    }

    /**
     * Resolves a BizApps Tasks application setting directly through the active `IMetadataProvider`.
     * - Fails closed (`missing`) when `Tasks` application metadata is absent on `provider.Applications`
     *   (matching `TasksSettings.raw()` behavior).
     * - When a `Tasks` application-specific row exists, its value takes strict precedence — including
     *   blank/null (which explicitly disables sync), never falling through to global settings.
     * - Only when the `Tasks` application-specific row is absent does it inspect the global
     *   (`ApplicationID IS NULL`) row on the same provider.
     */
    public static async ResolveTasksApplicationSetting(
        provider: IMetadataProvider,
        settingName: string,
        user: UserInfo,
    ): Promise<ApplicationSettingLookup> {
        const tasksAppId = provider.Applications?.find((app) => app.Name === TASKS_APPLICATION_NAME)?.ID ?? null;
        if (!tasksAppId) {
            return { status: 'missing' };
        }
        try {
            const dialect = detectAuditSqlDialect(provider);
            const rv = RunView.FromMetadataProvider(provider);
            const nameFilter = buildStringEqualsFilter('Name', settingName, dialect);
            const queries: Array<{
                EntityName: string;
                ExtraFilter: string;
                Fields: string[];
                ResultType: 'simple';
                MaxRows: number;
                CacheLocal: false;
            }> = [
                {
                    EntityName: APPLICATION_SETTINGS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('ApplicationID', tasksAppId, dialect)} AND ${nameFilter}`,
                    Fields: ['ID', 'ApplicationID', 'Value'],
                    ResultType: 'simple',
                    MaxRows: 1,
                    CacheLocal: false,
                },
                {
                    EntityName: APPLICATION_SETTINGS_ENTITY,
                    ExtraFilter: `${quoteAuditIdentifier('ApplicationID', dialect)} IS NULL AND ${nameFilter}`,
                    Fields: ['ID', 'ApplicationID', 'Value'],
                    ResultType: 'simple',
                    MaxRows: 1,
                    CacheLocal: false,
                },
            ];

            const results = await rv.RunViews(queries, user);
            const appRes = results[0];
            if (!appRes?.Success) {
                return {
                    status: 'error',
                    reason: `Failed loading Tasks application setting '${settingName}': ${appRes?.ErrorMessage ?? 'unknown error'}`,
                };
            }
            const appRows = (appRes.Results as SimpleApplicationSettingRow[] | undefined) ?? [];
            if (appRows.length > 0) {
                const appValue = appRows[0]?.Value?.trim();
                return appValue && appValue.length > 0 ? { status: 'found', value: appValue } : { status: 'missing' };
            }

            const globalRes = results[1];
            if (!globalRes?.Success) {
                return {
                    status: 'error',
                    reason: `Failed loading global application setting '${settingName}': ${globalRes?.ErrorMessage ?? 'unknown error'}`,
                };
            }
            const globalRows = (globalRes.Results as SimpleApplicationSettingRow[] | undefined) ?? [];
            const globalValue = globalRows[0]?.Value?.trim();
            return globalValue && globalValue.length > 0
                ? { status: 'found', value: globalValue }
                : { status: 'missing' };
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            LogError(`TasksCalendarProviderResolver.ResolveTasksApplicationSetting('${settingName}') failed: ${msg}`);
            return { status: 'error', reason: msg };
        }
    }

    public static async ResolveDefaultCalendarProviderName(
        provider: IMetadataProvider,
        user: UserInfo,
    ): Promise<string | null> {
        const res = await TasksCalendarProviderResolver.ResolveTasksApplicationSetting(
            provider,
            TASKS_DEFAULT_CALENDAR_PROVIDER_SETTING,
            user,
        );
        return res.status === 'found' ? res.value : null;
    }

    public static async ReadMeetingSyncSnapshot(
        provider: IMetadataProvider,
        meetingId: string,
        user: UserInfo,
    ): Promise<MeetingSnapshotLookup> {
        try {
            const dialect = detectAuditSqlDialect(provider);
            const rv = RunView.FromMetadataProvider(provider);
            const res = await rv.RunView<SimpleMeetingSyncSnapshotRow>(
                {
                    EntityName: MEETINGS_ENTITY,
                    ExtraFilter: buildUuidEqualsFilter('ID', meetingId, dialect),
                    Fields: ['ID', 'OrganizerPersonID', 'Status', 'VideoJoinURL'],
                    ResultType: 'simple',
                    MaxRows: 1,
                    CacheLocal: false,
                },
                user,
            );
            if (!res?.Success) {
                return {
                    status: 'error',
                    reason: `Meeting ${meetingId} lookup failed: ${res?.ErrorMessage ?? 'unknown error'}`,
                };
            }
            const row = res.Results?.[0];
            return row ? { status: 'found', row } : { status: 'not_found' };
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            LogError(`TasksCalendarProviderResolver.ReadMeetingSyncSnapshot failed for ${meetingId}: ${msg}`);
            return { status: 'error', reason: msg };
        }
    }

    public static async ReadPersistedMeetingJoinUrl(
        provider: IMetadataProvider,
        meetingId: string,
        user: UserInfo,
    ): Promise<string | null> {
        try {
            const dialect = detectAuditSqlDialect(provider);
            const rv = RunView.FromMetadataProvider(provider);
            const res = await rv.RunView<SimpleMeetingJoinUrlRow>(
                {
                    EntityName: MEETINGS_ENTITY,
                    ExtraFilter: buildUuidEqualsFilter('ID', meetingId, dialect),
                    Fields: ['ID', 'VideoJoinURL'],
                    ResultType: 'simple',
                    MaxRows: 1,
                    CacheLocal: false,
                },
                user,
            );
            if (!res?.Success) {
                return null;
            }
            const raw = res.Results?.[0]?.VideoJoinURL;
            return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
        } catch (error) {
            LogError(
                `TasksCalendarProviderResolver.ReadPersistedMeetingJoinUrl failed for ${meetingId}: ${error instanceof Error ? error.message : String(error)}`,
            );
            return null;
        }
    }

    public static async ResolveCommunicationProvider(
        provider: IMetadataProvider,
        providerName: string,
        user: UserInfo,
    ): Promise<CommunicationProviderLookup> {
        try {
            const providerCatalogCap = 200;
            const rv = RunView.FromMetadataProvider(provider);
            const res = await rv.RunView<SimpleCommunicationProviderRow>(
                {
                    EntityName: COMMUNICATION_PROVIDERS_ENTITY,
                    Fields: ['ID', 'Name'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded communication provider catalog lookup on active connection; fails closed on full page
                    MaxRows: providerCatalogCap,
                    CacheLocal: false,
                },
                user,
            );
            if (!res?.Success) {
                return {
                    status: 'error',
                    reason: `MJ: Communication Providers lookup failed: ${res?.ErrorMessage ?? 'unknown error'}`,
                };
            }
            const rows = res.Results ?? [];
            if (
                rows.length >= providerCatalogCap ||
                (typeof res.TotalRowCount === 'number' && res.TotalRowCount > rows.length)
            ) {
                return {
                    status: 'error',
                    reason: `MJ: Communication Providers catalog exceeded bounded page size (${providerCatalogCap}); cannot verify unique provider '${providerName}'.`,
                };
            }
            const wanted = providerName.trim().toLowerCase();
            const matches = rows.filter(
                (row) => typeof row.Name === 'string' && row.Name.trim().toLowerCase() === wanted,
            );
            if (matches.length === 0) {
                return { status: 'not_found' };
            }
            if (matches.length > 1) {
                return {
                    status: 'error',
                    reason: `Multiple MJ: Communication Providers rows match '${providerName}'.`,
                };
            }
            return { status: 'found', row: matches[0] };
        } catch (error) {
            return {
                status: 'error',
                reason: `MJ: Communication Providers lookup threw: ${error instanceof Error ? error.message : String(error)}`,
            };
        }
    }

    /**
     * Resolves the organizer's calendar target strictly through the active `IMetadataProvider`.
     * Distinguishes confirmed missing emails from lookup failures/exceptions: a failure NEVER
     * redirects synchronization to another identity or `SharedCalendarMailbox`.
     */
    public static async ResolveOrganizerTarget(
        provider: IMetadataProvider,
        organizerPersonId: string | null | undefined,
        contextUser: UserInfo,
    ): Promise<OrganizerTargetLookup> {
        const cleanOrganizerId = typeof organizerPersonId === 'string' ? organizerPersonId.trim() : '';
        const dialect = detectAuditSqlDialect(provider);
        const rv = RunView.FromMetadataProvider(provider);

        if (cleanOrganizerId.length > 0) {
            try {
                const personRes = await rv.RunView<SimplePersonEmailRow>(
                    {
                        EntityName: PEOPLE_ENTITY,
                        ExtraFilter: buildUuidEqualsFilter('ID', cleanOrganizerId, dialect),
                        Fields: ['ID', 'Email'],
                        ResultType: 'simple',
                        MaxRows: 1,
                        CacheLocal: false,
                    },
                    contextUser,
                );
                if (!personRes?.Success) {
                    return {
                        status: 'error',
                        reason: `Organizer person lookup failed: ${personRes?.ErrorMessage ?? 'unknown error'}`,
                    };
                }
                const organizerEmail = personRes.Results?.[0]?.Email?.trim();
                if (organizerEmail) {
                    return { status: 'resolved', target: { Identifier: organizerEmail } };
                }
            } catch (error) {
                return {
                    status: 'error',
                    reason: `Organizer person lookup threw: ${error instanceof Error ? error.message : String(error)}`,
                };
            }

            try {
                const linkedUserId = await ResolveUserIDForPerson(cleanOrganizerId, provider, contextUser);
                if (linkedUserId) {
                    const userRes = await rv.RunView<SimpleUserEmailRow>(
                        {
                            EntityName: USERS_ENTITY,
                            ExtraFilter: buildUuidEqualsFilter('ID', linkedUserId, dialect),
                            Fields: ['ID', 'Email'],
                            ResultType: 'simple',
                            MaxRows: 1,
                            CacheLocal: false,
                        },
                        contextUser,
                    );
                    if (!userRes?.Success) {
                        return {
                            status: 'error',
                            reason: `Organizer user email lookup failed: ${userRes?.ErrorMessage ?? 'unknown error'}`,
                        };
                    }
                    const userEmail = userRes.Results?.[0]?.Email?.trim();
                    if (userEmail) {
                        return { status: 'resolved', target: { Identifier: userEmail } };
                    }
                }
                const callerPersonId = await ResolvePersonIDForUser(contextUser, provider, contextUser);
                if (
                    callerPersonId &&
                    callerPersonId.toLowerCase() === cleanOrganizerId.toLowerCase() &&
                    contextUser.Email?.trim()
                ) {
                    return { status: 'resolved', target: { Identifier: contextUser.Email.trim() } };
                }
            } catch (error) {
                return {
                    status: 'error',
                    reason: `Organizer user link resolution failed: ${error instanceof Error ? error.message : String(error)}`,
                };
            }
        }

        const sharedMailbox = await TasksCalendarProviderResolver.ResolveTasksApplicationSetting(
            provider,
            TASKS_SHARED_CALENDAR_MAILBOX_SETTING,
            contextUser,
        );
        if (sharedMailbox.status === 'error') {
            return { status: 'error', reason: sharedMailbox.reason };
        }
        if (sharedMailbox.status === 'found') {
            return { status: 'resolved', target: { Identifier: sharedMailbox.value } };
        }
        return { status: 'missing' };
    }

    private static matchesProviderCredentialName(
        credentialName: string,
        credentialCategory: string | null | undefined,
        providerName: string,
    ): boolean {
        const lowerName = credentialName.trim().toLowerCase();
        const lowerProvider = providerName.trim().toLowerCase();
        if (lowerName === lowerProvider || lowerName.includes(lowerProvider)) {
            return true;
        }
        if (TasksCalendarProviderResolver.IsCanonicalMicrosoftProviderName(providerName)) {
            const lowerCat = typeof credentialCategory === 'string' ? credentialCategory.trim().toLowerCase() : '';
            const matchesM365 = (s: string) =>
                s.includes('microsoft 365') ||
                s.includes('m365') ||
                s.includes('outlook') ||
                s.includes('microsoft graph') ||
                s.includes('microsoft teams') ||
                s.includes('office 365');
            return matchesM365(lowerName) || matchesM365(lowerCat);
        }
        return false;
    }

    /**
     * Resolves provider credentials strictly through the active `IMetadataProvider` (`MJ: Credentials`,
     * `ResultType: 'entity_object'`, `CacheLocal: false`) and ALWAYS disables process-wide
     * environment fallback (`disableEnvironmentFallback: true`) so credentials never bleed across
     * connections.
     *
     * Validates `ownerUserId` against `actingUser` (the real requester) rather than the elevated
     * link-persistence system user, and performs best-effort provider-bound audit logging + `LastUsedAt`
     * maintenance.
     */
    public static async ResolveCredentials(
        provider: IMetadataProvider,
        providerName: string,
        source: CalendarCredentialSource,
        linkUser: UserInfo,
        actingUser: UserInfo,
    ): Promise<ProviderCredentialsBase> {
        if (source.Credentials) {
            return {
                ...source.Credentials,
                disableEnvironmentFallback: true,
            };
        }

        const dialect = detectAuditSqlDialect(provider);
        const rv = RunView.FromMetadataProvider(provider);
        let credential: MJCredentialEntity | null = null;
        let displayName = source.CredentialName ?? source.CredentialID ?? providerName;

        if (source.CredentialID) {
            const res = await rv.RunView<MJCredentialEntity>(
                {
                    EntityName: CREDENTIALS_ENTITY,
                    ExtraFilter: buildUuidEqualsFilter('ID', source.CredentialID, dialect),
                    ResultType: 'entity_object',
                    MaxRows: 1,
                    CacheLocal: false,
                },
                linkUser,
            );
            if (!res?.Success) {
                throw new Error(
                    `Failed loading credential '${source.CredentialID}': ${res?.ErrorMessage ?? 'unknown error'}`,
                );
            }
            credential = res.Results?.[0] ?? null;
        } else if (source.CredentialName) {
            const credNameCap = 200;
            const res = await rv.RunView<MJCredentialEntity>(
                {
                    EntityName: CREDENTIALS_ENTITY,
                    ResultType: 'entity_object',
                    // row-cap-ok: bounded active credential name lookup on active connection; fails closed on full page
                    MaxRows: credNameCap,
                    CacheLocal: false,
                },
                linkUser,
            );
            if (!res?.Success) {
                throw new Error(
                    `Failed loading credential '${source.CredentialName}': ${res?.ErrorMessage ?? 'unknown error'}`,
                );
            }
            const rows = res.Results ?? [];
            if (
                rows.length >= credNameCap ||
                (typeof res.TotalRowCount === 'number' && res.TotalRowCount > rows.length)
            ) {
                throw new Error(
                    `Credential catalog exceeded bounded page size (${credNameCap}); cannot establish unique credential binding for '${source.CredentialName}'.`,
                );
            }
            const wanted = source.CredentialName.trim().toLowerCase();
            const matches = rows.filter(
                (row) => row.IsActive && typeof row.Name === 'string' && row.Name.trim().toLowerCase() === wanted,
            );
            if (matches.length > 1) {
                throw new Error(
                    `Ambiguous credential binding: multiple active credentials match '${source.CredentialName}' on this connection.`,
                );
            }
            credential = matches[0] ?? null;
        } else {
            // H-01 / H-05: No explicit credential passed — resolve a UNIQUE active credential over the COMPLETE
            // credential set on the active provider (rejecting incomplete pages and never allowing env fallback).
            const implicitCredCap = 200;
            const res = await rv.RunView<MJCredentialEntity>(
                {
                    EntityName: CREDENTIALS_ENTITY,
                    ResultType: 'entity_object',
                    // row-cap-ok: bounded active credential lookup on active connection; fails closed on full page
                    MaxRows: implicitCredCap,
                    CacheLocal: false,
                },
                linkUser,
            );
            if (!res?.Success) {
                throw new Error(
                    `Failed loading credentials for calendar provider '${providerName}': ${res?.ErrorMessage ?? 'unknown error'}`,
                );
            }
            const rows = res.Results ?? [];
            if (
                rows.length >= implicitCredCap ||
                (typeof res.TotalRowCount === 'number' && res.TotalRowCount > rows.length)
            ) {
                throw new Error(
                    `Credential catalog exceeded bounded page size (${implicitCredCap}); cannot establish unique credential binding for '${providerName}'.`,
                );
            }
            const matches = rows.filter(
                (row) =>
                    row.IsActive &&
                    typeof row.Name === 'string' &&
                    TasksCalendarProviderResolver.matchesProviderCredentialName(
                        row.Name,
                        row.Category,
                        providerName,
                    ),
            );
            if (matches.length > 1) {
                throw new Error(
                    `Ambiguous credential binding: ${matches.length} active credentials match '${providerName}' on this connection; specify an explicit CredentialID.`,
                );
            }
            credential = matches[0] ?? null;
            displayName = providerName;
        }

        if (!credential || !credential.IsActive) {
            throw new CredentialNotFoundError(displayName);
        }

        const expiration = EvaluateExpiration(credential.ExpiresAt ?? null);
        if (!expiration.usable) {
            throw new CredentialExpiredError(
                credential.Name,
                expiration.expiresAt ?? new Date(),
                credential.ID,
                Math.abs(expiration.daysUntilExpiration ?? 0),
            );
        }

        const rawValues = credential.Values;
        let parsedValues: ParsedCredentialValues = {};
        if (rawValues != null && rawValues !== '') {
            if (typeof rawValues === 'string') {
                const stillEncrypted = IsValueEncrypted(rawValues);
                let parsed: ParsedCredentialValues | null = null;
                if (!stillEncrypted) {
                    try {
                        const candidate = JSON.parse(rawValues) as ParsedCredentialValues | null;
                        if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
                            parsed = candidate;
                        }
                    } catch {
                        parsed = null;
                    }
                }
                if (!parsed) {
                    throw new CredentialValuesUnreadableError(credential.Name, credential.ID, stillEncrypted);
                }
                parsedValues = parsed;
            }
        }

        // H-02: Validate ownerUserId strictly against the original acting requester (never the elevated system linkUser).
        if (typeof parsedValues.ownerUserId === 'string' && parsedValues.ownerUserId.trim().length > 0) {
            const actingUserId = actingUser?.ID ?? null;
            if (!actingUserId || !UUIDsEqual(parsedValues.ownerUserId, actingUserId)) {
                throw new CredentialOwnerMismatchError(
                    credential.Name,
                    parsedValues.ownerUserId,
                    actingUserId,
                );
            }
        }

        // M-04: Best-effort provider-bound credential access audit & LastUsedAt maintenance.
        void TasksCalendarProviderResolver.recordCredentialAuditAndLastUsed(
            provider,
            credential,
            actingUser,
            linkUser,
        );

        return {
            ...parsedValues,
            disableEnvironmentFallback: true,
        };
    }

    private static async recordCredentialAuditAndLastUsed(
        provider: IMetadataProvider,
        credential: MJCredentialEntity,
        actingUser: UserInfo,
        linkUser: UserInfo,
    ): Promise<void> {
        try {
            if (typeof credential.Save === 'function') {
                credential.LastUsedAt = new Date();
                await credential.Save();
            }
        } catch {
            // Non-blocking maintenance on read-only or mock credential entities.
        }
        try {
            const auditEntity =
                typeof provider.EntityByName === 'function' ? provider.EntityByName(AUDIT_LOGS_ENTITY) : undefined;
            if (!auditEntity) {
                return;
            }
            const auditLog = await provider.GetEntityObject<MJAuditLogEntity>(AUDIT_LOGS_ENTITY, linkUser);
            auditLog.AuditLogTypeID = CREDENTIAL_ACCESS_AUDIT_LOG_TYPE_ID;
            auditLog.UserID = actingUser?.ID ?? linkUser.ID;
            auditLog.Status = 'Success';
            auditLog.RecordID = credential.ID;
            auditLog.Description = `Calendar sync decrypted credential '${credential.Name}'`;
            auditLog.Details = JSON.stringify({
                subsystem: 'Communication',
                operation: 'Decrypt',
                credentialId: credential.ID,
            });
            await auditLog.Save();
        } catch {
            // Non-blocking audit write on minimal test providers without MJ: Audit Logs.
        }
    }

    /**
     * Queries `MJ: Calendar Event Links` aligned with `CalendarEventLinks.findActiveLink()`:
     * - Matches `EntityID` (when `EntityByName` resolves `MEETINGS_ENTITY`, else `Entity`),
     * - Matches `CommunicationProviderID` (resolved on the active provider when `providerName` is given),
     * - Matches `AccountIdentifier` (when provided),
     * - Matches `Status = 'Active'` and exact `CompositeKey.FromID(meetingId).ToCompactURLSegment()`,
     * - Reads up to two rows so ambiguous multi-link states return `indeterminate` with `ambiguous: true`.
     */
    public static async LookupActiveMeetingCalendarLink(
        provider: IMetadataProvider,
        meetingId: string,
        options: {
            resolvedLinkUser?: UserInfo;
            providerName?: string | null;
            accountIdentifier?: string | null;
        } = {},
    ): Promise<ActiveCalendarLinkLookup> {
        let systemUser: UserInfo | null = options.resolvedLinkUser ?? null;
        if (!systemUser) {
            try {
                systemUser = (await WellKnownUserSource.Instance.GetSystemUser(provider)) ?? null;
            } catch (error) {
                return {
                    status: 'indeterminate',
                    reason: `Failed to resolve system user for MJ: Calendar Event Links lookup: ${error instanceof Error ? error.message : String(error)}`,
                    systemUserMissing: true,
                    ambiguous: false,
                };
            }
        }
        if (!systemUser) {
            return {
                status: 'indeterminate',
                reason: 'Elevated system user is unavailable for MJ: Calendar Event Links lookup.',
                systemUserMissing: true,
                ambiguous: false,
            };
        }

        try {
            const dialect = detectAuditSqlDialect(provider);
            const filters: string[] = [];

            if (options.providerName && options.providerName.trim().length > 0) {
                const commProvider = await TasksCalendarProviderResolver.ResolveCommunicationProvider(
                    provider,
                    options.providerName,
                    systemUser,
                );
                if (commProvider.status === 'error') {
                    return {
                        status: 'indeterminate',
                        reason: commProvider.reason,
                        systemUserMissing: false,
                        ambiguous: false,
                    };
                }
                if (commProvider.status === 'not_found') {
                    return { status: 'absent' };
                }
                filters.push(buildUuidEqualsFilter('CommunicationProviderID', commProvider.row.ID, dialect));
            }

            const meetingEntityInfo =
                typeof provider.EntityByName === 'function' ? provider.EntityByName(MEETINGS_ENTITY) : undefined;
            if (meetingEntityInfo?.ID) {
                filters.push(buildUuidEqualsFilter('EntityID', meetingEntityInfo.ID, dialect));
            } else {
                filters.push(buildStringEqualsFilter('Entity', MEETINGS_ENTITY, dialect));
            }

            const compactKey = CompositeKey.FromID(meetingId).ToCompactURLSegment();
            filters.push(buildStringEqualsFilter('RecordID', compactKey, dialect));
            filters.push(buildStringEqualsFilter('Status', 'Active', dialect));

            if (options.accountIdentifier && options.accountIdentifier.trim().length > 0) {
                filters.push(buildStringEqualsFilter('AccountIdentifier', options.accountIdentifier.trim(), dialect));
            }

            const rv = RunView.FromMetadataProvider(provider);
            const res = await rv.RunView<SimpleCalendarLinkRow>(
                {
                    EntityName: CALENDAR_EVENT_LINKS_ENTITY,
                    ExtraFilter: filters.join(' AND '),
                    Fields: ['ID'],
                    ResultType: 'simple',
                    // row-cap-ok: check exact uniqueness (0 = absent, 1 = active, >1 = ambiguous/indeterminate)
                    MaxRows: 2,
                    CacheLocal: false,
                },
                systemUser,
            );
            if (!res?.Success) {
                return {
                    status: 'indeterminate',
                    reason: `MJ: Calendar Event Links lookup failed: ${res?.ErrorMessage ?? 'unknown error'}`,
                    systemUserMissing: false,
                    ambiguous: false,
                };
            }
            const count = res.Results?.length ?? 0;
            if (count === 0) {
                return { status: 'absent' };
            }
            if (count === 1) {
                return { status: 'active' };
            }
            return {
                status: 'indeterminate',
                reason: `Multiple active calendar links match meeting ${meetingId}; ambiguous link state.`,
                systemUserMissing: false,
                ambiguous: true,
            };
        } catch (error) {
            return {
                status: 'indeterminate',
                reason: `MJ: Calendar Event Links lookup threw: ${error instanceof Error ? error.message : String(error)}`,
                systemUserMissing: false,
                ambiguous: false,
            };
        }
    }
}

/**
 * Resolves BizApps Tasks' configured `DefaultCalendarProviderName` application setting
 * directly through the active `IMetadataProvider`.
 */
export async function resolveTasksDefaultCalendarProviderName(
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<string | null> {
    return TasksCalendarProviderResolver.ResolveDefaultCalendarProviderName(provider, user);
}

type SyncMeetingMethod = MeetingCalendarSyncService['syncMeeting'];
type CancelMeetingEventMethod = MeetingCalendarSyncService['cancelMeetingEvent'];

interface GuardedSyncServicePrototype {
    syncMeeting: SyncMeetingMethod;
    cancelMeetingEvent: CancelMeetingEventMethod;
    [PARTIAL_SYNC_GUARD_INSTALLED]?: boolean;
}

interface GuardedCalendarEventLinksPrototype {
    CreateLinkedEvent: CalendarEventLinks['CreateLinkedEvent'];
    UpdateLinkedEvent: CalendarEventLinks['UpdateLinkedEvent'];
    CancelLinkedEvent: CalendarEventLinks['CancelLinkedEvent'];
    [CALENDAR_LINKS_GUARD_INSTALLED]?: boolean;
}

interface InstalledLinksWrappers {
    prepare: object;
    CreateLinkedEvent: CalendarEventLinks['CreateLinkedEvent'];
    UpdateLinkedEvent: CalendarEventLinks['UpdateLinkedEvent'];
    CancelLinkedEvent: CalendarEventLinks['CancelLinkedEvent'];
}

interface InstalledServiceWrappers {
    resolveProviderName: object;
    resolveOrganizerTarget: object;
    hasActiveLink: object;
    cancelMeetingEvent: CancelMeetingEventMethod;
    syncMeeting: SyncMeetingMethod;
    enqueueSync: typeof MeetingCalendarSyncService.enqueueSync;
}

/**
 * Validates and installs idempotent runtime guards on `CalendarEventLinks.prototype` and
 * `MeetingCalendarSyncService.prototype`. Verifies the complete runtime contract (including
 * `CancelLinkedEvent`, static `enqueueSync`, and live installed wrapper identities) so an
 * upgraded or replaced dependency can never silently disable protections.
 */
export class MeetingCalendarSyncGuardInstaller {
    private static installedLinksWrappers: InstalledLinksWrappers | null = null;
    private static installedServiceWrappers: InstalledServiceWrappers | null = null;

    private static verifyLinksWrappersIntact(): boolean {
        const w = MeetingCalendarSyncGuardInstaller.installedLinksWrappers;
        if (!w) {
            return false;
        }
        const linksProto: GuardedCalendarEventLinksPrototype = CalendarEventLinks.prototype;
        return (
            linksProto.CancelLinkedEvent === w.CancelLinkedEvent &&
            Reflect.get(linksProto, 'prepare') === w.prepare &&
            linksProto.CreateLinkedEvent === w.CreateLinkedEvent &&
            linksProto.UpdateLinkedEvent === w.UpdateLinkedEvent
        );
    }

    private static verifyServiceWrappersIntact(): boolean {
        const w = MeetingCalendarSyncGuardInstaller.installedServiceWrappers;
        if (!w) {
            return false;
        }
        const proto: GuardedSyncServicePrototype = MeetingCalendarSyncService.prototype;
        return (
            MeetingCalendarSyncService.enqueueSync === w.enqueueSync &&
            Reflect.get(proto, 'resolveProviderName') === w.resolveProviderName &&
            Reflect.get(proto, 'resolveOrganizerTarget') === w.resolveOrganizerTarget &&
            Reflect.get(proto, 'hasActiveLink') === w.hasActiveLink &&
            proto.cancelMeetingEvent === w.cancelMeetingEvent &&
            proto.syncMeeting === w.syncMeeting
        );
    }

    public static get IsHealthy(): boolean {
        return (
            MeetingCalendarSyncGuardInstaller.verifyLinksWrappersIntact() &&
            MeetingCalendarSyncGuardInstaller.verifyServiceWrappersIntact()
        );
    }

    private static readSyncServiceProvider(instance: object): IMetadataProvider {
        if ('provider' in instance) {
            const candidate = (instance as { provider?: IMetadataProvider }).provider;
            if (candidate) {
                return candidate;
            }
        }
        throw new Error(
            'MeetingCalendarSyncService runtime contract violation: active instance is missing its metadata provider.',
        );
    }

    private static readCalendarEventLinksProvider(instance: object): IMetadataProvider {
        if ('metadataProvider' in instance) {
            const candidate = (instance as { metadataProvider?: IMetadataProvider }).metadataProvider;
            if (candidate) {
                return candidate;
            }
        }
        throw new Error(
            'CalendarEventLinks runtime contract violation: active instance is missing its metadataProvider.',
        );
    }

    private static wrapProviderForCalendarGuard(
        driver: BaseCommunicationProvider,
        ctx: CalendarLinkGuardContext,
    ): BaseCommunicationProvider {
        const wrapped = Object.create(driver) as BaseCommunicationProvider;

        const sanitizeEventForGuard = (event: CalendarEvent): CalendarEvent => {
            const rawUrl = event.OnlineMeetingUrl;
            if (typeof rawUrl === 'string' && rawUrl.trim().length > 0) {
                const safeUrl = sanitizeProvisionedJoinUrl(rawUrl);
                if (!safeUrl) {
                    ctx.withheldUnsafeJoinUrl = true;
                    LogError(
                        `MeetingCalendarSyncService guard withheld unsafe OnlineMeetingUrl scheme before persisting onto meeting ${ctx.meetingId}.`,
                    );
                    return {
                        ...event,
                        OnlineMeetingUrl: null,
                    };
                }
                return {
                    ...event,
                    OnlineMeetingUrl: safeUrl,
                };
            }
            return event;
        };

        wrapped.CreateEvent = async (
            params: CreateEventParams,
            credentials?: ProviderCredentialsBase,
        ): Promise<CalendarEventResult> => {
            const res = await driver.CreateEvent(params, credentials);
            // M-03: Record external creation whenever CreateEvent reports Success, even if Event is omitted!
            if (res?.Success) {
                ctx.externalCreated = true;
                if (res.Event) {
                    const sanitizedEvent = sanitizeEventForGuard(res.Event);
                    ctx.createdEvent = sanitizedEvent;
                    return {
                        ...res,
                        Event: sanitizedEvent,
                    };
                }
            }
            return res;
        };

        wrapped.UpdateEvent = async (
            params: UpdateEventParams,
            credentials?: ProviderCredentialsBase,
        ): Promise<CalendarEventResult> => {
            const res = await driver.UpdateEvent(params, credentials);
            if (res?.Success) {
                ctx.externalUpdated = true;
                if (res.Event) {
                    const sanitizedEvent = sanitizeEventForGuard(res.Event);
                    ctx.updatedEvent = sanitizedEvent;
                    return {
                        ...res,
                        Event: sanitizedEvent,
                    };
                }
            }
            return res;
        };

        return wrapped;
    }

    private static installCalendarEventLinksGuard(): boolean {
        if (MeetingCalendarSyncGuardInstaller.verifyLinksWrappersIntact()) {
            return true;
        }
        const linksProto: GuardedCalendarEventLinksPrototype = CalendarEventLinks.prototype;

        const originalPrepare = Reflect.get(linksProto, 'prepare');
        const originalCreate = linksProto.CreateLinkedEvent;
        const originalUpdate = linksProto.UpdateLinkedEvent;
        const originalCancel = linksProto.CancelLinkedEvent;
        if (
            typeof originalPrepare !== 'function' ||
            typeof originalCreate !== 'function' ||
            typeof originalUpdate !== 'function' ||
            typeof originalCancel !== 'function'
        ) {
            LogError(
                'MeetingCalendarSyncGuardInstaller: CalendarEventLinks prototype is missing required hooks (prepare/CreateLinkedEvent/UpdateLinkedEvent/CancelLinkedEvent); disabling bridge fail-closed.',
            );
            MeetingCalendarSyncGuardInstaller.installedLinksWrappers = null;
            return false;
        }

        const guardedPrepare = async function guardedPrepare(
            this: CalendarEventLinks,
            providerName: string,
            source: CalendarCredentialSource,
            contextUser: UserInfo,
        ): Promise<PreparedCalendarProvider> {
            const ctx = calendarLinkGuardStorage.getStore();
            if (!ctx) {
                return (originalPrepare as (
                    this: CalendarEventLinks,
                    name: string,
                    src: CalendarCredentialSource,
                    user: UserInfo,
                ) => Promise<PreparedCalendarProvider>).call(this, providerName, source, contextUser);
            }

            const activeMd = MeetingCalendarSyncGuardInstaller.readCalendarEventLinksProvider(this);
            const commProvider = await TasksCalendarProviderResolver.ResolveCommunicationProvider(
                activeMd,
                providerName,
                contextUser,
            );
            if (commProvider.status === 'error') {
                throw new Error(commProvider.reason);
            }
            if (commProvider.status === 'not_found') {
                throw new Error(`Communication provider '${providerName}' not found.`);
            }

            const resolvedDriver = MJGlobal.Instance.ClassFactory.TryCreateInstance<BaseCommunicationProvider>(
                BaseCommunicationProvider,
                commProvider.row.Name,
            );
            if (!resolvedDriver.Resolved || !resolvedDriver.Instance) {
                throw new Error(`Provider ${commProvider.row.Name} not found.`);
            }

            const credentials = await TasksCalendarProviderResolver.ResolveCredentials(
                activeMd,
                commProvider.row.Name,
                source,
                contextUser,
                ctx.actingUser,
            );
            const wrappedDriver = MeetingCalendarSyncGuardInstaller.wrapProviderForCalendarGuard(
                resolvedDriver.Instance,
                ctx,
            );

            return {
                Provider: wrappedDriver,
                ProviderID: commProvider.row.ID,
                Credentials: credentials,
            };
        };

        Object.defineProperty(linksProto, 'prepare', {
            configurable: true,
            writable: true,
            value: guardedPrepare,
        });

        const guardedCreateLinkedEvent: CalendarEventLinks['CreateLinkedEvent'] = async function guardedCreateLinkedEvent(
            this: CalendarEventLinks,
            params: CreateLinkedEventParams,
            contextUser: UserInfo,
        ): Promise<LinkedEventResult> {
            const res = await originalCreate.call(this, params, contextUser);
            const ctx = calendarLinkGuardStorage.getStore();
            if (ctx && res?.Success) {
                ctx.linkSaveSucceeded = true;
            }
            return res;
        };

        const guardedUpdateLinkedEvent: CalendarEventLinks['UpdateLinkedEvent'] = async function guardedUpdateLinkedEvent(
            this: CalendarEventLinks,
            params: UpdateLinkedEventParams,
            contextUser: UserInfo,
        ): Promise<LinkedEventResult> {
            const res = await originalUpdate.call(this, params, contextUser);
            const ctx = calendarLinkGuardStorage.getStore();
            if (ctx && res?.Success) {
                ctx.linkSaveSucceeded = true;
            }
            return res;
        };

        linksProto.CreateLinkedEvent = guardedCreateLinkedEvent;
        linksProto.UpdateLinkedEvent = guardedUpdateLinkedEvent;
        linksProto[CALENDAR_LINKS_GUARD_INSTALLED] = true;
        MeetingCalendarSyncGuardInstaller.installedLinksWrappers = {
            prepare: guardedPrepare,
            CreateLinkedEvent: guardedCreateLinkedEvent,
            UpdateLinkedEvent: guardedUpdateLinkedEvent,
            CancelLinkedEvent: originalCancel,
        };
        return MeetingCalendarSyncGuardInstaller.verifyLinksWrappersIntact();
    }

    public static Install(): boolean {
        const linksOk = MeetingCalendarSyncGuardInstaller.installCalendarEventLinksGuard();
        if (!linksOk) {
            return false;
        }

        if (MeetingCalendarSyncGuardInstaller.verifyServiceWrappersIntact()) {
            return true;
        }

        const proto: GuardedSyncServicePrototype = MeetingCalendarSyncService.prototype;
        if (typeof MeetingCalendarSyncService.enqueueSync !== 'function') {
            LogError(
                'MeetingCalendarSyncGuardInstaller: MeetingCalendarSyncService.enqueueSync is missing; disabling bridge fail-closed.',
            );
            MeetingCalendarSyncGuardInstaller.installedServiceWrappers = null;
            return false;
        }

        const requiredMethods = [
            'resolveProviderName',
            'resolveOrganizerTarget',
            'hasActiveLink',
            'cancelMeetingEvent',
            'syncMeeting',
        ];
        for (const methodName of requiredMethods) {
            if (typeof Reflect.get(proto, methodName) !== 'function') {
                LogError(
                    `MeetingCalendarSyncGuardInstaller: MeetingCalendarSyncService.prototype.${methodName} is missing; disabling bridge fail-closed.`,
                );
                MeetingCalendarSyncGuardInstaller.installedServiceWrappers = null;
                return false;
            }
        }

        // 1. Provider-bound default calendar provider resolution.
        const guardedResolveProviderName = async function guardedResolveProviderName(
            this: MeetingCalendarSyncService,
            explicit: string | undefined,
            contextUser: UserInfo,
        ): Promise<string | null> {
            if (typeof explicit === 'string' && explicit.trim().length > 0) {
                return explicit.trim();
            }
            const activeProvider = MeetingCalendarSyncGuardInstaller.readSyncServiceProvider(this);
            return TasksCalendarProviderResolver.ResolveDefaultCalendarProviderName(activeProvider, contextUser);
        };
        Object.defineProperty(proto, 'resolveProviderName', {
            configurable: true,
            writable: true,
            value: guardedResolveProviderName,
        });

        // 2. Provider-bound organizer target resolution (distinguishes lookup failure from missing email).
        const guardedResolveOrganizerTarget = async function guardedResolveOrganizerTarget(
            this: MeetingCalendarSyncService,
            organizerPersonId: string,
            contextUser: UserInfo,
        ): Promise<CalendarTarget | null> {
            const activeProvider = MeetingCalendarSyncGuardInstaller.readSyncServiceProvider(this);
            const resolved = await TasksCalendarProviderResolver.ResolveOrganizerTarget(
                activeProvider,
                organizerPersonId,
                contextUser,
            );
            if (resolved.status === 'error') {
                throw new OrganizerTargetLookupError(resolved.reason);
            }
            if (resolved.status === 'missing') {
                return null;
            }
            const ctx = calendarLinkGuardStorage.getStore();
            if (ctx) {
                ctx.accountIdentifier = resolved.target.Identifier.trim();
            }
            return resolved.target;
        };
        Object.defineProperty(proto, 'resolveOrganizerTarget', {
            configurable: true,
            writable: true,
            value: guardedResolveOrganizerTarget,
        });

        // 3. Authoritative provider/account/uniqueness-aware `hasActiveLink`.
        const guardedHasActiveLink = async function guardedHasActiveLink(
            this: MeetingCalendarSyncService,
            meetingId: string,
            contextUser: UserInfo,
        ): Promise<boolean> {
            const activeProvider = MeetingCalendarSyncGuardInstaller.readSyncServiceProvider(this);
            const ctx = calendarLinkGuardStorage.getStore();
            const lookup = await TasksCalendarProviderResolver.LookupActiveMeetingCalendarLink(
                activeProvider,
                meetingId,
                {
                    resolvedLinkUser: contextUser,
                    providerName: ctx?.providerName ?? null,
                    accountIdentifier: ctx?.accountIdentifier ?? null,
                },
            );

            // M-03: On cancellation path, preserve absent -> false (null), ambiguous -> true (reaches
            // CalendarEventLinks.findActiveLink explicit ambiguity error), and error -> IndeterminateCalendarLinkError.
            if (ctx?.operation === 'cancel') {
                if (lookup.status === 'active') return true;
                if (lookup.status === 'absent') return false;
                if (lookup.ambiguous) return true;
                throw new IndeterminateCalendarLinkError(lookup.reason, lookup.systemUserMissing);
            }

            if (lookup.status === 'indeterminate') {
                throw new IndeterminateCalendarLinkError(lookup.reason, lookup.systemUserMissing);
            }
            if (lookup.status === 'active') {
                return true;
            }
            const priorPartial = CollaborationPartialCalendarSyncGuard.Instance.Get(
                activeProvider,
                meetingId,
                ctx?.providerName,
                ctx?.accountIdentifier,
            );
            if (priorPartial && priorPartial.LinkSaveFailed) {
                throw new DuplicateCalendarEventBlockedError(priorPartial);
            }
            return false;
        };
        Object.defineProperty(proto, 'hasActiveLink', {
            configurable: true,
            writable: true,
            value: guardedHasActiveLink,
        });

        // 4. Preserve direct `cancelMeetingEvent` semantics and clear ONLY the cancelled provider/account state.
        const originalCancelMeetingEvent = proto.cancelMeetingEvent;
        proto.cancelMeetingEvent = async function guardedCancelMeetingEvent(
            this: MeetingCalendarSyncService,
            meetingOrId,
            contextUser,
            options,
        ) {
            const activeProvider = MeetingCalendarSyncGuardInstaller.readSyncServiceProvider(this);
            const meetingId = typeof meetingOrId === 'string' ? meetingOrId : meetingOrId.ID;
            const resolvedProviderName =
                typeof options?.providerName === 'string' && options.providerName.trim().length > 0
                    ? options.providerName.trim()
                    : await TasksCalendarProviderResolver.ResolveDefaultCalendarProviderName(
                          activeProvider,
                          contextUser,
                      );

            if (!resolvedProviderName) {
                return null;
            }

            const parentSyncCtx = calendarLinkGuardStorage.getStore();
            if (parentSyncCtx && parentSyncCtx.operation === 'sync') {
                parentSyncCtx.cancelledViaDelegatedCancel = true;
            }
            const cancelCtx: CalendarLinkGuardContext = {
                provider: activeProvider,
                actingUser: contextUser,
                meetingId,
                providerName: resolvedProviderName,
                accountIdentifier: options?.target?.Identifier?.trim() || null,
                operation: 'cancel',
                externalCreated: false,
                createdEvent: null,
                externalUpdated: false,
                updatedEvent: null,
                linkSaveSucceeded: false,
                withheldUnsafeJoinUrl: false,
                cancelledViaDelegatedCancel: false,
            };

            let cancelResult: Awaited<ReturnType<CancelMeetingEventMethod>>;
            try {
                cancelResult = await calendarLinkGuardStorage.run(cancelCtx, () =>
                    originalCancelMeetingEvent.call(this, meetingOrId, contextUser, {
                        ...options,
                        providerName: resolvedProviderName,
                    }),
                );
            } catch (error) {
                if (error instanceof IndeterminateCalendarLinkError) {
                    if (error.systemUserMissing) {
                        return null;
                    }
                    return {
                        Success: false,
                        ErrorMessage: error.message,
                    } as Awaited<ReturnType<CancelMeetingEventMethod>>;
                }
                throw error;
            }
            if (cancelResult?.Success) {
                // M-01: Clear ONLY the exact cancelled link's (provider, account) entry — never wildcard unrelated accounts!
                const cancelledAccount =
                    (typeof cancelResult.Link?.AccountIdentifier === 'string' &&
                    cancelResult.Link.AccountIdentifier.trim().length > 0
                        ? cancelResult.Link.AccountIdentifier.trim()
                        : null) ?? cancelCtx.accountIdentifier;
                if (cancelledAccount) {
                    CollaborationPartialCalendarSyncGuard.Instance.ClearExact(
                        activeProvider,
                        meetingId,
                        resolvedProviderName,
                        cancelledAccount,
                    );
                }
            }
            return cancelResult;
        };

        // 5. Guard `syncMeeting` across all paths (explicit Collaboration bridge + Tasks after-commit hooks).
        const originalSyncMeeting = proto.syncMeeting;
        proto.syncMeeting = async function guardedSyncMeeting(
            this: MeetingCalendarSyncService,
            meetingId: string,
            contextUser: UserInfo,
            options?: MeetingCalendarSyncOptions,
        ) {
            const activeProvider = MeetingCalendarSyncGuardInstaller.readSyncServiceProvider(this);
            const effectiveProviderName =
                typeof options?.providerName === 'string' && options.providerName.trim().length > 0
                    ? options.providerName.trim()
                    : await TasksCalendarProviderResolver.ResolveDefaultCalendarProviderName(
                          activeProvider,
                          contextUser,
                      );
            if (!effectiveProviderName) {
                return null;
            }

            const videoJoinUrlBefore = await TasksCalendarProviderResolver.ReadPersistedMeetingJoinUrl(
                activeProvider,
                meetingId,
                contextUser,
            );
            const syncCtx: CalendarLinkGuardContext = {
                provider: activeProvider,
                actingUser: contextUser,
                meetingId,
                providerName: effectiveProviderName,
                accountIdentifier: options?.target?.Identifier?.trim() || null,
                operation: 'sync',
                externalCreated: false,
                createdEvent: null,
                externalUpdated: false,
                updatedEvent: null,
                linkSaveSucceeded: false,
                withheldUnsafeJoinUrl: false,
                cancelledViaDelegatedCancel: false,
            };

            let result: Awaited<ReturnType<SyncMeetingMethod>>;
            try {
                result = await calendarLinkGuardStorage.run(syncCtx, () =>
                    originalSyncMeeting.call(this, meetingId, contextUser, {
                        ...options,
                        providerName: effectiveProviderName,
                    }),
                );
            } catch (error) {
                if (error instanceof DuplicateCalendarEventBlockedError) {
                    const p = error.partialRecord;
                    // M-05: Return a strictly valid LinkedEventResult (without fabricating an incomplete Event object);
                    // carry the sanitized URL via structuredOutcomeByResult.
                    const blockedResult: LinkedEventResult = {
                        Success: false,
                        ErrorMessage: p.ErrorMessage,
                    };
                    structuredOutcomeByResult.set(blockedResult, {
                        partialMutation: true,
                        linkSaveFailed: p.LinkSaveFailed,
                        onlineMeetingUrl: p.OnlineMeetingUrl,
                        unpersistedJoinUrl: p.UnpersistedJoinUrl,
                        withheldUnsafeJoinUrl: false,
                        errorMessage: p.ErrorMessage,
                    });
                    return blockedResult as Awaited<ReturnType<SyncMeetingMethod>>;
                }
                if (error instanceof OrganizerTargetLookupError) {
                    CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                        activeProvider,
                        meetingId,
                        error.message,
                        effectiveProviderName,
                        syncCtx.accountIdentifier,
                    );
                    return {
                        Success: false,
                        ErrorMessage: error.message,
                    } as Awaited<ReturnType<SyncMeetingMethod>>;
                }
                if (error instanceof IndeterminateCalendarLinkError) {
                    CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                        activeProvider,
                        meetingId,
                        error.message,
                        effectiveProviderName,
                        syncCtx.accountIdentifier,
                    );
                    if (error.systemUserMissing) {
                        return null;
                    }
                    LogError(
                        `MeetingCalendarSyncService guard aborted syncMeeting for ${meetingId} because authoritative hasActiveLink lookup was indeterminate: ${error.message}`,
                    );
                    return {
                        Success: false,
                        ErrorMessage: error.message,
                    } as Awaited<ReturnType<SyncMeetingMethod>>;
                }

                const errMsg = error instanceof Error ? error.message : String(error);
                // M-01: When external calendar ALREADY mutated before an exception (e.g., Meeting.Save() threw
                // after CreateLinkedEvent succeeded, or link.Save() threw), record structured partial state
                // and return a structured partial-failure result so callers NEVER offer duplicate .ics fallback!
                if (syncCtx.externalCreated || syncCtx.externalUpdated) {
                    const partialEvent = syncCtx.createdEvent ?? syncCtx.updatedEvent;
                    const partialUrl = sanitizeProvisionedJoinUrl(partialEvent?.OnlineMeetingUrl);
                    const linkSaveFailed = !syncCtx.linkSaveSucceeded;
                    const unpersistedJoinUrl = partialUrl && !videoJoinUrlBefore ? partialUrl : null;
                    const message = linkSaveFailed
                        ? `The ${syncCtx.externalCreated ? 'event was created' : 'calendar was changed'} but its link was not saved: ${errMsg}`
                        : `External calendar event synced, but persisting Meeting metadata failed: ${errMsg}`;
                    CollaborationPartialCalendarSyncGuard.Instance.Record(activeProvider, meetingId, {
                        ProviderName: effectiveProviderName,
                        AccountIdentifier: syncCtx.accountIdentifier,
                        ErrorMessage: message,
                        OnlineMeetingUrl: partialUrl,
                        LinkSaveFailed: linkSaveFailed,
                        UnpersistedJoinUrl: unpersistedJoinUrl,
                        DetectedAtIso: new Date().toISOString(),
                    });
                    const structuredResult = {
                        Success: false,
                        ErrorMessage: message,
                        ...(partialEvent ? { Event: partialEvent } : {}),
                    } as Awaited<ReturnType<SyncMeetingMethod>>;
                    if (structuredResult) {
                        structuredOutcomeByResult.set(structuredResult, {
                            partialMutation: true,
                            linkSaveFailed,
                            onlineMeetingUrl: partialUrl,
                            unpersistedJoinUrl,
                            withheldUnsafeJoinUrl: syncCtx.withheldUnsafeJoinUrl,
                            errorMessage: message,
                        });
                    }
                    return structuredResult;
                }

                CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                    activeProvider,
                    meetingId,
                    errMsg,
                    effectiveProviderName,
                    syncCtx.accountIdentifier,
                );
                throw error;
            }

            if (result && !result.Success) {
                const mutatedExternally =
                    syncCtx.externalCreated ||
                    syncCtx.externalUpdated ||
                    Boolean(result.Event) ||
                    Boolean(result.Link) ||
                    (typeof result.ErrorMessage === 'string' &&
                        /the (?:event was created|calendar was changed) but (?:its|the) link was not saved/i.test(
                            result.ErrorMessage,
                        ));
                if (mutatedExternally) {
                    const resolvedEvent = result.Event ?? syncCtx.createdEvent ?? syncCtx.updatedEvent ?? undefined;
                    const partialUrl = sanitizeProvisionedJoinUrl(resolvedEvent?.OnlineMeetingUrl);
                    const rawError =
                        result.ErrorMessage ?? 'External calendar mutated but local sync metadata failed to save.';
                    const linkSaveFailed = !syncCtx.linkSaveSucceeded && !result.Link;
                    const normalizedError =
                        linkSaveFailed && (syncCtx.externalCreated || syncCtx.externalUpdated)
                            ? `The ${syncCtx.externalCreated ? 'event was created' : 'calendar was changed'} but its link was not saved: ${rawError}`
                            : rawError;
                    const unpersistedJoinUrl = partialUrl && !videoJoinUrlBefore ? partialUrl : null;
                    CollaborationPartialCalendarSyncGuard.Instance.Record(activeProvider, meetingId, {
                        ProviderName: effectiveProviderName,
                        AccountIdentifier: syncCtx.accountIdentifier,
                        ErrorMessage: normalizedError,
                        OnlineMeetingUrl: partialUrl,
                        LinkSaveFailed: linkSaveFailed,
                        UnpersistedJoinUrl: unpersistedJoinUrl,
                        DetectedAtIso: new Date().toISOString(),
                    });
                    const enrichedResult = {
                        ...result,
                        ErrorMessage: normalizedError,
                        ...(resolvedEvent ? { Event: resolvedEvent } : {}),
                    } as Awaited<ReturnType<SyncMeetingMethod>>;
                    if (enrichedResult) {
                        const mergedGuard = CollaborationPartialCalendarSyncGuard.Instance.Get(
                            activeProvider,
                            meetingId,
                            effectiveProviderName,
                            syncCtx.accountIdentifier,
                        );
                        structuredOutcomeByResult.set(enrichedResult, {
                            partialMutation: true,
                            linkSaveFailed: mergedGuard?.LinkSaveFailed ?? linkSaveFailed,
                            onlineMeetingUrl: mergedGuard?.OnlineMeetingUrl ?? partialUrl,
                            unpersistedJoinUrl: mergedGuard?.UnpersistedJoinUrl ?? unpersistedJoinUrl,
                            withheldUnsafeJoinUrl: syncCtx.withheldUnsafeJoinUrl,
                            errorMessage: normalizedError,
                        });
                    }
                    return enrichedResult;
                }
                CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                    activeProvider,
                    meetingId,
                    result.ErrorMessage ?? 'External calendar synchronization failed.',
                    effectiveProviderName,
                    syncCtx.accountIdentifier,
                );
                return result;
            }

            if (result?.Success) {
                // M-01: When syncMeeting delegated to cancelMeetingEvent, exact cancelled-link cleanup already ran;
                // skip outer cleanup so unrelated accounts on the same provider are never cleared.
                if (syncCtx.cancelledViaDelegatedCancel) {
                    return result;
                }
                const returnedSafeUrl = sanitizeProvisionedJoinUrl(result.Event?.OnlineMeetingUrl);
                const priorPartial = CollaborationPartialCalendarSyncGuard.Instance.Get(
                    activeProvider,
                    meetingId,
                    effectiveProviderName,
                    syncCtx.accountIdentifier,
                );
                const expectedUrl =
                    returnedSafeUrl && !videoJoinUrlBefore
                        ? returnedSafeUrl
                        : (priorPartial?.UnpersistedJoinUrl ?? null);

                if (expectedUrl) {
                    const persistedUrlAfter = sanitizeProvisionedJoinUrl(
                        await TasksCalendarProviderResolver.ReadPersistedMeetingJoinUrl(
                            activeProvider,
                            meetingId,
                            contextUser,
                        ),
                    );
                    if (persistedUrlAfter !== expectedUrl) {
                        const errMsg =
                            'External calendar event synced, but persisting VideoJoinURL onto Meeting failed.';
                        CollaborationPartialCalendarSyncGuard.Instance.Record(activeProvider, meetingId, {
                            ProviderName: effectiveProviderName,
                            AccountIdentifier: syncCtx.accountIdentifier,
                            ErrorMessage: errMsg,
                            OnlineMeetingUrl: expectedUrl,
                            LinkSaveFailed: false,
                            UnpersistedJoinUrl: expectedUrl,
                            DetectedAtIso: new Date().toISOString(),
                        });
                        const failedPersistResult = {
                            ...result,
                            Success: false,
                            ErrorMessage: errMsg,
                        } as Awaited<ReturnType<SyncMeetingMethod>>;
                        if (failedPersistResult) {
                            structuredOutcomeByResult.set(failedPersistResult, {
                                partialMutation: true,
                                linkSaveFailed: false,
                                onlineMeetingUrl: expectedUrl,
                                unpersistedJoinUrl: expectedUrl,
                                withheldUnsafeJoinUrl: false,
                                errorMessage: errMsg,
                            });
                        }
                        return failedPersistResult;
                    }
                }

                CollaborationPartialCalendarSyncGuard.Instance.Clear(
                    activeProvider,
                    meetingId,
                    effectiveProviderName,
                    syncCtx.accountIdentifier,
                );

                if (syncCtx.withheldUnsafeJoinUrl) {
                    const sanitizedResult = {
                        ...result,
                        ...(result.Event ? { Event: { ...result.Event, OnlineMeetingUrl: null } } : {}),
                    } as LinkedEventResult;
                    structuredOutcomeByResult.set(sanitizedResult, {
                        partialMutation: false,
                        linkSaveFailed: false,
                        onlineMeetingUrl: null,
                        unpersistedJoinUrl: null,
                        withheldUnsafeJoinUrl: true,
                        errorMessage: '',
                    });
                    return sanitizedResult as Awaited<ReturnType<SyncMeetingMethod>>;
                }
            }

            return result;
        };

        proto[PARTIAL_SYNC_GUARD_INSTALLED] = true;
        MeetingCalendarSyncGuardInstaller.installedServiceWrappers = {
            resolveProviderName: guardedResolveProviderName,
            resolveOrganizerTarget: guardedResolveOrganizerTarget,
            hasActiveLink: guardedHasActiveLink,
            cancelMeetingEvent: proto.cancelMeetingEvent,
            syncMeeting: proto.syncMeeting,
            enqueueSync: MeetingCalendarSyncService.enqueueSync,
        };
        return MeetingCalendarSyncGuardInstaller.IsHealthy;
    }
}

export function InstallMeetingCalendarPartialSyncGuard(): boolean {
    return MeetingCalendarSyncGuardInstaller.Install();
}

export function IsMeetingCalendarGuardHealthy(): boolean {
    return MeetingCalendarSyncGuardInstaller.IsHealthy;
}

/**
 * Server-side `TasksMeetingCalendarSyncDelegate` backed by BizApps Tasks'
 * canonical {@link MeetingCalendarSyncService}.
 */
export class BizAppsTasksMeetingCalendarSyncDelegate implements TasksMeetingCalendarSyncDelegate {
    public readonly Name = 'BizAppsTasks.MeetingCalendarSyncService';
    private readonly serviceFactory: MeetingCalendarSyncServiceFactory;
    private readonly enqueueSync: MeetingCalendarSyncEnqueueFn;
    private readonly resolveDefaultProviderName: MeetingCalendarDefaultProviderResolver;
    private readonly usesCustomServiceFactory: boolean;

    public constructor(options: BizAppsTasksMeetingCalendarSyncDelegateOptions = {}) {
        this.usesCustomServiceFactory = Boolean(options.serviceFactory);
        this.serviceFactory = options.serviceFactory ?? ((provider) => new MeetingCalendarSyncService(provider));
        this.enqueueSync =
            options.enqueueSync ??
            (<T>(meetingId: string, task: () => Promise<T>): Promise<T> =>
                MeetingCalendarSyncService.enqueueSync(meetingId, task));
        this.resolveDefaultProviderName =
            options.resolveDefaultProviderName ?? resolveTasksDefaultCalendarProviderName;
    }

    public async SyncMeeting(
        request: TasksMeetingCalendarSyncRequest,
    ): Promise<TasksMeetingCalendarSyncOutcome | null> {
        // M-02 / M-06: When using the real MeetingCalendarSyncService, verify live guard wrapper health before running.
        if (!this.usesCustomServiceFactory && !MeetingCalendarSyncGuardInstaller.IsHealthy) {
            if (!MeetingCalendarSyncGuardInstaller.Install() || !MeetingCalendarSyncGuardInstaller.IsHealthy) {
                LogError(
                    'BizAppsTasksMeetingCalendarSyncDelegate: runtime calendar sync guards failed contract verification; refusing synchronization fail-closed.',
                );
                return null;
            }
        }

        return this.enqueueSync(request.MeetingID, async (): Promise<TasksMeetingCalendarSyncOutcome | null> => {
            // H-02: Revalidate Space access, meeting status, band, and organizer authority INSIDE the serialized
            // queue immediately before external mutation so queued requests never act on stale authorization.
            if (typeof request.RevalidateAuthorization === 'function') {
                await request.RevalidateAuthorization();
            }

            // H-04: Resolve and validate Tasks' DefaultCalendarProviderName INSIDE the serialized queue
            // so concurrent admin disablement or provider changes immediately stop queued requests.
            let configuredDefaultProvider: string | null = null;
            try {
                const resolved = await this.resolveDefaultProviderName(request.Provider, request.User);
                configuredDefaultProvider =
                    typeof resolved === 'string' && resolved.trim().length > 0 ? resolved.trim() : null;
            } catch (error) {
                LogError(
                    `BizAppsTasksMeetingCalendarSyncDelegate: failed to resolve default calendar provider name: ${error instanceof Error ? error.message : String(error)}`,
                );
                return null;
            }

            if (!configuredDefaultProvider) {
                return null;
            }

            const requestedProvider =
                typeof request.ProviderName === 'string' && request.ProviderName.trim().length > 0
                    ? request.ProviderName.trim()
                    : null;
            if (
                requestedProvider &&
                requestedProvider.toLowerCase() !== configuredDefaultProvider.toLowerCase()
            ) {
                LogError(
                    `BizAppsTasksMeetingCalendarSyncDelegate: requested CalendarProviderName '${requestedProvider}' does not match configured Tasks provider '${configuredDefaultProvider}'; refusing override.`,
                );
                return null;
            }

            const effectiveProviderName = configuredDefaultProvider;
            const shouldAttachM365Credential =
                Boolean(request.OAuthCredentialID) &&
                TasksCalendarProviderResolver.IsCanonicalMicrosoftProviderName(effectiveProviderName);
            const syncOptions: MeetingCalendarSyncOptions = {
                providerName: effectiveProviderName,
                ...(shouldAttachM365Credential && request.OAuthCredentialID
                    ? { CredentialID: request.OAuthCredentialID }
                    : {}),
            };

            const snapshotLookup = await TasksCalendarProviderResolver.ReadMeetingSyncSnapshot(
                request.Provider,
                request.MeetingID,
                request.User,
            );
            if (snapshotLookup.status === 'error') {
                return {
                    Success: false,
                    ErrorMessage: snapshotLookup.reason,
                    OnlineMeetingUrl: null,
                    CalendarSynced: false,
                };
            }
            if (snapshotLookup.status === 'not_found') {
                return {
                    Success: false,
                    ErrorMessage: `Meeting ${request.MeetingID} was not found during serialized synchronization.`,
                    OnlineMeetingUrl: null,
                    CalendarSynced: false,
                };
            }
            const snapshot = snapshotLookup.row;
            if (snapshot.Status === 'Draft') {
                return null;
            }
            // H-02: Provisioning must never route a concurrently cancelled or completed meeting into cancellation/creation.
            if (snapshot.Status === 'Cancelled' || snapshot.Status === 'Completed') {
                return {
                    Success: false,
                    ErrorMessage: `Cannot provision a join link for a ${snapshot.Status.toLowerCase()} meeting.`,
                    OnlineMeetingUrl: null,
                    CalendarSynced: false,
                };
            }

            // H-03: Require a confirmed resolved organizer account before accepting any active-link shortcut.
            const organizerLookup = await TasksCalendarProviderResolver.ResolveOrganizerTarget(
                request.Provider,
                snapshot.OrganizerPersonID,
                request.User,
            );
            if (organizerLookup.status === 'error') {
                return {
                    Success: false,
                    ErrorMessage: organizerLookup.reason,
                    OnlineMeetingUrl: null,
                    CalendarSynced: false,
                };
            }
            if (organizerLookup.status === 'missing') {
                return {
                    Success: false,
                    ErrorMessage: `Meeting ${request.MeetingID} has no organizer email or SharedCalendarMailbox for calendar sync.`,
                    OnlineMeetingUrl: null,
                    CalendarSynced: false,
                };
            }

            const accountIdentifier = organizerLookup.target.Identifier.trim();
            const priorPartial = CollaborationPartialCalendarSyncGuard.Instance.Get(
                request.Provider,
                request.MeetingID,
                effectiveProviderName,
                accountIdentifier,
            );
            const priorFailedUpdate = CollaborationPartialCalendarSyncGuard.Instance.GetFailedUpdate(
                request.Provider,
                request.MeetingID,
                effectiveProviderName,
                accountIdentifier,
            );

            const linkLookup = await TasksCalendarProviderResolver.LookupActiveMeetingCalendarLink(
                request.Provider,
                request.MeetingID,
                {
                    providerName: effectiveProviderName,
                    accountIdentifier,
                },
            );

            if (linkLookup.status === 'indeterminate') {
                CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                    request.Provider,
                    request.MeetingID,
                    linkLookup.reason,
                    effectiveProviderName,
                    accountIdentifier,
                );
                if (priorPartial) {
                    return {
                        Success: false,
                        ErrorMessage: priorPartial.ErrorMessage,
                        OnlineMeetingUrl: priorPartial.OnlineMeetingUrl,
                        CalendarSynced: true,
                        PartialCalendarSync: true,
                    };
                }
                LogError(
                    `BizAppsTasksMeetingCalendarSyncDelegate: aborting syncMeeting for ${request.MeetingID} because active link status is indeterminate: ${linkLookup.reason}`,
                );
                return {
                    Success: false,
                    ErrorMessage: linkLookup.reason,
                    OnlineMeetingUrl: null,
                    CalendarSynced: false,
                };
            }

            let hasConfirmedActiveLink = false;
            let confirmedActivePersistedUrl: string | null = null;
            if (linkLookup.status === 'active') {
                hasConfirmedActiveLink = true;
                const persistedUrl = await TasksCalendarProviderResolver.ReadPersistedMeetingJoinUrl(
                    request.Provider,
                    request.MeetingID,
                    request.User,
                );
                confirmedActivePersistedUrl = persistedUrl;
                if (priorPartial) {
                    const urlStillUnpersisted =
                        priorPartial.UnpersistedJoinUrl !== null &&
                        sanitizeProvisionedJoinUrl(persistedUrl) !== priorPartial.UnpersistedJoinUrl;
                    if (priorPartial.LinkSaveFailed || urlStillUnpersisted) {
                        return {
                            Success: false,
                            ErrorMessage: priorPartial.ErrorMessage,
                            OnlineMeetingUrl:
                                priorPartial.UnpersistedJoinUrl ?? persistedUrl ?? priorPartial.OnlineMeetingUrl,
                            CalendarSynced: true,
                            PartialCalendarSync: true,
                        };
                    }
                }
                if (!priorFailedUpdate) {
                    CollaborationPartialCalendarSyncGuard.Instance.Clear(
                        request.Provider,
                        request.MeetingID,
                        effectiveProviderName,
                        accountIdentifier,
                    );
                    return {
                        Success: true,
                        OnlineMeetingUrl: persistedUrl,
                        CalendarSynced: true,
                    };
                }
            }

            if (linkLookup.status === 'absent' && priorPartial && priorPartial.LinkSaveFailed) {
                return {
                    Success: false,
                    ErrorMessage: priorPartial.ErrorMessage,
                    OnlineMeetingUrl: priorPartial.OnlineMeetingUrl,
                    CalendarSynced: true,
                    PartialCalendarSync: true,
                };
            }

            let syncResult: MeetingCalendarLinkedEventResultLike | null;
            try {
                const service = this.serviceFactory(request.Provider);
                syncResult = await service.syncMeeting(request.MeetingID, request.User, syncOptions);
            } catch (error) {
                const msg = error instanceof Error ? error.message : String(error);
                CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                    request.Provider,
                    request.MeetingID,
                    msg,
                    effectiveProviderName,
                    accountIdentifier,
                );
                LogError(
                    `BizAppsTasksMeetingCalendarSyncDelegate: syncMeeting failed for meeting ${request.MeetingID}: ${msg}`,
                );
                // M-04: If an active calendar link already exists, preserve CalendarSynced=true so duplicate .ics is never offered.
                return {
                    Success: false,
                    ErrorMessage: msg,
                    OnlineMeetingUrl: hasConfirmedActiveLink ? confirmedActivePersistedUrl : null,
                    CalendarSynced: hasConfirmedActiveLink,
                    ...(hasConfirmedActiveLink ? { PartialCalendarSync: true } : {}),
                };
            }

            if (syncResult === null) {
                // M-03: Preserve confirmed existing active-link state even if a retry returns null.
                if (hasConfirmedActiveLink) {
                    return {
                        Success: false,
                        ErrorMessage: 'Calendar synchronization returned no result while an active calendar link already exists.',
                        OnlineMeetingUrl: confirmedActivePersistedUrl,
                        CalendarSynced: true,
                        PartialCalendarSync: true,
                    };
                }
                return null;
            }

            const structured = structuredOutcomeByResult.get(syncResult);
            if (!syncResult.Success) {
                const partialMutation =
                    structured?.partialMutation === true ||
                    Boolean(syncResult.Event) ||
                    Boolean(syncResult.Link) ||
                    (typeof syncResult.ErrorMessage === 'string' &&
                        /the (?:event was created|calendar was changed) but (?:its|the) link was not saved/i.test(
                            syncResult.ErrorMessage,
                        ));
                const partialUrl =
                    structured?.onlineMeetingUrl ??
                    (typeof syncResult.Event?.OnlineMeetingUrl === 'string' &&
                    syncResult.Event.OnlineMeetingUrl.trim().length > 0
                        ? syncResult.Event.OnlineMeetingUrl.trim()
                        : null);
                const errorMessage =
                    structured?.errorMessage || syncResult.ErrorMessage || 'BizApps Tasks calendar sync failed.';
                if (partialMutation) {
                    const existingGuard = CollaborationPartialCalendarSyncGuard.Instance.Get(
                        request.Provider,
                        request.MeetingID,
                        effectiveProviderName,
                        accountIdentifier,
                    );
                    if (!existingGuard) {
                        const linkSaveFailed = structured ? structured.linkSaveFailed : !syncResult.Link;
                        const safePartialUrl = sanitizeProvisionedJoinUrl(partialUrl);
                        CollaborationPartialCalendarSyncGuard.Instance.Record(request.Provider, request.MeetingID, {
                            ProviderName: effectiveProviderName,
                            AccountIdentifier: accountIdentifier,
                            ErrorMessage: errorMessage,
                            OnlineMeetingUrl: safePartialUrl,
                            LinkSaveFailed: linkSaveFailed,
                            UnpersistedJoinUrl: linkSaveFailed ? null : safePartialUrl,
                            DetectedAtIso: new Date().toISOString(),
                        });
                    }
                } else {
                    CollaborationPartialCalendarSyncGuard.Instance.RecordFailedUpdate(
                        request.Provider,
                        request.MeetingID,
                        errorMessage,
                        effectiveProviderName,
                        accountIdentifier,
                    );
                }
                // M-04: Preserve confirmed existing calendar event state across failed updates so duplicate .ics is never offered.
                const calendarAlreadySynced = partialMutation || hasConfirmedActiveLink;
                return {
                    Success: false,
                    ErrorMessage: errorMessage,
                    OnlineMeetingUrl: partialMutation
                        ? partialUrl
                        : hasConfirmedActiveLink
                          ? confirmedActivePersistedUrl
                          : null,
                    CalendarSynced: calendarAlreadySynced,
                    ...(calendarAlreadySynced ? { PartialCalendarSync: true } : {}),
                };
            }

            const currentPartial = CollaborationPartialCalendarSyncGuard.Instance.Get(
                request.Provider,
                request.MeetingID,
                effectiveProviderName,
                accountIdentifier,
            );
            if (currentPartial?.UnpersistedJoinUrl) {
                const persistedCheck = sanitizeProvisionedJoinUrl(
                    await TasksCalendarProviderResolver.ReadPersistedMeetingJoinUrl(
                        request.Provider,
                        request.MeetingID,
                        request.User,
                    ),
                );
                if (persistedCheck !== currentPartial.UnpersistedJoinUrl) {
                    return {
                        Success: false,
                        ErrorMessage: currentPartial.ErrorMessage,
                        OnlineMeetingUrl: currentPartial.UnpersistedJoinUrl,
                        CalendarSynced: true,
                        PartialCalendarSync: true,
                    };
                }
            }

            CollaborationPartialCalendarSyncGuard.Instance.Clear(
                request.Provider,
                request.MeetingID,
                effectiveProviderName,
                accountIdentifier,
            );

            if (structured?.withheldUnsafeJoinUrl) {
                return {
                    Success: true,
                    OnlineMeetingUrl: null,
                    CalendarSynced: true,
                    WithheldUnsafeJoinUrl: true,
                };
            }

            let onlineMeetingUrl =
                typeof syncResult.Event?.OnlineMeetingUrl === 'string' &&
                syncResult.Event.OnlineMeetingUrl.trim().length > 0
                    ? syncResult.Event.OnlineMeetingUrl.trim()
                    : null;

            if (!onlineMeetingUrl) {
                onlineMeetingUrl = await TasksCalendarProviderResolver.ReadPersistedMeetingJoinUrl(
                    request.Provider,
                    request.MeetingID,
                    request.User,
                );
            }

            return {
                Success: true,
                OnlineMeetingUrl: onlineMeetingUrl,
                CalendarSynced: true,
            };
        });
    }
}

/**
 * Ensures Collaboration's calendar `BaseRemotableOperation` classes are retained, installs
 * the shared {@link InstallMeetingCalendarPartialSyncGuard} on `MeetingCalendarSyncService`
 * and `CalendarEventLinks`, and registers the canonical {@link TasksMeetingCalendarJoinLinkProvisioner}
 * backed by {@link BizAppsTasksMeetingCalendarSyncDelegate} in the canonical bridge slot.
 *
 * Never overwrites an explicit custom override registered via
 * `RegisterCollaborationCalendarProvisioner(...)`.
 */
export function EnsureCollaborationMeetingCalendarBridgeRegistered(
    delegate?: TasksMeetingCalendarSyncDelegate,
): void {
    LoadCollaborationCalendarOperations();
    InstallMeetingCalendarPartialSyncGuard();
    if (delegate || !GetCollaborationMeetingCalendarBridge()) {
        RegisterCollaborationMeetingCalendarBridge(
            new TasksMeetingCalendarJoinLinkProvisioner(
                delegate ?? new BizAppsTasksMeetingCalendarSyncDelegate(),
            ),
        );
    }
}
