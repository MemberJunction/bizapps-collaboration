import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    canAutoCreateTeamsLink,
    COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY,
    createDefaultCalendarConnectionPreferences,
    mergeCalendarConnectionPreferences,
    normalizeCalendarConnectionPreferences,
    parseCalendarConnectionPreferences,
    resolveEffectiveCalendarMode,
    serializeCalendarConnectionPreferences,
} from './calendar-sync.ts';

describe('Calendar sync preferences & Teams auto-link rules', () => {
    it('normalizes defaults, sync interval bounds, and provider coherence', () => {
        assert.equal(COLLABORATION_CALENDAR_CONNECTION_SETTING_KEY, 'Collaboration.CalendarConnection.v1');
        const defaults = createDefaultCalendarConnectionPreferences();
        assert.deepEqual(defaults, {
            outlookConnected: false,
            teamsAutoLink: false,
            provider: 'None',
            accountEmail: null,
            syncIntervalMinutes: 5,
            lastSyncedAtIso: null,
        });

        const connected = normalizeCalendarConnectionPreferences({
            outlookConnected: true,
            teamsAutoLink: true,
            provider: 'None',
            accountEmail: '  alex@meridian.com  ',
            syncIntervalMinutes: 0,
            lastSyncedAtIso: '2026-12-11T15:00:00Z',
        });
        assert.equal(connected.provider, 'Outlook');
        assert.equal(connected.accountEmail, 'alex@meridian.com');
        assert.equal(connected.syncIntervalMinutes, 1);
        assert.equal(connected.lastSyncedAtIso, '2026-12-11T15:00:00.000Z');

        const clampedHigh = normalizeCalendarConnectionPreferences({ syncIntervalMinutes: 99999 });
        assert.equal(clampedHigh.syncIntervalMinutes, 1440);
    });

    it('computes exact effective calendar status and Teams link summaries', () => {
        const disconnected = resolveEffectiveCalendarMode(createDefaultCalendarConnectionPreferences());
        assert.equal(disconnected.connected, false);
        assert.equal(disconnected.statusSummary, 'Disconnected');
        assert.equal(disconnected.teamsLinkSummary, 'Manual link entry');
        assert.equal(disconnected.canAutoCreateTeamsLink, false);

        const connectedNoTeams = resolveEffectiveCalendarMode({
            outlookConnected: true,
            teamsAutoLink: false,
            syncIntervalMinutes: 5,
        });
        assert.equal(connectedNoTeams.connected, true);
        assert.equal(connectedNoTeams.statusSummary, 'Microsoft 365 · Syncing every 5 min');
        assert.equal(connectedNoTeams.teamsLinkSummary, 'Manual link entry');
        assert.equal(connectedNoTeams.canAutoCreateTeamsLink, false);

        const connectedWithTeams = resolveEffectiveCalendarMode({
            outlookConnected: true,
            teamsAutoLink: true,
            syncIntervalMinutes: 5,
        });
        assert.equal(connectedWithTeams.connected, true);
        assert.equal(connectedWithTeams.statusSummary, 'Microsoft 365 · Syncing every 5 min');
        assert.equal(connectedWithTeams.teamsLinkSummary, 'Microsoft Teams links enabled');
        assert.equal(connectedWithTeams.canAutoCreateTeamsLink, true);
    });

    it('requires both outlookConnected and teamsAutoLink for canAutoCreateTeamsLink', () => {
        assert.equal(canAutoCreateTeamsLink({ outlookConnected: false, teamsAutoLink: true }), false);
        assert.equal(canAutoCreateTeamsLink({ outlookConnected: true, teamsAutoLink: false }), false);
        assert.equal(canAutoCreateTeamsLink({ outlookConnected: true, teamsAutoLink: true }), true);
    });

    it('merges, serializes, and parses calendar connection preferences safely', () => {
        const merged = mergeCalendarConnectionPreferences(createDefaultCalendarConnectionPreferences(), {
            outlookConnected: true,
            teamsAutoLink: true,
            accountEmail: 'ops@meridian.com',
            syncIntervalMinutes: 10,
        });
        const roundTripped = parseCalendarConnectionPreferences(serializeCalendarConnectionPreferences(merged));
        assert.deepEqual(roundTripped, merged);
        assert.deepEqual(parseCalendarConnectionPreferences('not-valid-json'), createDefaultCalendarConnectionPreferences());
    });
});
