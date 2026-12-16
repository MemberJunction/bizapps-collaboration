/**
 * Contact Privacy `BaseRemotableOperation` RPCs (`Collaboration.GetContactPrivacy`,
 * `Collaboration.UpdateContactPrivacy`) backed by `MJ: User Settings`
 * (`Collaboration.ContactPrivacy.v1`) and `SpaceMember.HideContactEmailFromParticipants` sync.
 */

import {
    type BaseEntity,
    BaseRemotableOperation,
    CompositeKey,
    type IMetadataProvider,
    type IRemoteOperationProvider,
    type RemoteOpServerContext,
    RemoteOperationError,
    RunView,
    ServerOperationScopeManager,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { type MJUserEntity, type MJUserSettingEntity, UserInfoEngine } from '@memberjunction/core-entities';
import { MJGlobal, NormalizeUUID, RegisterClass, UUIDsEqual } from '@memberjunction/global';
import {
    COLLABORATION_CONTACT_PRIVACY_SETTING_KEY,
    CONTACT_PRIVACY_MODES,
    type ContactPrivacyMode,
    type ContactPrivacyPreferences,
    type ContactPrivacyPreferencesPatch,
    createDefaultContactPrivacyPreferences,
    isContactPrivacyMode,
    isSpaceContactPrivacyLevel,
    mergeContactPrivacyPreferences,
    normalizeContactPrivacyPreferences,
    normalizeNoticeUuid,
    parseContactPrivacyPreferences,
    serializeContactPrivacyPreferences,
    SPACE_CONTACT_PRIVACY_LEVELS,
    type SpaceContactPrivacyLevel,
} from '@mj-biz-apps/collaboration-core';
import type { mjBizAppsCollaborationSpaceMemberEntity } from '@mj-biz-apps/collaboration-entities';
import {
    USER_SETTINGS_ENTITY,
    type UserInfoEnginePreferenceBridge,
} from './notifications.js';
import {
    buildStringEqualsFilter,
    buildUuidEqualsFilter,
    detectAuditSqlDialect,
    readEverySimpleRow,
} from './security-audit-types.js';
import { resolveCollaborationSpaceAccess } from './share-check.js';

const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_MEMBERS_ENTITY = 'MJ_BizApps_Collaboration: Space Members';
const USERS_ENTITY = 'MJ: Users';
const PEOPLE_ENTITY = 'MJ_BizApps_Common: People';

export const GET_CONTACT_PRIVACY_OPERATION_KEY = 'Collaboration.GetContactPrivacy';
export const UPDATE_CONTACT_PRIVACY_OPERATION_KEY = 'Collaboration.UpdateContactPrivacy';

export interface GetContactPrivacyInput {
    SpaceID?: string | null;
    spaceId?: string | null;
}

export interface GetContactPrivacyResult {
    Success: boolean;
    UserID: string;
    Preferences: ContactPrivacyPreferences;
    SpaceID: string | null;
    SpaceMemberHideEmail: boolean | null;
    SpaceMemberContactPrivacyMode: ContactPrivacyMode | null;
    SpaceContactPrivacyLevel: SpaceContactPrivacyLevel | null;
    Source: 'user-info-engine' | 'run-view' | 'default';
    ErrorMessage?: string;
}

export interface UpdateContactPrivacyInput {
    Patch: ContactPrivacyPreferencesPatch;
    SpaceID?: string | null;
    spaceId?: string | null;
    HideContactEmailFromParticipants?: boolean;
    ContactPrivacyMode?: ContactPrivacyMode;
    ApplyToAllSpaces?: boolean;
    Flush?: boolean;
    /** Optional updated display name for the caller's own User and linked Person record. */
    DisplayName?: string | null;
    /** Optional updated phone number for the caller's own linked Person record. */
    Phone?: string | null;
}

export interface UpdateContactPrivacyResult {
    Success: boolean;
    UserID: string;
    Preferences: ContactPrivacyPreferences;
    SpaceID: string | null;
    SpaceMemberSynced: boolean;
    SyncedSpaceCount?: number;
    SpaceMemberHideEmail: boolean | null;
    SpaceMemberContactPrivacyMode: ContactPrivacyMode | null;
    UpdatedDisplayName?: string | null;
    UpdatedPhone?: string | null;
    SavedVia: 'user-info-engine' | 'entity-save';
    ErrorMessage?: string;
}

interface SimpleOwnPersonRow {
    ID: string;
    LinkedUserID: string | null;
}

interface OwnPersonEntity extends BaseEntity {
    LinkedUserID: string | null;
    FirstName: string;
    LastName: string;
    Phone: string | null;
}

function splitDisplayName(raw: string): { displayName: string; firstName: string; lastName: string } | null {
    const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 100);
    if (!cleaned) return null;
    const spaceIdx = cleaned.indexOf(' ');
    if (spaceIdx === -1) {
        return { displayName: cleaned, firstName: cleaned.slice(0, 50), lastName: '' };
    }
    return {
        displayName: cleaned,
        firstName: cleaned.slice(0, spaceIdx).slice(0, 50),
        lastName: cleaned.slice(spaceIdx + 1).trim().slice(0, 50),
    };
}

interface SimpleUserSettingRow {
    ID: string;
    UserID: string;
    Setting: string;
    Value: string | null;
}

interface SimpleSpaceMemberPrivacyRow {
    ID: string;
    SpaceID: string;
    UserID: string;
    Status: string;
    HideContactEmailFromParticipants: boolean;
    ContactPrivacyMode: string;
}

interface SimpleSpacePrivacyRow {
    ID: string;
    ContactPrivacyLevel: string;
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
        return { ok: false, reason: 'Anonymous magic-link sessions cannot read or update contact privacy preferences.' };
    }
    if (Boolean(user.MagicLinkScope)) {
        return { ok: false, reason: 'Magic-link scoped sessions cannot read or update contact privacy preferences.' };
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

/**
 * Reads the current user's contact privacy preferences synchronously via `UserInfoEngine`.
 * Never touches browser `localStorage` or `sessionStorage`.
 */
export function readContactPrivacyFromUserInfoEngine(
    bridge: UserInfoEnginePreferenceBridge = UserInfoEngine.Instance,
): ContactPrivacyPreferences {
    try {
        const raw = bridge.GetSetting(COLLABORATION_CONTACT_PRIVACY_SETTING_KEY);
        return parseContactPrivacyPreferences(raw);
    } catch {
        return createDefaultContactPrivacyPreferences();
    }
}

/**
 * Persists the current user's contact privacy preferences via `UserInfoEngine.SetSettingDebounced`
 * (and optional immediate flush). Never touches browser `localStorage` or `sessionStorage`.
 */
export async function writeContactPrivacyToUserInfoEngine(
    patch: ContactPrivacyPreferencesPatch,
    options?: {
        contextUser?: UserInfo;
        flush?: boolean;
        userInfoEngine?: UserInfoEnginePreferenceBridge;
    },
): Promise<ContactPrivacyPreferences> {
    const bridge = options?.userInfoEngine ?? UserInfoEngine.Instance;
    const current = readContactPrivacyFromUserInfoEngine(bridge);
    const merged = mergeContactPrivacyPreferences(current, patch);
    const serialized = serializeContactPrivacyPreferences(merged);
    bridge.SetSettingDebounced(COLLABORATION_CONTACT_PRIVACY_SETTING_KEY, serialized, options?.contextUser);
    if (options?.flush !== false) {
        await bridge.FlushPendingSettings();
    }
    return merged;
}

function resolveSpaceMemberWriteUser(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    privilegedUser: UserInfo,
): UserInfo {
    const memberEntityInfo =
        typeof provider.EntityByName === 'function' ? provider.EntityByName(SPACE_MEMBERS_ENTITY) : undefined;
    if (!memberEntityInfo) {
        return actingUser;
    }
    return memberEntityInfo.GetUserPermisions(actingUser)?.CanUpdate ? actingUser : privilegedUser;
}

function normalizeLoadedContactPrivacyMode(raw: string | null | undefined): ContactPrivacyMode {
    if (isContactPrivacyMode(raw)) {
        return raw;
    }
    if (raw === 'TeamOnly' || raw === 'Team Only') {
        return CONTACT_PRIVACY_MODES[1];
    }
    return 'Inherit';
}

function normalizeLoadedSpaceContactPrivacyLevel(
    raw: string | null | undefined,
): SpaceContactPrivacyLevel | null {
    if (isSpaceContactPrivacyLevel(raw)) {
        return raw;
    }
    if (raw === 'TeamOnly' || raw === 'Team Only') {
        return SPACE_CONTACT_PRIVACY_LEVELS[1];
    }
    return null;
}

export async function runGetContactPrivacy(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: GetContactPrivacyInput = {},
    userInfoEngine?: UserInfoEnginePreferenceBridge,
): Promise<GetContactPrivacyResult> {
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
    let preferences = createDefaultContactPrivacyPreferences();

    if (userInfoEngine && isUserInfoEngineLoadedForUser(userInfoEngine, auth.userId)) {
        const raw = userInfoEngine.GetSetting(COLLABORATION_CONTACT_PRIVACY_SETTING_KEY);
        if (raw !== undefined) {
            preferences = parseContactPrivacyPreferences(raw);
            source = 'user-info-engine';
        }
    }

    let spaceMemberHideEmail: boolean | null = null;
    let spaceMemberMode: ContactPrivacyMode | null = null;
    let spacePrivacyLevel: SpaceContactPrivacyLevel | null = null;

    if (source === 'default' && spaceId) {
        const batch = await rv.RunViews(
            [
                {
                    EntityName: USER_SETTINGS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Setting', COLLABORATION_CONTACT_PRIVACY_SETTING_KEY, dialect)}`,
                    Fields: ['ID', 'UserID', 'Setting', 'Value'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
                {
                    EntityName: SPACE_MEMBERS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('SpaceID', spaceId, dialect)} AND ${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Status', 'Active', dialect)}`,
                    Fields: ['ID', 'SpaceID', 'UserID', 'Status', 'HideContactEmailFromParticipants', 'ContactPrivacyMode'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
                {
                    EntityName: SPACES_ENTITY,
                    ExtraFilter: buildUuidEqualsFilter('ID', spaceId, dialect),
                    Fields: ['ID', 'ContactPrivacyLevel'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
            ],
            actingUser,
        );
        const settingRes = batch[0];
        const memberRes = batch[1];
        const spaceRes = batch[2];
        if (!settingRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load contact privacy setting: ${settingRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        if (!memberRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space member privacy record: ${memberRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        if (!spaceRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space privacy level: ${spaceRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const settingRow = (settingRes.Results as SimpleUserSettingRow[] | undefined)?.[0];
        if (settingRow?.Value) {
            preferences = parseContactPrivacyPreferences(settingRow.Value);
            source = 'run-view';
        }
        const memberRow = (memberRes.Results as SimpleSpaceMemberPrivacyRow[] | undefined)?.[0];
        if (memberRow) {
            spaceMemberHideEmail = Boolean(memberRow.HideContactEmailFromParticipants);
            spaceMemberMode = normalizeLoadedContactPrivacyMode(memberRow.ContactPrivacyMode);
        }
        const spaceRow = (spaceRes.Results as SimpleSpacePrivacyRow[] | undefined)?.[0];
        if (spaceRow) {
            spacePrivacyLevel = normalizeLoadedSpaceContactPrivacyLevel(spaceRow.ContactPrivacyLevel);
        }
    } else if (source === 'default') {
        const settingRes = await rv.RunView<SimpleUserSettingRow>(
            {
                EntityName: USER_SETTINGS_ENTITY,
                ExtraFilter: `${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Setting', COLLABORATION_CONTACT_PRIVACY_SETTING_KEY, dialect)}`,
                Fields: ['ID', 'UserID', 'Setting', 'Value'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            actingUser,
        );
        if (!settingRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load contact privacy setting: ${settingRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const settingRow = settingRes.Results?.[0];
        if (settingRow?.Value) {
            preferences = parseContactPrivacyPreferences(settingRow.Value);
            source = 'run-view';
        }
    } else if (spaceId) {
        const batch = await rv.RunViews(
            [
                {
                    EntityName: SPACE_MEMBERS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('SpaceID', spaceId, dialect)} AND ${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Status', 'Active', dialect)}`,
                    Fields: ['ID', 'SpaceID', 'UserID', 'Status', 'HideContactEmailFromParticipants', 'ContactPrivacyMode'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
                {
                    EntityName: SPACES_ENTITY,
                    ExtraFilter: buildUuidEqualsFilter('ID', spaceId, dialect),
                    Fields: ['ID', 'ContactPrivacyLevel'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
            ],
            actingUser,
        );
        const memberRes = batch[0];
        const spaceRes = batch[1];
        if (!memberRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space member privacy record: ${memberRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        if (!spaceRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space privacy level: ${spaceRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const memberRow = (memberRes.Results as SimpleSpaceMemberPrivacyRow[] | undefined)?.[0];
        if (memberRow) {
            spaceMemberHideEmail = Boolean(memberRow.HideContactEmailFromParticipants);
            spaceMemberMode = normalizeLoadedContactPrivacyMode(memberRow.ContactPrivacyMode);
        }
        const spaceRow = (spaceRes.Results as SimpleSpacePrivacyRow[] | undefined)?.[0];
        if (spaceRow) {
            spacePrivacyLevel = normalizeLoadedSpaceContactPrivacyLevel(spaceRow.ContactPrivacyLevel);
        }
    }

    return {
        Success: true,
        UserID: NormalizeUUID(auth.userId),
        Preferences: normalizeContactPrivacyPreferences(preferences),
        SpaceID: spaceId ? NormalizeUUID(spaceId) : null,
        SpaceMemberHideEmail: spaceMemberHideEmail,
        SpaceMemberContactPrivacyMode: spaceMemberMode,
        SpaceContactPrivacyLevel: spacePrivacyLevel,
        Source: source,
    };
}

export async function runUpdateContactPrivacy(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: UpdateContactPrivacyInput,
    userInfoEngine?: UserInfoEnginePreferenceBridge,
): Promise<UpdateContactPrivacyResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    if (!input || !input.Patch) {
        return {
            Success: false,
            UserID: NormalizeUUID(auth.userId),
            Preferences: createDefaultContactPrivacyPreferences(),
            SpaceID: null,
            SpaceMemberSynced: false,
            SpaceMemberHideEmail: null,
            SpaceMemberContactPrivacyMode: null,
            SavedVia: 'entity-save',
            ErrorMessage: 'Contact privacy Patch payload is required.',
        };
    }

    const rawSpaceId = input.SpaceID ?? input.spaceId ?? null;
    const spaceId = rawSpaceId ? normalizeNoticeUuid(rawSpaceId) : null;
    if (rawSpaceId && !spaceId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceID must be a valid UUID when provided.');
    }
    let normalizedInputMode: ContactPrivacyMode | undefined;
    if (input.ContactPrivacyMode !== undefined) {
        if (isContactPrivacyMode(input.ContactPrivacyMode)) {
            normalizedInputMode = input.ContactPrivacyMode;
        } else if (String(input.ContactPrivacyMode) === 'TeamOnly' || String(input.ContactPrivacyMode) === 'Team Only') {
            normalizedInputMode = CONTACT_PRIVACY_MODES[1];
        } else {
            throw new RemoteOperationError(
                'VALIDATION_ERROR',
                'ContactPrivacyMode must be Inherit, Team Only, or Private.',
            );
        }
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
    }

    const current = await runGetContactPrivacy(provider, actingUser, {}, userInfoEngine);
    const merged = mergeContactPrivacyPreferences(current.Preferences, input.Patch);
    const serialized = serializeContactPrivacyPreferences(merged);

    let spaceMemberSynced = false;
    let syncedSpaceCount = 0;
    let spaceMemberHideEmail: boolean | null = null;
    let spaceMemberMode: ContactPrivacyMode | null = null;

    if (input.ApplyToAllSpaces || spaceId) {
        const memberRows: SimpleSpaceMemberPrivacyRow[] = [];
        if (input.ApplyToAllSpaces) {
            const allMembersRes = await readEverySimpleRow<SimpleSpaceMemberPrivacyRow>(
                rv,
                {
                    EntityName: SPACE_MEMBERS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Status', 'Active', dialect)}`,
                    Fields: ['ID', 'SpaceID', 'UserID', 'Status', 'HideContactEmailFromParticipants', 'ContactPrivacyMode'],
                },
                privilegedUser,
            );
            if (!allMembersRes.ok) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    `Failed to look up caller space memberships: ${allMembersRes.error}`,
                );
            }
            for (const row of allMembersRes.rows) {
                if (UUIDsEqual(row.UserID, auth.userId)) {
                    memberRows.push(row);
                }
            }
        } else if (spaceId) {
            const memberRes = await rv.RunView<SimpleSpaceMemberPrivacyRow>(
                {
                    EntityName: SPACE_MEMBERS_ENTITY,
                    ExtraFilter: `${buildUuidEqualsFilter('SpaceID', spaceId, dialect)} AND ${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Status', 'Active', dialect)}`,
                    Fields: ['ID', 'SpaceID', 'UserID', 'Status', 'HideContactEmailFromParticipants', 'ContactPrivacyMode'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
                privilegedUser,
            );
            if (!memberRes.Success) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    `Failed to look up caller space membership: ${memberRes.ErrorMessage ?? 'unknown error'}`,
                );
            }
            const memberRow = memberRes.Results?.[0];
            if (memberRow && UUIDsEqual(memberRow.UserID, auth.userId)) {
                memberRows.push(memberRow);
            }
        }

        if (memberRows.length > 0) {
            const shouldUpdateHideEmail =
                typeof input.HideContactEmailFromParticipants === 'boolean' ||
                input.Patch.shareEmail !== undefined;
            const nextHideEmail =
                typeof input.HideContactEmailFromParticipants === 'boolean'
                    ? input.HideContactEmailFromParticipants
                    : !merged.shareEmail;
            const nextMode: ContactPrivacyMode | undefined = normalizedInputMode;

            if (shouldUpdateHideEmail || nextMode !== undefined) {
                const memberSaveUser = resolveSpaceMemberWriteUser(provider, actingUser, privilegedUser);
                await ServerOperationScopeManager.Instance.RunWithAuthority(
                    {
                        operationKey: UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
                        source: 'ServerEngine',
                        allowedEntities: [SPACE_MEMBERS_ENTITY],
                        userId: auth.userId,
                    },
                    async () => {
                        for (const row of memberRows) {
                            const memberEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>(
                                SPACE_MEMBERS_ENTITY,
                                memberSaveUser,
                            );
                            const loaded = await memberEntity.Load(row.ID);
                            if (!loaded) {
                                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to load space member ${row.ID}.`);
                            }
                            if (!UUIDsEqual(memberEntity.UserID, auth.userId)) {
                                throw new RemoteOperationError(
                                    'FORBIDDEN',
                                    'Callers may only update contact privacy on their own space membership.',
                                );
                            }
                            if (shouldUpdateHideEmail) {
                                memberEntity.HideContactEmailFromParticipants = nextHideEmail;
                            }
                            if (nextMode) {
                                memberEntity.ContactPrivacyMode =
                                    nextMode as mjBizAppsCollaborationSpaceMemberEntity['ContactPrivacyMode'];
                            }
                            const saved = await memberEntity.Save();
                            if (!saved) {
                                const msg =
                                    memberEntity.LatestResult?.CompleteMessage ||
                                    memberEntity.LatestResult?.Message ||
                                    'Failed to sync SpaceMember contact privacy.';
                                throw new RemoteOperationError('EXECUTION_ERROR', msg);
                            }
                            syncedSpaceCount += 1;
                            if (!spaceId || UUIDsEqual(row.SpaceID, spaceId) || spaceMemberMode === null) {
                                spaceMemberHideEmail = Boolean(memberEntity.HideContactEmailFromParticipants);
                                spaceMemberMode = normalizeLoadedContactPrivacyMode(memberEntity.ContactPrivacyMode);
                            }
                        }
                    },
                );

                spaceMemberSynced = syncedSpaceCount > 0;
            } else {
                const targetRow =
                    (spaceId ? memberRows.find((r) => UUIDsEqual(r.SpaceID, spaceId)) : undefined) ?? memberRows[0];
                if (targetRow) {
                    spaceMemberHideEmail = Boolean(targetRow.HideContactEmailFromParticipants);
                    spaceMemberMode = normalizeLoadedContactPrivacyMode(targetRow.ContactPrivacyMode);
                }
            }
        }
    }

    let savedVia: 'user-info-engine' | 'entity-save' = 'entity-save';
    if (userInfoEngine && isUserInfoEngineLoadedForUser(userInfoEngine, auth.userId)) {
        userInfoEngine.SetSettingDebounced(
            COLLABORATION_CONTACT_PRIVACY_SETTING_KEY,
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
                ExtraFilter: `${buildUuidEqualsFilter('UserID', auth.userId, dialect)} AND ${buildStringEqualsFilter('Setting', COLLABORATION_CONTACT_PRIVACY_SETTING_KEY, dialect)}`,
                Fields: ['ID', 'UserID', 'Setting', 'Value'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            actingUser,
        );
        if (!existingRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to query existing contact privacy setting: ${existingRes.ErrorMessage ?? 'unknown error'}`,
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
            entity.Setting = COLLABORATION_CONTACT_PRIVACY_SETTING_KEY;
        }
        entity.Value = serialized;
        const saved = await entity.Save();
        if (!saved) {
            const msg = entity.LatestResult?.CompleteMessage || entity.LatestResult?.Message || 'Failed to save contact privacy setting.';
            throw new RemoteOperationError('EXECUTION_ERROR', msg);
        }
    }

    let updatedDisplayName: string | null = null;
    let updatedPhone: string | null = null;
    const parsedDisplayName = typeof input.DisplayName === 'string' ? splitDisplayName(input.DisplayName) : null;
    const hasPhoneUpdate = input.Phone !== undefined;
    const cleanedPhone = typeof input.Phone === 'string' ? input.Phone.trim().slice(0, 50) : '';

    if (parsedDisplayName || hasPhoneUpdate) {
        const profileWriteUser = privilegedUser;
        await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
                source: 'ServerEngine',
                allowedEntities: [USERS_ENTITY, PEOPLE_ENTITY],
                userId: auth.userId,
            },
            async () => {
                if (parsedDisplayName) {
                    const userEntity = await provider.GetEntityObject<MJUserEntity>(USERS_ENTITY, profileWriteUser);
                    const loadedUser = await userEntity.Load(auth.userId);
                    if (loadedUser && UUIDsEqual(userEntity.ID, auth.userId)) {
                        const prevName = userEntity.Name;
                        userEntity.FirstName = parsedDisplayName.firstName;
                        userEntity.LastName = parsedDisplayName.lastName;
                        userEntity.Name = parsedDisplayName.displayName;
                        let userSaved = await userEntity.Save();
                        if (!userSaved && prevName && prevName !== parsedDisplayName.displayName) {
                            // Fall back to keeping the unique User.Name intact while still saving FirstName/LastName
                            userEntity.Name = prevName;
                            userSaved = await userEntity.Save();
                        }
                        if (!userSaved) {
                            const msg =
                                userEntity.LatestResult?.CompleteMessage ||
                                userEntity.LatestResult?.Message ||
                                'Failed to update profile name.';
                            throw new RemoteOperationError('EXECUTION_ERROR', msg);
                        }
                        updatedDisplayName = parsedDisplayName.displayName;
                    }
                }

                const personRes = await rv.RunView<SimpleOwnPersonRow>(
                    {
                        EntityName: PEOPLE_ENTITY,
                        ExtraFilter: buildUuidEqualsFilter('LinkedUserID', auth.userId, dialect),
                        Fields: ['ID', 'LinkedUserID'],
                        ResultType: 'simple',
                        MaxRows: 1,
                    },
                    privilegedUser,
                );
                const personRow = personRes.Success ? personRes.Results?.[0] : undefined;
                if (personRow && personRow.LinkedUserID && UUIDsEqual(personRow.LinkedUserID, auth.userId)) {
                    const personEntity = await provider.GetEntityObject<OwnPersonEntity>(PEOPLE_ENTITY, profileWriteUser);
                    if (await personEntity.InnerLoad(CompositeKey.FromID(personRow.ID))) {
                        const linked = String(personEntity.LinkedUserID ?? '');
                        if (UUIDsEqual(linked, auth.userId)) {
                            if (parsedDisplayName) {
                                personEntity.FirstName = parsedDisplayName.firstName;
                                personEntity.LastName = parsedDisplayName.lastName;
                                updatedDisplayName = parsedDisplayName.displayName;
                            }
                            if (hasPhoneUpdate) {
                                personEntity.Phone = cleanedPhone || null;
                                updatedPhone = cleanedPhone;
                            }
                            const personSaved = await personEntity.Save();
                            if (!personSaved) {
                                const msg =
                                    personEntity.LatestResult?.CompleteMessage ||
                                    personEntity.LatestResult?.Message ||
                                    'Failed to update person profile.';
                                throw new RemoteOperationError('EXECUTION_ERROR', msg);
                            }
                        }
                    }
                } else if (hasPhoneUpdate) {
                    updatedPhone = cleanedPhone;
                }
            },
        );
    }

    return {
        Success: true,
        UserID: NormalizeUUID(auth.userId),
        Preferences: merged,
        SpaceID: spaceId ? NormalizeUUID(spaceId) : null,
        SpaceMemberSynced: spaceMemberSynced,
        SyncedSpaceCount: syncedSpaceCount,
        SpaceMemberHideEmail: spaceMemberHideEmail,
        SpaceMemberContactPrivacyMode: spaceMemberMode,
        ...(updatedDisplayName !== null ? { UpdatedDisplayName: updatedDisplayName } : {}),
        ...(updatedPhone !== null ? { UpdatedPhone: updatedPhone } : {}),
        SavedVia: savedVia,
    };
}

export async function invokeCollaborationContactPrivacyOperation<TInput, TOutput>(
    operationKey: string,
    input: TInput,
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<TOutput> {
    LoadCollaborationContactPrivacyOperations();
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

@RegisterClass(BaseRemotableOperation, GET_CONTACT_PRIVACY_OPERATION_KEY)
export class GetContactPrivacyOperation extends BaseRemotableOperation<
    GetContactPrivacyInput,
    GetContactPrivacyResult
> {
    public override readonly OperationKey = GET_CONTACT_PRIVACY_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return false;
    }

    protected override async Authorize(
        _input: GetContactPrivacyInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: GetContactPrivacyInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<GetContactPrivacyResult> {
        return runGetContactPrivacy(provider, user, input ?? {});
    }
}

@RegisterClass(BaseRemotableOperation, UPDATE_CONTACT_PRIVACY_OPERATION_KEY)
export class UpdateContactPrivacyOperation extends BaseRemotableOperation<
    UpdateContactPrivacyInput,
    UpdateContactPrivacyResult
> {
    public override readonly OperationKey = UPDATE_CONTACT_PRIVACY_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [SPACE_MEMBERS_ENTITY, USERS_ENTITY, PEOPLE_ENTITY] as const;

    protected override async Authorize(
        _input: UpdateContactPrivacyInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: UpdateContactPrivacyInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<UpdateContactPrivacyResult> {
        return runUpdateContactPrivacy(provider, user, input);
    }
}

export function LoadCollaborationContactPrivacyOperations(): void {
    void GetContactPrivacyOperation;
    void UpdateContactPrivacyOperation;
}
