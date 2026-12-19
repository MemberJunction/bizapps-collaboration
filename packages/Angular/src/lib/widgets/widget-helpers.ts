import type { IMetadataProvider } from '@memberjunction/core';
import type { JsonObject, JsonValue, WidgetHostProps } from '@memberjunction/interactive-component-types';
import type { PanelConfig } from '@memberjunction/ng-dashboard-viewer';
import type {
    ApprovalAudienceBand,
} from '@mj-biz-apps/collaboration-core';
import type {
    GovernedApprovalCardModel,
    GovernedApprovalRiskClass,
} from '@mj-biz-apps/collaboration-ng-widgets';

/** Canonical `MJ: Applications.ID` for BizApps Collaboration (`metadata/applications/.applications.json`). */
export const COLLABORATION_APP_ID = '94F5906B-38AB-4A9F-BFCA-3D395BBBC198';
/** Canonical `MJ: Applications.Name` for BizApps Collaboration. */
export const COLLABORATION_APP_NAME = 'Collaboration';
/** Canonical icon for BizApps Collaboration widgets. */
export const COLLABORATION_APP_ICON = 'fa-solid fa-people-group';
/** Canonical accent color for BizApps Collaboration widgets (from `metadata/applications/.applications.json`). */
export const COLLABORATION_APP_COLOR = '#264FAF'; // hex-ok: matches MJ: Applications.Color in metadata/applications/.applications.json

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_RISK_CLASSES = new Set<GovernedApprovalRiskClass>([
    'Read',
    'LowWrite',
    'ElevatedWrite',
    'Destructive',
]);

const VALID_AUDIENCE_BANDS = new Set<ApprovalAudienceBand>([
    'Team',
    'Shared',
    'Tiered',
]);

/** Validates that a candidate identifier is a canonical UUID before interpolating into `ExtraFilter`. */
export function isValidUuid(value: string | null | undefined): value is string {
    return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}

/** Strips an optional `ID|` composite-key prefix from a polymorphic `RecordID` / `TargetRecordID`. */
export function parseTargetRecordId(raw: string | null | undefined): string | null {
    if (typeof raw !== 'string') {
        return null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }
    const stripped = trimmed.startsWith('ID|') ? trimmed.slice(3).trim() : trimmed;
    return stripped || null;
}

/** Resolves an entity name from its `EntityID` using metadata only (no hardcoded GUID maps). */
export function resolveEntityNameById(
    provider: IMetadataProvider | null | undefined,
    entityId: string | null | undefined,
): string | null {
    if (!provider || !isValidUuid(entityId)) {
        return null;
    }
    const targetLower = entityId.trim().toLowerCase();
    const entities = provider.Entities;
    if (!Array.isArray(entities)) {
        return null;
    }
    const match = entities.find((e) => typeof e.ID === 'string' && e.ID.toLowerCase() === targetLower);
    return match?.Name ?? null;
}

/** Reads the viewer's `ID` from `provider.CurrentUser` when it is a valid UUID. */
export function getSafeCurrentUserId(provider: IMetadataProvider | null | undefined): string | null {
    const rawId = provider?.CurrentUser?.ID;
    return isValidUuid(rawId) ? rawId.trim() : null;
}

/** Reads a positive integer setting from `WidgetHostProps.userSettings` or `Panel.config.props`. */
export function resolvePositiveIntSetting(
    hostProps: WidgetHostProps | null | undefined,
    panelConfig: PanelConfig | null | undefined,
    key: string,
    fallback: number,
    maxAllowed: number,
): number {
    const userVal = readSettingValue(hostProps?.userSettings, key);
    const parsedUser = asBoundedPositiveInt(userVal, maxAllowed);
    if (parsedUser !== null) {
        return parsedUser;
    }
    const panelVal = readPanelProp(panelConfig, key);
    const parsedPanel = asBoundedPositiveInt(panelVal, maxAllowed);
    if (parsedPanel !== null) {
        return parsedPanel;
    }
    return fallback;
}

/** Reads a boolean setting from `WidgetHostProps.userSettings` or `Panel.config.props`. */
export function resolveBooleanSetting(
    hostProps: WidgetHostProps | null | undefined,
    panelConfig: PanelConfig | null | undefined,
    key: string,
    fallback: boolean,
): boolean {
    const userVal = readSettingValue(hostProps?.userSettings, key);
    if (typeof userVal === 'boolean') {
        return userVal;
    }
    const panelVal = readPanelProp(panelConfig, key);
    if (typeof panelVal === 'boolean') {
        return panelVal;
    }
    return fallback;
}

/** Reads an enum-constrained string setting from `WidgetHostProps.userSettings` or `Panel.config.props`. */
export function resolveEnumSetting<T extends string>(
    hostProps: WidgetHostProps | null | undefined,
    panelConfig: PanelConfig | null | undefined,
    key: string,
    allowed: readonly T[],
    fallback: T,
): T {
    const allowedSet = new Set<string>(allowed);
    const userVal = readSettingValue(hostProps?.userSettings, key);
    if (typeof userVal === 'string' && allowedSet.has(userVal)) {
        return userVal as T;
    }
    const panelVal = readPanelProp(panelConfig, key);
    if (typeof panelVal === 'string' && allowedSet.has(panelVal)) {
        return panelVal as T;
    }
    return fallback;
}

function readPanelProp(
    panelConfig: PanelConfig | null | undefined,
    key: string,
): unknown {
    const panelProps = panelConfig?.['props'];
    if (!panelProps || typeof panelProps !== 'object' || Array.isArray(panelProps)) {
        return undefined;
    }
    return (panelProps as Record<string, unknown>)[key];
}

function readSettingValue(
    settings: JsonObject | undefined,
    key: string,
): JsonValue | undefined {
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        return undefined;
    }
    return settings[key];
}

function asBoundedPositiveInt(value: unknown, maxAllowed: number): number | null {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        return null;
    }
    return Math.min(value, maxAllowed);
}

/** Formats a timestamp as a concise human-readable relative label (`Today`, `2d ago`, `Mar 4`). */
export function formatConciseTimestamp(raw: Date | string | null | undefined): string {
    if (!raw) {
        return '';
    }
    const date = raw instanceof Date ? raw : new Date(raw);
    if (!Number.isFinite(date.getTime())) {
        return '';
    }
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60_000);
    if (diffMs >= 0 && diffMins < 1) {
        return 'Just now';
    }
    if (diffMs >= 0 && diffMins < 60) {
        return `${diffMins}m ago`;
    }
    const diffHours = Math.floor(diffMins / 60);
    if (diffMs >= 0 && diffHours < 24) {
        return `${diffHours}h ago`;
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffMs >= 0 && diffDays < 7) {
        return `${diffDays}d ago`;
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Maps a `SpaceNoticeEvent.EventKind` value to a Font Awesome icon class. */
export function eventKindIcon(kind: string | null | undefined): string {
    switch (kind) {
        case 'Approval':
            return 'fa-solid fa-file-signature';
        case 'Mention':
            return 'fa-solid fa-at';
        case 'Reply':
            return 'fa-solid fa-reply';
        case 'Share':
            return 'fa-solid fa-share-nodes';
        case 'Task':
            return 'fa-solid fa-list-check';
        case 'StatusChanged':
            return 'fa-solid fa-arrows-rotate';
        case 'Announcement':
            return 'fa-solid fa-bullhorn';
        default:
            return 'fa-solid fa-bell';
    }
}

/** Maps a `SpaceNoticeEvent.EventKind` value to a `CollabNeedsYouCardComponent` visual variant. */
export function eventKindNeedsVariant(kind: string | null | undefined): 'blue' | 'warn' | 'red' {
    switch (kind) {
        case 'Approval':
            return 'red';
        case 'Mention':
            return 'warn';
        default:
            return 'blue';
    }
}

/** Maps a `Spaces.PriorityLevel` value to a `mj-badge` / status tone. */
export function priorityLevelTone(
    level: string | null | undefined,
): 'error' | 'warning' | 'info' | 'neutral' {
    switch (level) {
        case 'Critical':
            return 'error';
        case 'High':
            return 'warning';
        case 'Normal':
            return 'info';
        default:
            return 'neutral';
    }
}

/** Parses optional governed approval metadata from `SpaceNoticeEvent.MetadataJSON`. */
export function parseGovernedApprovalPayload(
    rawJson: string | null | undefined,
    fallbackId: string,
    fallbackTitle: string,
    fallbackBand: 'Team' | 'Shared',
    fallbackActor?: string | null,
): GovernedApprovalCardModel | null {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
        return null;
    }
    let parsed: JsonValue;
    try {
        parsed = JSON.parse(rawJson) as JsonValue;
    } catch {
        return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
    }
    const obj = parsed as JsonObject;
    const flowName = readNonEmptyString(obj, 'flowName');
    const targetSystemName = readNonEmptyString(obj, 'targetSystemName');
    const beforeStateSummary = readNonEmptyString(obj, 'beforeStateSummary');
    const intendedDiffSummary = readNonEmptyString(obj, 'intendedDiffSummary');
    const riskRaw = readNonEmptyString(obj, 'riskClass');
    if (!flowName || !targetSystemName || !beforeStateSummary || !intendedDiffSummary || !riskRaw) {
        return null;
    }
    const riskClass: GovernedApprovalRiskClass = VALID_RISK_CLASSES.has(riskRaw as GovernedApprovalRiskClass)
        ? (riskRaw as GovernedApprovalRiskClass)
        : 'ElevatedWrite';
    const bandRaw = readNonEmptyString(obj, 'audienceBand');
    const audienceBand: ApprovalAudienceBand = bandRaw && VALID_AUDIENCE_BANDS.has(bandRaw as ApprovalAudienceBand)
        ? (bandRaw as ApprovalAudienceBand)
        : fallbackBand;
    const blastRadiusCount = typeof obj['blastRadiusCount'] === 'number' && Number.isFinite(obj['blastRadiusCount'])
        ? obj['blastRadiusCount']
        : 0;
    const maxBlastRadiusCount = typeof obj['maxBlastRadiusCount'] === 'number' && Number.isFinite(obj['maxBlastRadiusCount'])
        ? obj['maxBlastRadiusCount']
        : null;
    const monthlySpendDeltaUsd = typeof obj['monthlySpendDeltaUsd'] === 'number' && Number.isFinite(obj['monthlySpendDeltaUsd'])
        ? obj['monthlySpendDeltaUsd']
        : null;

    return {
        taskId: readNonEmptyString(obj, 'taskId') ?? fallbackId,
        title: readNonEmptyString(obj, 'title') ?? fallbackTitle,
        flowName,
        targetSystemName,
        riskClass,
        audienceBand,
        blastRadiusCount,
        maxBlastRadiusCount,
        monthlySpendDeltaUsd,
        beforeStateSummary,
        intendedDiffSummary,
        rollbackRecipe: readNonEmptyString(obj, 'rollbackRecipe'),
        requestedByName: readNonEmptyString(obj, 'requestedByName') ?? fallbackActor ?? null,
    };
}

function readNonEmptyString(obj: JsonObject, key: string): string | null {
    const val = obj[key];
    if (typeof val !== 'string') {
        return null;
    }
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
}

/** Shared CSS rules for compiled Collaboration dashboard widgets using MJ semantic tokens only. */
export const COLLAB_WIDGET_BASE_CSS = `
  :host {
    display: block;
    height: 100%;
    color: var(--mj-text-primary);
    font-family: var(--mj-font-family, Inter, sans-serif);
  }
  .cw-shell {
    display: flex;
    flex-direction: column;
    gap: 12px;
    height: 100%;
    padding: 14px 16px;
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: 10px;
    box-sizing: border-box;
    overflow: hidden;
  }
  .cw-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .cw-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .cw-title-icon {
    color: var(--mj-brand-primary);
    font-size: 14px;
    flex: none;
  }
  .cw-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cw-kpis {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .cw-kpi {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    border-radius: 8px;
    background: var(--mj-bg-surface-card);
    border: 1px solid var(--mj-border-subtle);
  }
  .cw-kpi-value {
    font-size: 18px;
    font-weight: 700;
    color: var(--mj-text-primary);
    line-height: 1.2;
  }
  .cw-kpi-label {
    font-size: 11px;
    color: var(--mj-text-secondary);
  }
  .cw-body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    flex: 1;
    overflow-y: auto;
  }
  .cw-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 20px 12px;
    font-size: 13px;
    color: var(--mj-text-secondary);
    text-align: center;
  }
  .cw-error {
    color: var(--mj-status-error-text);
  }
  .cw-row-btn {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 9px 10px;
    border: 1px solid var(--mj-border-subtle);
    border-radius: 8px;
    background: var(--mj-bg-surface-card);
    color: var(--mj-text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;
    box-sizing: border-box;
  }
  .cw-row-btn:hover {
    background: var(--mj-bg-surface-hover);
  }
  .cw-row-btn:focus-visible {
    outline: 2px solid var(--mj-brand-primary);
    outline-offset: -2px;
  }
  .cw-row-icon {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    display: grid;
    place-items: center;
    flex: none;
    font-size: 12px;
    color: var(--mj-brand-primary);
    background: color-mix(in srgb, var(--mj-brand-primary) 12%, var(--mj-bg-surface));
  }
  .cw-row-main {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
    gap: 2px;
  }
  .cw-row-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cw-row-sub {
    font-size: 12px;
    color: var(--mj-text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cw-meta-end {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: none;
    font-size: 11px;
    color: var(--mj-text-muted);
    white-space: nowrap;
  }
  .cw-badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    border: 1px solid var(--mj-border-subtle);
    color: var(--mj-text-secondary);
    background: var(--mj-bg-surface);
  }
  .cw-badge.error {
    color: var(--mj-status-error-text);
    background: var(--mj-status-error-bg);
    border-color: var(--mj-status-error-bg);
  }
  .cw-badge.warning {
    color: var(--mj-status-warning-text);
    background: var(--mj-status-warning-bg);
    border-color: var(--mj-status-warning-bg);
  }
  .cw-badge.success {
    color: var(--mj-status-success-text);
    background: var(--mj-status-success-bg);
    border-color: var(--mj-status-success-bg);
  }
  .cw-badge.info {
    color: var(--mj-brand-primary);
    background: color-mix(in srgb, var(--mj-brand-primary) 12%, var(--mj-bg-surface));
    border-color: transparent;
  }
  .cw-progress-track {
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background: var(--mj-bg-surface-hover);
    overflow: hidden;
  }
  .cw-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--mj-brand-primary);
  }
  .cw-progress-fill.success {
    background: var(--mj-status-success);
  }
  .cw-progress-fill.warning {
    background: var(--mj-status-warning);
  }
  .cw-progress-fill.error {
    background: var(--mj-status-error);
  }
  .cw-foot {
    font-size: 11px;
    color: var(--mj-text-muted);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .cw-filter-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
`;
