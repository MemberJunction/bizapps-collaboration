/**
 * CollaborationEngineBase — browser-safe metadata engine for BizApps Collaboration
 * (modeled on AIEngineBase and AccountingEngineBase, punch list 2 item 54).
 *
 * Caches, with CacheLocal: true, the Collaboration metadata every seated person can read:
 * - Space Types
 * - Space Type Statuses (stage 1: the statuses each type declares; a participant reads the active types' rows)
 * - Space Role Types
 * - Application Settings
 *
 * MemberJunction's BaseEngine loads an engine's entities all or nothing, so what a Space Participant has no read on (the
 * authorization catalog, the app- and type-level grants) lives in CollaborationAdminEngineBase:
 * a guest's workspace must not fail because an engine also wanted a staff-only row.
 *
 * Provides typed getters and O(1) lookups by ID and code, reset on reload. The rights checks read MemberJunction's metadata.
 */

import {
    AuthorizationEvaluator,
    type AuthorizationInfo,
    type BaseEntity,
    BaseEngine,
    type BaseEnginePropertyConfig,
    CompositeKey,
    type IMetadataProvider,
    LogError,
    Metadata,
    RegisterForStartup,
    RunView,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { UUIDsEqual } from '@memberjunction/global';
import {
    type AgentRetrieval,
    type CollaborationSettings,
    DEFAULT_COLLABORATION_SETTINGS,
    defaultStatus,
    type EffectiveSpaceConfiguration,
    isReceiptAuthorizedByLiveSources,
    isSourceReceiptBand,
    type LiveKnowledgeSourceGrantInput,
    type LiveReceiptSourceSnapshot,
    type LiveSpaceChainNodeInput,
    type LiveSpaceTypeConfigInput,
    type MemberSnapshot,
    membershipReaches,
    MissingAppSettingsError,
    normalizeReceiptUuid,
    type ResolvedCollaborationSettings,
    resolveEffectiveKnowledgeSourceBandsBySpace,
    type SourceReceiptBand,
    type SpaceNode,
    type SpaceStatusReach,
    stripRecordKeyPrefix,
    ValidateCollaborationSettings,
} from '@mj-biz-apps/collaboration-core';
import {
    CollaborationClient,
    hasExecuteGQL,
    type mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType,
    type mjBizAppsCollaborationSpaceRoleTypeEntity,
    type mjBizAppsCollaborationSpaceTypeEntity,
    type mjBizAppsCollaborationSpaceTypeStatusEntity,
    SpaceSubtypeDirectory,
} from '@mj-biz-apps/collaboration-entities';
import type { MJApplicationSettingEntity } from '@memberjunction/core-entities';
import {
    ADVANCE_SPACE_NOTICE_WATERMARK_OPERATION_KEY,
    type AdvanceSpaceNoticeWatermarkInput,
    type AdvanceSpaceNoticeWatermarkResult,
    GET_SPACE_NOTICES_OPERATION_KEY,
    GET_SPACE_UNREAD_NOTICE_COUNTS_OPERATION_KEY,
    type GetSpaceNoticesInput,
    type GetSpaceNoticesResult,
    type GetSpaceUnreadNoticeCountsInput,
    type GetSpaceUnreadNoticeCountsResult,
    invokeCollaborationRemoteOperation,
    PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
    type PublishSpaceNoticeEventInput,
    type PublishSpaceNoticeEventResult,
} from './space-notices.js';
import {
    GET_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
    type GetUserNotificationPreferencesInput,
    type GetUserNotificationPreferencesResult,
    invokeCollaborationNotificationOperation,
    readCollaborationPreferencesFromUserInfoEngine,
    ROUTE_COLLABORATION_NOTIFICATIONS_OPERATION_KEY,
    type RouteCollaborationNotificationsInput,
    type RouteCollaborationNotificationsResult,
    UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
    type UpdateUserNotificationPreferencesInput,
    type UpdateUserNotificationPreferencesResult,
    writeCollaborationPreferencesToUserInfoEngine,
} from './notifications.js';
import {
    invokeCollaborationDigestOperation,
    PREVIEW_SCOPED_SPACE_DIGEST_OPERATION_KEY,
    type PreviewScopedSpaceDigestInput,
    type PreviewScopedSpaceDigestResult,
    RUN_SCOPED_SPACE_DIGESTS_OPERATION_KEY,
    type RunScopedSpaceDigestsInput,
    type RunScopedSpaceDigestsResult,
    UPDATE_SPACE_DIGEST_CHECKPOINT_OPERATION_KEY,
    type UpdateSpaceDigestCheckpointInput,
    type UpdateSpaceDigestCheckpointResult,
} from './space-digests.js';
import type {
    CollaborationUserNotificationPreferences,
    CollaborationUserNotificationPreferencesPatch,
} from '@mj-biz-apps/collaboration-core';

const normalizeKey = (key: string | null | undefined): string => (key ?? '').trim().toLowerCase();

export const COLLABORATION_APP_ID = '94F5906B-38AB-4A9F-BFCA-3D395BBBC198';
export const COLLABORATION_SETTINGS_NAME = 'CollaborationSettings';

/** The application's settings row exists but doesn't validate. Settings-dependent writes and turns refuse until it is fixed. */
export class InvalidAppSettingsError extends Error {
    constructor(public readonly Errors: readonly string[]) {
        super(`The application's CollaborationSettings are invalid: ${Errors.join('; ')}`);
        this.name = 'InvalidAppSettingsError';
    }
}

/** The parts of a role type the seat rules read. The engine's own role types satisfy it; a test can pass plain values. */
export interface RoleTypeFlags {
    Level: number;
    MaxGrantableLevel: number;
    CanInvite: boolean;
    CanPromoteBand: boolean;
    CanSeeTeamBand: boolean;
    IsOwnerRole: boolean;
    CanContribute: boolean;
}

/** Minimal space projection cached per-user for reachability and parent/child hierarchy lookups. */
export interface CachedSpaceReachRow {
    ID: string;
    ParentID: string | null;
    /** The organization the space belongs to (a sub-space carries its root's). Absent when a caller primes rows read without it. */
    OrganizationID?: string | null;
    SpaceTypeID: string | null;
    InheritsMembership: boolean;
    OwnerID: string;
    AgentRetrieval?: AgentRetrieval;
    AllowParentAssignees?: boolean;
    ClosedAt: string | null;
    StatusID: string | null;
}

/** Minimal active Space Member row cached per-user for seat lookups. */
export interface CachedUserSpaceMemberRow {
    SpaceID: string;
    UserID: string;
    Status: MemberSnapshot['status'];
    Band: MemberSnapshot['band'];
    SpaceRoleTypeID: string;
}

interface UserProviderSpaceCache {
    epoch: number;
    userId: string;
    spacesById: Map<string, CachedSpaceReachRow>;
    childrenByParentId: Map<string, CachedSpaceReachRow[]>;
    allSpacesLoaded: boolean;
    membersBySpaceId: Map<string, CachedUserSpaceMemberRow[]>;
    allMembersLoaded: boolean;
    reachedSeatByKey: Map<string, ReturnType<typeof membershipReaches>>;
}

@RegisterForStartup()
export class CollaborationEngineBase extends BaseEngine<CollaborationEngineBase> {
    private _activeProvider: IMetadataProvider | null = null;
    private _lastConfiguredUserId = '';
    private _spaceTypes: mjBizAppsCollaborationSpaceTypeEntity[] = [];
    private _spaceTypeStatuses: mjBizAppsCollaborationSpaceTypeStatusEntity[] = [];
    private _spaceRoleTypes: mjBizAppsCollaborationSpaceRoleTypeEntity[] = [];
    private _applicationSettings: MJApplicationSettingEntity[] = [];

    // O(1) memoized lookup indexes, reset on reload in AdditionalLoading()
    private _spaceTypesById: Map<string, mjBizAppsCollaborationSpaceTypeEntity> | null = null;
    private _spaceTypesByCode: Map<string, mjBizAppsCollaborationSpaceTypeEntity> | null = null;
    private _spaceRoleTypesById: Map<string, mjBizAppsCollaborationSpaceRoleTypeEntity> | null = null;
    private _spaceRoleTypesByCode: Map<string, mjBizAppsCollaborationSpaceRoleTypeEntity> | null = null;
    private _statusesById: Map<string, mjBizAppsCollaborationSpaceTypeStatusEntity> | null = null;
    private _statusesByType: Map<string, mjBizAppsCollaborationSpaceTypeStatusEntity[]> | null = null;
    private _cachedParsedSettings: CollaborationSettings | null | undefined = undefined;

    // Per-provider, per-user memoized caches for reachable spaces, caller memberships, and ReachedSeat results.
    // Automatically reset whenever the active userId changes (e.g. persona impersonation) or cache epoch increments.
    private _providerUserCaches = new WeakMap<IMetadataProvider, UserProviderSpaceCache>();
    private _lastActiveCache: UserProviderSpaceCache | null = null;
    private _userCacheEpoch = 0;

    public static get Instance(): CollaborationEngineBase {
        return super.getInstance<CollaborationEngineBase>();
    }

    /**
     * Follows the active provider passed to `Config()`, falling back to `super.ProviderToUse`
     * (`Metadata.Provider`). Keeps multi-provider servers and browser impersonation sessions isolated.
     */
    public override get ProviderToUse(): IMetadataProvider {
        return this._activeProvider ?? super.ProviderToUse;
    }

    public async Config(
        forceRefresh?: boolean,
        contextUser?: UserInfo,
        provider?: IMetadataProvider
    ): Promise<void> {
        const md = provider ?? Metadata.Provider;
        this._activeProvider = md;
        const nextUserId = normalizeKey((contextUser ?? md.CurrentUser)?.ID);
        if (nextUserId !== this._lastConfiguredUserId) {
            this._lastConfiguredUserId = nextUserId;
            this.ClearUserCaches();
        }
        const params: Array<Partial<BaseEnginePropertyConfig>> = [
            {
                PropertyName: '_spaceTypes',
                EntityName: 'MJ_BizApps_Collaboration: Space Types',
                CacheLocal: true,
            },
            {
                PropertyName: '_spaceTypeStatuses',
                EntityName: 'MJ_BizApps_Collaboration: Space Type Status',
                CacheLocal: true,
                OrderBy: 'Sequence',
            },
            {
                PropertyName: '_spaceRoleTypes',
                EntityName: 'MJ_BizApps_Collaboration: Space Role Types',
                CacheLocal: true,
                OrderBy: 'Level DESC',
            },
            {
                PropertyName: '_applicationSettings',
                EntityName: 'MJ: Application Settings',
                CacheLocal: true,
            },
        ];

        return await this.Load(params, md, forceRefresh ?? false, contextUser);
    }

    protected override async AdditionalLoading(contextUser?: UserInfo): Promise<void> {
        // Invalidate memoized lookup indexes on initial load and any reload
        this._spaceTypesById = null;
        this._spaceTypesByCode = null;
        this._spaceRoleTypesById = null;
        this._spaceRoleTypesByCode = null;
        this._statusesById = null;
        this._statusesByType = null;
        this._cachedParsedSettings = undefined;
        this._settingsError = null;
        this.ClearUserCaches();
        // The subtype each space type names, for the Spaces subtype resolver: it answers a load's hint from memory, never by a read
        SpaceSubtypeDirectory.Instance.Replace(this.SpaceTypes.map((type) => ({ ID: type.ID, SpaceExtensionEntity: type.SpaceExtensionEntity })));
    }

    // ─── Per-User Reachability & Hierarchy Caches ──────────────────────────────

    /**
     * Clears all per-user memoized space, membership, and `ReachedSeat` caches across all providers.
     * Call on sign-out, persona switch, or full reload.
     */
    public ClearUserCaches(): void {
        this._userCacheEpoch += 1;
        this._lastActiveCache = null;
    }

    /**
     * Invalidates cached space/membership/seat data after space or member create/update/delete.
     * When `spaceId` is provided, drops that space's cached row and any derived `ReachedSeat` / child-hierarchy entries
     * (since descendant spaces may inherit from `spaceId`); when omitted, clears all user caches.
     */
    public InvalidateSpaceCache(spaceId?: string | null): void {
        if (!spaceId) {
            this.ClearUserCaches();
            return;
        }
        const key = normalizeKey(spaceId);
        if (!key) {
            this.ClearUserCaches();
            return;
        }
        const active = this._lastActiveCache;
        if (active && active.epoch === this._userCacheEpoch) {
            active.spacesById.delete(key);
            active.childrenByParentId.clear();
            active.allSpacesLoaded = false;
            active.membersBySpaceId.delete(key);
            active.allMembersLoaded = false;
            active.reachedSeatByKey.clear();
            // Rebuild parent->children index from remaining cached spaces
            for (const row of active.spacesById.values()) {
                this.indexChildSpace(active.childrenByParentId, row);
            }
        } else {
            this.ClearUserCaches();
        }
    }

    private getUserCache(provider: IMetadataProvider, userId: string): UserProviderSpaceCache {
        const normalizedUserId = normalizeKey(userId);
        let entry = this._providerUserCaches.get(provider);
        if (!entry || entry.epoch !== this._userCacheEpoch || entry.userId !== normalizedUserId) {
            entry = {
                epoch: this._userCacheEpoch,
                userId: normalizedUserId,
                spacesById: new Map<string, CachedSpaceReachRow>(),
                childrenByParentId: new Map<string, CachedSpaceReachRow[]>(),
                allSpacesLoaded: false,
                membersBySpaceId: new Map<string, CachedUserSpaceMemberRow[]>(),
                allMembersLoaded: false,
                reachedSeatByKey: new Map<string, ReturnType<typeof membershipReaches>>(),
            };
            this._providerUserCaches.set(provider, entry);
        }
        this._lastActiveCache = entry;
        return entry;
    }

    private indexChildSpace(childrenByParentId: Map<string, CachedSpaceReachRow[]>, row: CachedSpaceReachRow): void {
        const parentKey = row.ParentID ? normalizeKey(row.ParentID) : '__root__';
        const list = childrenByParentId.get(parentKey) ?? [];
        const rowKey = normalizeKey(row.ID);
        if (!list.some((existing) => normalizeKey(existing.ID) === rowKey)) {
            list.push(row);
            childrenByParentId.set(parentKey, list);
        }
    }

    /**
     * Primes the per-user reachable spaces map and child hierarchy from an already-fetched Spaces list
     * (e.g. `CollaborationSectionComponent`'s initial space load) so subsequent `ReachedSeat` and child
     * lookups require zero extra `RunView` round-trips.
     */
    public PrimeReachableSpacesCache(
        user: UserInfo,
        spaces: readonly CachedSpaceReachRow[],
        provider?: IMetadataProvider,
    ): void {
        if (!user?.ID) return;
        const md = provider ?? this.ProviderToUse;
        const cache = this.getUserCache(md, user.ID);
        cache.spacesById.clear();
        cache.childrenByParentId.clear();
        for (const s of spaces) {
            if (!s.ID) continue;
            cache.spacesById.set(normalizeKey(s.ID), s);
            this.indexChildSpace(cache.childrenByParentId, s);
        }
        cache.allSpacesLoaded = true;
        cache.reachedSeatByKey.clear();
    }

    /**
     * Primes the per-user active `Space Members` rows cache so subsequent `ReachedSeat` checks
     * resolve caller seats in memory without issuing serial `RunView` queries.
     */
    public PrimeUserSpaceMembershipsCache(
        user: UserInfo,
        memberships: readonly CachedUserSpaceMemberRow[],
        provider?: IMetadataProvider,
        isComplete = true,
    ): void {
        if (!user?.ID) return;
        const md = provider ?? this.ProviderToUse;
        const cache = this.getUserCache(md, user.ID);
        const normalizedUserId = normalizeKey(user.ID);
        if (isComplete) {
            cache.membersBySpaceId.clear();
            cache.allMembersLoaded = true;
        }
        for (const m of memberships) {
            if (!m.SpaceID || normalizeKey(m.UserID) !== normalizedUserId) continue;
            const spaceKey = normalizeKey(m.SpaceID);
            const list = cache.membersBySpaceId.get(spaceKey) ?? [];
            list.push(m);
            cache.membersBySpaceId.set(spaceKey, list);
        }
        cache.reachedSeatByKey.clear();
    }

    /**
     * Returns the caller's reachable `Spaces` map (keyed by normalized lowercase Space ID), memoized per user.
     */
    public async GetReachableSpaces(
        user: UserInfo,
        provider?: IMetadataProvider,
        options?: { forceRefresh?: boolean },
    ): Promise<ReadonlyMap<string, CachedSpaceReachRow>> {
        if (!user?.ID) return new Map();
        const md = provider ?? this.ProviderToUse;
        const cache = this.getUserCache(md, user.ID);
        if (cache.allSpacesLoaded && !options?.forceRefresh) {
            return cache.spacesById;
        }
        const rv = RunView.FromMetadataProvider(md);
        const res = await rv.RunView<CachedSpaceReachRow>({
            EntityName: 'MJ_BizApps_Collaboration: Spaces',
            Fields: ['ID', 'ParentID', 'OrganizationID', 'SpaceTypeID', 'InheritsMembership', 'OwnerID', 'AgentRetrieval', 'AllowParentAssignees', 'ClosedAt', 'StatusID'],
            ResultType: 'simple',
            // row-cap-ok: bounded by caller's reachable spaces catalog
            MaxRows: 2000,
        }, user);
        if (res.Success && res.Results) {
            this.PrimeReachableSpacesCache(user, res.Results, md);
        }
        return cache.spacesById;
    }

    /**
     * Returns direct child spaces of `parentSpaceId` (or top-level spaces when `parentSpaceId` is null)
     * from the memoized per-user hierarchy cache.
     */
    public async GetChildSpaces(
        user: UserInfo,
        parentSpaceId: string | null,
        provider?: IMetadataProvider,
        options?: { forceRefresh?: boolean },
    ): Promise<readonly CachedSpaceReachRow[]> {
        if (!user?.ID) return [];
        const md = provider ?? this.ProviderToUse;
        await this.GetReachableSpaces(user, md, options);
        const cache = this.getUserCache(md, user.ID);
        const key = parentSpaceId ? normalizeKey(parentSpaceId) : '__root__';
        return cache.childrenByParentId.get(key) ?? [];
    }

    /**
     * Returns the caller's active `Space Members` rows across all reachable spaces, memoized per user.
     */
    public async GetUserSpaceMemberships(
        user: UserInfo,
        provider?: IMetadataProvider,
        options?: { forceRefresh?: boolean },
    ): Promise<readonly CachedUserSpaceMemberRow[]> {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!user?.ID || !uuidRegex.test(user.ID.trim())) return [];
        const md = provider ?? this.ProviderToUse;
        const cache = this.getUserCache(md, user.ID);
        if (cache.allMembersLoaded && !options?.forceRefresh) {
            const all: CachedUserSpaceMemberRow[] = [];
            for (const rows of cache.membersBySpaceId.values()) all.push(...rows);
            return all;
        }
        const rv = RunView.FromMetadataProvider(md);
        const res = await rv.RunView<CachedUserSpaceMemberRow>({
            EntityName: 'MJ_BizApps_Collaboration: Space Members',
            ExtraFilter: `UserID = '${user.ID}' AND Status = 'Active'`,
            Fields: ['SpaceID', 'UserID', 'Status', 'Band', 'SpaceRoleTypeID'],
            ResultType: 'simple',
            // row-cap-ok: bounded by caller's active space memberships
            MaxRows: 2000,
        }, user);
        if (res.Success && res.Results) {
            this.PrimeUserSpaceMembershipsCache(user, res.Results, md, true);
            return res.Results;
        }
        return [];
    }

    // ─── Collections ───────────────────────────────────────────────────────────

    public get SpaceTypes(): mjBizAppsCollaborationSpaceTypeEntity[] {
        return this.GetConfigData<mjBizAppsCollaborationSpaceTypeEntity>('_spaceTypes');
    }

    public get SpaceTypeStatuses(): mjBizAppsCollaborationSpaceTypeStatusEntity[] {
        return this.GetConfigData<mjBizAppsCollaborationSpaceTypeStatusEntity>('_spaceTypeStatuses');
    }

    public get SpaceRoleTypes(): mjBizAppsCollaborationSpaceRoleTypeEntity[] {
        return this.GetConfigData<mjBizAppsCollaborationSpaceRoleTypeEntity>('_spaceRoleTypes');
    }

    public get ApplicationSettings(): MJApplicationSettingEntity[] {
        return this.GetConfigData<MJApplicationSettingEntity>('_applicationSettings');
    }

    // ─── Lookups by ID and Code ────────────────────────────────────────────────

    private ensureSpaceTypeMaps(): void {
        if (!this._spaceTypesById || !this._spaceTypesByCode) {
            const byId = new Map<string, mjBizAppsCollaborationSpaceTypeEntity>();
            const byCode = new Map<string, mjBizAppsCollaborationSpaceTypeEntity>();
            for (const t of this.SpaceTypes) {
                if (t.ID) byId.set(normalizeKey(t.ID), t);
                if (t.Code) byCode.set(normalizeKey(t.Code), t);
            }
            this._spaceTypesById = byId;
            this._spaceTypesByCode = byCode;
        }
    }

    public SpaceTypeById(id: string | null | undefined): mjBizAppsCollaborationSpaceTypeEntity | undefined {
        if (!id) return undefined;
        this.ensureSpaceTypeMaps();
        return this._spaceTypesById?.get(normalizeKey(id));
    }

    public SpaceTypeByCode(code: string | null | undefined): mjBizAppsCollaborationSpaceTypeEntity | undefined {
        if (!code) return undefined;
        this.ensureSpaceTypeMaps();
        return this._spaceTypesByCode?.get(normalizeKey(code));
    }

    private ensureSpaceRoleTypeMaps(): void {
        if (!this._spaceRoleTypesById || !this._spaceRoleTypesByCode) {
            const byId = new Map<string, mjBizAppsCollaborationSpaceRoleTypeEntity>();
            const byCode = new Map<string, mjBizAppsCollaborationSpaceRoleTypeEntity>();
            for (const r of this.SpaceRoleTypes) {
                if (r.ID) byId.set(normalizeKey(r.ID), r);
                if (r.Code) byCode.set(normalizeKey(r.Code), r);
            }
            this._spaceRoleTypesById = byId;
            this._spaceRoleTypesByCode = byCode;
        }
    }

    public SpaceRoleTypeById(id: string | null | undefined): mjBizAppsCollaborationSpaceRoleTypeEntity | undefined {
        if (!id) return undefined;
        this.ensureSpaceRoleTypeMaps();
        return this._spaceRoleTypesById?.get(normalizeKey(id));
    }

    public SpaceRoleTypeByCode(code: string | null | undefined): mjBizAppsCollaborationSpaceRoleTypeEntity | undefined {
        if (!code) return undefined;
        this.ensureSpaceRoleTypeMaps();
        return this._spaceRoleTypesByCode?.get(normalizeKey(code));
    }

    // ─── Statuses ──────────────────────────────────────────────────────────────

    private ensureStatusMaps(): void {
        if (!this._statusesById || !this._statusesByType) {
            const byId = new Map<string, mjBizAppsCollaborationSpaceTypeStatusEntity>();
            const byType = new Map<string, mjBizAppsCollaborationSpaceTypeStatusEntity[]>();
            for (const status of this.SpaceTypeStatuses) {
                if (status.ID) byId.set(normalizeKey(status.ID), status);
                const typeKey = normalizeKey(status.SpaceTypeID);
                const list = byType.get(typeKey) ?? [];
                list.push(status);
                byType.set(typeKey, list);
            }
            for (const list of byType.values()) list.sort((a, b) => a.Sequence - b.Sequence);
            this._statusesById = byId;
            this._statusesByType = byType;
        }
    }

    public StatusById(id: string | null | undefined): mjBizAppsCollaborationSpaceTypeStatusEntity | undefined {
        if (!id) return undefined;
        this.ensureStatusMaps();
        return this._statusesById?.get(normalizeKey(id));
    }

    /** One type's statuses, in sequence order. Empty for a type that declares none yet. */
    public StatusesForType(typeId: string | null | undefined): mjBizAppsCollaborationSpaceTypeStatusEntity[] {
        if (!typeId) return [];
        this.ensureStatusMaps();
        return this._statusesByType?.get(normalizeKey(typeId)) ?? [];
    }

    /** One type's status by code, as the shipped metadata names them ('active', 'paused', 'closed', 'archived'). */
    public StatusByCode(typeId: string | null | undefined, code: string | null | undefined): mjBizAppsCollaborationSpaceTypeStatusEntity | undefined {
        if (!code) return undefined;
        const key = normalizeKey(code);
        return this.StatusesForType(typeId).find((status) => normalizeKey(status.Code) === key);
    }

    /** Where a new space of the type starts: the status marked default, else the lowest in sequence; undefined for a type with none. */
    public DefaultStatusForType(typeId: string | null | undefined): mjBizAppsCollaborationSpaceTypeStatusEntity | undefined {
        return defaultStatus(this.StatusesForType(typeId)) ?? undefined;
    }

    /** The type's first terminal status in sequence order: what a close moves a space to. */
    public FirstTerminalStatusForType(typeId: string | null | undefined): mjBizAppsCollaborationSpaceTypeStatusEntity | undefined {
        return this.StatusesForType(typeId).find((status) => status.IsTerminal);
    }

    /**
     * The status a space is effectively in, as `fnCollaborationSpaceStatuses` works it out: the one it names, else (while it is
     * unstamped) its type's default when open and its type's first terminal status when ClosedAt is set. Undefined for a space
     * whose type declares no statuses, which the rules then read from ClosedAt alone.
     */
    public EffectiveStatusForSpace(space: { StatusID?: string | null; SpaceTypeID?: string | null; ClosedAt?: string | Date | null }): mjBizAppsCollaborationSpaceTypeStatusEntity | undefined {
        const named = this.StatusById(space.StatusID);
        if (named) return named;
        return space.ClosedAt ? this.FirstTerminalStatusForType(space.SpaceTypeID) : this.DefaultStatusForType(space.SpaceTypeID);
    }

    /** The reach of a space's effective status, for a `SpaceNode`; null when its type has no statuses yet. */
    public StatusReachForSpace(space: { StatusID?: string | null; SpaceTypeID?: string | null; ClosedAt?: string | Date | null }): SpaceStatusReach | null {
        const status = this.EffectiveStatusForSpace(space);
        return status ? { ReadOnly: !!status.ReadOnly, Visible: !!status.Visible, AgentRetrieval: !!status.AgentRetrieval } : null;
    }

    // ─── Settings ──────────────────────────────────────────────────────────────

    public GetApplicationSetting(name: string): string | undefined {
        const needle = normalizeKey(name);
        const match = this.ApplicationSettings.find(
            s =>
                (UUIDsEqual(s.ApplicationID, COLLABORATION_APP_ID) ||
                    normalizeKey(s.Application) === 'collaboration') &&
                normalizeKey(s.Name) === needle
        );
        return match?.Value ?? undefined;
    }

    /** Whichever error the first read of the row threw, so every later read says the same thing until a reload clears it */
    private _settingsError: MissingAppSettingsError | InvalidAppSettingsError | null = null;

    public get CollaborationSettings(): CollaborationSettings {
        if (this._cachedParsedSettings !== undefined) {
            if (this._cachedParsedSettings === null) {
                throw this._settingsError ?? new MissingAppSettingsError();
            }
            return this._cachedParsedSettings;
        }

        const raw =
            this.GetApplicationSetting(COLLABORATION_SETTINGS_NAME) ??
            this.GetApplicationSetting('Settings');

        if (!raw) {
            return this.refuseSettings(new MissingAppSettingsError());
        }

        let parsed: object | string | number | boolean | null = null;
        try {
            parsed = typeof raw === 'string' ? (JSON.parse(raw) as object) : raw;
        } catch (e) {
            const message = `Failed to parse CollaborationSettings JSON: ${e instanceof Error ? e.message : String(e)}`;
            LogError(message);
            return this.refuseSettings(new MissingAppSettingsError(message));
        }

        const validation = ValidateCollaborationSettings(parsed, 'app');
        if (!validation.valid) {
            // Fail closed: a row that doesn't validate is not a configuration, and resolving with it would let a typo
            // ('Owner' for 'Owners') quietly widen who may start a conversation
            LogError(`Invalid CollaborationSettings in Application Settings: ${validation.errors.join(', ')}`);
            return this.refuseSettings(new InvalidAppSettingsError(validation.errors));
        }
        this._cachedParsedSettings = parsed as CollaborationSettings;
        return this._cachedParsedSettings;
    }

    private refuseSettings(error: MissingAppSettingsError | InvalidAppSettingsError): never {
        this._cachedParsedSettings = null;
        this._settingsError = error;
        throw error;
    }

    // ─── Authorizations ────────────────────────────────────────────────────────

    /**
     * Resolves a child authorization under the "Collaboration" root authorization strictly.
     * Refuses name-only matches outside the Collaboration hierarchy.
     */
    public FindCollaborationAuthorization(subAuthName: string, provider?: IMetadataProvider): AuthorizationInfo | null {
        const md = provider ?? this.ProviderToUse;
        const auths = md?.Authorizations ?? [];
        const root = auths.find(a => (a.Name ?? '').trim().toLowerCase() === 'collaboration' && !a.ParentID);
        if (root) {
            const child = auths.find(a =>
                (a.Name ?? '').trim().toLowerCase() === subAuthName.trim().toLowerCase() &&
                UUIDsEqual(a.ParentID, root.ID)
            );
            if (child) {
                return child;
            }
        }
        return null;
    }

    /**
     * Checks if a user has the "Configure Space Types" authorization under the "Collaboration" root.
     */
    public UserCanConfigureSpaceTypes(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? this.ProviderToUse;
        const auth = this.FindCollaborationAuthorization('Configure Space Types', md);
        if (!auth) {
            LogError("Missing authorization: 'Configure Space Types'");
            return false;
        }
        return new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md.Authorizations ?? []);
    }

    /**
     * Checks if a user has the "Configure Spaces" authorization under the "Collaboration" root AND
     * holds a role with IsOwnerRole on the specified space (or reaching it via inheritance).
     * If spaceId is null/undefined, authorization alone suffices.
     */
    public async UserCanConfigureSpaces(
        user: UserInfo,
        spaceId?: string | null,
        provider?: IMetadataProvider,
        roleTypeOf: (id: string) => RoleTypeFlags | undefined = (id) => this.SpaceRoleTypeById(id)
    ): Promise<boolean> {
        const md = provider ?? this.ProviderToUse;
        const auth = this.FindCollaborationAuthorization('Configure Spaces', md);
        if (!auth) {
            LogError("Missing authorization: 'Configure Spaces'");
            return false;
        }
        if (!new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md.Authorizations ?? [])) {
            return false;
        }

        if (!spaceId) {
            return true;
        }

        // The status filter applies: on a hidden space the server refuses every change but a status change
        const reached = await this.ReachedSeat(user, spaceId, md, roleTypeOf);
        return !!reached?.role.isOwnerRole;
    }

    /**
     * Whether a user holds the 'Administer Spaces' authorization: the rights beyond an owner's (create or move to a top level,
     * the allow-parent-assignees and agent-retrieval settings, a task for someone seated above its space, backdating a close).
     * Granted by default to the UI, Developer and Integration roles, so nothing changes until a host edits the grants; no check
     * looks at a role's name.
     */
    public UserMayAdministerSpaces(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? this.ProviderToUse;
        const auth = this.FindCollaborationAuthorization('Administer Spaces', md);
        if (!auth) {
            LogError("Missing authorization: 'Administer Spaces'");
            return false;
        }
        return new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md.Authorizations ?? []);
    }

    /**
     * Whether a user holds the 'Administer Spaces of Every Organization' authorization: they may open a top-level space for any
     * organization, not only one their BizApps Common person belongs to. Granted by default to the Developer and Integration roles
     * only; 'Administer Spaces' (held by UI) does not carry it, so an ordinary staff user names only an organization they belong to.
     * Missing, it is refused rather than assumed.
     */
    public UserMayAdministerEveryOrganization(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? Metadata.Provider;
        const auth = this.FindCollaborationAuthorization('Administer Spaces of Every Organization', md);
        if (!auth) {
            LogError("Missing authorization: 'Administer Spaces of Every Organization'");
            return false;
        }
        return new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md.Authorizations ?? []);
    }

    /**
     * Whether a user holds the 'Access Every Space' authorization, allowing space access without holding a seat on the
     * space. Evaluated declaratively via MJ Authorization metadata; fails closed when missing.
     */
    public UserMayAccessEverySpace(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? this.ProviderToUse;
        const auth = this.FindCollaborationAuthorization('Access Every Space', md);
        if (!auth) {
            return false;
        }
        return new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md?.Authorizations ?? []);
    }

    /**
     * Whether a user holds the 'Issue Space Invite Links' authorization (or an ancestor such as 'Collaboration'),
     * evaluated declaratively via MemberJunction Authorization metadata rather than hardcoded role names.
     */
    public UserCanIssueSpaceInviteLinks(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? this.ProviderToUse;
        const auth = this.FindCollaborationAuthorization('Issue Space Invite Links', md);
        if (!auth) {
            return false;
        }
        return new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md?.Authorizations ?? []);
    }

    /**
     * Whether a user holds any staff-level Collaboration authorization ('Administer Spaces', 'Issue Space Invite Links',
     * 'Configure Spaces', or 'Configure Space Types'), evaluated declaratively via MJ Authorization metadata.
     */
    public UserHasStaffAuthorization(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? this.ProviderToUse;
        const auths = md?.Authorizations ?? [];
        const evaluator = new AuthorizationEvaluator();
        for (const name of ['Administer Spaces', 'Issue Space Invite Links', 'Configure Spaces', 'Configure Space Types']) {
            const auth = this.FindCollaborationAuthorization(name, md);
            if (auth && evaluator.UserCanExecuteWithAncestors(auth, user, auths)) {
                return true;
            }
        }
        return false;
    }

    /** Whether a user holds the 'Close and Reopen Spaces' authorization. It is granted apart from 'Configure Spaces', which changes settings. */
    public UserHoldsLifecycleAuthorization(user: UserInfo, provider?: IMetadataProvider): boolean {
        const md = provider ?? this.ProviderToUse;
        const auth = this.FindCollaborationAuthorization('Close and Reopen Spaces', md);
        if (!auth) {
            LogError("Missing authorization: 'Close and Reopen Spaces'");
            return false;
        }
        return new AuthorizationEvaluator().UserCanExecuteWithAncestors(auth, user, md.Authorizations ?? []);
    }

    /**
     * Whether a user may change a space's status (stage 1): the 'Close and Reopen Spaces' authorization AND an owner seat on the
     * space or on an ancestor it inherits from, found with the status filter off, so the owner of a hidden or read-only space is
     * still its owner. Which statuses the space may move to is the type's statuses' business (`statusChangeRefusal`).
     */
    public async UserCanChangeSpaceStatus(
        user: UserInfo,
        spaceId: string,
        provider?: IMetadataProvider,
        roleTypeOf: (id: string) => RoleTypeFlags | undefined = (id) => this.SpaceRoleTypeById(id)
    ): Promise<boolean> {
        const md = provider ?? this.ProviderToUse;
        if (!this.UserHoldsLifecycleAuthorization(user, md)) return false;
        const reached = await this.ReachedSeat(user, spaceId, md, roleTypeOf, true);
        return !!reached?.role.isOwnerRole;
    }

    /**
     * Whether a user may close an open space: the 'Close and Reopen Spaces' authorization AND an owner seat on the space (or on
     * an ancestor it inherits from), with the status filter applied.
     */
    public async UserCanCloseSpace(
        user: UserInfo,
        spaceId: string,
        provider?: IMetadataProvider,
        roleTypeOf: (id: string) => RoleTypeFlags | undefined = (id) => this.SpaceRoleTypeById(id)
    ): Promise<boolean> {
        const md = provider ?? this.ProviderToUse;
        if (!this.UserHoldsLifecycleAuthorization(user, md)) return false;
        const reached = await this.ReachedSeat(user, spaceId, md, roleTypeOf);
        return !!reached?.role.isOwnerRole;
    }

    /**
     * Whether a user may reopen a space (move it from a read-only status back to a writable one): the same right as any status
     * change, found with the status filter off. `UserCanConfigureSpaces` keeps the filter, so on a hidden space an owner may change
     * its status but not configure it.
     *
     * The row filter decides who can read a hidden space: only its `OwnerID`. So in practice this answers true, for the person who
     * asks, only for the `OwnerID` (an owner by seat who isn't it reads no row, and their seat read finds nothing). `OwnerID` gives
     * no write right by itself: it must still hold an owner seat and the authorization.
     */
    public async UserCanReopenSpace(
        user: UserInfo,
        spaceId: string,
        provider?: IMetadataProvider,
        roleTypeOf: (id: string) => RoleTypeFlags | undefined = (id) => this.SpaceRoleTypeById(id)
    ): Promise<boolean> {
        const md = provider ?? this.ProviderToUse;
        if (!this.UserHoldsLifecycleAuthorization(user, md)) return false;
        const reached = await this.ReachedSeat(user, spaceId, md, roleTypeOf, true);
        return !!reached?.role.isOwnerRole;
    }

    /**
     * The seat through which a user reaches a space: their own seat on it, or one on an ancestor it inherits from.
     * Null when they don't reach it, or when the tree or the seats can't be read.
     */
    public async ReachedSeat(
        user: UserInfo,
        spaceId: string,
        provider?: IMetadataProvider,
        roleTypeOf?: (id: string) => RoleTypeFlags | undefined,
        ignoreStatusFilter: boolean = false
    ): Promise<ReturnType<typeof membershipReaches>> {
        const md = provider ?? this.ProviderToUse;
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(spaceId.trim()) || !user?.ID || !uuidRegex.test(user.ID.trim())) {
            return null;
        }

        const useDefaultRoleLookup = !roleTypeOf;
        const resolveRoleType = roleTypeOf ?? ((id: string) => this.SpaceRoleTypeById(id));
        const cache = this.getUserCache(md, user.ID);
        const seatCacheKey = `${normalizeKey(spaceId)}|${ignoreStatusFilter ? '1' : '0'}`;
        if (useDefaultRoleLookup && cache.reachedSeatByKey.has(seatCacheKey)) {
            return cache.reachedSeatByKey.get(seatCacheKey) ?? null;
        }

        try {
            const memberEntity = md.EntityByName('MJ_BizApps_Collaboration: Space Members');
            if (!memberEntity) return null;

            const rv = RunView.FromMetadataProvider(md);
            const spaces: SpaceNode[] = [];
            let currentSpaceId: string | null = spaceId;
            const seen = new Set<string>();
            let spaceReadFailed = false;

            while (currentSpaceId && !seen.has(currentSpaceId.toLowerCase())) {
                if (!uuidRegex.test(currentSpaceId.trim())) {
                    break;
                }
                const currentKey = currentSpaceId.toLowerCase();
                seen.add(currentKey);

                let s = cache.spacesById.get(currentKey);
                if (!s && !cache.allSpacesLoaded) {
                    const spaceRes: RunViewResult<CachedSpaceReachRow> = await rv.RunView<CachedSpaceReachRow>({
                        EntityName: 'MJ_BizApps_Collaboration: Spaces',
                        ExtraFilter: `ID = '${currentSpaceId}'`,
                        Fields: ['ID', 'ParentID', 'OrganizationID', 'SpaceTypeID', 'InheritsMembership', 'OwnerID', 'AgentRetrieval', 'AllowParentAssignees', 'ClosedAt', 'StatusID'],
                        ResultType: 'simple',
                        MaxRows: 1,
                    }, user);

                    if (!spaceRes.Success) {
                        LogError(`ReachedSeat: space ${currentSpaceId} could not be read: ${spaceRes.ErrorMessage ?? 'unknown error'}`);
                        spaceReadFailed = true;
                        break;
                    }
                    if (!spaceRes.Results?.[0]) {
                        break;
                    }
                    s = spaceRes.Results[0];
                    cache.spacesById.set(normalizeKey(s.ID), s);
                    this.indexChildSpace(cache.childrenByParentId, s);
                }

                if (!s) {
                    break;
                }
                spaces.push({
                    id: s.ID,
                    parentId: s.ParentID,
                    inheritsMembership: !!s.InheritsMembership,
                    ownerId: s.OwnerID,
                    agentRetrieval: s.AgentRetrieval ?? 'Included',
                    organizationId: s.OrganizationID ?? null,
                    allowParentAssignees: s.AllowParentAssignees !== undefined ? !!s.AllowParentAssignees : true,
                    closedAt: s.ClosedAt,
                    status: this.StatusReachForSpace(s),
                });
                if (!s.InheritsMembership || !s.ParentID) {
                    break;
                }
                currentSpaceId = s.ParentID;
            }

            if (spaces.length === 0) {
                return null;
            }

            const memberRows: CachedUserSpaceMemberRow[] = [];
            if (cache.allMembersLoaded) {
                for (const sp of spaces) {
                    const rows = cache.membersBySpaceId.get(normalizeKey(sp.id));
                    if (rows) memberRows.push(...rows);
                }
            } else {
                const uncachedSpaceIds: string[] = [];
                for (const sp of spaces) {
                    const spKey = normalizeKey(sp.id);
                    const cachedRows = cache.membersBySpaceId.get(spKey);
                    if (cachedRows !== undefined) {
                        memberRows.push(...cachedRows);
                    } else {
                        uncachedSpaceIds.push(sp.id);
                    }
                }

                if (uncachedSpaceIds.length > 0) {
                    const spaceFilter = uncachedSpaceIds.map(id => `'${id}'`).join(',');
                    const memberRes = await rv.RunView<CachedUserSpaceMemberRow>({
                        EntityName: 'MJ_BizApps_Collaboration: Space Members',
                        ExtraFilter: `UserID = '${user.ID}' AND Status = 'Active' AND SpaceID IN (${spaceFilter})`,
                        Fields: ['SpaceID', 'UserID', 'Status', 'Band', 'SpaceRoleTypeID'],
                        ResultType: 'simple',
                        MaxRows: 100,
                    }, user);

                    if (!memberRes.Success || !memberRes.Results) {
                        LogError(`ReachedSeat: the seats of ${user.ID} could not be read: ${memberRes.ErrorMessage ?? 'unknown error'}`);
                        return null;
                    }

                    // Record every queried spaceId in cache (even empty) so repeated checks don't re-query
                    for (const queriedId of uncachedSpaceIds) {
                        cache.membersBySpaceId.set(normalizeKey(queriedId), []);
                    }
                    for (const row of memberRes.Results) {
                        const spKey = normalizeKey(row.SpaceID);
                        const list = cache.membersBySpaceId.get(spKey) ?? [];
                        list.push(row);
                        cache.membersBySpaceId.set(spKey, list);
                        memberRows.push(row);
                    }
                }
            }

            const memberships: MemberSnapshot[] = memberRows.map(m => {
                const roleType = resolveRoleType(m.SpaceRoleTypeID);
                return {
                    spaceId: m.SpaceID,
                    userId: m.UserID,
                    status: m.Status,
                    band: m.Band,
                    role: {
                        level: roleType?.Level ?? 0,
                        maxGrantableLevel: roleType?.MaxGrantableLevel ?? 0,
                        canInvite: !!roleType?.CanInvite,
                        canPromoteBand: !!roleType?.CanPromoteBand,
                        canSeeTeamBand: !!roleType?.CanSeeTeamBand,
                        isOwnerRole: !!roleType?.IsOwnerRole,
                        canContribute: !!roleType?.CanContribute,
                    },
                };
            });

            const result = membershipReaches(spaces, memberships, user.ID, spaceId, new Date(), ignoreStatusFilter);
            if (useDefaultRoleLookup && !spaceReadFailed) {
                cache.reachedSeatByKey.set(seatCacheKey, result);
            }
            return result;
        } catch (e) {
            LogError(`Error resolving the seat of user ${user.ID} on space ${spaceId}: ${e instanceof Error ? e.message : String(e)}`);
            return null;
        }
    }

    /**
     * Loads all source receipts persisted for a space chat conversation using deterministic keyset
     * pagination (`AfterKey` ordered by `ID ASC`), then sorts by `ConversationDetailID`, `Sequence`, and `ID`.
     * Validates all UUID inputs before any `RunView` call and enforces read security via the caller's
     * `UserInfo` and the entity's row-level security filter.
     */
    public async LoadSpaceAgentSourceReceiptsForConversation(
        conversationId: string,
        user: UserInfo,
        provider?: IMetadataProvider,
        options?: {
            detailIds?: readonly string[];
            pageSize?: number;
            activeKnowledgeSourceBandsBySpace?: Readonly<Record<string, Readonly<Record<string, SourceReceiptBand>>>>;
            resolveSpaceConfiguration?: (spaceId: string) => Promise<EffectiveSpaceConfiguration | null>;
        },
    ): Promise<mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType[]> {
        const cleanConversationId = normalizeReceiptUuid(conversationId);
        if (!cleanConversationId || !user) {
            return [];
        }

        let detailFilterClause = '';
        if (options?.detailIds !== undefined) {
            if (options.detailIds.length === 0) {
                return [];
            }
            const cleanDetailIds: string[] = [];
            for (const rawId of options.detailIds) {
                const cleanId = normalizeReceiptUuid(rawId);
                if (!cleanId) {
                    LogError(`LoadSpaceAgentSourceReceiptsForConversation rejected invalid ConversationDetailID: ${String(rawId)}`);
                    return [];
                }
                cleanDetailIds.push(cleanId);
            }
            detailFilterClause = ` AND ConversationDetailID IN (${cleanDetailIds.map((id) => `'${id}'`).join(', ')})`;
        }

        const pageSize =
            typeof options?.pageSize === 'number' && Number.isInteger(options.pageSize) && options.pageSize > 0
                ? options.pageSize
                : 500;

        const md = provider ?? this.ProviderToUse;
        const rv = RunView.FromMetadataProvider(md);
        const allRows: mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType[] = [];
        const seenIds = new Set<string>();
        let afterKey: CompositeKey | undefined;

        for (;;) {
            const result = await rv.RunView<mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType>({
                EntityName: 'MJ_BizApps_Collaboration: Space Agent Source Receipts',
                ExtraFilter: `ConversationID = '${cleanConversationId}'${detailFilterClause}`,
                OrderBy: 'ID ASC',
                ResultType: 'simple',
                MaxRows: pageSize,
                ...(afterKey ? { AfterKey: afterKey } : {}),
            }, user);
            if (!result.Success || !result.Results) {
                LogError(`LoadSpaceAgentSourceReceiptsForConversation failed for ${cleanConversationId}: ${result.ErrorMessage ?? 'unknown error'}`);
                return [];
            }

            const pageRows = result.Results;
            for (const row of pageRows) {
                const rowId = normalizeReceiptUuid(row.ID);
                if (rowId) {
                    if (seenIds.has(rowId)) {
                        LogError(`LoadSpaceAgentSourceReceiptsForConversation aborted: repeated receipt ID ${rowId} indicates pagination cursor failure.`);
                        return [];
                    }
                    seenIds.add(rowId);
                }
                allRows.push(row);
            }

            if (pageRows.length < pageSize) {
                break;
            }
            const lastRow = pageRows[pageRows.length - 1];
            const lastId = normalizeReceiptUuid(lastRow?.ID);
            if (!lastId) {
                LogError(`LoadSpaceAgentSourceReceiptsForConversation aborted: full page missing valid cursor ID.`);
                break;
            }
            afterKey = CompositeKey.FromID(lastId);
        }

        allRows.sort((a, b) => {
            const detailCmp = (a.ConversationDetailID ?? '').localeCompare(b.ConversationDetailID ?? '');
            if (detailCmp !== 0) return detailCmp;
            const seqA = typeof a.Sequence === 'number' ? a.Sequence : 0;
            const seqB = typeof b.Sequence === 'number' ? b.Sequence : 0;
            if (seqA !== seqB) return seqA - seqB;
            return (a.ID ?? '').localeCompare(b.ID ?? '');
        });

        if (allRows.length === 0) {
            return [];
        }

        const liveSnapshot: LiveReceiptSourceSnapshot = {};
        const spaceItemIds = [
            ...new Set(
                allRows
                    .filter((r) => r.SourceKind === 'SpaceItem')
                    .map((r) => normalizeReceiptUuid(r.SpaceItemID))
                    .filter((id): id is string => !!id),
            ),
        ];

        const knowledgeSpaceIds = [
            ...new Set(
                allRows
                    .filter((r) => r.SourceKind === 'KnowledgeSource')
                    .map((r) => normalizeReceiptUuid(r.SpaceID))
                    .filter((id): id is string => !!id),
            ),
        ];

        const needsLiveKnowledgeSourceLookup =
            knowledgeSpaceIds.length > 0 && !options?.activeKnowledgeSourceBandsBySpace;

        // Build ONE batched rv.RunViews([...]) for all live Space Item chunks + KnowledgeSource verification queries
        const verificationBatch: Array<{
            EntityName: string;
            ExtraFilter?: string;
            Fields: string[];
            ResultType: 'simple';
            MaxRows: number;
        }> = [];

        const batchSize = 200;
        const spaceItemChunkIndices: number[] = [];
        for (let offset = 0; offset < spaceItemIds.length; offset += batchSize) {
            const batch = spaceItemIds.slice(offset, offset + batchSize);
            spaceItemChunkIndices.push(verificationBatch.length);
            verificationBatch.push({
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                ExtraFilter: `ID IN (${batch.map((id) => `'${id}'`).join(', ')})`,
                Fields: ['ID', 'SpaceID', 'Band'],
                ResultType: 'simple',
                // row-cap-ok: bounded by deduplicated receipt SpaceItemID batch (<= 200)
                MaxRows: batchSize,
            });
        }

        let grantsIdx = -1;
        let spacesIdx = -1;
        if (needsLiveKnowledgeSourceLookup) {
            grantsIdx = verificationBatch.length;
            verificationBatch.push({
                EntityName: 'MJ_BizApps_Collaboration: Space Grants',
                ExtraFilter: `Kind = 'KnowledgeSource'`,
                Fields: ['ID', 'SpaceID', 'SpaceTypeID', 'Kind', 'Mode', 'Band', 'TargetEntityID', 'TargetRecordID', 'Sequence'],
                ResultType: 'simple',
                // row-cap-ok: bounded by KnowledgeSource grant configuration catalog
                MaxRows: 2000,
            });
            spacesIdx = verificationBatch.length;
            verificationBatch.push({
                EntityName: 'MJ_BizApps_Collaboration: Spaces',
                Fields: ['ID', 'ParentID', 'OrganizationID', 'SpaceTypeID', 'Configuration'],
                ResultType: 'simple',
                // row-cap-ok: bounded by space hierarchy for grant inheritance resolution
                MaxRows: 2000,
            });
        }

        const verificationResults =
            verificationBatch.length > 0 ? await rv.RunViews(verificationBatch, user) : [];

        if (spaceItemIds.length > 0) {
            const spaceItemsById = new Map<string, { spaceId: string; band: SourceReceiptBand }>();
            for (const idx of spaceItemChunkIndices) {
                const itemsRes = verificationResults[idx] as RunViewResult<{ ID: string; SpaceID: string; Band: string }> | undefined;
                if (!itemsRes?.Success || !itemsRes.Results) {
                    LogError(`LoadSpaceAgentSourceReceiptsForConversation failed to verify live Space Items: ${itemsRes?.ErrorMessage ?? 'unknown error'}`);
                    return [];
                }
                for (const item of itemsRes.Results) {
                    const id = normalizeReceiptUuid(item.ID);
                    const itemSpaceId = normalizeReceiptUuid(item.SpaceID);
                    if (id && itemSpaceId && isSourceReceiptBand(item.Band)) {
                        spaceItemsById.set(id, { spaceId: itemSpaceId, band: item.Band });
                    }
                }
            }
            liveSnapshot.spaceItemsById = spaceItemsById;
        }

        if (knowledgeSpaceIds.length > 0) {
            if (options?.activeKnowledgeSourceBandsBySpace) {
                const bySpace = new Map<string, Map<string, SourceReceiptBand>>();
                for (const [rawSpaceId, rawGrants] of Object.entries(options.activeKnowledgeSourceBandsBySpace)) {
                    const cleanSpaceId = normalizeReceiptUuid(rawSpaceId);
                    if (!cleanSpaceId) continue;
                    const inner = new Map<string, SourceReceiptBand>();
                    for (const [rawSourceId, grantBand] of Object.entries(rawGrants)) {
                        const cleanSourceId = normalizeReceiptUuid(rawSourceId);
                        if (cleanSourceId && isSourceReceiptBand(grantBand)) {
                            inner.set(cleanSourceId, grantBand);
                        }
                    }
                    bySpace.set(cleanSpaceId, inner);
                }
                liveSnapshot.knowledgeSourceBandsBySpace = bySpace;
            } else {
                const grantsRes = verificationResults[grantsIdx] as RunViewResult<LiveKnowledgeSourceGrantInput> | undefined;
                const spacesRes = verificationResults[spacesIdx] as RunViewResult<LiveSpaceChainNodeInput> | undefined;

                if (grantsRes?.Success && grantsRes.Results) {
                    if (!spacesRes?.Success || !spacesRes.Results) {
                        LogError(`LoadSpaceAgentSourceReceiptsForConversation failed to read Spaces for grant resolution: ${spacesRes?.ErrorMessage ?? 'unknown error'}`);
                        return [];
                    }

                    const cachedTypes: LiveSpaceTypeConfigInput[] = this.SpaceTypes.map((st) => ({
                        ID: st.ID,
                        Configuration: st.Configuration,
                    }));
                    const neededTypeIds = new Set(
                        spacesRes.Results
                            .map((s) => normalizeReceiptUuid(s.SpaceTypeID))
                            .filter((id): id is string => !!id),
                    );
                    const cachedTypeIds = new Set(
                        cachedTypes
                            .map((t) => normalizeReceiptUuid(t.ID))
                            .filter((id): id is string => !!id),
                    );
                    const hasMissingType = [...neededTypeIds].some((id) => !cachedTypeIds.has(id));
                    let spaceTypes: LiveSpaceTypeConfigInput[] = cachedTypes;
                    if (spaceTypes.length === 0 || hasMissingType) {
                        const typesRes = await rv.RunView<LiveSpaceTypeConfigInput>({
                            EntityName: 'MJ_BizApps_Collaboration: Space Types',
                            Fields: ['ID', 'Configuration'],
                            ResultType: 'simple',
                            // row-cap-ok: bounded space type catalog
                            MaxRows: 500,
                        }, user);
                        if (typesRes.Success && typesRes.Results) {
                            spaceTypes = [
                                ...typesRes.Results,
                                ...cachedTypes.filter(
                                    (c) => !typesRes.Results!.some((r) => normalizeReceiptUuid(r.ID) === normalizeReceiptUuid(c.ID)),
                                ),
                            ];
                        }
                    }

                    let appSettings: CollaborationSettings = DEFAULT_COLLABORATION_SETTINGS;
                    try {
                        appSettings = this.CollaborationSettings;
                    } catch {
                        // Space Participants cannot read MJ: Application Settings; default settings suffice since App.ListMode is always Extend
                    }

                    liveSnapshot.knowledgeSourceBandsBySpace = resolveEffectiveKnowledgeSourceBandsBySpace({
                        spaceIds: knowledgeSpaceIds,
                        spaces: spacesRes.Results,
                        grants: grantsRes.Results,
                        spaceTypes,
                        appSettings,
                    });
                } else {
                    const errMsg = grantsRes?.ErrorMessage ?? 'unknown error';
                    const isPermissionDenied = /permission|denied|does not have read|unauthorized/i.test(errMsg);
                    const canResolveViaServer = Boolean(options?.resolveSpaceConfiguration) || hasExecuteGQL(md);
                    if (!isPermissionDenied && !canResolveViaServer) {
                        LogError(`LoadSpaceAgentSourceReceiptsForConversation failed to verify Space Grants: ${errMsg}`);
                        return [];
                    }

                    const bySpace = new Map<string, Map<string, SourceReceiptBand>>();
                    const client = hasExecuteGQL(md) ? new CollaborationClient(md) : null;
                    for (const sid of knowledgeSpaceIds) {
                        let resolvedCfg: EffectiveSpaceConfiguration | null = null;
                        try {
                            if (options?.resolveSpaceConfiguration) {
                                resolvedCfg = await options.resolveSpaceConfiguration(sid);
                            } else if (client) {
                                const payload = await client.GetSpaceConfiguration(sid);
                                if (payload.Success && payload.ConfigurationJSON) {
                                    resolvedCfg = JSON.parse(payload.ConfigurationJSON) as EffectiveSpaceConfiguration;
                                }
                            }
                        } catch (cfgErr) {
                            LogError(`LoadSpaceAgentSourceReceiptsForConversation failed to resolve configuration for space ${sid}: ${cfgErr instanceof Error ? cfgErr.message : String(cfgErr)}`);
                        }
                        if (resolvedCfg?.Grants?.KnowledgeSource) {
                            const inner = new Map<string, SourceReceiptBand>();
                            for (const grant of resolvedCfg.Grants.KnowledgeSource) {
                                const cid = normalizeReceiptUuid(stripRecordKeyPrefix(grant.TargetRecordID));
                                if (cid && isSourceReceiptBand(grant.Band)) {
                                    inner.set(cid, grant.Band);
                                }
                            }
                            bySpace.set(sid, inner);
                        }
                    }
                    // Fail closed: always assign the resolved map (even empty) so unverified KnowledgeSource receipts are never admitted
                    liveSnapshot.knowledgeSourceBandsBySpace = bySpace;
                }
            }
        }

        return allRows.filter((row) => {
            if (!isSourceReceiptBand(row.Band)) return false;
            return isReceiptAuthorizedByLiveSources(
                {
                    spaceId: row.SpaceID,
                    sourceKind: row.SourceKind,
                    spaceItemId: row.SpaceItemID,
                    contentSourceId: row.ContentSourceID,
                    band: row.Band,
                },
                liveSnapshot,
            );
        });
    }

    /**
     * Publishes a single fan-out-on-read Space Notice Event row (`O(1)` write) via the registered
     * `Collaboration.PublishSpaceNoticeEvent` `BaseRemotableOperation`.
     */
    public async PublishSpaceNoticeEvent(
        input: PublishSpaceNoticeEventInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<PublishSpaceNoticeEventResult> {
        return invokeCollaborationRemoteOperation<PublishSpaceNoticeEventInput, PublishSpaceNoticeEventResult>(
            PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
            input,
            provider ?? this.ProviderToUse,
            user,
        );
    }

    /**
     * Resolves fan-out-on-read space notice events and per-member unread status using batched
     * `RunView` (`ResultType: 'simple'`) and per-member watermarks.
     */
    public async GetSpaceNotices(
        input: GetSpaceNoticesInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<GetSpaceNoticesResult> {
        return invokeCollaborationRemoteOperation<GetSpaceNoticesInput, GetSpaceNoticesResult>(
            GET_SPACE_NOTICES_OPERATION_KEY,
            input,
            provider ?? this.ProviderToUse,
            user,
        );
    }

    /**
     * Computes per-space unread notice counts across reachable spaces using batched `RunView`
     * (`ResultType: 'simple'`) and per-member watermarks.
     */
    public async GetSpaceUnreadNoticeCounts(
        input: GetSpaceUnreadNoticeCountsInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<GetSpaceUnreadNoticeCountsResult> {
        return invokeCollaborationRemoteOperation<GetSpaceUnreadNoticeCountsInput, GetSpaceUnreadNoticeCountsResult>(
            GET_SPACE_UNREAD_NOTICE_COUNTS_OPERATION_KEY,
            input,
            provider ?? this.ProviderToUse,
            user,
        );
    }

    /**
     * Monotonically advances the caller's per-space notice watermark `(LastReadEventTimestamp, LastReadEventID)`
     * via the registered `Collaboration.AdvanceSpaceNoticeWatermark` `BaseRemotableOperation`.
     */
    public async AdvanceSpaceNoticeWatermark(
        input: AdvanceSpaceNoticeWatermarkInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<AdvanceSpaceNoticeWatermarkResult> {
        return invokeCollaborationRemoteOperation<AdvanceSpaceNoticeWatermarkInput, AdvanceSpaceNoticeWatermarkResult>(
            ADVANCE_SPACE_NOTICE_WATERMARK_OPERATION_KEY,
            input,
            provider ?? this.ProviderToUse,
            user,
        );
    }

    // ─── NT-1 Comms v2 Notifications & User Preferences ────────────────────────

    /**
     * Reads the current user's Collaboration notification preferences synchronously via `UserInfoEngine`
     * (never browser localStorage/sessionStorage).
     */
    public GetCurrentUserNotificationPreferences(): CollaborationUserNotificationPreferences {
        return readCollaborationPreferencesFromUserInfoEngine();
    }

    /**
     * Persists a preference update for the current user via `UserInfoEngine.SetSettingDebounced`
     * (and optional immediate flush).
     */
    public async SetCurrentUserNotificationPreferences(
        patch: CollaborationUserNotificationPreferencesPatch,
        options?: { contextUser?: UserInfo; flush?: boolean },
    ): Promise<CollaborationUserNotificationPreferences> {
        return writeCollaborationPreferencesToUserInfoEngine(patch, options);
    }

    /**
     * Resolves the authenticated caller's notification preferences via the registered
     * `Collaboration.GetNotificationPreferences` `BaseRemotableOperation`.
     */
    public async GetUserNotificationPreferences(
        user: UserInfo,
        input: GetUserNotificationPreferencesInput = {},
        provider?: IMetadataProvider,
    ): Promise<GetUserNotificationPreferencesResult> {
        return invokeCollaborationNotificationOperation<
            GetUserNotificationPreferencesInput,
            GetUserNotificationPreferencesResult
        >(GET_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY, input, provider ?? this.ProviderToUse, user);
    }

    /**
     * Updates the authenticated caller's notification preferences via the registered
     * `Collaboration.UpdateNotificationPreferences` `BaseRemotableOperation`.
     */
    public async UpdateUserNotificationPreferences(
        input: UpdateUserNotificationPreferencesInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<UpdateUserNotificationPreferencesResult> {
        return invokeCollaborationNotificationOperation<
            UpdateUserNotificationPreferencesInput,
            UpdateUserNotificationPreferencesResult
        >(UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY, input, provider ?? this.ProviderToUse, user);
    }

    /**
     * Routes an NT-1 collaboration notification (mention, reply, share, status change, task, approval)
     * through MJ Comms v2 after batched preference resolution via `Collaboration.RouteNotifications`.
     */
    public async RouteCollaborationNotifications(
        input: RouteCollaborationNotificationsInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<RouteCollaborationNotificationsResult> {
        return invokeCollaborationNotificationOperation<
            RouteCollaborationNotificationsInput,
            RouteCollaborationNotificationsResult
        >(ROUTE_COLLABORATION_NOTIFICATIONS_OPERATION_KEY, input, provider ?? this.ProviderToUse, user);
    }

    // ─── NT-2 Reach-Verified Scoped Digests ────────────────────────────────────

    /**
     * Executes scheduled NT-2 scoped digests using deterministic composite `(EventTimestamp, ID)`
     * keyset pagination, fail-closed assembly-time reach verification, and empty-digest suppression.
     */
    public async RunScopedSpaceDigests(
        input: RunScopedSpaceDigestsInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<RunScopedSpaceDigestsResult> {
        return invokeCollaborationDigestOperation<RunScopedSpaceDigestsInput, RunScopedSpaceDigestsResult>(
            RUN_SCOPED_SPACE_DIGESTS_OPERATION_KEY,
            input,
            provider ?? this.ProviderToUse,
            user,
        );
    }

    /**
     * Previews a single member's reach-verified scoped digest without dispatching or advancing checkpoints.
     */
    public async PreviewScopedSpaceDigest(
        input: PreviewScopedSpaceDigestInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<PreviewScopedSpaceDigestResult> {
        return invokeCollaborationDigestOperation<PreviewScopedSpaceDigestInput, PreviewScopedSpaceDigestResult>(
            PREVIEW_SCOPED_SPACE_DIGEST_OPERATION_KEY,
            input,
            provider ?? this.ProviderToUse,
            user,
        );
    }

    /**
     * Updates or pauses/resumes the authenticated caller's `SpaceDigestCheckpoint`.
     */
    public async UpdateSpaceDigestCheckpoint(
        input: UpdateSpaceDigestCheckpointInput,
        user: UserInfo,
        provider?: IMetadataProvider,
    ): Promise<UpdateSpaceDigestCheckpointResult> {
        return invokeCollaborationDigestOperation<
            UpdateSpaceDigestCheckpointInput,
            UpdateSpaceDigestCheckpointResult
        >(UPDATE_SPACE_DIGEST_CHECKPOINT_OPERATION_KEY, input, provider ?? this.ProviderToUse, user);
    }
}

