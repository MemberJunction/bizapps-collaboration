/**
 * Pure Outlook / Microsoft 365 Calendar Connection & Microsoft Teams Auto-Link rules.
 *
 * Zero MemberJunction or database imports so calendar status summaries and auto-link
 * eligibility evaluate identically across browser, server, and `node:test`.
 */

export const COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY = 'Collaboration.CalendarConnection.v1';

export const CALENDAR_SYNC_PROVIDERS = ['None', 'Outlook', 'Teams', 'Google'] as const;
export type CalendarSyncProvider = (typeof CALENDAR_SYNC_PROVIDERS)[number];

/** Default calendar sync polling interval in minutes (matches M365 UX status badge). */
export const DEFAULT_CALENDAR_SYNC_INTERVAL_MINUTES = 5;
/** Minimum permitted calendar sync interval in minutes. */
export const MIN_CALENDAR_SYNC_INTERVAL_MINUTES = 1;
/** Maximum permitted calendar sync interval in minutes (24 hours). */
export const MAX_CALENDAR_SYNC_INTERVAL_MINUTES = 1440;

export interface CalendarConnectionPreferences {
    outlookConnected: boolean;
    teamsAutoLink: boolean;
    provider: CalendarSyncProvider;
    accountEmail: string | null;
    syncIntervalMinutes: number;
    lastSyncedAtIso: string | null;
}

export interface CalendarConnectionPreferencesPatch {
    outlookConnected?: boolean;
    teamsAutoLink?: boolean;
    provider?: CalendarSyncProvider;
    accountEmail?: string | null;
    syncIntervalMinutes?: number;
    lastSyncedAtIso?: string | null;
}

export interface EffectiveCalendarMode {
    connected: boolean;
    provider: CalendarSyncProvider;
    statusSummary: string;
    teamsLinkSummary: string;
    canAutoCreateTeamsLink: boolean;
}

export interface ProvisionMeetingLinkResult {
    joinUrl: string | null;
    provider: 'Teams' | 'Manual';
    calendarSynced: boolean;
    icsFallbackAvailable: boolean;
    /**
     * Optional hint set when the active canonical calendar bridge requires a persisted
     * `MeetingID` and should be invoked once after `CreateSpaceMeeting` commits.
     * Legacy standalone provisioners omit this field so the UI never invokes them twice.
     */
    deferredToPostCreate?: boolean;
    reason: string;
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
interface JsonObject {
    [key: string]: JsonValue | undefined;
}

export function isCalendarSyncProvider(value: string | null | undefined): value is CalendarSyncProvider {
    if (typeof value !== 'string') {
        return false;
    }
    return (CALENDAR_SYNC_PROVIDERS as readonly string[]).includes(value);
}

export function createDefaultCalendarConnectionPreferences(): CalendarConnectionPreferences {
    return {
        outlookConnected: false,
        teamsAutoLink: false,
        provider: 'None',
        accountEmail: null,
        syncIntervalMinutes: DEFAULT_CALENDAR_SYNC_INTERVAL_MINUTES,
        lastSyncedAtIso: null,
    };
}

function normalizeSyncIntervalMinutes(value: number | undefined | null): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return DEFAULT_CALENDAR_SYNC_INTERVAL_MINUTES;
    }
    const rounded = Math.round(value);
    if (rounded < MIN_CALENDAR_SYNC_INTERVAL_MINUTES) {
        return MIN_CALENDAR_SYNC_INTERVAL_MINUTES;
    }
    if (rounded > MAX_CALENDAR_SYNC_INTERVAL_MINUTES) {
        return MAX_CALENDAR_SYNC_INTERVAL_MINUTES;
    }
    return rounded;
}

function normalizeIsoTimestampOrNull(value: string | null | undefined): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

export function normalizeCalendarConnectionPreferences(
    input?: Partial<CalendarConnectionPreferences> | null,
): CalendarConnectionPreferences {
    const defaults = createDefaultCalendarConnectionPreferences();
    if (!input || typeof input !== 'object') {
        return defaults;
    }

    const outlookConnected =
        typeof input.outlookConnected === 'boolean' ? input.outlookConnected : defaults.outlookConnected;
    const teamsAutoLink =
        typeof input.teamsAutoLink === 'boolean' ? input.teamsAutoLink : defaults.teamsAutoLink;
    let provider: CalendarSyncProvider = isCalendarSyncProvider(input.provider)
        ? input.provider
        : defaults.provider;

    if (outlookConnected && provider === 'None') {
        provider = 'Outlook';
    } else if (!outlookConnected && (provider === 'Outlook' || provider === 'Teams')) {
        provider = 'None';
    }

    const accountEmail =
        typeof input.accountEmail === 'string' && input.accountEmail.trim().length > 0
            ? input.accountEmail.trim()
            : null;

    return {
        outlookConnected,
        teamsAutoLink,
        provider,
        accountEmail,
        syncIntervalMinutes: normalizeSyncIntervalMinutes(input.syncIntervalMinutes),
        lastSyncedAtIso: normalizeIsoTimestampOrNull(input.lastSyncedAtIso),
    };
}

export function parseCalendarConnectionPreferences(
    raw: string | null | undefined,
): CalendarConnectionPreferences {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
        return createDefaultCalendarConnectionPreferences();
    }
    let parsed: JsonValue;
    try {
        parsed = JSON.parse(raw) as JsonValue;
    } catch {
        return createDefaultCalendarConnectionPreferences();
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return createDefaultCalendarConnectionPreferences();
    }
    const obj = parsed as JsonObject;
    return normalizeCalendarConnectionPreferences({
        outlookConnected: typeof obj['outlookConnected'] === 'boolean' ? obj['outlookConnected'] : undefined,
        teamsAutoLink: typeof obj['teamsAutoLink'] === 'boolean' ? obj['teamsAutoLink'] : undefined,
        provider: typeof obj['provider'] === 'string' && isCalendarSyncProvider(obj['provider'])
            ? obj['provider']
            : undefined,
        accountEmail: typeof obj['accountEmail'] === 'string' ? obj['accountEmail'] : null,
        syncIntervalMinutes:
            typeof obj['syncIntervalMinutes'] === 'number' ? obj['syncIntervalMinutes'] : undefined,
        lastSyncedAtIso: typeof obj['lastSyncedAtIso'] === 'string' ? obj['lastSyncedAtIso'] : null,
    });
}

export function serializeCalendarConnectionPreferences(
    preferences: Partial<CalendarConnectionPreferences> | null | undefined,
): string {
    return JSON.stringify(normalizeCalendarConnectionPreferences(preferences));
}

export function mergeCalendarConnectionPreferences(
    current: CalendarConnectionPreferences,
    patch: CalendarConnectionPreferencesPatch | null | undefined,
): CalendarConnectionPreferences {
    const base = normalizeCalendarConnectionPreferences(current);
    if (!patch || typeof patch !== 'object') {
        return base;
    }
    return normalizeCalendarConnectionPreferences({
        outlookConnected:
            patch.outlookConnected !== undefined ? patch.outlookConnected : base.outlookConnected,
        teamsAutoLink: patch.teamsAutoLink !== undefined ? patch.teamsAutoLink : base.teamsAutoLink,
        provider: patch.provider !== undefined ? patch.provider : base.provider,
        accountEmail: patch.accountEmail !== undefined ? patch.accountEmail : base.accountEmail,
        syncIntervalMinutes:
            patch.syncIntervalMinutes !== undefined ? patch.syncIntervalMinutes : base.syncIntervalMinutes,
        lastSyncedAtIso: patch.lastSyncedAtIso !== undefined ? patch.lastSyncedAtIso : base.lastSyncedAtIso,
    });
}

/**
 * Automatic Microsoft Teams join link provisioning requires BOTH an active Outlook / M365
 * connection and the user's Teams auto-link preference enabled.
 */
export function canAutoCreateTeamsLink(
    preferences: Partial<CalendarConnectionPreferences> | null | undefined,
): boolean {
    const normalized = normalizeCalendarConnectionPreferences(preferences);
    return normalized.outlookConnected && normalized.teamsAutoLink;
}

/**
 * Computes human-readable connection and Teams link summaries from normalized preferences.
 */
export function resolveEffectiveCalendarMode(
    preferences: Partial<CalendarConnectionPreferences> | null | undefined,
): EffectiveCalendarMode {
    const normalized = normalizeCalendarConnectionPreferences(preferences);
    const teamsEnabled = canAutoCreateTeamsLink(normalized);
    const connected = normalized.outlookConnected || normalized.provider === 'Google';

    let statusSummary = 'Disconnected';
    if (normalized.outlookConnected) {
        statusSummary = `Microsoft 365 · Syncing every ${normalized.syncIntervalMinutes} min`;
    } else if (normalized.provider === 'Google') {
        statusSummary = `Google Calendar · Syncing every ${normalized.syncIntervalMinutes} min`;
    }

    return {
        connected,
        provider: normalized.provider,
        statusSummary,
        teamsLinkSummary: teamsEnabled ? 'Microsoft Teams links enabled' : 'Manual link entry',
        canAutoCreateTeamsLink: teamsEnabled,
    };
}
