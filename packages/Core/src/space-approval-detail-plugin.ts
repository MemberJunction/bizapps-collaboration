/**
 * Collaboration Space Approval `BaseTaskApprovalDetailPlugin` and Space-Task Duplicate Suppression.
 *
 * Registers {@link CollaborationSpaceApprovalDetailPlugin} in `MJGlobal.Instance.ClassFactory`
 * under `'MJ_BizApps_Collaboration: Spaces'` and `'MJ_BizApps_Collaboration: Space Items'` using a
 * `StampClassName(BaseTaskApprovalDetailPluginAnchor, 'BaseTaskApprovalDetailPlugin')` anchor so
 * `@mj-biz-apps/tasks-core` / `TaskApprovalNotificationCard` discovers it dynamically without
 * introducing a hard dependency on `@mj-biz-apps/tasks-core` or duplicating the approval card shell.
 *
 * Also exports {@link SUPPRESS_TASKS_DUPLICATE_KEY} and pure dedup helpers confirming Space tasks
 * backed by `MJ_BizApps_Tasks: Tasks` never double-notify with `bizapps-tasks`.
 */
import { MJGlobal, StampClassName } from '@memberjunction/global';

/** Canonical unminified base class name recognized by `TaskApprovalDetailPluginRegistry`. */
export const TASK_APPROVAL_DETAIL_PLUGIN_BASE_CLASS = 'BaseTaskApprovalDetailPlugin';

/** Collaboration Spaces entity name registered as the primary plugin key. */
export const COLLABORATION_SPACES_ENTITY_NAME = 'MJ_BizApps_Collaboration: Spaces';

/** Collaboration Space Items entity name registered as the alternate plugin key. */
export const COLLABORATION_SPACE_ITEMS_ENTITY_NAME = 'MJ_BizApps_Collaboration: Space Items';

/**
 * Suppressor registry key confirming Collaboration owns notification emission for Space tasks
 * backed by `MJ_BizApps_Tasks: Tasks` so `bizapps-tasks` never double-notifies.
 */
export const SUPPRESS_TASKS_DUPLICATE_KEY = 'collaboration.space-tasks';

/** Linked entity names whose tasks are owned by Collaboration's privacy-aware notification pipeline. */
export const COLLABORATION_OWNED_TASK_LINK_ENTITIES: readonly string[] = [
    COLLABORATION_SPACES_ENTITY_NAME,
    COLLABORATION_SPACE_ITEMS_ENTITY_NAME,
];

/** Link shape checked when deciding whether a task is owned by Collaboration. */
export interface SpaceTaskDuplicateCheckLink {
    EntityName?: string | null;
    Entity?: string | null;
    RecordID?: string | null;
}

/** Context evaluated by {@link shouldSuppressTasksDuplicateNotification}. */
export interface SpaceTaskDuplicateCheckContext {
    TaskID?: string | null;
    SpaceID?: string | null;
    Links?: readonly SpaceTaskDuplicateCheckLink[] | null;
}

/**
 * Returns `true` when the task belongs to a Collaboration Space (either via an explicit `SpaceID`
 * or via a `TaskLink` targeting `'MJ_BizApps_Collaboration: Spaces'` or
 * `'MJ_BizApps_Collaboration: Space Items'`).
 */
export function isCollaborationOwnedSpaceTask(context: SpaceTaskDuplicateCheckContext): boolean {
    if (typeof context.SpaceID === 'string' && context.SpaceID.trim().length > 0) {
        return true;
    }
    const links = context.Links;
    if (!Array.isArray(links) || links.length === 0) {
        return false;
    }
    return links.some((link) => {
        const rawName = (link.EntityName ?? link.Entity ?? '').trim().toLowerCase();
        return (
            rawName === COLLABORATION_SPACES_ENTITY_NAME.toLowerCase() ||
            rawName === COLLABORATION_SPACE_ITEMS_ENTITY_NAME.toLowerCase()
        );
    });
}

/**
 * Dedup predicate confirming Space tasks backed by `MJ_BizApps_Tasks: Tasks` suppress
 * duplicate `bizapps-tasks` notifications so Collaboration owns Team-band privacy-aware emission.
 */
export function shouldSuppressTasksDuplicateNotification(
    context: SpaceTaskDuplicateCheckContext,
): boolean {
    return isCollaborationOwnedSpaceTask(context);
}

/** Tone values aligned with `TaskApprovalBadgeTone` / `NotificationCardBadge['Tone']`. */
export type SpaceApprovalBadgeTone = 'neutral' | 'info' | 'warning' | 'danger' | 'success';

/** Declarative navigation intent aligned with `TaskApprovalNavigationIntent`. */
export interface SpaceApprovalNavigationIntent {
    Kind: 'record' | 'conversation' | 'dashboard' | 'view' | 'query' | 'app' | 'tour' | 'external' | 'inbox';
    EntityName?: string;
    RecordID?: string;
    AppName?: string;
    Url?: string;
    QueryParams?: Record<string, string>;
}

/** Polymorphic `TaskLink` reference in `TaskApprovalDetailContext`. */
export interface SpaceApprovalLinkRef {
    EntityID?: string | null;
    EntityName: string;
    RecordID: string;
    Label?: string | null;
}

/** Scalar or nested object values allowed in a strictly typed domain payload. */
export type SpaceApprovalDomainPayloadValue =
    | string
    | number
    | boolean
    | null
    | undefined
    | object;

/** Context shape matching `@mj-biz-apps/tasks-core` `TaskApprovalDetailContext`. */
export interface SpaceApprovalDetailContext {
    NotificationID: string;
    TaskID: string | null;
    TaskName: string | null;
    TaskTypeID: string | null;
    TaskTypeCode: string | null;
    TaskTypeName: string | null;
    LinkedEntityID: string | null;
    LinkedEntityName: string | null;
    LinkedRecordID: string | null;
    LinkedRecordLabel: string | null;
    Links: readonly SpaceApprovalLinkRef[];
    Priority: string | null;
    DueAt: string | null;
    RequestedByName: string | null;
    ViaRoleName: string | null;
    SourceAppName: string | null;
    NotificationTitle: string | null;
    NotificationMessage: string | null;
    DomainPayload: Readonly<Record<string, SpaceApprovalDomainPayloadValue>>;
}

/** Compact metric pill aligned with `TaskApprovalSummaryMetric`. */
export interface SpaceApprovalSummaryMetric {
    Label: string;
    Value: string;
    Tone?: SpaceApprovalBadgeTone;
    IconClass?: string;
}

/** Header badge aligned with `TaskApprovalSummaryBadge`. */
export interface SpaceApprovalSummaryBadge {
    Label: string;
    Tone: SpaceApprovalBadgeTone;
    IconClass?: string;
}

/** Key/value detail row aligned with `TaskApprovalMetadataRow`. */
export interface SpaceApprovalMetadataRow {
    Label: string;
    Value: string;
}

/** Summary payload returned by {@link CollaborationSpaceApprovalDetailPlugin.BuildSummary}. */
export interface SpaceApprovalDetailSummary {
    CategoryLabel?: string | null;
    Subtitle?: string | null;
    Description?: string | null;
    IconClass?: string | null;
    Badges?: SpaceApprovalSummaryBadge[];
    Metrics?: SpaceApprovalSummaryMetric[];
    MetadataRows?: SpaceApprovalMetadataRow[];
    PrimaryActionLabel?: string | null;
    PrimaryNavigateIntent?: SpaceApprovalNavigationIntent | null;
    ApproveActionLabel?: string | null;
    RejectActionLabel?: string | null;
}

/**
 * Cross-package anchor class stamped with `'BaseTaskApprovalDetailPlugin'` so
 * `MJGlobal.Instance.ClassFactory` resolves subclasses under `BaseTaskApprovalDetailPlugin`
 * regardless of whether `@mj-biz-apps/tasks-core` is installed alongside `@mj-biz-apps/collaboration-core`.
 */
export class BaseTaskApprovalDetailPluginAnchor {}
StampClassName(BaseTaskApprovalDetailPluginAnchor, TASK_APPROVAL_DETAIL_PLUGIN_BASE_CLASS);

function readPayloadString(
    payload: Readonly<Record<string, SpaceApprovalDomainPayloadValue>> | undefined,
    ...keys: string[]
): string | null {
    if (!payload) {
        return null;
    }
    for (const key of keys) {
        const value = payload[key];
        if (typeof value === 'string' && value.trim().length > 0) {
            return value.trim();
        }
    }
    return null;
}

function normalizeBandLabel(raw: string | null): 'Team' | 'Shared' {
    if (raw && raw.trim().toLowerCase() === 'shared') {
        return 'Shared';
    }
    return 'Team';
}

function stripRecordKeyPrefix(raw: string | null): string | null {
    if (!raw) {
        return null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }
    return trimmed.toLowerCase().startsWith('id|') ? trimmed.slice(3).trim() : trimmed;
}

/**
 * Collaboration Space Approval detail plugin for `TaskApprovalNotificationCard`.
 *
 * Enriches approval notifications linked to Collaboration Spaces or Space Items with:
 * - Band privacy badge (`Team Band · Private` vs `Shared Band`)
 * - Space name metric & navigation intent
 * - Draft promotion summary & custom decision labels (`Approve & Promote` / `Keep in Team`)
 */
export class CollaborationSpaceApprovalDetailPlugin extends BaseTaskApprovalDetailPluginAnchor {
    public readonly PluginKey: string = COLLABORATION_SPACES_ENTITY_NAME;
    public readonly AlternateKeys: readonly string[] = [COLLABORATION_SPACE_ITEMS_ENTITY_NAME];

    public CanHandle(context: SpaceApprovalDetailContext): boolean {
        const targets = [
            COLLABORATION_SPACES_ENTITY_NAME.toLowerCase(),
            COLLABORATION_SPACE_ITEMS_ENTITY_NAME.toLowerCase(),
        ];
        const linked = context.LinkedEntityName?.trim().toLowerCase();
        if (linked && targets.includes(linked)) {
            return true;
        }
        return (context.Links ?? []).some((link) => {
            const name = link.EntityName?.trim().toLowerCase();
            return Boolean(name && targets.includes(name));
        });
    }

    public BuildSummary(context: SpaceApprovalDetailContext): SpaceApprovalDetailSummary {
        const payload = context.DomainPayload;
        const spaceLink = (context.Links ?? []).find(
            (link) => link.EntityName?.trim().toLowerCase() === COLLABORATION_SPACES_ENTITY_NAME.toLowerCase(),
        );
        const spaceItemLink = (context.Links ?? []).find(
            (link) => link.EntityName?.trim().toLowerCase() === COLLABORATION_SPACE_ITEMS_ENTITY_NAME.toLowerCase(),
        );

        const rawBand = readPayloadString(payload, 'band', 'Band', 'audienceBand', 'AudienceBand');
        const band = normalizeBandLabel(rawBand);
        const isTeamBand = band === 'Team';

        const spaceName =
            readPayloadString(payload, 'spaceName', 'SpaceName') ??
            (context.LinkedEntityName?.trim().toLowerCase() === COLLABORATION_SPACES_ENTITY_NAME.toLowerCase()
                ? context.LinkedRecordLabel
                : null) ??
            spaceLink?.Label ??
            'Collaboration Space';

        const spaceId =
            stripRecordKeyPrefix(readPayloadString(payload, 'spaceId', 'SpaceID')) ??
            (context.LinkedEntityName?.trim().toLowerCase() === COLLABORATION_SPACES_ENTITY_NAME.toLowerCase()
                ? stripRecordKeyPrefix(context.LinkedRecordID)
                : null) ??
            stripRecordKeyPrefix(spaceLink?.RecordID ?? null);

        const draftTitle =
            readPayloadString(payload, 'draftTitle', 'DraftTitle', 'itemName', 'ItemName') ??
            (context.LinkedEntityName?.trim().toLowerCase() === COLLABORATION_SPACE_ITEMS_ENTITY_NAME.toLowerCase()
                ? context.LinkedRecordLabel
                : null) ??
            spaceItemLink?.Label ??
            context.TaskName ??
            context.NotificationTitle ??
            null;

        const isDraftPromotion =
            Boolean(readPayloadString(payload, 'draftSpaceItemId', 'DraftSpaceItemId', 'draftArtifactId', 'DraftArtifactId')) ||
            Boolean(spaceItemLink) ||
            (context.LinkedEntityName?.trim().toLowerCase() === COLLABORATION_SPACE_ITEMS_ENTITY_NAME.toLowerCase()) ||
            Boolean(readPayloadString(payload, 'promotionSummary', 'PromotionSummary'));

        const promotionSummary =
            readPayloadString(payload, 'promotionSummary', 'PromotionSummary') ??
            context.NotificationMessage ??
            (isDraftPromotion
                ? `Promote ${draftTitle ? `"${draftTitle}"` : 'Team draft'} to Shared band in ${spaceName}.`
                : `Space approval requested in ${spaceName}.`);

        const badges: SpaceApprovalSummaryBadge[] = [
            isTeamBand
                ? {
                      Label: 'Team Band · Private',
                      Tone: 'warning',
                      IconClass: 'fa-solid fa-lock',
                  }
                : {
                      Label: 'Shared Band',
                      Tone: 'info',
                      IconClass: 'fa-solid fa-users',
                  },
        ];
        if (isDraftPromotion) {
            badges.push({
                Label: 'Draft Promotion',
                Tone: 'info',
                IconClass: 'fa-solid fa-arrow-up-right-from-square',
            });
        }

        const metrics: SpaceApprovalSummaryMetric[] = [
            {
                Label: 'Space',
                Value: spaceName,
                Tone: 'info',
                IconClass: 'fa-solid fa-people-group',
            },
            {
                Label: 'Privacy Band',
                Value: isTeamBand ? 'Team (Private)' : 'Shared',
                Tone: isTeamBand ? 'warning' : 'info',
                IconClass: isTeamBand ? 'fa-solid fa-shield-halved' : 'fa-solid fa-users',
            },
        ];
        if (draftTitle) {
            metrics.push({
                Label: isDraftPromotion ? 'Draft' : 'Item',
                Value: draftTitle,
                Tone: 'neutral',
                IconClass: 'fa-solid fa-file-lines',
            });
        }

        const metadataRows: SpaceApprovalMetadataRow[] = [
            { Label: 'Space', Value: spaceName },
            { Label: 'Privacy Band', Value: isTeamBand ? 'Team (Private until approved)' : 'Shared' },
        ];
        if (draftTitle) {
            metadataRows.push({
                Label: isDraftPromotion ? 'Draft Promotion' : 'Target Item',
                Value: draftTitle,
            });
        }
        if (context.RequestedByName) {
            metadataRows.push({ Label: 'Requested By', Value: context.RequestedByName });
        }
        if (context.Priority) {
            metadataRows.push({ Label: 'Priority', Value: context.Priority });
        }

        const primaryNavigateIntent: SpaceApprovalNavigationIntent | null = spaceId
            ? {
                  Kind: 'record',
                  EntityName: COLLABORATION_SPACES_ENTITY_NAME,
                  RecordID: spaceId,
                  AppName: 'Collaboration',
              }
            : context.LinkedEntityName && context.LinkedRecordID
              ? {
                    Kind: 'record',
                    EntityName: context.LinkedEntityName,
                    RecordID: stripRecordKeyPrefix(context.LinkedRecordID) ?? context.LinkedRecordID,
                    AppName: 'Collaboration',
                }
              : context.TaskID
                ? {
                      Kind: 'record',
                      EntityName: 'MJ_BizApps_Tasks: Tasks',
                      RecordID: context.TaskID,
                  }
                : null;

        return {
            CategoryLabel: isDraftPromotion ? 'Space Draft Approval' : 'Space Approval',
            Subtitle: `${spaceName} · ${isTeamBand ? 'Team Band' : 'Shared Band'}`,
            Description: promotionSummary,
            IconClass: 'fa-solid fa-stamp',
            Badges: badges,
            Metrics: metrics,
            MetadataRows: metadataRows,
            PrimaryActionLabel: spaceName ? `Open ${spaceName}` : 'Open Space',
            PrimaryNavigateIntent: primaryNavigateIntent,
            ApproveActionLabel: isDraftPromotion ? 'Approve & Promote' : 'Approve',
            RejectActionLabel: isDraftPromotion && isTeamBand ? 'Keep in Team' : 'Reject',
        };
    }
}
StampClassName(CollaborationSpaceApprovalDetailPlugin, 'CollaborationSpaceApprovalDetailPlugin');

/**
 * Registers {@link CollaborationSpaceApprovalDetailPlugin} in `MJGlobal.Instance.ClassFactory`
 * under `'MJ_BizApps_Collaboration: Spaces'` and `'MJ_BizApps_Collaboration: Space Items'`.
 * Safe to invoke repeatedly (idempotent).
 */
export function RegisterCollaborationSpaceApprovalDetailPlugin(): void {
    const factory = MJGlobal.Instance.ClassFactory;
    for (const key of [COLLABORATION_SPACES_ENTITY_NAME, COLLABORATION_SPACE_ITEMS_ENTITY_NAME]) {
        const existing = factory.GetRegistration(BaseTaskApprovalDetailPluginAnchor, key);
        if (existing?.SubClass === CollaborationSpaceApprovalDetailPlugin) {
            continue;
        }
        factory.Register(
            BaseTaskApprovalDetailPluginAnchor,
            CollaborationSpaceApprovalDetailPlugin,
            key,
        );
    }
}

RegisterCollaborationSpaceApprovalDetailPlugin();
