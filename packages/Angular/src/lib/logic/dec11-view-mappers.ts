/**
 * SPDX-License-Identifier: BUSL-1.1
 *
 * Pure Dec 11 Consolidated UX view-model mappers connecting live Collaboration
 * workspace state to <mjc-dec11-home>, <mjc-dec11-brief>, <mjc-dec11-files>,
 * and <mjc-dec11-tasks>.
 */

import { NormalizeUUID, UUIDMap, UUIDSet, UUIDsEqual } from '@memberjunction/global';
import type { AgendaItem, SpacePrioritiesPayload } from '@mj-biz-apps/collaboration-core';
import type {
    HomeInvitationGraphQL,
    HomeOpenTaskGraphQL,
} from '@mj-biz-apps/collaboration-entities';
import type { SpaceNoticeEventDTO } from '@mj-biz-apps/collaboration-engine-base';
import type {
    CollabDec11ActivityItem,
    CollabDec11ChildSpace,
    CollabDec11FileItem,
    CollabDec11FileKind,
    CollabDec11HomeFileItem,
    CollabDec11HomeMeetingItem,
    CollabDec11HomeNeedsItem,
    CollabDec11HomeSinceItem,
    CollabDec11HomeSpace,
    CollabDec11HomeTaskItem,
    CollabDec11HomeWaitingItem,
    CollabDec11KeyContact,
    CollabDec11MainChat,
    CollabDec11NeedsYouItem,
    CollabDec11OutcomeItem,
    CollabDec11PinnedFile,
    CollabDec11SinceItem,
    CollabDec11TaskDueBucket,
    CollabDec11TaskItem,
    CollabDec11TaskStatus,
    CollabTaskDrawerSubTask,
    CollabTaskDrawerTask,
    CollabTaskPerson,
    FileKind,
    LibraryRowModel,
    NeedsYouItemModel,
    RoomMiniMessage,
    SpaceBand,
    SpaceConversationItem,
    SpaceMemberModel,
    SubSpaceSummary,
    TaskItemModel,
} from '@mj-biz-apps/collaboration-ng-widgets';
import type { TaskWidgetItem } from '@mj-biz-apps/tasks-ng-widgets';
import type { TaskEntity } from '@mj-biz-apps/tasks-entities';
import { isMarkdownArtifactRow } from './dec11-shell-state.js';

export interface Dec11RawSpaceInput {
    ID: string;
    Name: string;
    Description?: string | null;
    ParentID?: string | null;
    SpaceType?: string | null;
    SpaceTypeID: string;
    InheritsMembership?: boolean | null;
    ClosedAt?: string | Date | null;
}

export interface Dec11RailSpaceInput {
    id: string;
    name: string;
    isStarred?: boolean;
    isLocked?: boolean;
    type?: string;
    unread?: boolean;
}

export interface Dec11SpacePinInput {
    ID: string;
    Kind: 'Record' | 'Grant';
    TargetEntityID: string | null;
    TargetRecordID: string | null;
    GrantID: string | null;
}

export interface Dec11HomeCrossSpaceFile {
    row: LibraryRowModel;
    spaceId: string;
    spaceName: string;
    isMine: boolean;
    isPinned: boolean;
}

function bareTargetRecordId(recordId: string | null | undefined): string {
    const raw = (recordId ?? '').trim();
    if (raw.toLowerCase().startsWith('id|')) {
        return raw.slice(3);
    }
    return raw;
}

function mapWidgetFileKind(kind: FileKind | undefined, name: string): CollabDec11FileKind {
    if (kind === 'pdf' || kind === 'doc' || kind === 'xls' || kind === 'ppt' || kind === 'img') {
        return kind;
    }
    const lower = name.toLowerCase();
    if (lower.endsWith('.pdf')) return 'pdf';
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) return 'xls';
    if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return 'ppt';
    if (
        lower.endsWith('.png') ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.gif') ||
        lower.endsWith('.webp') ||
        lower.endsWith('.svg')
    ) {
        return 'img';
    }
    if (lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.doc') || lower.endsWith('.docx')) {
        return 'doc';
    }
    return 'other';
}

function initialsFromName(name: string | null | undefined): string {
    const trimmed = (name ?? '').trim();
    if (!trimmed) return '??';
    const parts = trimmed.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
    }
    return trimmed.slice(0, 2).toUpperCase();
}

function parseTimestampMs(val: string | Date | null | undefined): number {
    if (!val) return 0;
    const ms = val instanceof Date ? val.getTime() : Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
}

function parseDueDateLocal(dueAt: string | Date | null | undefined): Date | null {
    if (!dueAt) return null;
    const parsed =
        dueAt instanceof Date
            ? dueAt
            : typeof dueAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueAt.trim())
              ? (dateFromIsoDay(dueAt.trim()) ?? new Date(dueAt))
              : new Date(dueAt);
    return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function computeDueOffsetDays(dueAt: string | Date | null | undefined, now: Date): number | null {
    const parsed = parseDueDateLocal(dueAt);
    if (!parsed) return null;
    const dueLocal = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
    const nowLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return Math.round((dueLocal - nowLocal) / 86_400_000);
}

function formatDueDateShort(dueAt: string | Date | null | undefined): string {
    if (!dueAt) return 'No due date';
    const parsed = parseDueDateLocal(dueAt);
    if (!parsed) {
        return typeof dueAt === 'string' ? dueAt : 'No due date';
    }
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function bucketForDueOffset(offsetDays: number | null): CollabDec11TaskDueBucket {
    if (offsetDays == null) return 'Later';
    if (offsetDays < 0) return 'Overdue';
    if (offsetDays === 0) return 'Today';
    if (offsetDays <= 7) return 'This week';
    return 'Later';
}

function lateLabelFromOffset(offsetDays: number | null, isDone: boolean): string | null {
    if (isDone || offsetDays == null || offsetDays >= 0) return null;
    const daysLate = Math.abs(offsetDays);
    return daysLate === 1 ? '1d overdue' : `${daysLate}d overdue`;
}

function formatShortTimeLabel(raw: string | Date | null | undefined): string {
    const ms = parseTimestampMs(raw);
    if (!ms) return '';
    return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function mapHomeSpacesForDec11(input: {
    rawSpaces: ReadonlyArray<Dec11RawSpaceInput>;
    railSpaces: ReadonlyArray<Dec11RailSpaceInput>;
    typeNamesById: ReadonlyMap<string, { name: string }>;
    statusResolver: (raw: Dec11RawSpaceInput) => 'Active' | 'Paused' | 'Closed';
    notices: ReadonlyArray<SpaceNoticeEventDTO>;
    homeTasks: ReadonlyArray<HomeOpenTaskGraphQL>;
    homeInvitations: ReadonlyArray<HomeInvitationGraphQL>;
    staffOnlySpaceIds: ReadonlySet<string>;
    allowTeamContent: boolean;
    clientOrgName?: string | null;
}): CollabDec11HomeSpace[] {
    const railById = new UUIDMap<Dec11RailSpaceInput>();
    for (const r of input.railSpaces) {
        railById.Set(r.id, r);
    }

    const unreadCountBySpace = new UUIDMap<number>();
    for (const notice of input.notices) {
        if (!notice.IsUnread) continue;
        if (!input.allowTeamContent && notice.Band === 'Team') continue;
        if (!input.allowTeamContent && input.staffOnlySpaceIds.has(NormalizeUUID(notice.SpaceID))) continue;
        unreadCountBySpace.Set(notice.SpaceID, (unreadCountBySpace.Get(notice.SpaceID) ?? 0) + 1);
    }

    const needsCountBySpace = new UUIDMap<number>();
    if (input.allowTeamContent) {
        for (const inv of input.homeInvitations) {
            needsCountBySpace.Set(inv.SpaceID, (needsCountBySpace.Get(inv.SpaceID) ?? 0) + 1);
        }
    }
    const now = new Date();
    for (const task of input.homeTasks) {
        if (!input.allowTeamContent && input.staffOnlySpaceIds.has(NormalizeUUID(task.SpaceID))) {
            continue;
        }
        const offset = computeDueOffsetDays(task.DueAt, now);
        if ((offset != null && offset <= 0) || task.Status === 'Blocked') {
            needsCountBySpace.Set(task.SpaceID, (needsCountBySpace.Get(task.SpaceID) ?? 0) + 1);
        }
    }

    return input.rawSpaces
        .filter((s) => input.allowTeamContent || !input.staffOnlySpaceIds.has(NormalizeUUID(s.ID)))
        .map((s) => {
            const rail = railById.Get(s.ID);
            const typeName = s.SpaceType || input.typeNamesById.get(s.SpaceTypeID)?.name || rail?.type || 'Space';
            const unreadCount = unreadCountBySpace.Get(s.ID) ?? (rail?.unread ? 1 : 0);
            const needsCount = needsCountBySpace.Get(s.ID) ?? 0;
            const updatedMs = parseTimestampMs((s as { __mj_UpdatedAt?: string | Date | null }).__mj_UpdatedAt);
            const freshnessDays = updatedMs > 0 ? Math.max(0, Math.floor((now.getTime() - updatedMs) / 86_400_000)) : undefined;
            const updatedLabel = updatedMs > 0
                ? (freshnessDays === 0 ? 'Today' : freshnessDays === 1 ? 'Yesterday' : formatShortTimeLabel(new Date(updatedMs)))
                : undefined;
            const isSealed = Boolean(s.ParentID) && s.InheritsMembership === false;
            return {
                id: s.ID,
                parentId: s.ParentID ?? null,
                name: s.Name,
                summary: (s.Description ?? '').trim(),
                typeLabel: typeName,
                status: input.statusResolver(s),
                isStarred: Boolean(rail?.isStarred),
                isSealed,
                unreadCount,
                needsCount,
                freshnessDays,
                updatedLabel,
                orgLabel: undefined,
            };
        });
}

export function mapHomeNeedsForDec11(input: {
    overviewNeedsYou: ReadonlyArray<NeedsYouItemModel>;
    activeSpaceId: string;
    activeSpaceName: string;
    homeInvitations: ReadonlyArray<HomeInvitationGraphQL>;
    homeTasks: ReadonlyArray<HomeOpenTaskGraphQL>;
    notices: ReadonlyArray<SpaceNoticeEventDTO>;
    spacesById: ReadonlyMap<string, Dec11RawSpaceInput>;
    staffOnlySpaceIds: ReadonlySet<string>;
    sealedChildSpaceIds?: ReadonlySet<string>;
    teamTaskIds?: ReadonlySet<string>;
    allowTeamContent: boolean;
}): CollabDec11HomeNeedsItem[] {
    const items: CollabDec11HomeNeedsItem[] = [];
    const seenIds = new Set<string>();
    const spaceNameFor = (spaceId: string, fallback?: string | null): string =>
        input.spacesById.get(NormalizeUUID(spaceId))?.Name || fallback || 'Space';
    const isHiddenSpace = (spaceId: string): boolean => {
        const key = NormalizeUUID(spaceId);
        return input.staffOnlySpaceIds.has(key) || Boolean(input.sealedChildSpaceIds?.has(key));
    };

    if (input.allowTeamContent) {
        for (const inv of input.homeInvitations) {
            const id = `seat:${inv.SeatID}`;
            if (seenIds.has(id)) continue;
            seenIds.add(id);
            items.push({
                id,
                spaceId: inv.SpaceID,
                spaceName: spaceNameFor(inv.SpaceID, inv.SpaceName),
                kind: 'seat',
                label: `Seat awaiting approval: ${inv.Person || 'Invited collaborator'}`,
                sub: `${inv.RoleName || 'Member'} · Review in People`,
                actionLabel: 'Review seat',
                primary: true,
            });
        }

        for (const need of input.overviewNeedsYou) {
            if (!input.activeSpaceId) continue;
            const id = `need:${need.id}`;
            if (seenIds.has(id)) continue;
            seenIds.add(id);
            const titleLower = need.title.toLowerCase();
            const kind: CollabDec11HomeNeedsItem['kind'] = titleLower.includes('sign') || titleLower.includes('approv')
                ? 'signoff'
                : titleLower.includes('invite') || titleLower.includes('seat')
                  ? 'seat'
                  : titleLower.includes('draft')
                    ? 'draft'
                    : titleLower.includes('reply') || titleLower.includes('mention')
                      ? 'reply'
                      : 'task';
            items.push({
                id,
                spaceId: input.activeSpaceId,
                spaceName: input.activeSpaceName || spaceNameFor(input.activeSpaceId),
                kind,
                label: need.title,
                sub: need.subtitle,
                actionLabel: need.actionLabel || 'Open',
                primary: need.variant === 'red' || kind === 'signoff' || kind === 'seat',
            });
        }
    }

    for (const notice of input.notices) {
        if (!notice.IsUnread) continue;
        if (!input.allowTeamContent && (notice.Band === 'Team' || isHiddenSpace(notice.SpaceID))) {
            continue;
        }
        const kindLower = notice.EventKind.toLowerCase();
        if (kindLower !== 'mention' && kindLower !== 'approval' && kindLower !== 'deliverable') {
            continue;
        }
        const id = `notice:${notice.ID}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        const mappedKind: CollabDec11HomeNeedsItem['kind'] = kindLower === 'mention' ? 'reply' : 'signoff';
        items.push({
            id,
            spaceId: notice.SpaceID,
            spaceName: spaceNameFor(notice.SpaceID),
            kind: mappedKind,
            label: notice.Title,
            sub: notice.Body || (mappedKind === 'reply' ? 'Mentioned you in chat' : 'Awaiting sign-off'),
            actionLabel: mappedKind === 'reply' ? 'Reply' : 'Review',
            primary: mappedKind === 'signoff',
        });
    }

    const now = new Date();
    for (const task of input.homeTasks) {
        if (
            !input.allowTeamContent &&
            (isHiddenSpace(task.SpaceID) || Boolean(input.teamTaskIds?.has(NormalizeUUID(task.TaskID))))
        ) {
            continue;
        }
        const offset = computeDueOffsetDays(task.DueAt, now);
        const isUrgent = task.Priority === 'Urgent' || task.Priority === 'High' || task.Status === 'Blocked' || (offset != null && offset <= 1);
        if (!isUrgent) continue;
        const id = `task:${task.TaskID}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        const late = lateLabelFromOffset(offset, false);
        items.push({
            id,
            spaceId: task.SpaceID,
            spaceName: spaceNameFor(task.SpaceID, task.SpaceName),
            kind: 'task',
            label: task.Name,
            sub: [task.Status || 'Open', late || (task.DueAt ? `Due ${formatDueDateShort(task.DueAt)}` : '')]
                .filter(Boolean)
                .join(' · '),
            actionLabel: 'Open task',
            primary: false,
        });
    }

    return items;
}

export function mapHomeWaitingForDec11(input: {
    spaceTasks: ReadonlyArray<TaskItemModel>;
    activeSpaceId: string;
    activeSpaceName: string;
    prioritiesPayload: SpacePrioritiesPayload;
    sealedChildSpaceIds?: ReadonlySet<string>;
    allowTeamContent: boolean;
}): CollabDec11HomeWaitingItem[] {
    if (!input.activeSpaceId) return [];
    if (!input.allowTeamContent && input.sealedChildSpaceIds?.has(NormalizeUUID(input.activeSpaceId))) {
        return [];
    }
    const linkedTaskIds = new UUIDSet();
    for (const p of input.prioritiesPayload.priorities) {
        if (!input.allowTeamContent && p.band === 'Team') continue;
        for (const tid of p.linkedTaskIds) linkedTaskIds.Add(tid);
    }

    const waiting: CollabDec11HomeWaitingItem[] = [];
    for (const t of input.spaceTasks) {
        if (t.status === 'Completed') continue;
        if (!input.allowTeamContent && t.band === 'Team') continue;
        const kindLower = (t.kindLabel ?? '').toLowerCase();
        const isSignoff =
            kindLower.includes('sign-off') ||
            kindLower.includes('signoff') ||
            kindLower.includes('approval') ||
            kindLower.includes('deliverable') ||
            linkedTaskIds.Has(t.id);
        if (!isSignoff || !t.assigneeName) continue;
        waiting.push({
            id: t.id,
            spaceId: input.activeSpaceId,
            spaceName: input.activeSpaceName || 'Space',
            title: t.name,
            waitingFor: t.assigneeName,
            dueLabel: t.dueDate || 'Upcoming',
        });
    }
    return waiting;
}

export function mapHomeMeetingsForDec11(input: {
    agendaItems: ReadonlyArray<AgendaItem>;
    spacesById: ReadonlyMap<string, Dec11RawSpaceInput>;
    staffOnlySpaceIds: ReadonlySet<string>;
    sealedChildSpaceIds?: ReadonlySet<string>;
    allowTeamContent: boolean;
}): CollabDec11HomeMeetingItem[] {
    return input.agendaItems
        .filter((item): item is AgendaItem & { spaceId: string } => Boolean(item.spaceId))
        .filter(
            (item) =>
                input.allowTeamContent ||
                (!input.staffOnlySpaceIds.has(NormalizeUUID(item.spaceId)) &&
                    !input.sealedChildSpaceIds?.has(NormalizeUUID(item.spaceId)) &&
                    item.metadata?.['visibility'] !== 'Private'),
        )
        .map((item) => {
            const metaLocation = item.metadata?.['location'];
            const whereLabel = typeof metaLocation === 'string' && metaLocation.trim()
                ? metaLocation
                : item.context || 'Video meeting';
            return {
                id: item.id,
                spaceId: item.spaceId,
                spaceName: input.spacesById.get(NormalizeUUID(item.spaceId))?.Name || item.spaceName || 'Space',
                title: item.title,
                whenLabel: formatShortTimeLabel(item.date) || 'Upcoming',
                whereLabel,
                band: 'Shared',
            };
        });
}

export function mapHomeTasksForDec11(input: {
    homeTasks: ReadonlyArray<HomeOpenTaskGraphQL>;
    activeSpaceTasks: ReadonlyArray<TaskItemModel>;
    activeSpaceId: string;
    activeSpaceName: string;
    spacesById: ReadonlyMap<string, Dec11RawSpaceInput>;
    staffOnlySpaceIds: ReadonlySet<string>;
    sealedChildSpaceIds?: ReadonlySet<string>;
    teamTaskIds?: ReadonlySet<string>;
    allowTeamContent: boolean;
    canWriteSpaceIds: ReadonlySet<string>;
}): CollabDec11HomeTaskItem[] {
    const now = new Date();
    const out: CollabDec11HomeTaskItem[] = [];
    const seen = new UUIDSet();
    const isHiddenSpace = (spaceId: string): boolean => {
        const key = NormalizeUUID(spaceId);
        return input.staffOnlySpaceIds.has(key) || Boolean(input.sealedChildSpaceIds?.has(key));
    };

    for (const task of input.homeTasks) {
        if (
            !input.allowTeamContent &&
            (isHiddenSpace(task.SpaceID) || Boolean(input.teamTaskIds?.has(NormalizeUUID(task.TaskID))))
        ) {
            continue;
        }
        seen.Add(task.TaskID);
        const offset = computeDueOffsetDays(task.DueAt, now);
        const isDone = task.Status === 'Completed';
        out.push({
            id: task.TaskID,
            spaceId: task.SpaceID,
            spaceName: input.spacesById.get(NormalizeUUID(task.SpaceID))?.Name || task.SpaceName || 'Space',
            title: task.Name,
            dueLabel: formatDueDateShort(task.DueAt),
            dueBucket: bucketForDueOffset(offset),
            lateLabel: lateLabelFromOffset(offset, isDone),
            isDone,
            isBlocked: task.Status === 'Blocked',
            canToggle: input.canWriteSpaceIds.has(NormalizeUUID(task.SpaceID)),
        });
    }

    if (input.allowTeamContent || !isHiddenSpace(input.activeSpaceId)) {
        for (const t of input.activeSpaceTasks) {
            if (seen.Has(t.id)) continue;
            if (!input.allowTeamContent && (t.band === 'Team' || Boolean(input.teamTaskIds?.has(NormalizeUUID(t.id))))) {
                continue;
            }
            const offset = computeDueOffsetDays(t.dueDate, now);
            const isDone = t.status === 'Completed';
            out.push({
                id: t.id,
                spaceId: input.activeSpaceId,
                spaceName: input.activeSpaceName || input.spacesById.get(NormalizeUUID(input.activeSpaceId))?.Name || 'Space',
                title: t.name,
                dueLabel: formatDueDateShort(t.dueDate),
                dueBucket: bucketForDueOffset(offset),
                lateLabel: lateLabelFromOffset(offset, isDone),
                isDone,
                isBlocked: t.status === 'Blocked',
                canToggle: input.canWriteSpaceIds.has(NormalizeUUID(input.activeSpaceId)),
            });
        }
    }

    return out;
}

export function mapHomeFilesForDec11(input: {
    crossSpaceFiles: ReadonlyArray<Dec11HomeCrossSpaceFile>;
    activeSpaceRows: ReadonlyArray<LibraryRowModel>;
    activeSpaceId: string;
    activeSpaceName: string;
    pins: ReadonlyArray<Dec11SpacePinInput>;
    currentUserName: string | null;
    staffOnlySpaceIds: ReadonlySet<string>;
    sealedChildSpaceIds?: ReadonlySet<string>;
    allowTeamContent: boolean;
}): CollabDec11HomeFileItem[] {
    const pinnedTargets = new UUIDSet();
    for (const p of input.pins) {
        if (p.Kind === 'Record' && p.TargetRecordID) {
            pinnedTargets.Add(bareTargetRecordId(p.TargetRecordID));
        }
    }

    const out: CollabDec11HomeFileItem[] = [];
    const seen = new UUIDSet();
    const viewerLower = (input.currentUserName ?? '').trim().toLowerCase();

    const appendEntry = (
        row: LibraryRowModel,
        spaceId: string,
        spaceName: string,
        isMineFlag: boolean,
        isPinnedFlag: boolean,
    ): void => {
        if (seen.Has(row.id)) return;
        const normSpaceId = NormalizeUUID(spaceId);
        if (
            !input.allowTeamContent &&
            (row.band === 'Team' ||
                input.staffOnlySpaceIds.has(normSpaceId) ||
                Boolean(input.sealedChildSpaceIds?.has(normSpaceId)))
        ) {
            return;
        }
        seen.Add(row.id);
        const isPinned =
            isPinnedFlag ||
            pinnedTargets.Has(row.id) ||
            (row.fileId ? pinnedTargets.Has(row.fileId) : false) ||
            (row.artifactId ? pinnedTargets.Has(row.artifactId) : false);
        const isMjDoc = isMarkdownArtifactRow(row);
        const isMine = isMineFlag || (Boolean(viewerLower) && row.who.toLowerCase().includes(viewerLower));
        out.push({
            id: row.id,
            spaceId,
            spaceName,
            title: row.name,
            kind: mapWidgetFileKind(row.kind, row.name),
            isMjDoc,
            folder: row.folder || 'General',
            meta: [row.who, row.when].filter(Boolean).join(' · '),
            band: row.band,
            isPinned,
            isMine,
        });
    };

    for (const entry of input.crossSpaceFiles) {
        appendEntry(entry.row, entry.spaceId, entry.spaceName, entry.isMine, entry.isPinned);
    }

    for (const row of input.activeSpaceRows) {
        appendEntry(row, input.activeSpaceId, input.activeSpaceName || 'Space', false, false);
    }

    return out;
}

export function mapHomeSinceForDec11(input: {
    notices: ReadonlyArray<SpaceNoticeEventDTO>;
    staffOnlySpaceIds: ReadonlySet<string>;
    sealedChildSpaceIds?: ReadonlySet<string>;
    allowTeamContent: boolean;
}): CollabDec11HomeSinceItem[] {
    return input.notices
        .filter((n) => n.IsUnread)
        .filter(
            (n) =>
                input.allowTeamContent ||
                (n.Band !== 'Team' &&
                    !input.staffOnlySpaceIds.has(NormalizeUUID(n.SpaceID)) &&
                    !input.sealedChildSpaceIds?.has(NormalizeUUID(n.SpaceID))),
        )
        .slice(0, 6)
        .map((n) => ({
            id: n.ID,
            spaceId: n.SpaceID,
            kind: n.EventKind.toLowerCase().includes('chat') || n.EventKind.toLowerCase().includes('mention') ? 'chat' : 'doc',
            label: n.Title,
        }));
}

export function mapBriefProgress(input: {
    spaceTasks: ReadonlyArray<TaskItemModel>;
    priorities: ReadonlyArray<CollabDec11OutcomeItem>;
    effectiveCanSeeTeamSide: boolean;
}): { progressLabel: string | null; progressPct: number | null; progressNext: string | null } {
    const visibleTasks = input.effectiveCanSeeTeamSide
        ? input.spaceTasks
        : input.spaceTasks.filter((t) => t.band !== 'Team');
    if (visibleTasks.length === 0 && input.priorities.length === 0) {
        return { progressLabel: null, progressPct: null, progressNext: null };
    }
    if (visibleTasks.length > 0) {
        const doneCount = visibleTasks.filter((t) => t.status === 'Completed').length;
        const pct = Math.round((doneCount / visibleTasks.length) * 100);
        const nextTask = visibleTasks.find((t) => t.status !== 'Completed');
        return {
            progressLabel: `${doneCount} of ${visibleTasks.length} tasks completed`,
            progressPct: pct,
            progressNext: nextTask ? nextTask.name : null,
        };
    }
    const avg = Math.round(input.priorities.reduce((acc, o) => acc + o.pct, 0) / input.priorities.length);
    return {
        progressLabel: `${input.priorities.length} agreed outcome${input.priorities.length === 1 ? '' : 's'}`,
        progressPct: avg,
        progressNext: input.priorities[0]?.title ?? null,
    };
}

export function mapBriefSinceItems(input: {
    notices: ReadonlyArray<SpaceNoticeEventDTO>;
    activeSpaceId: string;
    libraryRows: ReadonlyArray<LibraryRowModel>;
    effectiveCanSeeTeamSide: boolean;
}): CollabDec11SinceItem[] {
    const visibleRows = input.effectiveCanSeeTeamSide
        ? input.libraryRows
        : input.libraryRows.filter((r) => r.band !== 'Team');
    const rowByRecordId = new UUIDMap<LibraryRowModel>();
    for (const r of visibleRows) {
        rowByRecordId.Set(r.id, r);
        if (r.artifactId) rowByRecordId.Set(r.artifactId, r);
        if (r.fileId) rowByRecordId.Set(r.fileId, r);
    }

    return input.notices
        .filter((n) => UUIDsEqual(n.SpaceID, input.activeSpaceId) && n.IsUnread)
        .filter((n) => input.effectiveCanSeeTeamSide || n.Band !== 'Team')
        .slice(0, 6)
        .map((n) => {
            const targetRow = n.TargetRecordID ? rowByRecordId.Get(bareTargetRecordId(n.TargetRecordID)) : undefined;
            const kindLower = n.EventKind.toLowerCase();
            let kind: CollabDec11SinceItem['kind'] = 'doc';
            if (targetRow && isMarkdownArtifactRow(targetRow)) {
                kind = 'mjdoc';
            } else if (kindLower.includes('chat') || kindLower.includes('mention')) {
                kind = 'chat';
            } else if (kindLower.includes('doc')) {
                kind = 'mjdoc';
            }
            return {
                id: n.ID,
                kind,
                label: n.Title,
            };
        });
}

export function mapBriefNeedsYouItems(
    items: ReadonlyArray<NeedsYouItemModel>,
    effectiveCanSeeTeamSide: boolean,
): CollabDec11NeedsYouItem[] {
    if (!effectiveCanSeeTeamSide) {
        return [];
    }
    return items.map((item) => {
        const titleLower = item.title.toLowerCase();
        const kind: CollabDec11NeedsYouItem['kind'] = titleLower.includes('invite') || titleLower.includes('seat')
            ? 'seat'
            : titleLower.includes('sign') || titleLower.includes('approv') || titleLower.includes('motion')
              ? 'signoff'
              : titleLower.includes('draft')
                ? 'draft'
                : titleLower.includes('reply') || titleLower.includes('mention')
                  ? 'reply'
                  : 'task';
        return {
            id: item.id,
            kind,
            label: item.title,
            sub: item.subtitle,
            actionLabel: item.actionLabel || 'Review',
            primary: item.variant === 'red' || kind === 'signoff' || kind === 'seat',
        };
    });
}

export function mapBriefOutcomes(
    priorities: SpacePrioritiesPayload['priorities'],
    tasks: ReadonlyArray<TaskItemModel>,
    effectiveCanSeeTeamSide: boolean,
): CollabDec11OutcomeItem[] {
    const taskById = new UUIDMap<TaskItemModel>();
    for (const t of tasks) {
        taskById.Set(t.id, t);
    }
    return priorities
        .filter((p) => effectiveCanSeeTeamSide || p.band !== 'Team')
        .map((p) => {
            const linked = p.linkedTaskIds
                .map((tid) => taskById.Get(tid))
                .filter((t): t is TaskItemModel => Boolean(t))
                .filter((t) => effectiveCanSeeTeamSide || t.band !== 'Team');
            const doneCount = linked.filter((t) => t.status === 'Completed').length;
            const hasBlocked = linked.some((t) => t.status === 'Blocked');
            let pct = 0;
            if (p.rollupMode === 'metric' && p.target && p.target > 0) {
                pct = Math.max(0, Math.min(100, Math.round(((p.current ?? 0) / p.target) * 100)));
            } else if (linked.length > 0) {
                pct = Math.round((doneCount / linked.length) * 100);
            }
            const tone: CollabDec11OutcomeItem['tone'] = hasBlocked ? 'err' : pct >= 70 ? 'ok' : 'warn';
            const detail =
                p.rollupMode === 'metric' && p.target != null
                    ? `${p.metricPrefix ?? ''}${p.current ?? 0}${p.unit ? ' ' + p.unit : ''} of ${p.metricPrefix ?? ''}${p.target}${p.unit ? ' ' + p.unit : ''}`
                    : `${doneCount}/${linked.length} tasks complete`;
            return {
                id: p.id,
                title: p.title,
                group: p.group,
                pct,
                tone,
                detail,
                band: p.band,
            };
        });
}

export function mapBriefActivity(input: {
    notices: ReadonlyArray<SpaceNoticeEventDTO>;
    activeSpaceId: string;
    libraryRows: ReadonlyArray<LibraryRowModel>;
    roomMessages: ReadonlyArray<RoomMiniMessage>;
    effectiveCanSeeTeamSide: boolean;
}): CollabDec11ActivityItem[] {
    const out: CollabDec11ActivityItem[] = [];
    const notices = input.notices
        .filter((n) => UUIDsEqual(n.SpaceID, input.activeSpaceId))
        .filter((n) => input.effectiveCanSeeTeamSide || n.Band !== 'Team')
        .slice(0, 6);
    for (const n of notices) {
        const kindLower = n.EventKind.toLowerCase();
        const kind: CollabDec11ActivityItem['kind'] = kindLower.includes('chat') || kindLower.includes('mention')
            ? 'chat'
            : kindLower.includes('meeting')
              ? 'meeting'
              : kindLower.includes('task') || kindLower.includes('approval')
                ? 'task'
                : kindLower.includes('doc') || kindLower.includes('share')
                  ? 'doc'
                  : 'notice';
        out.push({
            id: n.ID,
            kind,
            who: '',
            text: n.Title,
            timeLabel: formatShortTimeLabel(n.EventTimestamp) || 'Recent',
        });
    }
    if (out.length < 6) {
        const visibleFiles = input.effectiveCanSeeTeamSide
            ? input.libraryRows
            : input.libraryRows.filter((r) => r.band !== 'Team');
        for (const row of visibleFiles.slice(0, 4)) {
            if (out.length >= 6) break;
            out.push({
                id: `file-${row.id}`,
                kind: 'doc',
                who: row.who,
                text: `updated ${row.name}`,
                timeLabel: row.when,
            });
        }
        for (const msg of input.roomMessages.slice(-4).reverse()) {
            if (out.length >= 6) break;
            out.push({
                id: `msg-${msg.id}`,
                kind: 'chat',
                who: msg.senderName,
                text: msg.text.slice(0, 96),
                timeLabel: msg.timestamp || 'Recent',
            });
        }
    }
    return out.slice(0, 6);
}

export function mapBriefMainChat(input: {
    conversations: ReadonlyArray<SpaceConversationItem>;
    roomMessages: ReadonlyArray<RoomMiniMessage>;
    activeConversationId: string;
    effectiveCanSeeTeamSide: boolean;
}): CollabDec11MainChat | null {
    const visible = input.effectiveCanSeeTeamSide
        ? input.conversations
        : input.conversations.filter((c) => c.band !== 'Team');
    if (visible.length === 0) return null;
    const general =
        visible.find((c) => c.kind === 'General') ??
        visible.find((c) => UUIDsEqual(c.id, input.activeConversationId)) ??
        visible[0];
    // Only pull from roomMessages when they actually belong to `general` (never leak another thread's text).
    const roomMatchesGeneral = Boolean(input.activeConversationId) && UUIDsEqual(general.id, input.activeConversationId);
    const lastMsg = roomMatchesGeneral ? input.roomMessages[input.roomMessages.length - 1] : undefined;
    const generalMeta = general as SpaceConversationItem & { lastMessageSnippet?: string | null; lastMessageAuthor?: string | null };
    return {
        id: general.id,
        title: general.name || 'General',
        band: general.band,
        lastAuthor: lastMsg?.senderName || generalMeta.lastMessageAuthor || undefined,
        lastText: lastMsg?.text || generalMeta.lastMessageSnippet || undefined,
        unread: Boolean(general.unreadCount && general.unreadCount > 0),
    };
}

export function mapBriefPinnedFiles(input: {
    libraryRows: ReadonlyArray<LibraryRowModel>;
    pins: ReadonlyArray<Dec11SpacePinInput>;
    effectiveCanSeeTeamSide: boolean;
}): CollabDec11PinnedFile[] {
    const visibleRows = input.effectiveCanSeeTeamSide
        ? input.libraryRows
        : input.libraryRows.filter((r) => r.band !== 'Team');
    const pinnedTargets = new UUIDSet();
    for (const p of input.pins) {
        if (p.Kind === 'Record' && p.TargetRecordID) {
            pinnedTargets.Add(bareTargetRecordId(p.TargetRecordID));
        }
    }
    const pinnedOnly = visibleRows.filter(
        (r) =>
            pinnedTargets.Has(r.id) ||
            (r.fileId ? pinnedTargets.Has(r.fileId) : false) ||
            (r.artifactId ? pinnedTargets.Has(r.artifactId) : false),
    );
    return pinnedOnly.map((r) => ({
        id: r.id,
        title: r.name,
        kind: mapWidgetFileKind(r.kind, r.name),
        isMjDoc: isMarkdownArtifactRow(r),
        folder: r.folder || 'General',
        meta: [r.who, r.when].filter(Boolean).join(' · '),
        band: r.band,
        flagCount: r.flagCount,
    }));
}

export function mapBriefKeyContacts(
    members: ReadonlyArray<SpaceMemberModel>,
    clientOrgName: string,
): CollabDec11KeyContact[] {
    return members
        .filter((m) => m.status === 'Active')
        .map((m) => {
            const isExternal = m.band !== 'Team';
            const contactHidden = Boolean(m.hideContactEmail);
            const phoneHidden = Boolean(m.hideContactPhone);
            return {
                id: m.id,
                name: m.name,
                initials: m.initials || initialsFromName(m.name),
                role: m.roleName || m.roleCode || 'Member',
                org: isExternal && clientOrgName ? clientOrgName : m.band === 'Team' ? 'Internal Team' : clientOrgName || 'Shared',
                isExternal,
                email: contactHidden ? null : (m.email ?? null),
                phone: phoneHidden ? null : (m.phone ?? null),
                contactHidden: contactHidden && phoneHidden,
            };
        });
}

export function mapBriefChildSpaces(input: {
    subSpaces: ReadonlyArray<SubSpaceSummary>;
    rawSpaces: ReadonlyArray<Dec11RawSpaceInput>;
    statusResolver: (raw: Dec11RawSpaceInput) => 'Active' | 'Paused' | 'Closed';
    typeNamesById: ReadonlyMap<string, { name: string }>;
    staffOnlySpaceIds: ReadonlySet<string>;
    effectiveCanSeeTeamSide: boolean;
}): CollabDec11ChildSpace[] {
    const rawById = new UUIDMap<Dec11RawSpaceInput>();
    for (const s of input.rawSpaces) rawById.Set(s.ID, s);
    return input.subSpaces
        .filter((sub) => input.effectiveCanSeeTeamSide || !input.staffOnlySpaceIds.has(NormalizeUUID(sub.id)))
        .map((sub) => {
            const raw = rawById.Get(sub.id);
            const typeLabel = (raw ? raw.SpaceType || input.typeNamesById.get(raw.SpaceTypeID)?.name : undefined) || sub.type;
            return {
                id: sub.id,
                name: sub.name,
                summary: sub.description,
                status: raw ? input.statusResolver(raw) : 'Active',
                typeLabel,
            };
        });
}

export function mapLibraryRowsToDec11Files(input: {
    rows: ReadonlyArray<LibraryRowModel>;
    pins: ReadonlyArray<Dec11SpacePinInput>;
    effectiveCanSeeTeamSide: boolean;
    versionLabelsByRowId?: ReadonlyMap<string, string>;
    currentUserName?: string | null;
}): CollabDec11FileItem[] {
    const visibleRows = input.effectiveCanSeeTeamSide
        ? input.rows
        : input.rows.filter((r) => r.band !== 'Team');

    const pinnedTargets = new UUIDSet();
    for (const p of input.pins) {
        if (p.Kind === 'Record' && p.TargetRecordID) {
            pinnedTargets.Add(bareTargetRecordId(p.TargetRecordID));
        }
    }
    const meLower = (input.currentUserName ?? '').trim().toLowerCase();

    return visibleRows.map((row) => {
        const isMjDoc = isMarkdownArtifactRow(row);
        const isPinned =
            pinnedTargets.Has(row.id) ||
            (row.fileId ? pinnedTargets.Has(row.fileId) : false) ||
            (row.artifactId ? pinnedTargets.Has(row.artifactId) : false);
        const versionLabel = input.versionLabelsByRowId?.get(NormalizeUUID(row.id)) ?? (isMjDoc ? 'MJ Doc' : null);
        const addedByMe = Boolean(meLower && row.who && row.who.trim().toLowerCase() === meLower);
        const versions = row.versions && row.versions.length > 0
            ? row.versions.map((v) => ({
                  number: v.number,
                  by: v.by,
                  addedLabel: v.when,
                  sizeLabel: v.sizeLabel || (isMjDoc ? 'MJ Doc' : 'File'),
                  note: v.note ?? null,
              }))
            : undefined;
        return {
            id: row.id,
            title: row.name,
            kind: mapWidgetFileKind(row.kind, row.name),
            isMjDoc,
            versionLabel,
            folder: row.folder || 'General',
            band: row.band,
            addedBy: row.who || 'Team member',
            addedByMe,
            addedLabel: row.when || '',
            addedSortMs: parseTimestampMs(row.updatedAt),
            sizeLabel: row.sizeLabel || (isMjDoc ? 'Editable doc' : 'File'),
            sizeBytes: row.sizeBytes ?? 0,
            isPinned,
            flagCount: row.flagCount,
            versions,
            activeVersion: row.activeVersionNumber ?? null,
        };
    });
}

export function collectCustomFolders(
    rows: ReadonlyArray<LibraryRowModel>,
    explicitFolders: ReadonlyArray<string>,
): string[] {
    const folders = new Set<string>();
    for (const folder of explicitFolders) {
        const trimmed = folder.trim();
        if (trimmed) folders.add(trimmed);
    }
    for (const row of rows) {
        const folder = (row.folder ?? '').trim();
        if (folder) folders.add(folder);
    }
    return [...folders].sort((a, b) => a.localeCompare(b));
}

export function mapTasksToDec11Tasks(input: {
    widgetTasks: ReadonlyArray<TaskWidgetItem>;
    spaceTasks: ReadonlyArray<TaskItemModel>;
    prioritiesPayload: SpacePrioritiesPayload;
    optedInTaskIds: ReadonlySet<string>;
    effectiveCanSeeTeamSide: boolean;
    canWrite: boolean;
    externalMemberNames?: ReadonlySet<string>;
}): CollabDec11TaskItem[] {
    const spaceTaskById = new UUIDMap<TaskItemModel>();
    for (const t of input.spaceTasks) spaceTaskById.Set(t.id, t);

    const outcomeByTaskId = new UUIDMap<string>();
    for (const p of input.prioritiesPayload.priorities) {
        if (!input.effectiveCanSeeTeamSide && p.band === 'Team') continue;
        for (const tid of p.linkedTaskIds) {
            if (!outcomeByTaskId.Has(tid)) {
                outcomeByTaskId.Set(tid, p.id);
            }
        }
    }

    const signOffByTaskId = new UUIDMap<{ state: 'requested' | 'approved' | 'changes'; byName: string }>();
    for (const s of input.prioritiesPayload.taskSignOffs ?? []) {
        if (!input.effectiveCanSeeTeamSide && s.band === 'Team') continue;
        signOffByTaskId.Set(s.taskId, { state: s.state, byName: s.byName });
    }
    const formatSignOffLabel = (taskId: string, kindLower: string): string | null => {
        const s = signOffByTaskId.Get(taskId);
        if (s) {
            if (s.state === 'approved') return `Signed off by ${s.byName}`;
            if (s.state === 'changes') return `Changes requested by ${s.byName}`;
            return `Awaiting ${s.byName}'s sign-off`;
        }
        return kindLower.includes('sign-off') ||
            kindLower.includes('signoff') ||
            kindLower.includes('approval') ||
            kindLower.includes('deliverable')
            ? 'Requires sign-off'
            : null;
    };

    const isExternalName = (name: string): boolean =>
        Boolean(input.externalMemberNames?.has(name.trim().toLowerCase()));

    const now = new Date();
    const out: CollabDec11TaskItem[] = [];

    if (input.widgetTasks.length > 0) {
        for (const w of input.widgetTasks) {
            const taskModel = spaceTaskById.Get(w.ID);
            const band: SpaceBand = taskModel?.band ?? 'Shared';
            if (!input.effectiveCanSeeTeamSide && band === 'Team') continue;
            const status: CollabDec11TaskStatus =
                w.Status === 'Completed'
                    ? 'Done'
                    : w.Status === 'InProgress'
                      ? 'In progress'
                      : w.Status === 'Blocked'
                        ? 'Blocked'
                        : 'Open';
            const isDone = status === 'Done';
            const dueOffsetDays = computeDueOffsetDays(w.DueAt, now);
            const assigneeName = (w.AssigneeNames?.[0] || taskModel?.assigneeName || 'Unassigned').trim();
            const kindLower = (w.TaskTypeName || w.TypeName || taskModel?.kindLabel || '').toLowerCase();
            out.push({
                id: w.ID,
                parentId: w.ParentID ?? null,
                outcomeId: outcomeByTaskId.Get(w.ID) ?? null,
                title: w.Name,
                kind: w.TaskTypeName || w.TypeName || taskModel?.kindLabel || null,
                status,
                priority: w.Priority || taskModel?.priority || null,
                dueLabel: formatDueDateShort(w.DueAt),
                dueOffsetDays,
                lateLabel: lateLabelFromOffset(dueOffsetDays, isDone),
                assigneeName,
                assigneeInitials: initialsFromName(assigneeName),
                assigneeExternal: isExternalName(assigneeName),
                assignedByName: taskModel?.assignedByName ?? null,
                band,
                signoffLabel: formatSignOffLabel(w.ID, kindLower),
                canToggle: input.canWrite,
                isNotifyOn: input.optedInTaskIds.has(NormalizeUUID(w.ID)),
            });
        }
        return out;
    }

    for (const t of input.spaceTasks) {
        if (!input.effectiveCanSeeTeamSide && t.band === 'Team') continue;
        const status: CollabDec11TaskStatus =
            t.status === 'Completed'
                ? 'Done'
                : t.status === 'InProgress'
                  ? 'In progress'
                  : t.status === 'Blocked'
                    ? 'Blocked'
                    : 'Open';
        const isDone = status === 'Done';
        const dueOffsetDays = computeDueOffsetDays(t.dueDate, now);
        const assigneeName = (t.assigneeName || 'Unassigned').trim();
        const kindLower = (t.kindLabel ?? '').toLowerCase();
        out.push({
            id: t.id,
            parentId: t.parentId ?? null,
            outcomeId: outcomeByTaskId.Get(t.id) ?? null,
            title: t.name,
            kind: t.kindLabel ?? null,
            status,
            priority: t.priority ?? null,
            dueLabel: t.dueDate || 'No due date',
            dueOffsetDays,
            lateLabel: lateLabelFromOffset(dueOffsetDays, isDone),
            assigneeName,
            assigneeInitials: t.assigneeInitials || initialsFromName(assigneeName),
            assigneeExternal: isExternalName(assigneeName),
            assignedByName: t.assignedByName ?? null,
            band: t.band,
            signoffLabel: formatSignOffLabel(t.id, kindLower),
            canToggle: input.canWrite,
            isNotifyOn: input.optedInTaskIds.has(NormalizeUUID(t.id)),
        });
    }
    return out;
}

export function resolveDec11FileRowMatch(
    id: string,
    activeSpaceRows: ReadonlyArray<LibraryRowModel>,
    crossSpaceFiles: ReadonlyArray<Dec11HomeCrossSpaceFile>,
): { row: LibraryRowModel; spaceId: string | null } | null {
    const activeMatch = activeSpaceRows.find(
        (r) => UUIDsEqual(r.id, id) || UUIDsEqual(r.fileId ?? '', id) || UUIDsEqual(r.artifactId ?? '', id),
    );
    if (activeMatch) {
        return { row: activeMatch, spaceId: null };
    }
    const crossMatch = crossSpaceFiles.find(
        (entry) =>
            UUIDsEqual(entry.row.id, id) ||
            UUIDsEqual(entry.row.fileId ?? '', id) ||
            UUIDsEqual(entry.row.artifactId ?? '', id),
    );
    if (crossMatch) {
        return { row: crossMatch.row, spaceId: crossMatch.spaceId };
    }
    return null;
}

/** The task record's status for each status the task drawer offers. */
export const TASK_ENTITY_STATUS: Readonly<Record<CollabDec11TaskStatus, TaskEntity['Status']>> = {
    Open: 'Open',
    'In progress': 'InProgress',
    Blocked: 'Blocked',
    Done: 'Completed',
};

/** The task drawer's task: the list row, plus the description, blocked reason, and structured sign-off state. */
export function mapTaskDrawerTask(
    item: CollabDec11TaskItem,
    model: TaskItemModel | undefined,
    signOff?: { state: 'requested' | 'approved' | 'changes'; byName: string } | null,
): CollabTaskDrawerTask {
    return {
        Id: item.id,
        Title: item.title,
        Kind: item.kind ?? null,
        Band: item.band,
        Status: item.status,
        BlockedReason: model?.blockedReason ?? null,
        Priority: item.priority ?? null,
        OwnerName: item.assigneeName,
        OwnerExternal: item.assigneeExternal,
        AssignedByName: item.assignedByName ?? null,
        DueLabel: item.dueLabel,
        LateLabel: item.lateLabel ?? null,
        Description: model?.description ?? null,
        ParentId: item.parentId ?? null,
        SignOff: signOff ? { State: signOff.state, ByName: signOff.byName } : null,
    };
}

/** The sub-tasks of one task, from the space's task rows. */
export function mapTaskDrawerSubTasks(items: ReadonlyArray<CollabDec11TaskItem>, parentId: string): CollabTaskDrawerSubTask[] {
    return items
        .filter((t) => t.parentId != null && UUIDsEqual(t.parentId, parentId))
        .map((t) => ({ Id: t.id, Title: t.title, OwnerName: t.assigneeName, DueLabel: t.dueLabel, Done: t.status === 'Done' }));
}

/** Who can own a task: active seats, staff first, then outside members. `Id` is the person's user id. */
export function mapTaskPeople(members: ReadonlyArray<SpaceMemberModel>): CollabTaskPerson[] {
    const active = members.filter((m) => m.status === 'Active');
    return [...active.filter((m) => m.band === 'Team'), ...active.filter((m) => m.band !== 'Team')].map((m) => ({
        Id: m.userId,
        Name: m.name,
        IsExternal: m.band !== 'Team',
    }));
}

/** A `yyyy-mm-dd` day from a date input, as local midnight. */
export function dateFromIsoDay(day: string): Date {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d);
}
