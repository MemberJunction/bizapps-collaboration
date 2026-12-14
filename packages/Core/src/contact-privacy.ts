/**
 * Pure Contact Privacy preferences and viewer-scoped participant contact projection rules.
 *
 * Zero MemberJunction or database imports so contact redaction runs identically
 * in the browser, server, and `node:test`.
 */

import { normalizeNoticeUuid } from './space-notices.ts';

export const COLLABORATION_CONTACT_PRIVACY_SETTING_KEY = 'Collaboration.ContactPrivacy.v1';

export const CONTACT_PRIVACY_MODES = ['Inherit', 'Team Only', 'Private'] as const;
export type ContactPrivacyMode = (typeof CONTACT_PRIVACY_MODES)[number];

export const SPACE_CONTACT_PRIVACY_LEVELS = ['Standard', 'Team Only', 'Private'] as const;
export type SpaceContactPrivacyLevel = (typeof SPACE_CONTACT_PRIVACY_LEVELS)[number];

export interface ContactPrivacyPreferences {
    shareEmail: boolean;
    sharePhone: boolean;
    hideContactOnMagicLink: boolean;
}

export interface ContactPrivacyPreferencesPatch {
    shareEmail?: boolean;
    sharePhone?: boolean;
    hideContactOnMagicLink?: boolean;
}

export interface ParticipantContactProjection {
    email: string | null;
    phone: string | null;
    emailOptedOut: boolean;
    phoneOptedOut: boolean;
}

export interface ProjectParticipantContactInput {
    targetUserId: string;
    viewerUserId: string | null | undefined;
    rawEmail: string | null | undefined;
    rawPhone: string | null | undefined;
    viewerCanSeeTeamBand: boolean;
    viewerIsMagicLink?: boolean;
    targetPreferences?: Partial<ContactPrivacyPreferences> | null;
    memberHideContactEmailFromParticipants?: boolean | null;
    memberContactPrivacyMode?: ContactPrivacyMode | 'TeamOnly' | null;
    spaceContactPrivacyLevel?: SpaceContactPrivacyLevel | 'TeamOnly' | null;
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
interface JsonObject {
    [key: string]: JsonValue | undefined;
}

export function isContactPrivacyMode(value: string | null | undefined): value is ContactPrivacyMode {
    if (typeof value !== 'string') {
        return false;
    }
    return (CONTACT_PRIVACY_MODES as readonly string[]).includes(value);
}

export function isSpaceContactPrivacyLevel(value: string | null | undefined): value is SpaceContactPrivacyLevel {
    if (typeof value !== 'string') {
        return false;
    }
    return (SPACE_CONTACT_PRIVACY_LEVELS as readonly string[]).includes(value);
}

export function normalizeContactPrivacyMode(value: string | null | undefined): ContactPrivacyMode {
    if (typeof value !== 'string') {
        return 'Inherit';
    }
    const normalized = value.trim().toLowerCase();
    if (normalized === 'teamonly' || normalized === 'team only') {
        return 'Team Only';
    }
    if (normalized === 'private') {
        return 'Private';
    }
    return 'Inherit';
}

export function normalizeSpaceContactPrivacyLevel(value: string | null | undefined): SpaceContactPrivacyLevel {
    if (typeof value !== 'string') {
        return 'Standard';
    }
    const normalized = value.trim().toLowerCase();
    if (normalized === 'teamonly' || normalized === 'team only') {
        return 'Team Only';
    }
    if (normalized === 'private') {
        return 'Private';
    }
    return 'Standard';
}

export function createDefaultContactPrivacyPreferences(): ContactPrivacyPreferences {
    return {
        shareEmail: true,
        sharePhone: true,
        hideContactOnMagicLink: true,
    };
}

export function normalizeContactPrivacyPreferences(
    input?: Partial<ContactPrivacyPreferences> | null,
): ContactPrivacyPreferences {
    const defaults = createDefaultContactPrivacyPreferences();
    if (!input || typeof input !== 'object') {
        return defaults;
    }
    return {
        shareEmail: typeof input.shareEmail === 'boolean' ? input.shareEmail : defaults.shareEmail,
        sharePhone: typeof input.sharePhone === 'boolean' ? input.sharePhone : defaults.sharePhone,
        hideContactOnMagicLink:
            typeof input.hideContactOnMagicLink === 'boolean'
                ? input.hideContactOnMagicLink
                : defaults.hideContactOnMagicLink,
    };
}

export function parseContactPrivacyPreferences(raw: string | null | undefined): ContactPrivacyPreferences {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
        return createDefaultContactPrivacyPreferences();
    }
    let parsed: JsonValue;
    try {
        parsed = JSON.parse(raw) as JsonValue;
    } catch {
        return createDefaultContactPrivacyPreferences();
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return createDefaultContactPrivacyPreferences();
    }
    const obj = parsed as JsonObject;
    return normalizeContactPrivacyPreferences({
        shareEmail: typeof obj['shareEmail'] === 'boolean' ? obj['shareEmail'] : undefined,
        sharePhone: typeof obj['sharePhone'] === 'boolean' ? obj['sharePhone'] : undefined,
        hideContactOnMagicLink:
            typeof obj['hideContactOnMagicLink'] === 'boolean' ? obj['hideContactOnMagicLink'] : undefined,
    });
}

export function serializeContactPrivacyPreferences(
    preferences: Partial<ContactPrivacyPreferences> | null | undefined,
): string {
    return JSON.stringify(normalizeContactPrivacyPreferences(preferences));
}

export function mergeContactPrivacyPreferences(
    current: ContactPrivacyPreferences,
    patch: ContactPrivacyPreferencesPatch | null | undefined,
): ContactPrivacyPreferences {
    const base = normalizeContactPrivacyPreferences(current);
    if (!patch || typeof patch !== 'object') {
        return base;
    }
    return normalizeContactPrivacyPreferences({
        shareEmail: patch.shareEmail !== undefined ? patch.shareEmail : base.shareEmail,
        sharePhone: patch.sharePhone !== undefined ? patch.sharePhone : base.sharePhone,
        hideContactOnMagicLink:
            patch.hideContactOnMagicLink !== undefined ? patch.hideContactOnMagicLink : base.hideContactOnMagicLink,
    });
}

function normalizeOptionalContactString(value: string | null | undefined): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

function sameNormalizedId(a: string | null | undefined, b: string | null | undefined): boolean {
    const uuidA = normalizeNoticeUuid(a);
    const uuidB = normalizeNoticeUuid(b);
    if (uuidA && uuidB) {
        return uuidA === uuidB;
    }
    if (typeof a !== 'string' || typeof b !== 'string') {
        return false;
    }
    const trimmedA = a.trim().toLowerCase();
    const trimmedB = b.trim().toLowerCase();
    return trimmedA.length > 0 && trimmedA === trimmedB;
}

/**
 * Projects a space participant's email and phone strictly for `viewerUserId`, enforcing:
 * - Self always sees their own contact details without opt-out suppression.
 * - User-level `ContactPrivacyPreferences` (`shareEmail`, `sharePhone`, `hideContactOnMagicLink`).
 * - Member-level `SpaceMember.HideContactEmailFromParticipants` and `SpaceMember.ContactPrivacyMode`.
 * - Space-level `Space.ContactPrivacyLevel` (non-loosening privacy floor).
 */
export function projectParticipantContactForViewer(
    input: ProjectParticipantContactInput,
): ParticipantContactProjection {
    const cleanEmail = normalizeOptionalContactString(input.rawEmail);
    const cleanPhone = normalizeOptionalContactString(input.rawPhone);

    // Self always sees own contact details.
    if (sameNormalizedId(input.targetUserId, input.viewerUserId)) {
        return {
            email: cleanEmail,
            phone: cleanPhone,
            emailOptedOut: false,
            phoneOptedOut: false,
        };
    }

    const prefs = normalizeContactPrivacyPreferences(input.targetPreferences);
    let emailHidden = !prefs.shareEmail;
    let phoneHidden = !prefs.sharePhone;

    if (input.viewerIsMagicLink === true && prefs.hideContactOnMagicLink) {
        emailHidden = true;
        phoneHidden = true;
    }

    if (input.memberHideContactEmailFromParticipants === true && !input.viewerCanSeeTeamBand) {
        emailHidden = true;
        phoneHidden = true;
    }

    const memberMode: ContactPrivacyMode = normalizeContactPrivacyMode(input.memberContactPrivacyMode);
    const spaceLevel: SpaceContactPrivacyLevel = normalizeSpaceContactPrivacyLevel(input.spaceContactPrivacyLevel);

    if (memberMode === 'Private' || spaceLevel === 'Private') {
        emailHidden = true;
        phoneHidden = true;
    } else if (
        (memberMode === 'Team Only' || spaceLevel === 'Team Only') &&
        !input.viewerCanSeeTeamBand
    ) {
        emailHidden = true;
        phoneHidden = true;
    }

    return {
        email: emailHidden ? null : cleanEmail,
        phone: phoneHidden ? null : cleanPhone,
        emailOptedOut: emailHidden,
        phoneOptedOut: phoneHidden,
    };
}
