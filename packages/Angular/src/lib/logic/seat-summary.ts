import type { SpaceBand } from '@mj-biz-apps/collaboration-ng-widgets';

/** A seat as the header and the People tab read it. */
export interface SeatSummaryInput {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    name: string;
    initials: string;
    /** The person's photo, when they have one. */
    avatarUrl?: string;
    band: SpaceBand | string;
    status: string;
}

export interface SeatSummary {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    totalPeople: number;
    staffAvatars: Array<{ initials: string; name: string; avatarUrl?: string; colorClass: string }>;
    outsideAvatars: Array<{ initials: string; name: string; avatarUrl?: string; isOutside: boolean; colorClass: string }>;
    audienceSummary: string;
    audienceBand: SpaceBand;
}

/**
 * The header's counts, avatars and audience band. Only Active seats count: an invited or removed seat is
 * still a row the People tab shows, so the members read keeps it, and the counts leave it out here.
 */
export function summarizeSeats(seats: readonly SeatSummaryInput[]): SeatSummary {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const active = seats.filter((seat) => seat.status === 'Active');
    const staffAvatars = active
        .filter((seat) => seat.band === 'Team')
        .map((seat) => ({ initials: seat.initials, name: seat.name, avatarUrl: seat.avatarUrl, colorClass: 'c1' }));
    const outsideAvatars = active
        .filter((seat) => seat.band === 'Shared')
        .map((seat) => ({ initials: seat.initials, name: seat.name, avatarUrl: seat.avatarUrl, isOutside: true, colorClass: 'c2' }));
    return {
        totalPeople: active.length,
        staffAvatars,
        outsideAvatars,
        audienceSummary: `${staffAvatars.length} Team · ${outsideAvatars.length} Outside`,
        audienceBand: outsideAvatars.length > 0 ? 'Shared' : 'Team',
    };
}
