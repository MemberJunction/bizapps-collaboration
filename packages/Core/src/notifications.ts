/**
 * Pure NT-1 Comms v2 Notification Routing & User Notification Preference domain rules.
 *
 * Zero MemberJunction or database imports so preference evaluation, timezone-aware
 * quiet-hour windows, muted space/item overrides, and strictly typed Comms v2 payload
 * construction run identically in the browser, server, and `node:test`.
 */

import {
    isSpaceDigestCadence,
    isSpaceNoticeBand,
    normalizeNoticeUuid,
    type SpaceDigestCadence,
    type SpaceNoticeBand,
} from './space-notices.ts';

export const NT1_NOTIFICATION_EVENT_TYPES = [
    'Mention',
    'Reply',
    'Share',
    'StatusChanged',
    'Task',
    'Approval',
] as const;

export type CollaborationNotificationEventType = (typeof NT1_NOTIFICATION_EVENT_TYPES)[number];

export const COLLABORATION_NOTIFICATION_CHANNELS = ['InApp', 'Email', 'SMS', 'Chat'] as const;

export type CollaborationNotificationChannel = (typeof COLLABORATION_NOTIFICATION_CHANNELS)[number];

export const COLLABORATION_NOTIFICATION_PREFERENCES_SETTING_KEY = 'Collaboration.NotificationPreferences';

export const COLLABORATION_SPACE_RESOURCE_TYPE_ID = '33642155-617E-4825-A2CC-F071A60F3739';

export const COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME = 'Collaboration: Digest';

export const COLLABORATION_WEEKLY_DIGEST_NOTIFICATION_TYPE_NAME = 'Collaboration: Weekly Digest';

export const NT1_NOTIFICATION_TYPE_NAMES: Readonly<Record<CollaborationNotificationEventType, string>> = {
    Mention: 'Collaboration: Mention',
    Reply: 'Collaboration: Reply',
    Share: 'Collaboration Share',
    StatusChanged: 'Collaboration: Space Status Changed',
    Task: 'Collaboration: Task',
    Approval: 'Collaboration: Approval',
};

export type NotificationSuppressionReason =
    | 'NoSpaceReach'
    | 'ExcludedActor'
    | 'MasterDisabled'
    | 'EventTypeUnsubscribed'
    | 'SpaceMuted'
    | 'ItemMuted'
    | 'QuietHoursActive'
    | 'ChannelOptedOut'
    | 'MissingContactAddress';

export interface CollaborationChannelPreferences {
    InApp?: boolean | null;
    Email?: boolean | null;
    SMS?: boolean | null;
    Chat?: boolean | null;
}

export interface CollaborationQuietHoursPreference {
    Enabled: boolean;
    /** 24-hour local start time (`HH:mm`), e.g. `22:00`. */
    StartTime: string;
    /** 24-hour local end time (`HH:mm`), e.g. `07:00`. Supports windows wrapping across midnight. */
    EndTime: string;
    /** IANA timezone identifier, e.g. `America/Chicago` or `UTC`. */
    Timezone: string;
    /** Channels suppressed during active quiet hours. Defaults to `['Email', 'SMS', 'Chat']`. */
    SuppressedChannels?: readonly CollaborationNotificationChannel[];
}

export interface CollaborationEventSubscriptionPreference {
    Enabled: boolean;
    Channels?: CollaborationChannelPreferences;
}

export interface CollaborationScopeMuteOverride {
    Muted?: boolean;
    Channels?: CollaborationChannelPreferences;
}

export type CollaborationDigestSpaceCadenceSetting = SpaceDigestCadence | 'Off';

export interface CollaborationDigestPreferences {
    Enabled: boolean;
    Cadence: SpaceDigestCadence;
    Channels?: CollaborationChannelPreferences;
    SpaceCadences?: Readonly<Record<string, CollaborationDigestSpaceCadenceSetting>>;
}

export interface CollaborationDigestPreferencesPatch {
    Enabled?: boolean;
    Cadence?: SpaceDigestCadence;
    Channels?: CollaborationChannelPreferences;
    SpaceCadences?: Readonly<Record<string, CollaborationDigestSpaceCadenceSetting | null>>;
}

export const COLLABORATION_EMAIL_CADENCES = ['instant', 'daily', 'weekly', 'off'] as const;
export type CollaborationEmailCadence = (typeof COLLABORATION_EMAIL_CADENCES)[number];

export const COLLABORATION_NOTIFY_SCOPES = ['opted', 'all', 'none', 'mentions-only', 'mentions-and-tasks'] as const;
export type CollaborationNotifyScope = (typeof COLLABORATION_NOTIFY_SCOPES)[number];

export interface CollaborationUserNotificationPreferences {
    Enabled: boolean;
    Channels: {
        InApp: boolean | null;
        Email: boolean | null;
        SMS: boolean | null;
        Chat: boolean | null;
    };
    EventSubscriptions: Partial<Record<CollaborationNotificationEventType, boolean | CollaborationEventSubscriptionPreference>>;
    QuietHours: CollaborationQuietHoursPreference | null;
    MutedSpaceIDs: readonly string[];
    MutedItemKeys: readonly string[];
    SpaceOverrides: Readonly<Record<string, CollaborationScopeMuteOverride>>;
    PreferredTimezone: string | null;
    Digest?: CollaborationDigestPreferences;
    emailCadence?: CollaborationEmailCadence;
    pushNotify?: boolean;
    notifyScope?: CollaborationNotifyScope;
    optedInTaskIds?: readonly string[];
}

export type CollaborationNotificationPreferences = CollaborationUserNotificationPreferences;

export interface CollaborationUserNotificationPreferencesPatch {
    Enabled?: boolean;
    Channels?: CollaborationChannelPreferences;
    EventSubscriptions?: Partial<Record<CollaborationNotificationEventType, boolean | CollaborationEventSubscriptionPreference | null>>;
    QuietHours?: CollaborationQuietHoursPreference | null;
    MutedSpaceIDs?: readonly string[];
    MuteSpaceIDsToAdd?: readonly string[];
    MuteSpaceIDsToRemove?: readonly string[];
    MutedItemKeys?: readonly string[];
    MuteItemKeysToAdd?: readonly string[];
    MuteItemKeysToRemove?: readonly string[];
    SpaceOverrides?: Readonly<Record<string, CollaborationScopeMuteOverride | null>>;
    PreferredTimezone?: string | null;
    Digest?: CollaborationDigestPreferencesPatch | null;
    emailCadence?: CollaborationEmailCadence;
    pushNotify?: boolean;
    notifyScope?: CollaborationNotifyScope;
    optedInTaskIds?: readonly string[];
}

export interface CollaborationNotificationResourceConfig {
    SpaceID?: string;
    EventType?: CollaborationNotificationEventType | 'Digest';
    ConversationID?: string | null;
    ConversationDetailID?: string | null;
    TaskID?: string | null;
    ItemID?: string | null;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    DeepLinkUrl?: string | null;
    /** Card driver payload fields for `TaskApprovalNotificationCard` / `ShareNotificationCard`. */
    type?: string | null;
    taskId?: string | null;
    taskName?: string | null;
    taskTypeCode?: string | null;
    taskTypeName?: string | null;
    linkedEntityName?: string | null;
    linkedRecordId?: string | null;
    linkedRecordLabel?: string | null;
    sourceAppName?: string | null;
    band?: SpaceNoticeBand | null;
    spaceName?: string | null;
    draftSpaceItemId?: string | null;
    draftArtifactId?: string | null;
    draftTitle?: string | null;
    promotionSummary?: string | null;
    resourceEntityName?: string | null;
    domainPayload?: Readonly<Record<string, string | number | boolean | null | undefined>>;
}

export interface CollaborationNotificationMetadata {
    FromStatus?: string | null;
    ToStatus?: string | null;
    TaskStatus?: string | null;
    ApprovalOutcome?: string | null;
    MentionExcerpt?: string | null;
    ReplyExcerpt?: string | null;
    ItemName?: string | null;
    DeepLinkUrl?: string | null;
}

export interface CollaborationNotificationEvent {
    EventType: CollaborationNotificationEventType;
    SpaceID: string;
    SpaceName?: string | null;
    Band: SpaceNoticeBand;
    ActorUserID?: string | null;
    ActorName?: string | null;
    Title: string;
    Body?: string | null;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    ResourceTypeID?: string | null;
    ResourceRecordID?: string | null;
    ResourceConfiguration?: CollaborationNotificationResourceConfig | null;
    Metadata?: CollaborationNotificationMetadata | null;
    OccurredAt?: string | Date;
    NotificationTypeNameOverride?: string | null;
    /** Subtractive channel ceiling (explicit `false` disables a channel; `true`/`undefined` defers to preferences). */
    AllowedChannels?: Partial<Record<CollaborationNotificationChannel, boolean>>;
}

export interface MJNotificationTypeDefaultSnapshot {
    ID: string;
    Name: string;
    DefaultInApp: boolean;
    DefaultEmail: boolean;
    DefaultSMS: boolean;
    AllowUserPreference: boolean;
}

export interface MJUserNotificationPreferenceSnapshot {
    UserID: string;
    NotificationTypeID: string;
    Enabled: boolean | null;
    InAppEnabled: boolean | null;
    EmailEnabled: boolean | null;
    SMSEnabled: boolean | null;
}

export interface CollaborationRecipientCandidate {
    UserID: string;
    Name?: string | null;
    Email?: string | null;
    Phone?: string | null;
    ChatHandle?: string | null;
    HasSpaceReach: boolean;
    CanSeeTeamBand: boolean;
    Preferences?: CollaborationUserNotificationPreferences | null;
    MJPreferenceRow?: MJUserNotificationPreferenceSnapshot | null;
}

export type CommsV2TemplateScalar = string | number | boolean | null;
export type CommsV2TemplateData = Record<string, CommsV2TemplateScalar>;

export interface CommsV2NotificationPayload {
    EventType: CollaborationNotificationEventType | 'Digest';
    NotificationTypeName: string;
    RecipientUserID: string;
    RecipientEmail: string | null;
    RecipientPhone: string | null;
    RecipientChatHandle: string | null;
    RecipientName: string | null;
    SpaceID: string;
    SpaceName: string | null;
    Band: SpaceNoticeBand;
    Title: string;
    Subject: string;
    Message: string;
    Channels: {
        InApp: boolean;
        Email: boolean;
        SMS: boolean;
        Chat: boolean;
    };
    ResourceTypeID: string;
    ResourceRecordID: string;
    ResourceConfiguration: CollaborationNotificationResourceConfig;
    TemplateData: CommsV2TemplateData;
    OccurredAtIso: string;
}

export interface CommsV2ChannelDecision {
    Channel: CollaborationNotificationChannel;
    Permitted: boolean;
    Reason: NotificationSuppressionReason | null;
}

export interface CommsV2SuppressedChannel {
    Channel: CollaborationNotificationChannel;
    Reason: NotificationSuppressionReason;
}

export interface CommsV2RecipientEvaluationResult {
    RecipientUserID: string;
    Permitted: boolean;
    PermittedChannels: CollaborationNotificationChannel[];
    SuppressedChannels: CommsV2SuppressedChannel[];
    ChannelDecisions: Readonly<Record<CollaborationNotificationChannel, CommsV2ChannelDecision>>;
    SuppressionReasons: NotificationSuppressionReason[];
    QuietHoursActive: boolean;
    Payload: CommsV2NotificationPayload | null;
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
interface JsonObject {
    [key: string]: JsonValue | undefined;
}

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isCollaborationNotificationEventType(
    value: string | null | undefined,
): value is CollaborationNotificationEventType {
    if (typeof value !== 'string') {
        return false;
    }
    return (NT1_NOTIFICATION_EVENT_TYPES as readonly string[]).includes(value);
}

export function isCollaborationNotificationChannel(
    value: string | null | undefined,
): value is CollaborationNotificationChannel {
    if (typeof value !== 'string') {
        return false;
    }
    return (COLLABORATION_NOTIFICATION_CHANNELS as readonly string[]).includes(value);
}

export function isCollaborationEmailCadence(
    value: string | null | undefined,
): value is CollaborationEmailCadence {
    if (typeof value !== 'string') {
        return false;
    }
    return (COLLABORATION_EMAIL_CADENCES as readonly string[]).includes(value);
}

export function isCollaborationNotifyScope(
    value: string | null | undefined,
): value is CollaborationNotifyScope {
    if (typeof value !== 'string') {
        return false;
    }
    return (COLLABORATION_NOTIFY_SCOPES as readonly string[]).includes(value);
}

export function createDefaultCollaborationNotificationPreferences(): CollaborationUserNotificationPreferences {
    return {
        Enabled: true,
        Channels: {
            InApp: null,
            Email: null,
            SMS: null,
            Chat: null,
        },
        EventSubscriptions: {},
        QuietHours: null,
        MutedSpaceIDs: [],
        MutedItemKeys: [],
        SpaceOverrides: {},
        PreferredTimezone: null,
        emailCadence: 'daily',
        pushNotify: true,
        notifyScope: 'all',
        optedInTaskIds: [],
    };
}

function asJsonObject(value: JsonValue | undefined): JsonObject | null {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        return value;
    }
    return null;
}

function readOptionalBooleanOrNull(value: JsonValue | undefined): boolean | null | undefined {
    if (value === null) return null;
    if (typeof value === 'boolean') return value;
    return undefined;
}

function normalizeChannelPrefs(input: CollaborationChannelPreferences | undefined | null): {
    InApp: boolean | null;
    Email: boolean | null;
    SMS: boolean | null;
    Chat: boolean | null;
} {
    return {
        InApp: typeof input?.InApp === 'boolean' ? input.InApp : null,
        Email: typeof input?.Email === 'boolean' ? input.Email : null,
        SMS: typeof input?.SMS === 'boolean' ? input.SMS : null,
        Chat: typeof input?.Chat === 'boolean' ? input.Chat : null,
    };
}

function normalizeSparseChannelPrefs(
    input: CollaborationChannelPreferences | undefined | null,
): CollaborationChannelPreferences | undefined {
    if (!input) return undefined;
    const out: CollaborationChannelPreferences = {};
    let hasKey = false;
    for (const ch of COLLABORATION_NOTIFICATION_CHANNELS) {
        const val = input[ch];
        if (typeof val === 'boolean' || val === null) {
            out[ch] = val;
            hasKey = true;
        }
    }
    return hasKey ? out : undefined;
}

function normalizeMutedItemKey(raw: string | null | undefined): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const uuid = normalizeNoticeUuid(trimmed);
    if (uuid) return uuid;
    const pipeIdx = trimmed.indexOf('|');
    if (pipeIdx > 0) {
        const left = trimmed.slice(0, pipeIdx).trim().toLowerCase();
        const right = trimmed.slice(pipeIdx + 1).trim().toLowerCase();
        if (left && right) {
            return `${left}|${right}`;
        }
    }
    return trimmed.toLowerCase();
}

export function buildMutedItemKey(
    targetEntityId: string | null | undefined,
    targetRecordId: string | null | undefined,
): string | null {
    const cleanRecord = normalizeMutedItemKey(targetRecordId);
    if (!cleanRecord) return null;
    const cleanEntity = normalizeNoticeUuid(targetEntityId) ?? targetEntityId?.trim().toLowerCase() ?? null;
    return cleanEntity ? `${cleanEntity}|${cleanRecord}` : cleanRecord;
}

function normalizeQuietHours(input: CollaborationQuietHoursPreference | null | undefined): CollaborationQuietHoursPreference | null {
    if (!input) return null;
    const startMin = parseTimeOfDayMinutes(input.StartTime);
    const endMin = parseTimeOfDayMinutes(input.EndTime);
    if (startMin === null || endMin === null) {
        return null;
    }
    const timezone = typeof input.Timezone === 'string' && input.Timezone.trim() ? input.Timezone.trim() : 'UTC';
    const suppressed =
        Array.isArray(input.SuppressedChannels) && input.SuppressedChannels.length > 0
            ? [...new Set(input.SuppressedChannels.filter((c): c is CollaborationNotificationChannel => isCollaborationNotificationChannel(c)))]
            : (['Email', 'SMS', 'Chat'] as CollaborationNotificationChannel[]);
    return {
        Enabled: Boolean(input.Enabled),
        StartTime: input.StartTime.trim(),
        EndTime: input.EndTime.trim(),
        Timezone: timezone,
        SuppressedChannels: suppressed,
    };
}

function normalizeDigestSpaceCadence(
    value: string | null | undefined,
): CollaborationDigestSpaceCadenceSetting | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (trimmed === 'Off') return 'Off';
    return isSpaceDigestCadence(trimmed) ? trimmed : null;
}

function normalizeDigestPreferences(
    input: Partial<CollaborationDigestPreferences> | null | undefined,
): CollaborationDigestPreferences | undefined {
    if (!input) return undefined;
    const channels = normalizeSparseChannelPrefs(input.Channels);
    const spaceCadences: Record<string, CollaborationDigestSpaceCadenceSetting> = {};
    if (input.SpaceCadences) {
        for (const [rawSpaceId, rawSetting] of Object.entries(input.SpaceCadences)) {
            const cleanId = normalizeNoticeUuid(rawSpaceId);
            const cleanSetting = normalizeDigestSpaceCadence(rawSetting);
            if (cleanId && cleanSetting) {
                spaceCadences[cleanId] = cleanSetting;
            }
        }
    }
    const cadence = isSpaceDigestCadence(input.Cadence) ? input.Cadence : 'Daily';
    return {
        Enabled: input.Enabled !== false,
        Cadence: cadence,
        ...(channels ? { Channels: channels } : {}),
        ...(Object.keys(spaceCadences).length > 0 ? { SpaceCadences: spaceCadences } : {}),
    };
}

function mapEmailCadenceToDigestSetting(
    emailCadence: CollaborationEmailCadence | undefined,
): { Enabled: boolean; Cadence: SpaceDigestCadence } {
    switch (emailCadence) {
        case 'weekly':
            return { Enabled: true, Cadence: 'Weekly' };
        case 'off':
        case 'instant':
            return { Enabled: false, Cadence: 'Daily' };
        case 'daily':
        default:
            return { Enabled: true, Cadence: 'Daily' };
    }
}

export function resolveEffectiveDigestPreferences(
    preferences: CollaborationUserNotificationPreferences | null | undefined,
): CollaborationDigestPreferences {
    const base = preferences
        ? normalizeCollaborationNotificationPreferences(preferences)
        : createDefaultCollaborationNotificationPreferences();
    if (base.Digest) {
        return {
            Enabled: base.Enabled !== false && base.Digest.Enabled !== false,
            Cadence: base.Digest.Cadence,
            ...(base.Digest.Channels ? { Channels: base.Digest.Channels } : {}),
            ...(base.Digest.SpaceCadences ? { SpaceCadences: base.Digest.SpaceCadences } : {}),
        };
    }
    const mapped = mapEmailCadenceToDigestSetting(base.emailCadence);
    return {
        Enabled: base.Enabled !== false && mapped.Enabled,
        Cadence: mapped.Cadence,
    };
}

export function normalizeCollaborationNotificationPreferences(
    input: Partial<CollaborationUserNotificationPreferences> | null | undefined,
): CollaborationUserNotificationPreferences {
    const defaults = createDefaultCollaborationNotificationPreferences();
    if (!input) return defaults;

    const mutedSpacesSet = new Set<string>();
    for (const raw of input.MutedSpaceIDs ?? []) {
        const clean = normalizeNoticeUuid(raw);
        if (clean) mutedSpacesSet.add(clean);
    }

    const mutedItemsSet = new Set<string>();
    for (const raw of input.MutedItemKeys ?? []) {
        const clean = normalizeMutedItemKey(raw);
        if (clean) mutedItemsSet.add(clean);
    }

    const eventSubscriptions: Partial<
        Record<CollaborationNotificationEventType, boolean | CollaborationEventSubscriptionPreference>
    > = {};
    if (input.EventSubscriptions) {
        for (const eventType of NT1_NOTIFICATION_EVENT_TYPES) {
            const sub = input.EventSubscriptions[eventType];
            if (typeof sub === 'boolean') {
                eventSubscriptions[eventType] = sub;
            } else if (sub && typeof sub === 'object') {
                const channels = normalizeSparseChannelPrefs(sub.Channels);
                eventSubscriptions[eventType] = channels
                    ? { Enabled: sub.Enabled !== false, Channels: channels }
                    : { Enabled: sub.Enabled !== false };
            }
        }
    }

    const spaceOverrides: Record<string, CollaborationScopeMuteOverride> = {};
    if (input.SpaceOverrides) {
        for (const [rawSpaceId, override] of Object.entries(input.SpaceOverrides)) {
            const cleanSpaceId = normalizeNoticeUuid(rawSpaceId);
            if (!cleanSpaceId || !override) continue;
            const channels = normalizeSparseChannelPrefs(override.Channels);
            const normalizedOverride: CollaborationScopeMuteOverride = {};
            if (typeof override.Muted === 'boolean') {
                normalizedOverride.Muted = override.Muted;
            }
            if (channels) {
                normalizedOverride.Channels = channels;
            }
            if (normalizedOverride.Muted !== undefined || normalizedOverride.Channels !== undefined) {
                spaceOverrides[cleanSpaceId] = normalizedOverride;
            }
        }
    }

    const tz = typeof input.PreferredTimezone === 'string' && input.PreferredTimezone.trim()
        ? input.PreferredTimezone.trim()
        : null;
    const digest = normalizeDigestPreferences(input.Digest);
    const emailCadence: CollaborationEmailCadence = isCollaborationEmailCadence(input.emailCadence)
        ? input.emailCadence
        : defaults.emailCadence ?? 'daily';
    const pushNotify = typeof input.pushNotify === 'boolean' ? input.pushNotify : (defaults.pushNotify ?? true);
    const notifyScope: CollaborationNotifyScope = isCollaborationNotifyScope(input.notifyScope)
        ? input.notifyScope
        : defaults.notifyScope ?? 'all';
    const optedInTaskIdsSet = new Set<string>();
    for (const rawTaskId of input.optedInTaskIds ?? []) {
        if (typeof rawTaskId !== 'string') continue;
        const cleanTaskId = normalizeNoticeUuid(rawTaskId) ?? rawTaskId.trim();
        if (cleanTaskId) optedInTaskIdsSet.add(cleanTaskId);
    }

    return {
        Enabled: input.Enabled !== false,
        Channels: normalizeChannelPrefs(input.Channels),
        EventSubscriptions: eventSubscriptions,
        QuietHours: normalizeQuietHours(input.QuietHours),
        MutedSpaceIDs: [...mutedSpacesSet],
        MutedItemKeys: [...mutedItemsSet],
        SpaceOverrides: spaceOverrides,
        PreferredTimezone: tz,
        ...(digest ? { Digest: digest } : {}),
        emailCadence,
        pushNotify,
        notifyScope,
        optedInTaskIds: [...optedInTaskIdsSet],
    };
}

function parseJsonChannelPrefs(obj: JsonObject | null): CollaborationChannelPreferences | undefined {
    if (!obj) return undefined;
    const result: CollaborationChannelPreferences = {};
    let hasValue = false;
    for (const ch of COLLABORATION_NOTIFICATION_CHANNELS) {
        const v = readOptionalBooleanOrNull(obj[ch]);
        if (v !== undefined) {
            result[ch] = v;
            hasValue = true;
        }
    }
    return hasValue ? result : undefined;
}

export function parseCollaborationNotificationPreferences(
    raw: string | null | undefined,
): CollaborationUserNotificationPreferences {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
        return createDefaultCollaborationNotificationPreferences();
    }
    let parsed: JsonValue;
    try {
        parsed = JSON.parse(raw) as JsonValue;
    } catch {
        return createDefaultCollaborationNotificationPreferences();
    }
    const root = asJsonObject(parsed);
    if (!root) {
        return createDefaultCollaborationNotificationPreferences();
    }

    const channelsObj = asJsonObject(root['Channels']);
    const channels = normalizeChannelPrefs(parseJsonChannelPrefs(channelsObj));

    const eventSubscriptions: Partial<
        Record<CollaborationNotificationEventType, boolean | CollaborationEventSubscriptionPreference>
    > = {};
    const subsObj = asJsonObject(root['EventSubscriptions']);
    if (subsObj) {
        for (const eventType of NT1_NOTIFICATION_EVENT_TYPES) {
            const rawSub = subsObj[eventType];
            if (typeof rawSub === 'boolean') {
                eventSubscriptions[eventType] = rawSub;
            } else {
                const subObj = asJsonObject(rawSub);
                if (subObj) {
                    const subChannels = parseJsonChannelPrefs(asJsonObject(subObj['Channels']));
                    eventSubscriptions[eventType] = subChannels
                        ? { Enabled: subObj['Enabled'] !== false, Channels: subChannels }
                        : { Enabled: subObj['Enabled'] !== false };
                }
            }
        }
    }

    let quietHours: CollaborationQuietHoursPreference | null = null;
    const qhObj = asJsonObject(root['QuietHours']);
    if (qhObj) {
        const start = typeof qhObj['StartTime'] === 'string' ? qhObj['StartTime'] : '';
        const end = typeof qhObj['EndTime'] === 'string' ? qhObj['EndTime'] : '';
        const tz = typeof qhObj['Timezone'] === 'string' ? qhObj['Timezone'] : 'UTC';
        const suppressedRaw = Array.isArray(qhObj['SuppressedChannels']) ? qhObj['SuppressedChannels'] : [];
        const suppressed: CollaborationNotificationChannel[] = [];
        for (const entry of suppressedRaw) {
            if (typeof entry === 'string' && isCollaborationNotificationChannel(entry)) {
                suppressed.push(entry);
            }
        }
        quietHours = normalizeQuietHours({
            Enabled: qhObj['Enabled'] === true,
            StartTime: start,
            EndTime: end,
            Timezone: tz,
            ...(suppressed.length > 0 ? { SuppressedChannels: suppressed } : {}),
        });
    }

    const mutedSpaces: string[] = [];
    if (Array.isArray(root['MutedSpaceIDs'])) {
        for (const entry of root['MutedSpaceIDs']) {
            if (typeof entry === 'string') {
                mutedSpaces.push(entry);
            }
        }
    }

    const mutedItems: string[] = [];
    if (Array.isArray(root['MutedItemKeys'])) {
        for (const entry of root['MutedItemKeys']) {
            if (typeof entry === 'string') {
                mutedItems.push(entry);
            }
        }
    }

    const spaceOverrides: Record<string, CollaborationScopeMuteOverride> = {};
    const overridesObj = asJsonObject(root['SpaceOverrides']);
    if (overridesObj) {
        for (const [spaceId, val] of Object.entries(overridesObj)) {
            const ovObj = asJsonObject(val);
            if (!ovObj) continue;
            const ovChannels = parseJsonChannelPrefs(asJsonObject(ovObj['Channels']));
            spaceOverrides[spaceId] = {
                ...(typeof ovObj['Muted'] === 'boolean' ? { Muted: ovObj['Muted'] } : {}),
                ...(ovChannels ? { Channels: ovChannels } : {}),
            };
        }
    }

    let digest: CollaborationDigestPreferences | undefined;
    const digestObj = asJsonObject(root['Digest']);
    if (digestObj) {
        const digestChannels = parseJsonChannelPrefs(asJsonObject(digestObj['Channels']));
        const spaceCadencesObj = asJsonObject(digestObj['SpaceCadences']);
        const spaceCadences: Record<string, CollaborationDigestSpaceCadenceSetting> = {};
        if (spaceCadencesObj) {
            for (const [sid, val] of Object.entries(spaceCadencesObj)) {
                if (typeof val === 'string') {
                    const cleanSetting = normalizeDigestSpaceCadence(val);
                    if (cleanSetting) spaceCadences[sid] = cleanSetting;
                }
            }
        }
        const rawCadence = typeof digestObj['Cadence'] === 'string' ? digestObj['Cadence'] : 'Daily';
        digest = normalizeDigestPreferences({
            Enabled: digestObj['Enabled'] !== false,
            Cadence: isSpaceDigestCadence(rawCadence) ? rawCadence : 'Daily',
            ...(digestChannels ? { Channels: digestChannels } : {}),
            ...(Object.keys(spaceCadences).length > 0 ? { SpaceCadences: spaceCadences } : {}),
        });
    }

    const optedInTaskIds: string[] = [];
    if (Array.isArray(root['optedInTaskIds'])) {
        for (const entry of root['optedInTaskIds']) {
            if (typeof entry === 'string') {
                optedInTaskIds.push(entry);
            }
        }
    }

    const rawEmailCadence = typeof root['emailCadence'] === 'string' ? root['emailCadence'] : undefined;
    const rawNotifyScope = typeof root['notifyScope'] === 'string' ? root['notifyScope'] : undefined;

    return normalizeCollaborationNotificationPreferences({
        Enabled: root['Enabled'] !== false,
        Channels: channels,
        EventSubscriptions: eventSubscriptions,
        QuietHours: quietHours,
        MutedSpaceIDs: mutedSpaces,
        MutedItemKeys: mutedItems,
        SpaceOverrides: spaceOverrides,
        PreferredTimezone: typeof root['PreferredTimezone'] === 'string' ? root['PreferredTimezone'] : null,
        ...(digest ? { Digest: digest } : {}),
        emailCadence: isCollaborationEmailCadence(rawEmailCadence) ? rawEmailCadence : undefined,
        pushNotify: typeof root['pushNotify'] === 'boolean' ? root['pushNotify'] : undefined,
        notifyScope: isCollaborationNotifyScope(rawNotifyScope) ? rawNotifyScope : undefined,
        optedInTaskIds,
    });
}

export function serializeCollaborationNotificationPreferences(
    preferences: CollaborationUserNotificationPreferences,
): string {
    return JSON.stringify(normalizeCollaborationNotificationPreferences(preferences));
}

export function mergeCollaborationNotificationPreferences(
    current: CollaborationUserNotificationPreferences,
    patch: CollaborationUserNotificationPreferencesPatch,
): CollaborationUserNotificationPreferences {
    const base = normalizeCollaborationNotificationPreferences(current);

    const nextChannels = {
        InApp: patch.Channels?.InApp !== undefined ? patch.Channels.InApp : base.Channels.InApp,
        Email: patch.Channels?.Email !== undefined ? patch.Channels.Email : base.Channels.Email,
        SMS: patch.Channels?.SMS !== undefined ? patch.Channels.SMS : base.Channels.SMS,
        Chat: patch.Channels?.Chat !== undefined ? patch.Channels.Chat : base.Channels.Chat,
    };

    const nextSubs: Partial<
        Record<CollaborationNotificationEventType, boolean | CollaborationEventSubscriptionPreference>
    > = { ...base.EventSubscriptions };
    if (patch.EventSubscriptions) {
        for (const eventType of NT1_NOTIFICATION_EVENT_TYPES) {
            const val = patch.EventSubscriptions[eventType];
            if (val === null) {
                delete nextSubs[eventType];
            } else if (val !== undefined) {
                nextSubs[eventType] = val;
            }
        }
    }

    const mutedSpaces = new Set<string>(
        patch.MutedSpaceIDs !== undefined
            ? patch.MutedSpaceIDs.map((s) => normalizeNoticeUuid(s)).filter((s): s is string => s !== null)
            : base.MutedSpaceIDs,
    );
    for (const s of patch.MuteSpaceIDsToAdd ?? []) {
        const clean = normalizeNoticeUuid(s);
        if (clean) mutedSpaces.add(clean);
    }
    for (const s of patch.MuteSpaceIDsToRemove ?? []) {
        const clean = normalizeNoticeUuid(s);
        if (clean) mutedSpaces.delete(clean);
    }

    const mutedItems = new Set<string>(
        patch.MutedItemKeys !== undefined
            ? patch.MutedItemKeys.map((k) => normalizeMutedItemKey(k)).filter((k): k is string => k !== null)
            : base.MutedItemKeys,
    );
    for (const k of patch.MuteItemKeysToAdd ?? []) {
        const clean = normalizeMutedItemKey(k);
        if (clean) mutedItems.add(clean);
    }
    for (const k of patch.MuteItemKeysToRemove ?? []) {
        const clean = normalizeMutedItemKey(k);
        if (clean) mutedItems.delete(clean);
    }

    const nextSpaceOverrides: Record<string, CollaborationScopeMuteOverride> = { ...base.SpaceOverrides };
    if (patch.SpaceOverrides) {
        for (const [rawId, ov] of Object.entries(patch.SpaceOverrides)) {
            const cleanId = normalizeNoticeUuid(rawId);
            if (!cleanId) continue;
            if (ov === null) {
                delete nextSpaceOverrides[cleanId];
            } else {
                nextSpaceOverrides[cleanId] = ov;
            }
        }
    }

    let nextDigest: CollaborationDigestPreferences | undefined = base.Digest;
    if (patch.Digest === null) {
        nextDigest = undefined;
    } else if (patch.Digest !== undefined) {
        const baseDigest = base.Digest ?? { Enabled: true, Cadence: 'Daily' as SpaceDigestCadence };
        const mergedDigestChannels: CollaborationChannelPreferences | undefined =
            patch.Digest.Channels !== undefined
                ? { ...(baseDigest.Channels ?? {}), ...patch.Digest.Channels }
                : baseDigest.Channels;
        const mergedSpaceCadences: Record<string, CollaborationDigestSpaceCadenceSetting> = {
            ...(baseDigest.SpaceCadences ?? {}),
        };
        if (patch.Digest.SpaceCadences) {
            for (const [rawSid, val] of Object.entries(patch.Digest.SpaceCadences)) {
                const cleanSid = normalizeNoticeUuid(rawSid);
                if (!cleanSid) continue;
                if (val === null) {
                    delete mergedSpaceCadences[cleanSid];
                } else {
                    mergedSpaceCadences[cleanSid] = val;
                }
            }
        }
        nextDigest = normalizeDigestPreferences({
            Enabled: patch.Digest.Enabled !== undefined ? patch.Digest.Enabled : baseDigest.Enabled,
            Cadence: patch.Digest.Cadence !== undefined ? patch.Digest.Cadence : baseDigest.Cadence,
            ...(mergedDigestChannels ? { Channels: mergedDigestChannels } : {}),
            ...(Object.keys(mergedSpaceCadences).length > 0 ? { SpaceCadences: mergedSpaceCadences } : {}),
        });
    } else if (patch.emailCadence !== undefined && base.Digest !== undefined) {
        const fromCadence = mapEmailCadenceToDigestSetting(patch.emailCadence);
        nextDigest = normalizeDigestPreferences({
            Enabled: fromCadence.Enabled,
            Cadence:
                patch.emailCadence === 'daily' || patch.emailCadence === 'weekly'
                    ? fromCadence.Cadence
                    : base.Digest.Cadence,
            ...(base.Digest.Channels ? { Channels: base.Digest.Channels } : {}),
            ...(base.Digest.SpaceCadences ? { SpaceCadences: base.Digest.SpaceCadences } : {}),
        });
    }

    return normalizeCollaborationNotificationPreferences({
        Enabled: patch.Enabled !== undefined ? patch.Enabled : base.Enabled,
        Channels: nextChannels,
        EventSubscriptions: nextSubs,
        QuietHours: patch.QuietHours !== undefined ? patch.QuietHours : base.QuietHours,
        MutedSpaceIDs: [...mutedSpaces],
        MutedItemKeys: [...mutedItems],
        SpaceOverrides: nextSpaceOverrides,
        PreferredTimezone:
            patch.PreferredTimezone !== undefined ? patch.PreferredTimezone : base.PreferredTimezone,
        ...(nextDigest ? { Digest: nextDigest } : {}),
        emailCadence: patch.emailCadence !== undefined ? patch.emailCadence : base.emailCadence,
        pushNotify: patch.pushNotify !== undefined ? patch.pushNotify : base.pushNotify,
        notifyScope: patch.notifyScope !== undefined ? patch.notifyScope : base.notifyScope,
        optedInTaskIds: patch.optedInTaskIds !== undefined ? patch.optedInTaskIds : base.optedInTaskIds,
    });
}

export function parseTimeOfDayMinutes(hhmm: string): number | null {
    if (typeof hhmm !== 'string') return null;
    const match = TIME_HHMM_REGEX.exec(hhmm.trim());
    if (!match) return null;
    const hours = Number.parseInt(match[1], 10);
    const minutes = Number.parseInt(match[2], 10);
    return hours * 60 + minutes;
}

export function resolveLocalMinutesInTimezone(
    nowUtc: Date,
    timezone: string | null | undefined,
): { minutesSinceMidnight: number; resolvedTimezone: string } {
    const candidateTz = typeof timezone === 'string' && timezone.trim() ? timezone.trim() : 'UTC';
    const tryFormat = (tz: string): number | null => {
        try {
            const fmt = new Intl.DateTimeFormat('en-US', {
                timeZone: tz,
                hourCycle: 'h23',
                hour: '2-digit',
                minute: '2-digit',
            });
            const parts = fmt.formatToParts(nowUtc);
            const hourPart = parts.find((p) => p.type === 'hour')?.value;
            const minPart = parts.find((p) => p.type === 'minute')?.value;
            if (hourPart === undefined || minPart === undefined) return null;
            const hour = Number.parseInt(hourPart, 10) % 24;
            const minute = Number.parseInt(minPart, 10);
            if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
            return hour * 60 + minute;
        } catch {
            return null;
        }
    };

    const resolved = tryFormat(candidateTz);
    if (resolved !== null) {
        return { minutesSinceMidnight: resolved, resolvedTimezone: candidateTz };
    }
    const utcFallback = tryFormat('UTC') ?? nowUtc.getUTCHours() * 60 + nowUtc.getUTCMinutes();
    return { minutesSinceMidnight: utcFallback, resolvedTimezone: 'UTC' };
}

export function isWithinQuietHours(
    quietHours: CollaborationQuietHoursPreference | null | undefined,
    nowUtc: Date,
    fallbackTimezone?: string | null,
): {
    active: boolean;
    resolvedTimezone: string;
    suppressedChannels: ReadonlySet<CollaborationNotificationChannel>;
} {
    const defaultSuppressed = new Set<CollaborationNotificationChannel>(['Email', 'SMS', 'Chat']);
    if (!quietHours || !quietHours.Enabled) {
        return {
            active: false,
            resolvedTimezone: fallbackTimezone?.trim() || 'UTC',
            suppressedChannels: defaultSuppressed,
        };
    }

    const startMinutes = parseTimeOfDayMinutes(quietHours.StartTime);
    const endMinutes = parseTimeOfDayMinutes(quietHours.EndTime);
    if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
        return {
            active: false,
            resolvedTimezone: quietHours.Timezone || fallbackTimezone || 'UTC',
            suppressedChannels: defaultSuppressed,
        };
    }

    const suppressedList =
        quietHours.SuppressedChannels && quietHours.SuppressedChannels.length > 0
            ? quietHours.SuppressedChannels
            : (['Email', 'SMS', 'Chat'] as const);
    const suppressedChannels = new Set<CollaborationNotificationChannel>(suppressedList);

    const targetTz = quietHours.Timezone?.trim() || fallbackTimezone?.trim() || 'UTC';
    const { minutesSinceMidnight, resolvedTimezone } = resolveLocalMinutesInTimezone(nowUtc, targetTz);

    const active =
        startMinutes < endMinutes
            ? minutesSinceMidnight >= startMinutes && minutesSinceMidnight < endMinutes
            : minutesSinceMidnight >= startMinutes || minutesSinceMidnight < endMinutes;

    return { active, resolvedTimezone, suppressedChannels };
}

function resolveNotificationTypeName(event: CollaborationNotificationEvent): string {
    const override = event.NotificationTypeNameOverride?.trim();
    if (override) return override;
    return NT1_NOTIFICATION_TYPE_NAMES[event.EventType];
}

function resolveOccurredAtIso(occurredAt: string | Date | undefined): string {
    if (!occurredAt) return new Date().toISOString();
    const d = occurredAt instanceof Date ? occurredAt : new Date(occurredAt);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/**
 * Validates that a collaboration deep-link URL uses a safe scheme (`https:`, `http:`, or a single-slash
 * relative path such as `/spaces/...`) before placing it into a notification payload or email `href`.
 * Rejects `javascript:`, `data:`, `vbscript:`, protocol-relative `//`, `/\`, and control characters.
 */
export function sanitizeCollaborationDeepLinkUrl(raw: string | null | undefined): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
    if (trimmed.startsWith('/')) {
        return trimmed.startsWith('//') || trimmed.startsWith('/\\') ? null : trimmed;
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

export function buildCommsV2NotificationPayload(params: {
    Event: CollaborationNotificationEvent;
    Recipient: CollaborationRecipientCandidate;
    Channels: { InApp: boolean; Email: boolean; SMS: boolean; Chat: boolean };
    NotificationTypeName?: string;
}): CommsV2NotificationPayload {
    const event = params.Event;
    const recipient = params.Recipient;
    const spaceId = normalizeNoticeUuid(event.SpaceID) ?? event.SpaceID;
    const resourceTypeId = normalizeNoticeUuid(event.ResourceTypeID) ?? COLLABORATION_SPACE_RESOURCE_TYPE_ID;
    const resourceRecordId = event.ResourceRecordID?.trim() || spaceId;
    const occurredAtIso = resolveOccurredAtIso(event.OccurredAt);
    const notificationTypeName = params.NotificationTypeName ?? resolveNotificationTypeName(event);
    const cleanTitle = event.Title.trim();
    const messageBody = (event.Body ?? '').trim() || cleanTitle;
    const spaceName = event.SpaceName?.trim() || null;
    const actorName = event.ActorName?.trim() || null;
    const subject = spaceName ? `[${spaceName}] ${cleanTitle}` : cleanTitle;

    const sanitizedMetaDeepLink = sanitizeCollaborationDeepLinkUrl(event.Metadata?.DeepLinkUrl);
    const sanitizedConfigDeepLink = sanitizeCollaborationDeepLinkUrl(event.ResourceConfiguration?.DeepLinkUrl);
    const safeDeepLinkUrl = sanitizedMetaDeepLink ?? sanitizedConfigDeepLink ?? null;

    const resourceConfiguration: CollaborationNotificationResourceConfig = {
        SpaceID: spaceId,
        EventType: event.EventType,
        ...(event.ResourceConfiguration ?? {}),
        ...(event.TargetEntityID && !event.ResourceConfiguration?.TargetEntityID
            ? { TargetEntityID: event.TargetEntityID }
            : {}),
        ...(event.TargetRecordID && !event.ResourceConfiguration?.TargetRecordID
            ? { TargetRecordID: event.TargetRecordID }
            : {}),
    };
    if (event.EventType === 'Approval') {
        const resolvedTaskId =
            resourceConfiguration.taskId ??
            resourceConfiguration.TaskID ??
            (event.TargetRecordID ? event.TargetRecordID.trim() : null);
        resourceConfiguration.type = resourceConfiguration.type ?? 'task-approval';
        if (resolvedTaskId) {
            resourceConfiguration.taskId = resolvedTaskId;
            resourceConfiguration.TaskID = resourceConfiguration.TaskID ?? resolvedTaskId;
        }
        resourceConfiguration.linkedEntityName =
            resourceConfiguration.linkedEntityName ?? 'MJ_BizApps_Collaboration: Spaces';
        resourceConfiguration.linkedRecordId = resourceConfiguration.linkedRecordId ?? spaceId;
        if (spaceName && !resourceConfiguration.linkedRecordLabel) {
            resourceConfiguration.linkedRecordLabel = spaceName;
        }
        resourceConfiguration.sourceAppName = resourceConfiguration.sourceAppName ?? 'Collaboration';
        resourceConfiguration.band = resourceConfiguration.band ?? event.Band;
        if (spaceName && !resourceConfiguration.spaceName) {
            resourceConfiguration.spaceName = spaceName;
        }
    }
    if (safeDeepLinkUrl) {
        resourceConfiguration.DeepLinkUrl = safeDeepLinkUrl;
    } else {
        delete resourceConfiguration.DeepLinkUrl;
    }

    const templateData: CommsV2TemplateData = {
        EventType: event.EventType,
        NotificationTypeName: notificationTypeName,
        SpaceID: spaceId,
        SpaceName: spaceName,
        Band: event.Band,
        ActorUserID: normalizeNoticeUuid(event.ActorUserID),
        ActorName: actorName,
        RecipientUserID: normalizeNoticeUuid(recipient.UserID) ?? recipient.UserID,
        RecipientName: recipient.Name?.trim() || null,
        Title: cleanTitle,
        Body: messageBody,
        OccurredAtIso: occurredAtIso,
        TargetEntityID: normalizeNoticeUuid(event.TargetEntityID),
        TargetRecordID: event.TargetRecordID ?? null,
        FromStatus: event.Metadata?.FromStatus ?? null,
        ToStatus: event.Metadata?.ToStatus ?? null,
        TaskStatus: event.Metadata?.TaskStatus ?? null,
        ApprovalOutcome: event.Metadata?.ApprovalOutcome ?? null,
        MentionExcerpt: event.Metadata?.MentionExcerpt ?? null,
        ReplyExcerpt: event.Metadata?.ReplyExcerpt ?? null,
        ItemName: event.Metadata?.ItemName ?? null,
        DeepLinkUrl: safeDeepLinkUrl,
    };

    const recipientEmail = recipient.Email?.trim() || null;
    const recipientPhone = recipient.Phone?.trim() || null;
    const recipientChatHandle = recipient.ChatHandle?.trim() || recipientEmail;

    return {
        EventType: event.EventType,
        NotificationTypeName: notificationTypeName,
        RecipientUserID: normalizeNoticeUuid(recipient.UserID) ?? recipient.UserID,
        RecipientEmail: recipientEmail,
        RecipientPhone: recipientPhone,
        RecipientChatHandle: recipientChatHandle,
        RecipientName: recipient.Name?.trim() || null,
        SpaceID: spaceId,
        SpaceName: spaceName,
        Band: event.Band,
        Title: cleanTitle,
        Subject: subject,
        Message: messageBody,
        Channels: { ...params.Channels },
        ResourceTypeID: resourceTypeId,
        ResourceRecordID: resourceRecordId,
        ResourceConfiguration: resourceConfiguration,
        TemplateData: templateData,
        OccurredAtIso: occurredAtIso,
    };
}

function buildAllSuppressedResult(
    recipientUserId: string,
    reason: NotificationSuppressionReason,
    quietHoursActive: boolean = false,
): CommsV2RecipientEvaluationResult {
    const decisions: Record<CollaborationNotificationChannel, CommsV2ChannelDecision> = {
        InApp: { Channel: 'InApp', Permitted: false, Reason: reason },
        Email: { Channel: 'Email', Permitted: false, Reason: reason },
        SMS: { Channel: 'SMS', Permitted: false, Reason: reason },
        Chat: { Channel: 'Chat', Permitted: false, Reason: reason },
    };
    const suppressed: CommsV2SuppressedChannel[] = COLLABORATION_NOTIFICATION_CHANNELS.map((ch) => ({
        Channel: ch,
        Reason: reason,
    }));
    return {
        RecipientUserID: recipientUserId,
        Permitted: false,
        PermittedChannels: [],
        SuppressedChannels: suppressed,
        ChannelDecisions: decisions,
        SuppressionReasons: [reason],
        QuietHoursActive: quietHoursActive,
        Payload: null,
    };
}

export function matchesMutedItem(event: Pick<CollaborationNotificationEvent, 'TargetEntityID' | 'TargetRecordID' | 'ResourceRecordID' | 'ResourceConfiguration'>, mutedKeys: readonly string[]): boolean {
    if (mutedKeys.length === 0) return false;
    const mutedSet = new Set(mutedKeys.map((k) => normalizeMutedItemKey(k)).filter((k): k is string => k !== null));
    const candidates: Array<string | null> = [
        normalizeMutedItemKey(event.TargetRecordID),
        normalizeMutedItemKey(event.ResourceRecordID),
        buildMutedItemKey(event.TargetEntityID, event.TargetRecordID),
        normalizeMutedItemKey(event.ResourceConfiguration?.ItemID),
        normalizeMutedItemKey(event.ResourceConfiguration?.TaskID),
        normalizeMutedItemKey(event.ResourceConfiguration?.ConversationDetailID),
    ];
    return candidates.some((c) => c !== null && mutedSet.has(c));
}

export function resolveBaseChannelEnabled(
    channel: CollaborationNotificationChannel,
    mjType: MJNotificationTypeDefaultSnapshot | null | undefined,
): boolean {
    if (!mjType) {
        return channel === 'InApp';
    }
    switch (channel) {
        case 'InApp':
            return mjType.DefaultInApp;
        case 'Email':
            return mjType.DefaultEmail;
        case 'SMS':
            return mjType.DefaultSMS;
        case 'Chat':
            return false;
    }
}

export function readMJPreferenceChannel(
    channel: CollaborationNotificationChannel,
    mjPref: MJUserNotificationPreferenceSnapshot | null | undefined,
): boolean | null {
    if (!mjPref) return null;
    switch (channel) {
        case 'InApp':
            return typeof mjPref.InAppEnabled === 'boolean' ? mjPref.InAppEnabled : null;
        case 'Email':
            return typeof mjPref.EmailEnabled === 'boolean' ? mjPref.EmailEnabled : null;
        case 'SMS':
            return typeof mjPref.SMSEnabled === 'boolean' ? mjPref.SMSEnabled : null;
        case 'Chat':
            return null;
    }
}

export function hasContactForChannel(
    channel: CollaborationNotificationChannel,
    recipient: Pick<CollaborationRecipientCandidate, 'Email' | 'Phone' | 'ChatHandle'>,
): boolean {
    switch (channel) {
        case 'InApp':
            return true;
        case 'Email':
            return Boolean(recipient.Email?.trim());
        case 'SMS':
            return Boolean(recipient.Phone?.trim());
        case 'Chat':
            return Boolean(recipient.ChatHandle?.trim() || recipient.Email?.trim());
    }
}

function matchesOptedInTask(
    event: CollaborationNotificationEvent,
    optedInTaskIds: readonly string[] | undefined,
): boolean {
    if (!optedInTaskIds || optedInTaskIds.length === 0) {
        return false;
    }
    const optedSet = new Set<string>();
    for (const rawId of optedInTaskIds) {
        const trimmed = rawId.trim();
        const bare = trimmed.toLowerCase().startsWith('id|') ? trimmed.slice(3).trim() : trimmed;
        const norm = normalizeNoticeUuid(bare) ?? bare.toLowerCase();
        if (norm) optedSet.add(norm);
    }
    if (optedSet.size === 0) {
        return false;
    }
    const rawCandidates: Array<string | null | undefined> = [
        event.ResourceConfiguration?.TaskID,
        event.EventType === 'Task' ? event.TargetRecordID : null,
        event.EventType === 'Task' ? event.ResourceRecordID : null,
    ];
    for (const raw of rawCandidates) {
        if (typeof raw !== 'string') continue;
        const trimmed = raw.trim();
        const bare = trimmed.toLowerCase().startsWith('id|') ? trimmed.slice(3).trim() : trimmed;
        const norm = normalizeNoticeUuid(bare) ?? bare.toLowerCase();
        if (norm && optedSet.has(norm)) {
            return true;
        }
    }
    return false;
}

function eventAllowedByNotifyScope(
    event: CollaborationNotificationEvent,
    prefs: CollaborationUserNotificationPreferences,
    spaceOverride: CollaborationScopeMuteOverride | undefined,
): boolean {
    switch (prefs.notifyScope) {
        case 'none':
            return false;
        case 'mentions-only':
            return event.EventType === 'Mention' || matchesOptedInTask(event, prefs.optedInTaskIds);
        case 'mentions-and-tasks':
            return (
                event.EventType === 'Mention' ||
                event.EventType === 'Task' ||
                matchesOptedInTask(event, prefs.optedInTaskIds)
            );
        case 'opted':
            return (
                event.EventType === 'Mention' ||
                event.EventType === 'Approval' ||
                spaceOverride?.Muted === false ||
                matchesOptedInTask(event, prefs.optedInTaskIds)
            );
        case 'all':
        default:
            return true;
    }
}

/**
 * Pure NT-1 preference & reach evaluation for a single recipient.
 * Strictly enforces space/band reach, master opt-out, space/item mutes, event subscriptions,
 * notifyScope / optedInTaskIds, pushNotify, channel opt-outs, contact availability, and timezone-aware
 * quiet hours BEFORE any Comms v2 dispatch.
 */
export function evaluateNotificationPreferencesForRecipient(input: {
    Event: CollaborationNotificationEvent;
    Recipient: CollaborationRecipientCandidate;
    NotificationTypeDefault?: MJNotificationTypeDefaultSnapshot | null;
    AncestorSpaceIDs?: readonly string[];
    NowUtc?: Date;
    IncludeActor?: boolean;
}): CommsV2RecipientEvaluationResult {
    const event = input.Event;
    const recipient = input.Recipient;
    const recipientId = normalizeNoticeUuid(recipient.UserID) ?? recipient.UserID;
    const spaceId = normalizeNoticeUuid(event.SpaceID) ?? event.SpaceID;
    const actorId = normalizeNoticeUuid(event.ActorUserID);

    if (!isSpaceNoticeBand(event.Band) || !recipient.HasSpaceReach || (event.Band === 'Team' && !recipient.CanSeeTeamBand)) {
        return buildAllSuppressedResult(recipientId, 'NoSpaceReach');
    }

    if (!input.IncludeActor && actorId && actorId === recipientId) {
        return buildAllSuppressedResult(recipientId, 'ExcludedActor');
    }

    const prefs = recipient.Preferences
        ? normalizeCollaborationNotificationPreferences(recipient.Preferences)
        : createDefaultCollaborationNotificationPreferences();
    const mjPref = recipient.MJPreferenceRow ?? null;
    const mjType = input.NotificationTypeDefault ?? null;

    if (prefs.Enabled === false || mjPref?.Enabled === false) {
        return buildAllSuppressedResult(recipientId, 'MasterDisabled');
    }

    const spaceOverride = prefs.SpaceOverrides[spaceId];
    const explicitlyUnmuted = spaceOverride?.Muted === false;
    const isDirectlyMuted = prefs.MutedSpaceIDs.includes(spaceId) || spaceOverride?.Muted === true;
    const isAncestorMuted =
        !explicitlyUnmuted &&
        (input.AncestorSpaceIDs ?? []).some((rawAncestorId) => {
            const aid = normalizeNoticeUuid(rawAncestorId);
            if (!aid) return false;
            return prefs.MutedSpaceIDs.includes(aid) || prefs.SpaceOverrides[aid]?.Muted === true;
        });
    if (isDirectlyMuted || isAncestorMuted) {
        return buildAllSuppressedResult(recipientId, 'SpaceMuted');
    }

    if (matchesMutedItem(event, prefs.MutedItemKeys)) {
        return buildAllSuppressedResult(recipientId, 'ItemMuted');
    }

    const eventSub = prefs.EventSubscriptions[event.EventType];
    if (eventSub === false || (typeof eventSub === 'object' && eventSub !== null && eventSub.Enabled === false)) {
        return buildAllSuppressedResult(recipientId, 'EventTypeUnsubscribed');
    }

    const allowUserPref = mjType ? mjType.AllowUserPreference !== false : true;
    if (allowUserPref && !eventAllowedByNotifyScope(event, prefs, spaceOverride)) {
        return buildAllSuppressedResult(recipientId, 'EventTypeUnsubscribed');
    }
    const nowUtc = input.NowUtc ?? new Date();
    const quiet = isWithinQuietHours(prefs.QuietHours, nowUtc, prefs.PreferredTimezone);

    const channelDecisions: Record<CollaborationNotificationChannel, CommsV2ChannelDecision> = {
        InApp: { Channel: 'InApp', Permitted: false, Reason: 'ChannelOptedOut' },
        Email: { Channel: 'Email', Permitted: false, Reason: 'ChannelOptedOut' },
        SMS: { Channel: 'SMS', Permitted: false, Reason: 'ChannelOptedOut' },
        Chat: { Channel: 'Chat', Permitted: false, Reason: 'ChannelOptedOut' },
    };

    const permittedChannels: CollaborationNotificationChannel[] = [];
    const suppressedChannels: CommsV2SuppressedChannel[] = [];
    const suppressionReasonsSet = new Set<NotificationSuppressionReason>();

    const eventSubChannels = typeof eventSub === 'object' && eventSub !== null ? eventSub.Channels : undefined;

    for (const channel of COLLABORATION_NOTIFICATION_CHANNELS) {
        let enabled = resolveBaseChannelEnabled(channel, mjType);

        if (allowUserPref) {
            const mjVal = readMJPreferenceChannel(channel, mjPref);
            if (mjVal !== null) {
                enabled = mjVal;
            }
            const globalPrefVal = prefs.Channels[channel];
            if (globalPrefVal !== null) {
                enabled = globalPrefVal;
            }
            const spaceChannelVal = spaceOverride?.Channels?.[channel];
            if (typeof spaceChannelVal === 'boolean') {
                enabled = spaceChannelVal;
            }
            const eventChannelVal = eventSubChannels?.[channel];
            if (typeof eventChannelVal === 'boolean') {
                enabled = eventChannelVal;
            }
            if (prefs.pushNotify === false && (channel === 'InApp' || channel === 'SMS')) {
                enabled = false;
            }
        }

        // Subtractive ceiling from caller/event (can only turn off, never escalate past preference)
        if (event.AllowedChannels && event.AllowedChannels[channel] === false) {
            enabled = false;
        }

        let suppressReason: NotificationSuppressionReason | null = null;
        if (!enabled) {
            suppressReason = 'ChannelOptedOut';
        } else if (!hasContactForChannel(channel, recipient)) {
            suppressReason = 'MissingContactAddress';
        } else if (quiet.active && quiet.suppressedChannels.has(channel)) {
            suppressReason = 'QuietHoursActive';
        }

        if (suppressReason === null) {
            channelDecisions[channel] = { Channel: channel, Permitted: true, Reason: null };
            permittedChannels.push(channel);
        } else {
            channelDecisions[channel] = { Channel: channel, Permitted: false, Reason: suppressReason };
            suppressedChannels.push({ Channel: channel, Reason: suppressReason });
            suppressionReasonsSet.add(suppressReason);
        }
    }

    const payload =
        permittedChannels.length > 0
            ? buildCommsV2NotificationPayload({
                  Event: event,
                  Recipient: recipient,
                  NotificationTypeName: mjType?.Name ?? resolveNotificationTypeName(event),
                  Channels: {
                      InApp: channelDecisions.InApp.Permitted,
                      Email: channelDecisions.Email.Permitted,
                      SMS: channelDecisions.SMS.Permitted,
                      Chat: channelDecisions.Chat.Permitted,
                  },
              })
            : null;

    return {
        RecipientUserID: recipientId,
        Permitted: permittedChannels.length > 0,
        PermittedChannels: permittedChannels,
        SuppressedChannels: suppressedChannels,
        ChannelDecisions: channelDecisions,
        SuppressionReasons: [...suppressionReasonsSet],
        QuietHoursActive: quiet.active,
        Payload: payload,
    };
}
