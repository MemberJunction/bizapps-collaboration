import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    COLLABORATION_CONTACT_PRIVACY_SETTING_KEY,
    createDefaultContactPrivacyPreferences,
    mergeContactPrivacyPreferences,
    normalizeContactPrivacyMode,
    normalizeContactPrivacyPreferences,
    normalizeSpaceContactPrivacyLevel,
    parseContactPrivacyPreferences,
    projectParticipantContactForViewer,
    serializeContactPrivacyPreferences,
} from './contact-privacy.ts';
import {
    createDefaultCollaborationNotificationPreferences,
    mergeCollaborationNotificationPreferences,
    normalizeCollaborationNotificationPreferences,
    parseCollaborationNotificationPreferences,
    serializeCollaborationNotificationPreferences,
} from './notifications.ts';

const TARGET_ID = '11111111-1111-4111-8111-111111111101';
const VIEWER_ID = '22222222-2222-4222-8222-222222222202';
const TASK_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TASK_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('Contact privacy preferences and participant projection', () => {
    it('normalizes, merges, parses, and serializes contact privacy preferences with safe defaults', () => {
        assert.equal(COLLABORATION_CONTACT_PRIVACY_SETTING_KEY, 'Collaboration.ContactPrivacy.v1');
        const defaults = createDefaultContactPrivacyPreferences();
        assert.deepEqual(defaults, {
            shareEmail: true,
            sharePhone: true,
            hideContactOnMagicLink: true,
        });

        assert.deepEqual(normalizeContactPrivacyPreferences(null), defaults);
        assert.deepEqual(parseContactPrivacyPreferences('{not-json'), defaults);

        const merged = mergeContactPrivacyPreferences(defaults, { shareEmail: false, sharePhone: false });
        assert.deepEqual(merged, {
            shareEmail: false,
            sharePhone: false,
            hideContactOnMagicLink: true,
        });

        const roundTripped = parseContactPrivacyPreferences(serializeContactPrivacyPreferences(merged));
        assert.deepEqual(roundTripped, merged);
    });

    it('always allows self to view own email and phone regardless of privacy flags', () => {
        const projected = projectParticipantContactForViewer({
            targetUserId: TARGET_ID.toUpperCase(),
            viewerUserId: TARGET_ID.toLowerCase(),
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: false,
            viewerIsMagicLink: true,
            targetPreferences: { shareEmail: false, sharePhone: false, hideContactOnMagicLink: true },
            memberHideContactEmailFromParticipants: true,
            memberContactPrivacyMode: 'Private',
            spaceContactPrivacyLevel: 'Private',
        });

        assert.deepEqual(projected, {
            email: 'dana@meridian.com',
            phone: '+1-312-555-0192',
            emailOptedOut: false,
            phoneOptedOut: false,
        });
    });

    it('enforces user shareEmail/sharePhone and magic-link hiding for other viewers', () => {
        const emailHidden = projectParticipantContactForViewer({
            targetUserId: TARGET_ID,
            viewerUserId: VIEWER_ID,
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: true,
            targetPreferences: { shareEmail: false, sharePhone: true, hideContactOnMagicLink: true },
        });
        assert.deepEqual(emailHidden, {
            email: null,
            phone: '+1-312-555-0192',
            emailOptedOut: true,
            phoneOptedOut: false,
        });

        const magicLinkViewer = projectParticipantContactForViewer({
            targetUserId: TARGET_ID,
            viewerUserId: VIEWER_ID,
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: false,
            viewerIsMagicLink: true,
            targetPreferences: { shareEmail: true, sharePhone: true, hideContactOnMagicLink: true },
        });
        assert.deepEqual(magicLinkViewer, {
            email: null,
            phone: null,
            emailOptedOut: true,
            phoneOptedOut: true,
        });
    });

    it('enforces SpaceMember.HideContactEmailFromParticipants, ContactPrivacyMode, and Space.ContactPrivacyLevel', () => {
        const hiddenFromShared = projectParticipantContactForViewer({
            targetUserId: TARGET_ID,
            viewerUserId: VIEWER_ID,
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: false,
            memberHideContactEmailFromParticipants: true,
        });
        assert.equal(hiddenFromShared.email, null);
        assert.equal(hiddenFromShared.emailOptedOut, true);
        assert.equal(hiddenFromShared.phone, null);
        assert.equal(hiddenFromShared.phoneOptedOut, true);

        const visibleToTeam = projectParticipantContactForViewer({
            targetUserId: TARGET_ID,
            viewerUserId: VIEWER_ID,
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: true,
            memberHideContactEmailFromParticipants: true,
            memberContactPrivacyMode: 'Team Only',
            spaceContactPrivacyLevel: 'Team Only',
        });
        assert.deepEqual(visibleToTeam, {
            email: 'dana@meridian.com',
            phone: '+1-312-555-0192',
            emailOptedOut: false,
            phoneOptedOut: false,
        });

        // Legacy 'TeamOnly' values normalize to canonical 'Team Only' and hide from Shared viewers
        assert.equal(normalizeContactPrivacyMode('TeamOnly'), 'Team Only');
        assert.equal(normalizeSpaceContactPrivacyLevel('TeamOnly'), 'Team Only');
        const hiddenLegacyTeamOnly = projectParticipantContactForViewer({
            targetUserId: TARGET_ID,
            viewerUserId: VIEWER_ID,
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: false,
            memberContactPrivacyMode: 'TeamOnly',
            spaceContactPrivacyLevel: 'TeamOnly',
        });
        assert.deepEqual(hiddenLegacyTeamOnly, {
            email: null,
            phone: null,
            emailOptedOut: true,
            phoneOptedOut: true,
        });

        const spacePrivateFloor = projectParticipantContactForViewer({
            targetUserId: TARGET_ID,
            viewerUserId: VIEWER_ID,
            rawEmail: 'dana@meridian.com',
            rawPhone: '+1-312-555-0192',
            viewerCanSeeTeamBand: true,
            memberContactPrivacyMode: 'Inherit',
            spaceContactPrivacyLevel: 'Private',
        });
        assert.deepEqual(spacePrivateFloor, {
            email: null,
            phone: null,
            emailOptedOut: true,
            phoneOptedOut: true,
        });
    });

    it('normalizes and round-trips notification emailCadence, pushNotify, notifyScope, and optedInTaskIds', () => {
        const defaults = createDefaultCollaborationNotificationPreferences();
        assert.equal(defaults.emailCadence, 'daily');
        assert.equal(defaults.pushNotify, true);
        assert.equal(defaults.notifyScope, 'all');
        assert.deepEqual(defaults.optedInTaskIds, []);

        const merged = mergeCollaborationNotificationPreferences(defaults, {
            emailCadence: 'weekly',
            pushNotify: false,
            notifyScope: 'opted',
            optedInTaskIds: [TASK_A.toUpperCase(), TASK_A.toLowerCase(), TASK_B],
        });
        assert.equal(merged.emailCadence, 'weekly');
        assert.equal(merged.pushNotify, false);
        assert.equal(merged.notifyScope, 'opted');
        assert.deepEqual(merged.optedInTaskIds, [TASK_A, TASK_B]);

        const roundTripped = parseCollaborationNotificationPreferences(
            serializeCollaborationNotificationPreferences(merged),
        );
        assert.equal(roundTripped.emailCadence, 'weekly');
        assert.equal(roundTripped.pushNotify, false);
        assert.equal(roundTripped.notifyScope, 'opted');
        assert.deepEqual(roundTripped.optedInTaskIds, [TASK_A, TASK_B]);

        const normalizedLegacy = normalizeCollaborationNotificationPreferences({
            Enabled: true,
        });
        assert.equal(normalizedLegacy.emailCadence, 'daily');
        assert.equal(normalizedLegacy.pushNotify, true);
        assert.equal(normalizedLegacy.notifyScope, 'all');
        assert.deepEqual(normalizedLegacy.optedInTaskIds, []);
    });
});
