/**
 * SPDX-License-Identifier: BUSL-1.1
 *
 * Pure state and view-model helpers for the Dec 11 Collaboration shell UX:
 * - View as Client fail-closed audience & write suppression
 * - Client Portal auto-home-skip rule (non-staff with 1–3 visible spaces)
 * - Quick Jump result aggregation with Team-band isolation
 * - Share Check finding mapping to dialog models & redaction payloads
 * - Notifications bell ranking & status summary mapping
 * - Priorities & OKRs / KPI Scorecard view-model projection
 * - User Profile privacy, notifications, and calendar sync state mapping
 * - Standalone mode preference persistence via UserInfoEngine
 */

import { NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import type {
    CalendarConnectionPreferences,
    CollaborationEmailCadence,
    CollaborationUserNotificationPreferences,
    ContactPrivacyMode,
    ContactPrivacyPreferences,
    ShareCheckFinding,
    ShareCheckRedactionInstruction,
    SpaceKpiMetric,
    SpacePrioritiesPayload,
    SpacePriorityOkr,
} from '@mj-biz-apps/collaboration-core';
import type {
    HomeInvitationGraphQL,
    HomeOpenTaskGraphQL,
} from '@mj-biz-apps/collaboration-entities';
import type { SpaceNoticeEventDTO } from '@mj-biz-apps/collaboration-engine-base';
import type {
    CollabBellEmailCadence,
    CollabBellNotificationItem,
    CollabBellStatusSummary,
    CollabKpiMetricItem,
    CollabPriorityOkrItem,
    CollabPriorityTaskItem,
    CollabProfileEmailCadence,
    CollabProfileNotificationScope,
    CollabQuickJumpResult,
    CollabScopedFileItem,
    CollabUserProfileState,
    FindingModel,
    LibraryRowModel,
    NeedsYouItemModel,
    SpaceConversationItem,
    TabItem,
    TaskItemModel,
} from '@mj-biz-apps/collaboration-ng-widgets';

/** UserInfoEngine key persisting the Collaboration Standalone Mode toggle. */
export const STANDALONE_MODE_PREFERENCE_KEY = 'Collaboration.Shell.StandaloneMode.v1';

/** UserInfoEngine key persisting acknowledged Bell need/invite item keys across sessions. */
export const BELL_ACK_PREFERENCE_KEY = 'Collaboration.BellAckKeys.v1';

/** Maximum number of visible spaces for which non-staff users skip Home and land directly in their first space. */
export const CLIENT_PORTAL_SKIP_HOME_MAX_SPACES = 3;

export interface EffectiveAudienceInput {
    canSeeTeamSide: boolean;
    canAddHere: boolean;
    canContribute: boolean;
    canInviteHere: boolean;
    canShareItems?: boolean;
    isClientPreview: boolean;
}

export interface EffectiveAudienceState {
    canSeeTeamSide: boolean;
    canAddHere: boolean;
    canContribute: boolean;
    canInviteHere: boolean;
    canShareItems: boolean;
    isReadOnlyPreview: boolean;
}

/**
 * Resolves effective visibility and write capabilities taking Client Preview mode into account.
 * When `isClientPreview === true`, all Team visibility and write capabilities are forced to `false`.
 */
export function resolveEffectiveAudienceForPreview(
    input: EffectiveAudienceInput,
): EffectiveAudienceState {
    if (input.isClientPreview) {
        return {
            canSeeTeamSide: false,
            canAddHere: false,
            canContribute: false,
            canInviteHere: false,
            canShareItems: false,
            isReadOnlyPreview: true,
        };
    }
    return {
        canSeeTeamSide: input.canSeeTeamSide,
        canAddHere: input.canAddHere,
        canContribute: input.canContribute,
        canInviteHere: input.canInviteHere,
        canShareItems: input.canShareItems ?? false,
        isReadOnlyPreview: false,
    };
}

export interface ClientPortalHomeSkipInput {
    isStaff: boolean;
    visibleSpaceCount: number;
}

/**
 * Returns `true` when an outside participant (`!isStaff`) has 1–3 visible spaces,
 * signalling the shell to auto-open their first visible space instead of showing Home.
 */
export function shouldSkipHomeForClientPortal(input: ClientPortalHomeSkipInput): boolean {
    return !input.isStaff && input.visibleSpaceCount > 0 && input.visibleSpaceCount <= CLIENT_PORTAL_SKIP_HOME_MAX_SPACES;
}

/**
 * Removes the `Settings` tab when `isClientPreview` is active.
 */
export function filterTabsForClientPreview(
    tabs: readonly TabItem[],
    isClientPreview: boolean,
): TabItem[] {
    if (!isClientPreview) {
        return [...tabs];
    }
    return tabs.filter((tab) => tab.id !== 'Settings');
}

/**
 * Fail-closed audience filter for space library rows: strips `Team`-band rows whenever
 * `effectiveCanSeeTeamSide` is `false`.
 */
export function filterLibraryRowsForAudience(
    rows: readonly LibraryRowModel[],
    effectiveCanSeeTeamSide: boolean,
): LibraryRowModel[] {
    if (effectiveCanSeeTeamSide) {
        return [...rows];
    }
    return rows.filter((row) => row.band !== 'Team');
}

/**
 * Fail-closed audience filter for space conversations: strips `Team`-band conversations
 * whenever `effectiveCanSeeTeamSide` is `false`.
 */
export function filterConversationsForAudience(
    conversations: readonly SpaceConversationItem[],
    effectiveCanSeeTeamSide: boolean,
): SpaceConversationItem[] {
    if (effectiveCanSeeTeamSide) {
        return [...conversations];
    }
    return conversations.filter((conv) => conv.band !== 'Team');
}

export interface QuickJumpSpaceSource {
    id: string;
    name: string;
    description?: string;
    spaceType?: string;
    iconClass?: string;
    isSealed?: boolean;
    isClosed?: boolean;
    isStaffOnly?: boolean;
    /** The parent space's name, when the person can see the parent. */
    parentName?: string;
}

export interface BuildQuickJumpInput {
    spaces: readonly QuickJumpSpaceSource[];
    libraryRows: readonly LibraryRowModel[];
    conversations: readonly SpaceConversationItem[];
    effectiveCanSeeTeamSide?: boolean;
    activeSpaceId?: string;
    activeSpaceName?: string;
}

/**
 * Builds `CollabQuickJumpResult[]` across visible spaces, active-space library rows,
 * and active-space conversations. Enforces fail-closed Team-band filtering so Team items
 * and sealed/StaffOnly spaces never surface when `effectiveCanSeeTeamSide` is `false`.
 */
export function buildQuickJumpResults(input: BuildQuickJumpInput): CollabQuickJumpResult[] {
    const canSeeTeam = input.effectiveCanSeeTeamSide === true;
    const activeSpaceId = input.activeSpaceId ?? '';
    const activeSpaceName = input.activeSpaceName ?? '';
    const results: CollabQuickJumpResult[] = [];

    for (const space of input.spaces) {
        if (!canSeeTeam && (space.isSealed || space.isStaffOnly)) {
            continue;
        }
        results.push({
            id: `space:${space.id}`,
            category: 'space',
            title: space.name,
            subtitle: space.spaceType || space.description || undefined,
            typeName: space.spaceType || undefined,
            parentName: space.parentName || undefined,
            spaceId: space.id,
            spaceName: space.name,
            iconClass: space.iconClass || 'fa-solid fa-layer-group',
            isSealed: space.isSealed,
        });
    }

    const visibleFiles = filterLibraryRowsForAudience(input.libraryRows, canSeeTeam);
    for (const row of visibleFiles) {
        results.push({
            id: `file:${row.id}`,
            category: 'file',
            title: row.name,
            subtitle: row.folder || undefined,
            spaceId: activeSpaceId,
            spaceName: activeSpaceName || undefined,
            band: row.band,
            updatedLabel: row.when || undefined,
        });
    }

    const visibleConversations = filterConversationsForAudience(input.conversations, canSeeTeam);
    for (const conv of visibleConversations) {
        results.push({
            id: `conv:${conv.id}`,
            category: 'conversation',
            title: conv.name,
            subtitle: conv.lastMessageSnippet || conv.kind || undefined,
            spaceId: activeSpaceId,
            spaceName: activeSpaceName || undefined,
            band: conv.band,
            updatedLabel: conv.lastMessageTime || undefined,
        });
    }

    return results;
}

/**
 * Maps pure Core `ShareCheckFinding[]` (`saysNow` -> `becomes` + `reason` + `severity`)
 * into `CollabShareCheckDialogComponent`'s `FindingModel[]` shape.
 */
export function mapShareCheckFindingsToDialogModels(
    findings: readonly ShareCheckFinding[],
): FindingModel[] {
    return findings.map((finding) => {
        const severityTag = finding.severity === 'high' ? '[High] ' : '';
        const phrase = finding.saysNow;
        const reason = finding.reason.trim();
        const quotation = phrase
            ? `${severityTag}${reason ? `${reason}: ` : ''}"${phrase}"`
            : `${severityTag}${reason}`;
        return {
            id: finding.id,
            quotation,
            originalPhrase: phrase,
            suggestedPhrase: finding.becomes,
            status: 'Flagged',
        };
    });
}

/**
 * Converts scanned `ShareCheckFinding[]` + dialog confirmation choice into server
 * `ShareCheckRedactionInstruction[]` for `Collaboration.ApplyShareCheckAndPromote`.
 */
export function buildShareCheckRedactionInstructions(
    findings: readonly ShareCheckFinding[],
    applyFixes: boolean,
    appliedIds?: ReadonlySet<string>,
): ShareCheckRedactionInstruction[] {
    if (!applyFixes) {
        return findings.map((finding) => ({
            saysNow: finding.saysNow,
            becomes: finding.becomes,
            apply: false,
        }));
    }
    const useSelective = Boolean(appliedIds && appliedIds.size > 0);
    return findings.map((finding) => ({
        saysNow: finding.saysNow,
        becomes: finding.becomes,
        apply: useSelective ? Boolean(appliedIds?.has(finding.id)) : true,
    }));
}

export type BellHomeTaskSource = HomeOpenTaskGraphQL & {
    Band?: 'Shared' | 'Team' | string;
};

export interface BuildBellNotificationsInput {
    overviewNeedsYou: readonly NeedsYouItemModel[];
    homeTasks: readonly BellHomeTaskSource[];
    homeInvitations: readonly HomeInvitationGraphQL[];
    spaceNotices?: readonly SpaceNoticeEventDTO[];
    spaceTitle: string;
    activeSpaceId: string;
    spacesById?: ReadonlyMap<string, string>;
    /** When false (Client / View as Client preview), strips Team-band notices, Team tasks, StaffOnly-space tasks, and staff-only Needs You / invitations. */
    includeTeam?: boolean;
    /** Space IDs whose spaces are StaffOnly (excluded from Bell tasks when `includeTeam` is false). */
    staffOnlySpaceIds?: ReadonlySet<string>;
    /** Task IDs known to belong to the Team band (excluded from Bell tasks when `includeTeam` is false). */
    teamTaskIds?: ReadonlySet<string>;
    /** Persisted acknowledged item IDs (`need:...`, `invite:...`, etc.) already marked read. */
    acknowledgedKeys?: ReadonlySet<string>;
}

function hasNormalizedUuid(set: ReadonlySet<string> | undefined, id: string | null | undefined): boolean {
    if (!set || set.size === 0 || !id) {
        return false;
    }
    return set.has(id) || set.has(NormalizeUUID(id));
}

/**
 * Maps cross-space notices, active-space Needs You items, pending invitations, and open tasks
 * into ranked `CollabBellNotificationItem[]` for `<mjc-notifications-bell-popover>`.
 */
export function buildBellNotifications(
    input: BuildBellNotificationsInput,
): CollabBellNotificationItem[] {
    const items: CollabBellNotificationItem[] = [];
    const seen = new Set<string>();

    const pushUnique = (item: CollabBellNotificationItem): void => {
        if (seen.has(item.id)) {
            return;
        }
        seen.add(item.id);
        items.push(item);
    };

    const resolveSpaceName = (spaceId: string, fallback?: string): string => {
        if (fallback && fallback.trim()) {
            return fallback.trim();
        }
        if (input.spacesById) {
            const direct = input.spacesById.get(spaceId) ?? input.spacesById.get(NormalizeUUID(spaceId));
            if (direct) {
                return direct;
            }
        }
        if (input.activeSpaceId && UUIDsEqual(spaceId, input.activeSpaceId) && input.spaceTitle) {
            return input.spaceTitle;
        }
        return 'Space';
    };

    const includeTeam = input.includeTeam !== false;
    const ackKeys = input.acknowledgedKeys;
    const isAcked = (itemId: string): boolean => Boolean(ackKeys && ackKeys.has(itemId));

    // 1. Live space notice events (unread first), stripping Team-band notices for client viewers
    const notices = input.spaceNotices ?? [];
    notices.forEach((notice, index) => {
        if (!includeTeam && notice.Band === 'Team') {
            return;
        }
        const itemId = `notice:${notice.ID}`;
        const view =
            notice.EventKind === 'Mention' || notice.EventKind === 'Reply'
                ? 'Chat'
                : notice.EventKind === 'Task'
                  ? 'Work'
                  : notice.EventKind === 'Approval'
                    ? 'People'
                    : notice.EventKind === 'Share'
                      ? 'Library'
                      : 'Overview';
        const variant: 'blue' | 'warn' | 'red' =
            notice.EventKind === 'Share' || notice.EventKind === 'Approval'
                ? 'warn'
                : 'blue';
        const unread = notice.IsUnread === true && !isAcked(itemId);
        pushUnique({
            id: itemId,
            spaceId: notice.SpaceID,
            spaceName: resolveSpaceName(notice.SpaceID),
            view,
            itemId: notice.TargetRecordID ?? notice.ID,
            title: notice.Title,
            subtitle: notice.Body ?? notice.EventKind,
            timestamp: notice.EventTimestamp,
            variant,
            iconClass:
                view === 'Chat'
                    ? 'fa-regular fa-comments'
                    : view === 'Work'
                      ? 'fa-solid fa-list-check'
                      : view === 'People'
                        ? 'fa-solid fa-user-plus'
                        : 'fa-regular fa-bell',
            isUnread: unread,
            rank: (unread ? 0 : 400) + index,
        });
    });

    // 2. Active-space Needs You items (staff/host workflow only)
    if (includeTeam) {
        input.overviewNeedsYou.forEach((need, index) => {
            const lowerTitle = need.title.toLowerCase();
            const view = lowerTitle.includes('invite') || lowerTitle.includes('approval')
                ? 'People'
                : lowerTitle.includes('task')
                  ? 'Work'
                  : 'Overview';
            const itemId = `need:${need.id}`;
            pushUnique({
                id: itemId,
                spaceId: input.activeSpaceId,
                spaceName: input.spaceTitle || 'Space',
                view,
                itemId: need.id,
                title: need.title,
                subtitle: need.subtitle,
                variant: need.variant,
                iconClass: need.iconClass ?? 'fa-solid fa-bolt',
                isUnread: !isAcked(itemId),
                rank: 100 + index,
            });
        });

        // 3. Pending cross-space invitations (staff/host workflow only)
        input.homeInvitations.forEach((inv, index) => {
            const itemId = `invite:${inv.SeatID}`;
            pushUnique({
                id: itemId,
                spaceId: inv.SpaceID,
                spaceName: resolveSpaceName(inv.SpaceID, inv.SpaceName),
                view: 'People',
                itemId: inv.SeatID,
                title: `Invitation waiting: ${inv.Person || 'Guest'}`,
                subtitle: `${inv.RoleName || 'Member'} · Approve seat`,
                timestamp: inv.InvitedAt || undefined,
                variant: 'warn',
                iconClass: 'fa-solid fa-user-clock',
                isUnread: !isAcked(itemId),
                rank: 200 + index,
            });
        });
    }

    // 4. Open cross-space tasks (exclude Team-band and StaffOnly-space tasks when !includeTeam)
    input.homeTasks.forEach((task, index) => {
        if (!includeTeam) {
            if (
                task.Band === 'Team' ||
                hasNormalizedUuid(input.staffOnlySpaceIds, task.SpaceID) ||
                hasNormalizedUuid(input.teamTaskIds, task.TaskID)
            ) {
                return;
            }
        }
        pushUnique({
            id: `task:${task.TaskID}`,
            spaceId: task.SpaceID,
            spaceName: resolveSpaceName(task.SpaceID, task.SpaceName),
            view: 'Work',
            itemId: task.TaskID,
            title: task.Name,
            subtitle: [task.Status || 'Open', task.DueAt ? `Due ${task.DueAt.slice(0, 10)}` : '']
                .filter(Boolean)
                .join(' · '),
            timestamp: task.DueAt || undefined,
            variant: task.Priority === 'Urgent' || task.Priority === 'High' ? 'red' : 'blue',
            iconClass: 'fa-solid fa-list-check',
            isUnread: false,
            rank: 300 + index,
        });
    });

    items.sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999));
    return items;
}

/**
 * Maps library rows into band-filtered `CollabScopedFileItem[]` for `<mjc-chat-files-scope-panel>`.
 */
export function mapLibraryRowsToScopedFiles(
    rows: readonly LibraryRowModel[],
    spaceName: string,
    effectiveCanSeeTeamSide: boolean,
): CollabScopedFileItem[] {
    return filterLibraryRowsForAudience(rows, effectiveCanSeeTeamSide).map((row) => ({
        Id: row.id,
        Name: row.name,
        Kind: row.kind,
        Band: row.band,
        SpaceName: spaceName || undefined,
        UpdatedLabel: row.when || undefined,
        FileId: row.fileId ?? row.artifactId ?? null,
    }));
}

const NON_MARKDOWN_EXTENSIONS = new Set([
    '.docx', '.doc', '.pdf', '.xlsx', '.xls', '.xlsm', '.pptx', '.ppt',
    '.csv', '.tsv', '.zip', '.tar', '.gz', '.rar', '.7z',
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.bmp', '.tiff',
    '.mp3', '.wav', '.mp4', '.mov', '.webm', '.avi',
    '.json', '.xml', '.html', '.htm', '.rtf', '.odt', '.ods', '.odp',
]);

const NON_MARKDOWN_TYPE_MARKERS = [
    'application/pdf',
    'application/msword',
    'application/vnd.',
    'application/zip',
    'application/octet-stream',
    'image/',
    'video/',
    'audio/',
    'wordprocessingml',
    'spreadsheetml',
    'presentationml',
    'ms-excel',
    'ms-powerpoint',
    'word document',
    'microsoft word',
    'pdf',
    'spreadsheet',
    'excel',
    'workbook',
    'powerpoint',
    'presentation',
    'slide deck',
    'archive',
];

/**
 * Determines whether a Library row represents a native `MJ: Artifacts` Markdown document
 * that should open in the full-page `<mjc-mj-docs-editor>`, rejecting binary/Office files.
 */
export function isMarkdownArtifactRow(row: LibraryRowModel | null | undefined): boolean {
    if (!row || !row.artifactId) {
        return false;
    }
    const lowerName = (row.name ?? '').trim().toLowerCase();
    const lastDot = lowerName.lastIndexOf('.');
    const ext = lastDot >= 0 ? lowerName.slice(lastDot) : '';
    if (ext && NON_MARKDOWN_EXTENSIONS.has(ext)) {
        return false;
    }
    const typeLower = (row.artifactType ?? '').trim().toLowerCase();
    if (NON_MARKDOWN_TYPE_MARKERS.some((marker) => typeLower.includes(marker))) {
        return false;
    }
    if (ext === '.md' || ext === '.markdown' || ext === '.mdx') {
        return true;
    }
    if (
        typeLower.includes('markdown') ||
        typeLower === 'text/markdown' ||
        typeLower === 'text/x-markdown'
    ) {
        return true;
    }
    if (row.kind === 'pdf' || row.kind === 'sheet' || row.kind === 'deck' || row.kind === 'img' || row.kind === 'zip') {
        return false;
    }
    return (
        (typeLower === 'document' ||
            typeLower === 'collaboration document' ||
            typeLower === 'note' ||
            typeLower === 'text/plain' ||
            row.kind === 'doc' ||
            row.kind === 'txt') &&
        (!ext || ext === '.txt')
    );
}

export interface MappedPrioritiesViewModel {
    metrics: CollabKpiMetricItem[];
    priorities: CollabPriorityOkrItem[];
    tasks: CollabPriorityTaskItem[];
}

function normalizeTaskStatusForWidget(status: string): CollabPriorityTaskItem['Status'] {
    const clean = (status ?? '').trim().toLowerCase();
    if (clean === 'completed' || clean === 'done') return 'Completed';
    if (clean === 'blocked') return 'Blocked';
    if (clean === 'in progress' || clean === 'inprogress') return 'InProgress';
    if (clean === 'cancelled' || clean === 'canceled') return 'Cancelled';
    return 'Open';
}

/**
 * Projects `SpacePrioritiesPayload` + `TaskItemModel[]` into the strongly-typed widget inputs
 * for `<mjc-space-priorities-okrs>`, stripping Team items when `!effectiveCanSeeTeamSide`.
 */
export function mapSpacePrioritiesToWidgetModels(
    payload: SpacePrioritiesPayload,
    tasks: readonly TaskItemModel[],
    effectiveCanSeeTeamSide: boolean,
    currentUserName?: string | null,
    optedInTaskIds?: ReadonlySet<string>,
): MappedPrioritiesViewModel {
    const visibleMetrics: SpaceKpiMetric[] = effectiveCanSeeTeamSide
        ? payload.metrics
        : payload.metrics.filter((m) => m.band !== 'Team');

    const visiblePriorities: SpacePriorityOkr[] = effectiveCanSeeTeamSide
        ? payload.priorities
        : payload.priorities.filter((p) => p.band !== 'Team');

    const visibleSourceTasks = effectiveCanSeeTeamSide
        ? tasks
        : tasks.filter((t) => t.band !== 'Team');

    const priorityIdByTaskId = new Map<string, string>();
    for (const pri of visiblePriorities) {
        for (const tid of pri.linkedTaskIds) {
            priorityIdByTaskId.set(NormalizeUUID(tid), pri.id);
        }
    }

    const normalizedUser = (currentUserName ?? '').trim().toLowerCase();
    const mappedTasks: CollabPriorityTaskItem[] = visibleSourceTasks.map((t) => {
        const normId = NormalizeUUID(t.id);
        const assigneeName = t.assigneeName || t.assigneeNames?.[0] || undefined;
        const isMine = Boolean(
            normalizedUser && assigneeName && assigneeName.trim().toLowerCase() === normalizedUser,
        );
        return {
            Id: t.id,
            Title: t.name,
            PriorityId: priorityIdByTaskId.get(normId) ?? null,
            Status: normalizeTaskStatusForWidget(t.status),
            Priority: t.priority,
            Band: t.band,
            AssigneeName: assigneeName,
            IsAssignedToCurrentUser: isMine,
            DueDate: t.dueDate ?? null,
            NotifyEnabled: optedInTaskIds ? optedInTaskIds.has(normId) : false,
            BlockedReason: t.blockedReason ?? null,
        };
    });

    const mappedMetrics: CollabKpiMetricItem[] = visibleMetrics.map((m) => ({
        Id: m.id,
        Title: m.title,
        Description: m.description || undefined,
        Group: m.group || 'General',
        Current: m.current,
        Target: m.target,
        Prefix: m.prefix || m.metricPrefix || undefined,
        Suffix: m.suffix || undefined,
        Band: m.band,
        OwnerName: m.ownerName || undefined,
        DueDate: m.dueDate ?? null,
        UpdatedLabel: m.updatedAtIso ? m.updatedAtIso.slice(0, 10) : undefined,
    }));

    const mappedPriorities: CollabPriorityOkrItem[] = visiblePriorities.map((p) => ({
        Id: p.id,
        Title: p.title,
        Description: p.description || undefined,
        Group: p.group || 'General',
        Band: p.band,
        RollupMode: p.rollupMode,
        MetricCurrent: p.current,
        MetricTarget: p.target,
        MetricPrefix: p.metricPrefix || undefined,
        MetricSuffix: p.unit || undefined,
        OwnerName: p.ownerName || undefined,
        DueDate: p.dueDate ?? null,
    }));

    return {
        metrics: mappedMetrics,
        priorities: mappedPriorities,
        tasks: mappedTasks,
    };
}

function mapCadenceToProfile(
    cadence: CollaborationEmailCadence | undefined,
    emailEnabled: boolean,
): CollabProfileEmailCadence {
    if (!emailEnabled) {
        return 'off';
    }
    switch (cadence) {
        case 'instant':
        case 'daily':
        case 'weekly':
        case 'off':
            return cadence;
        default:
            return 'daily';
    }
}

function mapScopeToProfile(
    scope: CollaborationUserNotificationPreferences['notifyScope'],
): CollabProfileNotificationScope {
    return scope === 'all' ? 'all' : 'opted-in';
}

export interface BuildUserProfileStateInput {
    displayName: string;
    email: string;
    phone?: string;
    roleLabel?: string;
    privacy: ContactPrivacyPreferences;
    contactPrivacyMode?: ContactPrivacyMode | null;
    notifications: CollaborationUserNotificationPreferences;
    calendar: CalendarConnectionPreferences;
}

/**
 * Projects Core privacy, notification, and calendar preferences into `CollabUserProfileState`.
 */
export function buildUserProfileState(
    input: BuildUserProfileStateInput,
): CollabUserProfileState {
    const emailEnabled = input.notifications.Channels.Email !== false;
    const emailCadence = mapCadenceToProfile(input.notifications.emailCadence, emailEnabled);
    return {
        displayName: input.displayName,
        roleLabel: input.roleLabel || 'Collaboration participant',
        email: input.email,
        phone: input.phone ?? '',
        showEmail: input.privacy.shareEmail,
        showPhone: input.privacy.sharePhone,
        hideContactOnMagicLink: input.privacy.hideContactOnMagicLink ?? true,
        contactPrivacyMode:
            input.contactPrivacyMode ?? (input.privacy.shareEmail ? 'Inherit' : 'Private'),
        globalNotify: input.notifications.Enabled,
        emailEnabled,
        emailCadence,
        mobilePushEnabled: input.notifications.pushNotify === true,
        notificationScope: mapScopeToProfile(input.notifications.notifyScope),
        outlookSyncEnabled: input.calendar.outlookConnected,
        autoCreateTeamsLinks: input.calendar.outlookConnected && input.calendar.teamsAutoLink,
        connectedAccountEmail: input.calendar.accountEmail ?? input.email,
    };
}

/**
 * Projects notification preferences + space/task counts into `CollabBellStatusSummary`.
 */
export function buildBellStatusSummary(
    notifications: CollaborationUserNotificationPreferences,
    totalSpacesCount: number,
): CollabBellStatusSummary {
    const emailEnabled = notifications.Channels.Email !== false;
    const cadence: CollabBellEmailCadence = mapCadenceToProfile(notifications.emailCadence, emailEnabled);
    const mutedCount = notifications.MutedSpaceIDs.length;
    const optedInSpaceCount = Math.max(0, totalSpacesCount - mutedCount);
    const optedInTaskCount = notifications.optedInTaskIds?.length ?? 0;
    return {
        emailEnabled,
        emailCadence: cadence,
        optedInSpaceCount,
        optedInTaskCount,
    };
}

export interface StandalonePreferenceBridge {
    GetSetting(settingKey: string): string | undefined;
    SetSettingDebounced(settingKey: string, value: string): void;
}

/**
 * Reads Standalone Mode preference via `UserInfoEngine.Instance`.
 */
export function readStandaloneModePreference(
    bridge: StandalonePreferenceBridge,
): boolean {
    try {
        const raw = bridge.GetSetting(STANDALONE_MODE_PREFERENCE_KEY);
        if (!raw) {
            return false;
        }
        const trimmed = raw.trim().toLowerCase();
        if (trimmed === 'true' || trimmed === '1') {
            return true;
        }
        if (trimmed === 'false' || trimmed === '0') {
            return false;
        }
        const parsed = JSON.parse(raw) as { enabled?: boolean };
        return parsed?.enabled === true;
    } catch {
        return false;
    }
}

/**
 * Writes Standalone Mode preference via `UserInfoEngine.Instance`.
 */
export function writeStandaloneModePreference(
    enabled: boolean,
    bridge: StandalonePreferenceBridge,
): void {
    try {
        bridge.SetSettingDebounced(
            STANDALONE_MODE_PREFERENCE_KEY,
            JSON.stringify({ enabled: Boolean(enabled) }),
        );
    } catch {
        // Best-effort preference persistence; UI toggle still updates in memory.
    }
}

/**
 * Reads persisted Bell notification acknowledgment keys (`need:...`, `invite:...`) via `UserInfoEngine`.
 */
export function readBellAckKeys(bridge: StandalonePreferenceBridge): string[] {
    try {
        const raw = bridge.GetSetting(BELL_ACK_PREFERENCE_KEY);
        if (!raw) {
            return [];
        }
        const parsed = JSON.parse(raw) as { keys?: unknown };
        if (!Array.isArray(parsed?.keys)) {
            return [];
        }
        return parsed.keys.filter((k): k is string => typeof k === 'string' && k.trim().length > 0);
    } catch {
        return [];
    }
}

/**
 * Persists acknowledged Bell notification keys via `UserInfoEngine.Instance`, capped at the 250 most recent keys.
 */
export function writeBellAckKeys(
    keys: ReadonlySet<string> | readonly string[],
    bridge: StandalonePreferenceBridge,
): void {
    try {
        const arr = Array.isArray(keys) ? keys : Array.from(keys);
        const bounded = arr.slice(-250);
        bridge.SetSettingDebounced(
            BELL_ACK_PREFERENCE_KEY,
            JSON.stringify({ keys: bounded }),
        );
    } catch {
        // Best-effort preference persistence; UI still updates in memory.
    }
}

/**
 * Computes whether a Bell notification row should be marked unread, factoring persisted acknowledgments.
 */
export function mergeBellAckKeySet(
    existing: ReadonlySet<string>,
    additions: readonly string[],
): Set<string> {
    const next = new Set<string>(existing);
    for (const key of additions) {
        if (key.trim()) {
            next.add(key);
        }
    }
    return next;
}
