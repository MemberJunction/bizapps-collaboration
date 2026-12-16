/**
 * MJ Docs (`MJ: Artifacts`) Version Control & AI Share Check Redaction
 * `BaseRemotableOperation` RPCs:
 * - `Collaboration.ScanSpaceItemForShareCheck`
 * - `Collaboration.ApplyShareCheckAndPromote`
 * - `Collaboration.UnshareSpaceItem`
 * - `Collaboration.SetActiveArtifactVersionForAI`
 * - `Collaboration.RollbackSpaceDocVersion`
 * - `Collaboration.CreateSpaceDoc`
 * - `Collaboration.UpdateSpaceDoc`
 */

import {
    BaseRemotableOperation,
    type IMetadataProvider,
    type IRemoteOperationProvider,
    LogError,
    type RemoteOpServerContext,
    RemoteOperationError,
    RunView,
    ServerOperationScopeManager,
    type TransactionGroupBase,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { ArtifactPermissionEngine, type MJArtifactEntity, type MJArtifactVersionEntity } from '@memberjunction/core-entities';
import { BaseSingleton, MJGlobal, NormalizeUUID, RegisterClass, UUIDMap, UUIDsEqual, UUIDSet } from '@memberjunction/global';
import {
    applyShareCheckRedactions,
    type Band,
    effectiveStatusReach,
    MARKDOWN_DOCUMENT_ARTIFACT_TYPE_NAME,
    type MemberSnapshot,
    membershipReaches,
    NOTE_ARTIFACT_DOCUMENT_CONTENT_MODE,
    normalizeNoticeUuid,
    type RoleFlags,
    sameOrganization,
    scanTextForShareCheckFindings,
    type ShareCheckFinding,
    type ShareCheckRecipientSummary,
    type ShareCheckRedactionInstruction,
    type ShareCheckScanResult,
    spaceIsReadOnly,
    type SpaceNode,
} from '@mj-biz-apps/collaboration-core';
import type {
    mjBizAppsCollaborationSpaceItemEntity,
    mjBizAppsCollaborationSpaceNoticeEventEntity,
} from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngineBase } from './CollaborationEngineBase.js';
import {
    buildBatchedInFilter,
    buildStringEqualsFilter,
    buildUuidEqualsFilter,
    chunkDistinctIds,
    detectAuditSqlDialect,
    extractRecordUuid,
    quoteAuditIdentifier,
    readEverySimpleRow,
    type SqlDialect,
} from './security-audit-types.js';
import { SPACE_NOTICE_EVENT_ENTITY } from './space-notices.js';

const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_ITEMS_ENTITY = 'MJ_BizApps_Collaboration: Space Items';
const SPACE_MEMBERS_ENTITY = 'MJ_BizApps_Collaboration: Space Members';
const SPACE_ROLE_TYPES_ENTITY = 'MJ_BizApps_Collaboration: Space Role Types';
const SPACE_TYPE_STATUS_ENTITY = 'MJ_BizApps_Collaboration: Space Type Status';
const ARTIFACTS_ENTITY = 'MJ: Artifacts';
const ARTIFACT_VERSIONS_ENTITY = 'MJ: Artifact Versions';
const ARTIFACT_TYPES_ENTITY = 'MJ: Artifact Types';
const COLLECTION_ARTIFACTS_ENTITY = 'MJ: Collection Artifacts';
const CONVERSATION_DETAIL_ARTIFACTS_ENTITY = 'MJ: Conversation Detail Artifacts';
const RECORD_ARTIFACTS_ENTITY = 'MJ: Record Artifacts';

/** Bounded ancestor traversal cap preventing cycles in malformed space hierarchies. */
const MAX_SPACE_ANCESTOR_DEPTH = 32;

export const SCAN_SHARE_CHECK_OPERATION_KEY = 'Collaboration.ScanSpaceItemForShareCheck';
export const APPLY_SHARE_CHECK_OPERATION_KEY = 'Collaboration.ApplyShareCheckAndPromote';
export const UNSHARE_SPACE_ITEM_OPERATION_KEY = 'Collaboration.UnshareSpaceItem';
export const SET_ACTIVE_AI_VERSION_OPERATION_KEY = 'Collaboration.SetActiveArtifactVersionForAI';
export const ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY = 'Collaboration.RollbackSpaceDocVersion';
export const CREATE_SPACE_DOC_OPERATION_KEY = 'Collaboration.CreateSpaceDoc';
export const UPDATE_SPACE_DOC_OPERATION_KEY = 'Collaboration.UpdateSpaceDoc';
export const DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY = 'Collaboration.DiscardSpaceDocDraft';

export interface ShareCheckAiEnhancerRequest {
    SpaceID: string;
    SpaceItemID: string;
    ArtifactID: string;
    VersionNumber: number;
    Content: string;
    HeuristicFindings: readonly ShareCheckFinding[];
    User: UserInfo;
    Provider: IMetadataProvider;
}

export interface ShareCheckAiEnhancer {
    readonly Name: string;
    EnhanceFindings(request: ShareCheckAiEnhancerRequest): Promise<ShareCheckFinding[]>;
}

/**
 * Optional server-side AI enhancement hook registry (`BaseSingleton`) for Share Check scans.
 */
export class CollaborationShareCheckEnhancerRegistry extends BaseSingleton<CollaborationShareCheckEnhancerRegistry> {
    private enhancer: ShareCheckAiEnhancer | null = null;

    protected constructor() {
        super();
    }

    public static get Instance(): CollaborationShareCheckEnhancerRegistry {
        return super.getInstance<CollaborationShareCheckEnhancerRegistry>();
    }

    public RegisterEnhancer(enhancer: ShareCheckAiEnhancer | null): void {
        this.enhancer = enhancer;
    }

    public GetEnhancer(): ShareCheckAiEnhancer | null {
        return this.enhancer;
    }

    public ResetEnhancer(): void {
        this.enhancer = null;
    }
}

export function RegisterCollaborationShareCheckEnhancer(enhancer: ShareCheckAiEnhancer | null): void {
    CollaborationShareCheckEnhancerRegistry.Instance.RegisterEnhancer(enhancer);
}

export function GetCollaborationShareCheckEnhancer(): ShareCheckAiEnhancer | null {
    return CollaborationShareCheckEnhancerRegistry.Instance.GetEnhancer();
}

export function ResetCollaborationShareCheckEnhancer(): void {
    CollaborationShareCheckEnhancerRegistry.Instance.ResetEnhancer();
}

export interface ScanSpaceItemForShareCheckInput {
    SpaceItemID: string;
    SpaceID?: string | null;
}

export interface ApplyShareCheckAndPromoteInput {
    SpaceItemID: string;
    Findings: ReadonlyArray<ShareCheckRedactionInstruction>;
    ChangeNote?: string | null;
}

export interface ApplyShareCheckAndPromoteResult {
    Success: boolean;
    SpaceItemID: string;
    SpaceID: string;
    ArtifactID: string;
    VersionID: string;
    VersionNumber: number;
    Band: 'Shared';
    RedactionsApplied: number;
    CreatedNewVersion: boolean;
    AuditNoticeID: string | null;
}

export interface UnshareSpaceItemInput {
    SpaceItemID: string;
    Reason?: string | null;
}

export interface UnshareSpaceItemResult {
    Success: boolean;
    SpaceItemID: string;
    SpaceID: string;
    Band: 'Team';
    AuditNoticeID: string | null;
}

export interface SetActiveArtifactVersionForAIInput {
    SpaceItemID: string;
    ArtifactVersionID: string;
}

export interface SetActiveArtifactVersionForAIResult {
    Success: boolean;
    SpaceItemID: string;
    ArtifactID: string;
    ActiveVersionID: string;
    VersionNumber: number;
}

export interface RollbackSpaceDocVersionInput {
    SpaceItemID: string;
    TargetVersionID: string;
}

export interface RollbackSpaceDocVersionResult {
    Success: boolean;
    SpaceItemID: string;
    ArtifactID: string;
    NewVersionID: string;
    NewVersionNumber: number;
    RolledBackFromVersionNumber: number;
    ChangeNote: string;
}

export interface CreateSpaceDocInput {
    SpaceID: string;
    Title: string;
    Content?: string;
    Folder?: string | null;
    Band?: Band;
    Description?: string | null;
}

export interface CreateSpaceDocResult {
    Success: boolean;
    SpaceItemID: string;
    SpaceID: string;
    ArtifactID: string;
    VersionID: string;
    VersionNumber: number;
    Title: string;
    Band: Band;
    Folder: string | null;
}

export interface UpdateSpaceDocInput {
    SpaceID: string;
    SpaceItemID: string;
    Content: string;
    Title?: string;
    ChangeNote?: string | null;
}

export interface UpdateSpaceDocResult {
    Success: boolean;
    SpaceItemID: string;
    ArtifactID: string;
    ArtifactVersionID: string;
    VersionNumber: number;
    Title: string;
}

export interface DiscardSpaceDocDraftInput {
    SpaceID: string;
    SpaceItemID: string;
}

export interface DiscardSpaceDocDraftResult {
    Success: boolean;
    SpaceItemID: string;
    ArtifactID: string;
}

interface SimpleSpaceRow {
    ID: string;
    ParentID: string | null;
    OrganizationID?: string | null;
    OwnerID: string;
    InheritsMembership: boolean;
    StatusID?: string | null;
    ClosedAt?: string | Date | null;
}

interface SimpleSpaceMemberRow {
    ID: string;
    SpaceID: string;
    UserID: string;
    SpaceRoleTypeID: string;
    Band: string;
    Status: string;
}

interface SimpleSpaceRoleTypeRow {
    ID: string;
    Level?: number;
    MaxGrantableLevel?: number;
    CanInvite?: boolean;
    CanSeeTeamBand: boolean;
    CanPromoteBand: boolean;
    IsOwnerRole: boolean;
    CanContribute: boolean;
    IsActive: boolean;
}

interface SimpleSpaceTypeStatusRow {
    ID: string;
    Code?: string | null;
    Visible: boolean;
    ReadOnly: boolean;
    AgentRetrieval?: boolean;
}

interface SimpleSpaceItemRow {
    ID: string;
    SpaceID: string;
    EntityID: string;
    RecordID: string;
    Band: Band;
    Folder: string | null;
    ArtifactVersionID: string | null;
    PromotedAt?: string | Date | null;
}

interface SimpleArtifactRow {
    ID: string;
    Name: string | null;
    TypeID: string;
    Description?: string | null;
    Visibility?: string | null;
    UserID?: string | null;
    DelegateEntityID?: string | null;
    DelegateRecordID?: string | null;
}

export type FiledArtifactAccessAction = 'Read' | 'Edit' | 'Share';

/**
 * Verifies that `actingUser` holds the required permission (`'Read'`, `'Edit'`, or `'Share'`) on the
 * underlying `MJ: Artifacts` record referenced by `item` before a server RPC reads or mutates
 * `MJ: Artifacts` / `MJ: Artifact Versions` as `privilegedUser`.
 *
 * Allowed strictly when:
 * 1. The artifact is delegated to this exact `SpaceItem` (`DelegateEntityID = Space Items` and
 *    `DelegateRecordID = item.ID`), in which case the caller's already-verified space checks govern access; OR
 * 2. The artifact is undelegated (`!DelegateEntityID && !DelegateRecordID`) AND authored by `actingUser`
 *    (`UUIDsEqual(UserID, actingUser.ID)`); OR
 * 3. `ArtifactPermissionEngine.Instance.ResolvePermissions(provider, artifactId, actingUser)`
 *    explicitly grants the required permission (`CanRead`, `CanEdit`, or `CanShare`).
 *
 * Fails closed on any permission-resolution error so a space member cannot read, fork, promote,
 * rename, or overwrite another user's private undelegated artifact via `privilegedUser`.
 */
async function assertCallerHasFiledArtifactAccess(
    provider: IMetadataProvider,
    rv: RunView,
    actingUser: UserInfo,
    privilegedUser: UserInfo,
    item: SimpleSpaceItemRow,
    artifactId: string,
    dialect: SqlDialect,
    requiredAction: FiledArtifactAccessAction,
): Promise<SimpleArtifactRow> {
    const artifactRes = await rv.RunView<SimpleArtifactRow>(
        {
            EntityName: ARTIFACTS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', artifactId, dialect),
            Fields: ['ID', 'Name', 'TypeID', 'Description', 'Visibility', 'UserID', 'DelegateEntityID', 'DelegateRecordID'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!artifactRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load artifact ${artifactId}: ${artifactRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const artifactRow = artifactRes.Results?.[0];
    if (!artifactRow) {
        throw new RemoteOperationError('NOT_FOUND', `Artifact ${artifactId} was not found.`);
    }

    const itemsEntity = provider.EntityByName(SPACE_ITEMS_ENTITY);
    const isDelegatedToThisItem = Boolean(
        itemsEntity &&
        artifactRow.DelegateEntityID &&
        artifactRow.DelegateRecordID &&
        UUIDsEqual(artifactRow.DelegateEntityID, itemsEntity.ID) &&
        UUIDsEqual(artifactRow.DelegateRecordID, item.ID),
    );
    if (isDelegatedToThisItem) {
        return artifactRow;
    }

    const isUndelegatedAuthor = Boolean(
        !artifactRow.DelegateEntityID &&
        !artifactRow.DelegateRecordID &&
        artifactRow.UserID &&
        UUIDsEqual(artifactRow.UserID, actingUser.ID),
    );
    if (isUndelegatedAuthor) {
        return artifactRow;
    }

    let hasPermission = false;
    try {
        const resolved = await ArtifactPermissionEngine.Instance.ResolvePermissions(provider, artifactId, actingUser);
        if (requiredAction === 'Read') {
            hasPermission = resolved?.CanRead === true;
        } else if (requiredAction === 'Edit') {
            hasPermission = resolved?.CanEdit === true;
        } else if (requiredAction === 'Share') {
            hasPermission = resolved?.CanShare === true;
        }
    } catch (err) {
        LogError(
            `assertCallerHasFiledArtifactAccess: ArtifactPermissionEngine.ResolvePermissions failed for artifact ${artifactId}: ${err instanceof Error ? err.message : String(err)}`,
        );
        hasPermission = false;
    }

    if (!hasPermission) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            `Caller does not have ${requiredAction.toLowerCase()} permission on this artifact; only artifacts delegated to this Space Item or permitted for the caller may be accessed.`,
        );
    }
    return artifactRow;
}

interface SimpleArtifactVersionRow {
    ID: string;
    ArtifactID: string;
    VersionNumber: number;
    Name: string | null;
    ContentMode: string | null;
    Content: string | null;
    UserID: string;
    __mj_CreatedAt?: string | Date | null;
}

export interface ResolvedSpaceAccess {
    spaceExists: boolean;
    hasReach: boolean;
    canSeeTeamBand: boolean;
    canPromoteBand: boolean;
    canContribute: boolean;
    isOwner: boolean;
    isAdmin: boolean;
    isReadOnlyStatus: boolean;
    chainSpaceIds: string[];
    spaceNodes: SpaceNode[];
    targetSpaceId: string;
}

type ResolvedSpaceDocPermissions = ResolvedSpaceAccess;

function isRemoteOperationCapableProvider(
    provider: IMetadataProvider | undefined,
): provider is IMetadataProvider & IRemoteOperationProvider {
    return Boolean(provider && 'RouteOperation' in provider && typeof provider.RouteOperation === 'function');
}

function validateAuthenticatedCaller(
    user: UserInfo | undefined,
): { ok: true; userId: string } | { ok: false; reason: string } {
    if (!user) {
        return { ok: false, reason: 'Authentication required: no acting user context.' };
    }
    if (user.IsMagicLinkAnonymous === true) {
        return { ok: false, reason: 'Anonymous magic-link sessions cannot perform document or Share Check mutations.' };
    }
    const cleanId = normalizeNoticeUuid(user.ID);
    if (!cleanId) {
        return { ok: false, reason: 'Authenticated user context does not carry a valid user ID.' };
    }
    return { ok: true, userId: cleanId };
}

async function resolvePrivilegedContextUser(
    provider: IMetadataProvider,
    fallbackUser: UserInfo,
): Promise<UserInfo> {
    try {
        const system = await WellKnownUserSource.Instance.GetSystemUser(provider);
        return system ?? fallbackUser;
    } catch {
        return fallbackUser;
    }
}

export interface ResolveSpaceAccessOptions {
    throwIfNotFound?: boolean;
}

function parseTimestampMs(value: string | Date | null | undefined): number | null {
    if (value == null) {
        return null;
    }
    const ms = value instanceof Date ? value.getTime() : Date.parse(String(value));
    return Number.isFinite(ms) ? ms : null;
}

function buildRoleFlags(role: SimpleSpaceRoleTypeRow): RoleFlags {
    return {
        level: Number(role.Level ?? 0),
        maxGrantableLevel: Number(role.MaxGrantableLevel ?? 0),
        canInvite: Boolean(role.CanInvite),
        canPromoteBand: Boolean(role.CanPromoteBand),
        canSeeTeamBand: Boolean(role.CanSeeTeamBand),
        isOwnerRole: Boolean(role.IsOwnerRole),
        canContribute: Boolean(role.CanContribute),
    };
}

function buildSpaceNodesFromChain(
    spacesInChain: readonly SimpleSpaceRow[],
    statusMap: UUIDMap<SimpleSpaceTypeStatusRow>,
): SpaceNode[] {
    return spacesInChain.map((s) => {
        const sid = normalizeNoticeUuid(s.StatusID);
        let status: SpaceNode['status'];
        if (sid) {
            const statusRow = statusMap.Get(sid);
            status = statusRow
                ? {
                      Visible: statusRow.Visible !== false,
                      ReadOnly: statusRow.ReadOnly === true || Boolean(s.ClosedAt),
                      AgentRetrieval: statusRow.AgentRetrieval !== false,
                  }
                : { Visible: false, ReadOnly: true, AgentRetrieval: false };
        }
        return {
            id: s.ID,
            parentId: normalizeNoticeUuid(s.ParentID),
            organizationId: normalizeNoticeUuid(s.OrganizationID),
            inheritsMembership: Boolean(s.InheritsMembership),
            ownerId: s.OwnerID,
            agentRetrieval: 'Included',
            closedAt: s.ClosedAt ?? null,
            status,
        };
    });
}

function appendOwnerSnapshotsIfAbsent(
    snapshots: MemberSnapshot[],
    spacesInChain: readonly SimpleSpaceRow[],
    userIdsToCheck: readonly string[],
): void {
    const ownerRoleFlags: RoleFlags = {
        level: 100,
        maxGrantableLevel: 100,
        canInvite: true,
        canPromoteBand: true,
        canSeeTeamBand: true,
        isOwnerRole: true,
        canContribute: true,
    };
    for (const userId of userIdsToCheck) {
        for (const space of spacesInChain) {
            if (!space.OwnerID || !UUIDsEqual(space.OwnerID, userId)) {
                continue;
            }
            const hasDirectSeatOnSpace = snapshots.some(
                (m) => UUIDsEqual(m.userId, userId) && UUIDsEqual(m.spaceId, space.ID),
            );
            if (!hasDirectSeatOnSpace) {
                snapshots.push({
                    spaceId: space.ID,
                    userId,
                    status: 'Active',
                    band: 'Team',
                    role: ownerRoleFlags,
                });
            }
        }
    }
}

function computeIsReadOnlyOnWalkedChain(
    spaceNodes: readonly SpaceNode[],
    targetSpaceId: string,
    reachedSpaceId: string | null,
): boolean {
    const byId = new UUIDMap<SpaceNode>();
    for (const node of spaceNodes) {
        byId.Set(node.id, node);
    }
    let current = byId.Get(targetSpaceId);
    const seen = new UUIDSet();
    while (current && !seen.Has(current.id)) {
        seen.Add(current.id);
        if (spaceIsReadOnly(current)) {
            return true;
        }
        if (reachedSpaceId && UUIDsEqual(current.id, reachedSpaceId)) {
            break;
        }
        if (!current.inheritsMembership || !current.parentId) {
            break;
        }
        const parent = byId.Get(current.parentId);
        if (!parent || !sameOrganization(current.organizationId, parent.organizationId)) {
            break;
        }
        current = parent;
    }
    return false;
}

export async function resolveCollaborationSpaceAccess(
    provider: IMetadataProvider,
    privilegedUser: UserInfo,
    actingUser: UserInfo,
    spaceId: string,
    dialect: SqlDialect,
    options?: ResolveSpaceAccessOptions,
): Promise<ResolvedSpaceAccess> {
    const rv = RunView.FromMetadataProvider(provider);
    const hasEverySpaceAccess = CollaborationEngineBase.Instance.UserMayAccessEverySpace(actingUser, provider);
    const throwIfNotFound = options?.throwIfNotFound !== false;

    const spacesInChain: SimpleSpaceRow[] = [];
    const seen = new UUIDSet();
    let currentId: string | null = spaceId;

    while (currentId && !seen.Has(currentId) && spacesInChain.length < MAX_SPACE_ANCESTOR_DEPTH) {
        seen.Add(currentId);
        const res = await rv.RunView<SimpleSpaceRow>(
            {
                EntityName: SPACES_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('ID', currentId, dialect),
                Fields: ['ID', 'ParentID', 'OrganizationID', 'OwnerID', 'InheritsMembership', 'StatusID', 'ClosedAt'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            privilegedUser,
        );
        if (!res.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space ${currentId}: ${res.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const row = res.Results?.[0];
        if (!row) {
            break;
        }
        if (spacesInChain.length > 0 && !sameOrganization(spacesInChain[spacesInChain.length - 1].OrganizationID, row.OrganizationID)) {
            break;
        }
        spacesInChain.push(row);
        if (!row.InheritsMembership || !row.ParentID) {
            break;
        }
        currentId = normalizeNoticeUuid(row.ParentID);
    }

    if (spacesInChain.length === 0) {
        if (throwIfNotFound) {
            throw new RemoteOperationError('NOT_FOUND', `Space ${spaceId} was not found.`);
        }
        return {
            spaceExists: false,
            hasReach: false,
            canSeeTeamBand: false,
            canPromoteBand: false,
            canContribute: false,
            isOwner: false,
            isAdmin: hasEverySpaceAccess,
            isReadOnlyStatus: false,
            chainSpaceIds: [],
            spaceNodes: [],
            targetSpaceId: NormalizeUUID(spaceId),
        };
    }

    const targetSpace = spacesInChain[0];
    const targetSpaceId = NormalizeUUID(targetSpace.ID);
    const chainSpaceIds = spacesInChain
        .map((s) => normalizeNoticeUuid(s.ID))
        .filter((id): id is string => id !== null);

    const statusIds: string[] = [];
    const seenStatusIds = new UUIDSet();
    for (const s of spacesInChain) {
        const sid = normalizeNoticeUuid(s.StatusID);
        if (sid && !seenStatusIds.Has(sid)) {
            seenStatusIds.Add(sid);
            statusIds.push(sid);
        }
    }

    const batchQueries: Array<{
        EntityName: string;
        ExtraFilter: string;
        Fields: string[];
        ResultType: 'simple';
        MaxRows: number;
    }> = [
        {
            EntityName: SPACE_MEMBERS_ENTITY,
            ExtraFilter: `${buildBatchedInFilter('SpaceID', chainSpaceIds, dialect)} AND ${buildUuidEqualsFilter('UserID', actingUser.ID, dialect)} AND ${buildStringEqualsFilter('Status', 'Active', dialect)}`,
            Fields: ['ID', 'SpaceID', 'UserID', 'SpaceRoleTypeID', 'Band', 'Status'],
            ResultType: 'simple',
            // row-cap-ok: bounded by caller's seats along space ancestor chain (<= 32 spaces)
            MaxRows: 100,
        },
    ];
    if (statusIds.length > 0) {
        batchQueries.push({
            EntityName: SPACE_TYPE_STATUS_ENTITY,
            ExtraFilter: buildBatchedInFilter('ID', statusIds, dialect),
            Fields: ['ID', 'Code', 'Visible', 'ReadOnly', 'AgentRetrieval'],
            ResultType: 'simple',
            // row-cap-ok: bounded by distinct StatusIDs along space ancestor chain (<= 32 spaces)
            MaxRows: 100,
        });
    }

    const batchRes = await rv.RunViews(batchQueries, privilegedUser);
    const memberRes = batchRes[0];
    if (!memberRes?.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load space memberships: ${memberRes?.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const statusMap = new UUIDMap<SimpleSpaceTypeStatusRow>();
    if (statusIds.length > 0) {
        const statusRes = batchRes[1];
        if (!statusRes?.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space statuses: ${statusRes?.ErrorMessage ?? 'unknown error'}`,
            );
        }
        for (const st of (statusRes.Results as SimpleSpaceTypeStatusRow[] | undefined) ?? []) {
            statusMap.Set(st.ID, st);
        }
    }

    const memberRows = (memberRes.Results as SimpleSpaceMemberRow[] | undefined) ?? [];
    const roleIds = memberRows
        .map((m) => normalizeNoticeUuid(m.SpaceRoleTypeID))
        .filter((id): id is string => id !== null);
    const roleMap = new UUIDMap<SimpleSpaceRoleTypeRow>();

    for (const batch of chunkDistinctIds(roleIds)) {
        const roleRes = await rv.RunView<SimpleSpaceRoleTypeRow>(
            {
                EntityName: SPACE_ROLE_TYPES_ENTITY,
                ExtraFilter: buildBatchedInFilter('ID', batch, dialect),
                Fields: [
                    'ID',
                    'Level',
                    'MaxGrantableLevel',
                    'CanInvite',
                    'CanSeeTeamBand',
                    'CanPromoteBand',
                    'IsOwnerRole',
                    'CanContribute',
                    'IsActive',
                ],
                ResultType: 'simple',
                // row-cap-ok: bounded by chunkDistinctIds batch size (<= 200)
                MaxRows: 200,
            },
            privilegedUser,
        );
        if (!roleRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load space role types: ${roleRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        for (const r of roleRes.Results ?? []) {
            roleMap.Set(r.ID, r);
        }
    }

    const spaceNodes = buildSpaceNodesFromChain(spacesInChain, statusMap);
    const snapshots: MemberSnapshot[] = [];
    for (const seat of memberRows) {
        const role = roleMap.Get(seat.SpaceRoleTypeID);
        if (!role || role.IsActive === false) {
            continue;
        }
        snapshots.push({
            spaceId: seat.SpaceID,
            userId: seat.UserID,
            status: 'Active',
            band: seat.Band === 'Team' ? 'Team' : 'Shared',
            role: buildRoleFlags(role),
        });
    }
    appendOwnerSnapshotsIfAbsent(snapshots, spacesInChain, [actingUser.ID]);

    const reached = membershipReaches(spaceNodes, snapshots, actingUser.ID, targetSpaceId, new Date(), false);
    const isReadOnlyStatus = computeIsReadOnlyOnWalkedChain(spaceNodes, targetSpaceId, reached?.spaceId ?? null);
    const isOwner = Boolean(reached?.role.isOwnerRole);
    const hasReach = Boolean(reached) || hasEverySpaceAccess;
    const canSeeTeamBand = hasEverySpaceAccess || Boolean(reached?.role.canSeeTeamBand) || isOwner;
    const canPromoteBand = hasEverySpaceAccess || Boolean(reached?.role.canPromoteBand) || isOwner;
    const canContribute = hasEverySpaceAccess || Boolean(reached?.role.canContribute) || isOwner;

    return {
        spaceExists: true,
        hasReach,
        canSeeTeamBand,
        canPromoteBand,
        canContribute,
        isOwner,
        isAdmin: hasEverySpaceAccess,
        isReadOnlyStatus,
        chainSpaceIds,
        spaceNodes,
        targetSpaceId,
    };
}

async function resolveSpaceDocPermissions(
    provider: IMetadataProvider,
    privilegedUser: UserInfo,
    actingUser: UserInfo,
    spaceId: string,
    dialect: SqlDialect,
): Promise<ResolvedSpaceDocPermissions> {
    return resolveCollaborationSpaceAccess(provider, privilegedUser, actingUser, spaceId, dialect, {
        throwIfNotFound: true,
    });
}

function assertItemIsArtifact(provider: IMetadataProvider, item: SimpleSpaceItemRow): string {
    const artifactsEntity = provider.EntityByName(ARTIFACTS_ENTITY);
    if (!artifactsEntity) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            'Required MJ: Artifacts entity metadata is missing.',
        );
    }
    if (!item.EntityID || !UUIDsEqual(item.EntityID, artifactsEntity.ID)) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            'SpaceItem does not reference an MJ: Artifacts document.',
        );
    }
    return artifactsEntity.ID;
}

function ensureUuidBeforeTransactionEnqueue(entity: { ID: string }): void {
    if (!entity.ID && typeof globalThis.crypto?.randomUUID === 'function') {
        entity.ID = globalThis.crypto.randomUUID();
    }
}

async function tryCreateTransactionGroup(provider: IMetadataProvider): Promise<TransactionGroupBase | null> {
    if (
        typeof (provider as { CreateTransactionGroup?: () => Promise<TransactionGroupBase> })
            .CreateTransactionGroup !== 'function'
    ) {
        return null;
    }
    return provider.CreateTransactionGroup();
}

async function safeDeleteEntity(
    entity: { Delete: () => Promise<boolean>; TransactionGroup?: object | null },
    label: string,
): Promise<void> {
    try {
        if ('TransactionGroup' in entity) {
            entity.TransactionGroup = null;
        }
        await entity.Delete();
    } catch (err) {
        LogError(`Compensating cleanup failed for ${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
}

async function loadSpaceItemRow(
    rv: RunView,
    spaceItemId: string,
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<SimpleSpaceItemRow> {
    const res = await rv.RunView<SimpleSpaceItemRow>(
        {
            EntityName: SPACE_ITEMS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', spaceItemId, dialect),
            Fields: ['ID', 'SpaceID', 'EntityID', 'RecordID', 'Band', 'Folder', 'ArtifactVersionID', 'PromotedAt'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!res.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load SpaceItem ${spaceItemId}: ${res.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const row = res.Results?.[0];
    if (!row) {
        throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${spaceItemId} was not found.`);
    }
    return row;
}

async function loadActiveArtifactVersion(
    rv: RunView,
    item: SimpleSpaceItemRow,
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<{ artifactId: string; version: SimpleArtifactVersionRow }> {
    const artifactId = extractRecordUuid(item.RecordID);
    if (!artifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }

    const pinnedVersionId = normalizeNoticeUuid(item.ArtifactVersionID);
    if (pinnedVersionId) {
        const res = await rv.RunView<SimpleArtifactVersionRow>(
            {
                EntityName: ARTIFACT_VERSIONS_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('ID', pinnedVersionId, dialect),
                Fields: ['ID', 'ArtifactID', 'VersionNumber', 'Name', 'ContentMode', 'Content', 'UserID'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            privilegedUser,
        );
        if (!res.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load artifact version ${pinnedVersionId}: ${res.ErrorMessage ?? 'unknown error'}`,
            );
        }
        const pinned = res.Results?.[0];
        if (pinned && UUIDsEqual(pinned.ArtifactID, artifactId)) {
            return { artifactId, version: pinned };
        }
    }

    const latestRes = await rv.RunView<SimpleArtifactVersionRow>(
        {
            EntityName: ARTIFACT_VERSIONS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ArtifactID', artifactId, dialect),
            Fields: ['ID', 'ArtifactID', 'VersionNumber', 'Name', 'ContentMode', 'Content', 'UserID'],
            OrderBy: 'VersionNumber DESC',
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!latestRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load latest artifact version for ${artifactId}: ${latestRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const latest = latestRes.Results?.[0];
    if (!latest) {
        throw new RemoteOperationError('NOT_FOUND', `No artifact version exists for artifact ${artifactId}.`);
    }
    return { artifactId, version: latest };
}

async function resolveLatestVersionNumber(
    rv: RunView,
    artifactId: string,
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<number> {
    const res = await rv.RunView<{ ID: string; VersionNumber: number }>(
        {
            EntityName: ARTIFACT_VERSIONS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ArtifactID', artifactId, dialect),
            Fields: ['ID', 'VersionNumber'],
            OrderBy: 'VersionNumber DESC',
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!res.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to resolve latest version number: ${res.ErrorMessage ?? 'unknown error'}`,
        );
    }
    return res.Results?.[0]?.VersionNumber ?? 0;
}

async function computeRecipientSummary(
    rv: RunView,
    perms: Pick<ResolvedSpaceAccess, 'chainSpaceIds' | 'spaceNodes' | 'targetSpaceId'>,
    privilegedUser: UserInfo,
    dialect: SqlDialect,
): Promise<ShareCheckRecipientSummary> {
    const membersRes = await readEverySimpleRow<SimpleSpaceMemberRow>(
        rv,
        {
            EntityName: SPACE_MEMBERS_ENTITY,
            ExtraFilter: `${buildBatchedInFilter('SpaceID', perms.chainSpaceIds, dialect)} AND ${buildStringEqualsFilter('Status', 'Active', dialect)}`,
            Fields: ['ID', 'SpaceID', 'UserID', 'SpaceRoleTypeID', 'Band', 'Status'],
        },
        privilegedUser,
    );
    if (!membersRes.ok) {
        throw new RemoteOperationError('EXECUTION_ERROR', `Failed to load space recipients: ${membersRes.error}`);
    }

    const roleIds = membersRes.rows
        .map((m) => normalizeNoticeUuid(m.SpaceRoleTypeID))
        .filter((id): id is string => id !== null);
    const roleMap = new UUIDMap<SimpleSpaceRoleTypeRow>();

    for (const batch of chunkDistinctIds(roleIds)) {
        const roleRes = await rv.RunView<SimpleSpaceRoleTypeRow>(
            {
                EntityName: SPACE_ROLE_TYPES_ENTITY,
                ExtraFilter: buildBatchedInFilter('ID', batch, dialect),
                Fields: [
                    'ID',
                    'Level',
                    'MaxGrantableLevel',
                    'CanInvite',
                    'CanSeeTeamBand',
                    'CanPromoteBand',
                    'IsOwnerRole',
                    'CanContribute',
                    'IsActive',
                ],
                ResultType: 'simple',
                // row-cap-ok: bounded by chunkDistinctIds batch size (<= 200)
                MaxRows: 200,
            },
            privilegedUser,
        );
        if (!roleRes.Success) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                `Failed to load recipient role types: ${roleRes.ErrorMessage ?? 'unknown error'}`,
            );
        }
        for (const r of roleRes.Results ?? []) {
            roleMap.Set(r.ID, r);
        }
    }

    const snapshots: MemberSnapshot[] = [];
    const distinctUserIds: string[] = [];
    const seenUsers = new UUIDSet();

    for (const seat of membersRes.rows) {
        const role = roleMap.Get(seat.SpaceRoleTypeID);
        if (!role || role.IsActive === false) {
            continue;
        }
        const uid = normalizeNoticeUuid(seat.UserID);
        if (!uid) {
            continue;
        }
        if (!seenUsers.Has(uid)) {
            seenUsers.Add(uid);
            distinctUserIds.push(uid);
        }
        snapshots.push({
            spaceId: seat.SpaceID,
            userId: uid,
            status: 'Active',
            band: seat.Band === 'Team' ? 'Team' : 'Shared',
            role: buildRoleFlags(role),
        });
    }

    for (const node of perms.spaceNodes) {
        const ownerId = normalizeNoticeUuid(node.ownerId);
        if (ownerId && !seenUsers.Has(ownerId)) {
            seenUsers.Add(ownerId);
            distinctUserIds.push(ownerId);
        }
    }
    const chainOwnerSpaces: SimpleSpaceRow[] = perms.spaceNodes.map((node) => ({
        ID: node.id,
        ParentID: node.parentId,
        OrganizationID: node.organizationId ?? null,
        OwnerID: node.ownerId,
        InheritsMembership: node.inheritsMembership,
    }));
    appendOwnerSnapshotsIfAbsent(snapshots, chainOwnerSpaces, distinctUserIds);

    let internalCount = 0;
    let externalCount = 0;
    const now = new Date();
    for (const uid of distinctUserIds) {
        const effective = membershipReaches(perms.spaceNodes, snapshots, uid, perms.targetSpaceId, now, false);
        if (!effective) {
            continue;
        }
        if (effective.role.canSeeTeamBand || effective.role.isOwnerRole) {
            internalCount += 1;
        } else {
            externalCount += 1;
        }
    }
    const totalCount = internalCount + externalCount;
    return {
        internalCount,
        externalCount,
        totalCount,
        label: `${internalCount} team · ${externalCount} outside`,
    };
}

async function writeShareCheckAuditNotice(
    provider: IMetadataProvider,
    privilegedUser: UserInfo,
    actingUser: UserInfo,
    operationKey: string,
    params: {
        spaceId: string;
        eventKind: 'Share' | 'System';
        band: Band;
        title: string;
        body: string;
        targetEntityId: string | null;
        targetRecordId: string | null;
        metadata: Record<string, string | number | boolean | null>;
    },
): Promise<string | null> {
    try {
        const savedNotice = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey,
                source: 'ServerEngine',
                allowedEntities: [SPACE_NOTICE_EVENT_ENTITY],
                userId: actingUser.ID,
            },
            async () => {
                const notice = await provider.GetEntityObject<mjBizAppsCollaborationSpaceNoticeEventEntity>(
                    SPACE_NOTICE_EVENT_ENTITY,
                    privilegedUser,
                );
                notice.NewRecord();
                notice.SpaceID = params.spaceId;
                notice.ActorUserID = actingUser.ID;
                notice.EventKind = params.eventKind;
                notice.Band = params.band;
                notice.Title = params.title;
                notice.Body = params.body;
                notice.TargetEntityID = params.targetEntityId;
                notice.TargetRecordID = params.targetRecordId;
                notice.MetadataJSON = JSON.stringify(params.metadata);
                notice.EventTimestamp = new Date();
                const saved = await notice.Save();
                if (!saved) {
                    LogError(
                        `ShareCheck audit notice save returned false: ${notice.LatestResult?.CompleteMessage ?? 'unknown error'}`,
                    );
                    return null;
                }
                return notice;
            },
        );
        return savedNotice?.ID ? NormalizeUUID(savedNotice.ID) : null;
    } catch (err) {
        LogError(
            `ShareCheck audit notice failed: ${err instanceof Error ? err.message : String(err)}`,
        );
        return null;
    }
}

export async function runScanSpaceItemForShareCheck(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: ScanSpaceItemForShareCheckInput,
): Promise<ShareCheckScanResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    if (!spaceItemId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItemID must be a valid UUID.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    if (input.SpaceID && !UUIDsEqual(item.SpaceID, input.SpaceID)) {
        throw new RemoteOperationError('NOT_FOUND', 'SpaceItem does not belong to the requested space.');
    }
    assertItemIsArtifact(provider, item);

    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, item.SpaceID, dialect);
    if (!perms.hasReach || !perms.canPromoteBand) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Caller lacks CanPromoteBand permission required to run Share Check.',
        );
    }

    const requestedArtifactId = extractRecordUuid(item.RecordID);
    if (!requestedArtifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }
    await assertCallerHasFiledArtifactAccess(
        provider,
        rv,
        actingUser,
        privilegedUser,
        item,
        requestedArtifactId,
        dialect,
        'Read',
    );

    const { artifactId, version } = await loadActiveArtifactVersion(rv, item, privilegedUser, dialect);
    const content = version.Content ?? '';
    let findings = scanTextForShareCheckFindings(content);
    let scannerMode: 'heuristic' | 'ai-assisted' = 'heuristic';

    const enhancer = GetCollaborationShareCheckEnhancer();
    if (enhancer) {
        try {
            findings = await enhancer.EnhanceFindings({
                SpaceID: NormalizeUUID(item.SpaceID),
                SpaceItemID: NormalizeUUID(item.ID),
                ArtifactID: NormalizeUUID(artifactId),
                VersionNumber: version.VersionNumber,
                Content: content,
                HeuristicFindings: findings,
                User: actingUser,
                Provider: provider,
            });
            scannerMode = 'ai-assisted';
        } catch (err) {
            LogError(
                `Share Check AI enhancer '${enhancer.Name}' failed, falling back to heuristic findings: ${err instanceof Error ? err.message : String(err)}`,
            );
        }
    }

    const recipientSummary = await computeRecipientSummary(rv, perms, privilegedUser, dialect);

    return {
        spaceItemId: NormalizeUUID(item.ID),
        artifactId: NormalizeUUID(artifactId),
        versionNumber: version.VersionNumber,
        findings,
        recipientSummary,
        scannerMode,
    };
}

export async function runApplyShareCheckAndPromote(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: ApplyShareCheckAndPromoteInput,
): Promise<ApplyShareCheckAndPromoteResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    if (!spaceItemId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItemID must be a valid UUID.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    assertItemIsArtifact(provider, item);
    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, item.SpaceID, dialect);
    if (!perms.hasReach || !perms.canPromoteBand) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Caller lacks CanPromoteBand permission required to share this item.',
        );
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }

    const requestedArtifactId = extractRecordUuid(item.RecordID);
    if (!requestedArtifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }
    const sourceArtifact = await assertCallerHasFiledArtifactAccess(
        provider,
        rv,
        actingUser,
        privilegedUser,
        item,
        requestedArtifactId,
        dialect,
        'Share',
    );

    const { artifactId, version } = await loadActiveArtifactVersion(rv, item, privilegedUser, dialect);
    const outcome = applyShareCheckRedactions(version.Content ?? '', input.Findings ?? []);

    let targetArtifactId = artifactId;
    let targetRecordId = item.RecordID;
    let targetVersionId = version.ID;
    let targetVersionNumber = version.VersionNumber;
    let createdNewVersion = false;
    let documentTitle = version.Name ?? 'Shared Document';

    if (outcome.appliedCount > 0) {
        const itemsEntity = provider.EntityByName(SPACE_ITEMS_ENTITY);
        if (!itemsEntity) {
            throw new RemoteOperationError(
                'EXECUTION_ERROR',
                'Required MJ_BizApps_Collaboration: Space Items entity metadata is missing.',
            );
        }

        documentTitle = version.Name ?? sourceArtifact.Name ?? 'Shared Document';

        const forked = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: APPLY_SHARE_CHECK_OPERATION_KEY,
                source: 'ServerEngine',
                allowedEntities: [ARTIFACTS_ENTITY, ARTIFACT_VERSIONS_ENTITY, SPACE_ITEMS_ENTITY],
            },
            async () => {
                // Fork a brand-new Shared MJ: Artifacts record first so actingUser passes RLS during SpaceItemEntityServer.ValidateAsync().
                const newArtifact = await provider.GetEntityObject<MJArtifactEntity>(
                    ARTIFACTS_ENTITY,
                    privilegedUser,
                );
                newArtifact.NewRecord();
                newArtifact.Name = sourceArtifact.Name || documentTitle;
                newArtifact.TypeID = sourceArtifact.TypeID;
                newArtifact.UserID = auth.userId;
                newArtifact.Visibility = sourceArtifact.Visibility === 'System Only' ? 'System Only' : 'Always';
                if (sourceArtifact.Description !== undefined && sourceArtifact.Description !== null) {
                    newArtifact.Description = sourceArtifact.Description;
                }
                if (!(await newArtifact.Save()) || !newArtifact.ID) {
                    const detail = newArtifact.LatestResult?.CompleteMessage || newArtifact.LatestResult?.Message || 'Save failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to fork redacted artifact: ${detail}`);
                }

                try {
                    const promotedAt = new Date();
                    const newVersion = await provider.GetEntityObject<MJArtifactVersionEntity>(
                        ARTIFACT_VERSIONS_ENTITY,
                        privilegedUser,
                    );
                    newVersion.NewRecord();
                    newVersion.ArtifactID = newArtifact.ID;
                    newVersion.VersionNumber = 1;
                    newVersion.Name = documentTitle;
                    newVersion.ContentMode = version.ContentMode === 'File' ? 'File' : NOTE_ARTIFACT_DOCUMENT_CONTENT_MODE;
                    newVersion.Content = outcome.redactedContent;
                    newVersion.Description =
                        input.ChangeNote?.trim() || `Share Check applied (${outcome.appliedCount} redactions)`;
                    newVersion.UserID = auth.userId;

                    const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                        SPACE_ITEMS_ENTITY,
                        actingUser,
                    );
                    const loaded = await itemEntity.Load(item.ID);
                    if (!loaded) {
                        throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${item.ID} could not be loaded.`);
                    }
                    const previousBand = itemEntity.Band;
                    const previousRecordId = itemEntity.RecordID;
                    const previousVersionId = itemEntity.ArtifactVersionID;
                    const previousPromotedAt = itemEntity.PromotedAt;
                    const previousPromotedByUserId = itemEntity.PromotedByUserID;

                    const nextRecordId = `ID|${newArtifact.ID}`;
                    const tg = await tryCreateTransactionGroup(provider);

                    if (tg) {
                        ensureUuidBeforeTransactionEnqueue(newVersion);
                        newVersion.TransactionGroup = tg;
                        itemEntity.Band = 'Shared';
                        itemEntity.RecordID = nextRecordId;
                        itemEntity.ArtifactVersionID = newVersion.ID;
                        itemEntity.PromotedAt = promotedAt;
                        itemEntity.PromotedByUserID = auth.userId;
                        itemEntity.TransactionGroup = tg;

                        newArtifact.DelegateEntityID = itemsEntity.ID;
                        newArtifact.DelegateRecordID = item.ID;
                        newArtifact.TransactionGroup = tg;

                        if (!(await newVersion.Save())) {
                            const detail = newVersion.LatestResult?.CompleteMessage || newVersion.LatestResult?.Message || 'Save failed';
                            throw new RemoteOperationError('EXECUTION_ERROR', `Failed to queue redacted artifact version: ${detail}`);
                        }
                        if (!(await itemEntity.Save())) {
                            const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                            throw new RemoteOperationError('EXECUTION_ERROR', `Failed to queue promoted SpaceItem: ${detail}`);
                        }
                        if (!(await newArtifact.Save())) {
                            const detail = newArtifact.LatestResult?.CompleteMessage || newArtifact.LatestResult?.Message || 'Save failed';
                            throw new RemoteOperationError('EXECUTION_ERROR', `Failed to queue forked artifact delegation: ${detail}`);
                        }
                        const committed = await tg.Submit();
                        if (!committed) {
                            const detail =
                                itemEntity.LatestResult?.CompleteMessage ||
                                newVersion.LatestResult?.CompleteMessage ||
                                newArtifact.LatestResult?.CompleteMessage ||
                                'Transaction submit failed';
                            throw new RemoteOperationError('EXECUTION_ERROR', `Failed to commit Share Check promotion: ${detail}`);
                        }
                    } else {
                        const versionSaved = await newVersion.Save();
                        if (!versionSaved || !newVersion.ID) {
                            const detail = newVersion.LatestResult?.CompleteMessage || newVersion.LatestResult?.Message || 'Save failed';
                            throw new RemoteOperationError('EXECUTION_ERROR', `Failed to save redacted artifact version: ${detail}`);
                        }
                        try {
                            itemEntity.Band = 'Shared';
                            itemEntity.RecordID = nextRecordId;
                            itemEntity.ArtifactVersionID = newVersion.ID;
                            itemEntity.PromotedAt = promotedAt;
                            itemEntity.PromotedByUserID = auth.userId;
                            const itemSaved = await itemEntity.Save();
                            if (!itemSaved) {
                                const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to promote SpaceItem to Shared: ${detail}`);
                            }

                            newArtifact.DelegateEntityID = itemsEntity.ID;
                            newArtifact.DelegateRecordID = item.ID;
                            if (!(await newArtifact.Save())) {
                                itemEntity.Band = previousBand;
                                itemEntity.RecordID = previousRecordId;
                                itemEntity.ArtifactVersionID = previousVersionId;
                                itemEntity.PromotedAt = previousPromotedAt;
                                itemEntity.PromotedByUserID = previousPromotedByUserId;
                                await itemEntity.Save();
                                const detail = newArtifact.LatestResult?.CompleteMessage || newArtifact.LatestResult?.Message || 'Save failed';
                                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to bind forked artifact delegation: ${detail}`);
                            }
                        } catch (innerErr) {
                            await safeDeleteEntity(newVersion, 'MJ: Artifact Versions');
                            throw innerErr;
                        }
                    }

                    return {
                        artifactId: newArtifact.ID,
                        recordId: nextRecordId,
                        versionId: newVersion.ID,
                        versionNumber: 1,
                    };
                } catch (err) {
                    await safeDeleteEntity(newArtifact, 'MJ: Artifacts');
                    throw err;
                }
            },
        );

        targetArtifactId = forked.artifactId;
        targetRecordId = forked.recordId;
        targetVersionId = forked.versionId;
        targetVersionNumber = forked.versionNumber;
        createdNewVersion = true;
    } else {
        await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: APPLY_SHARE_CHECK_OPERATION_KEY,
                source: 'ServerEngine',
                allowedEntities: [SPACE_ITEMS_ENTITY],
            },
            async () => {
                const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                    SPACE_ITEMS_ENTITY,
                    actingUser,
                );
                const loaded = await itemEntity.Load(item.ID);
                if (!loaded) {
                    throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${item.ID} could not be loaded.`);
                }
                itemEntity.Band = 'Shared';
                itemEntity.ArtifactVersionID = targetVersionId;
                itemEntity.PromotedAt = new Date();
                itemEntity.PromotedByUserID = auth.userId;
                const saved = await itemEntity.Save();
                if (!saved) {
                    const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to promote SpaceItem to Shared: ${detail}`);
                }
            },
        );
    }

    const auditNoticeId = await writeShareCheckAuditNotice(
        provider,
        privilegedUser,
        actingUser,
        APPLY_SHARE_CHECK_OPERATION_KEY,
        {
            spaceId: item.SpaceID,
            eventKind: 'Share',
            band: 'Shared',
            title: `Shared ${documentTitle} (v${targetVersionNumber})`,
            body:
                outcome.appliedCount > 0
                    ? `Promoted to Shared after applying ${outcome.appliedCount} Share Check redaction(s).`
                    : 'Promoted to Shared after passing Share Check.',
            targetEntityId: item.EntityID,
            targetRecordId: targetRecordId,
            metadata: {
                action: 'share-check-promote',
                spaceItemId: NormalizeUUID(item.ID),
                artifactId: NormalizeUUID(targetArtifactId),
                forkedFromArtifactId: outcome.appliedCount > 0 ? NormalizeUUID(artifactId) : null,
                versionId: NormalizeUUID(targetVersionId),
                versionNumber: targetVersionNumber,
                redactionsApplied: outcome.appliedCount,
            },
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(item.ID),
        SpaceID: NormalizeUUID(item.SpaceID),
        ArtifactID: NormalizeUUID(targetArtifactId),
        VersionID: NormalizeUUID(targetVersionId),
        VersionNumber: targetVersionNumber,
        Band: 'Shared',
        RedactionsApplied: outcome.appliedCount,
        CreatedNewVersion: createdNewVersion,
        AuditNoticeID: auditNoticeId,
    };
}

export async function runUnshareSpaceItem(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: UnshareSpaceItemInput,
): Promise<UnshareSpaceItemResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    if (!spaceItemId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItemID must be a valid UUID.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    assertItemIsArtifact(provider, item);
    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, item.SpaceID, dialect);
    if (!perms.hasReach || !perms.canPromoteBand) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Caller lacks CanPromoteBand permission required to unshare this item.',
        );
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }

    await ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: UNSHARE_SPACE_ITEM_OPERATION_KEY,
            source: 'ServerEngine',
            allowedEntities: [SPACE_ITEMS_ENTITY],
        },
        async () => {
            const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                SPACE_ITEMS_ENTITY,
                actingUser,
            );
            const loaded = await itemEntity.Load(item.ID);
            if (!loaded) {
                throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${item.ID} could not be loaded.`);
            }
            itemEntity.Band = 'Team';
            itemEntity.PromotedAt = null;
            itemEntity.PromotedByUserID = null;
            const saved = await itemEntity.Save();
            if (!saved) {
                const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to unshare SpaceItem: ${detail}`);
            }
        },
    );

    const auditNoticeId = await writeShareCheckAuditNotice(
        provider,
        privilegedUser,
        actingUser,
        UNSHARE_SPACE_ITEM_OPERATION_KEY,
        {
            spaceId: item.SpaceID,
            eventKind: 'System',
            band: 'Team',
            title: 'Item moved back to Team-only',
            body: input.Reason?.trim() || 'Item was unshared and returned to the Team band.',
            targetEntityId: item.EntityID,
            targetRecordId: item.RecordID,
            metadata: {
                action: 'unshare-space-item',
                spaceItemId: NormalizeUUID(item.ID),
            },
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(item.ID),
        SpaceID: NormalizeUUID(item.SpaceID),
        Band: 'Team',
        AuditNoticeID: auditNoticeId,
    };
}

export async function runSetActiveArtifactVersionForAI(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: SetActiveArtifactVersionForAIInput,
): Promise<SetActiveArtifactVersionForAIResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    const versionId = normalizeNoticeUuid(input?.ArtifactVersionID);
    if (!spaceItemId || !versionId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItemID and ArtifactVersionID must be valid UUIDs.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    const filesEntity = provider.EntityByName('MJ: Files');
    const isFileBackedItem = Boolean(filesEntity && UUIDsEqual(item.EntityID, filesEntity.ID) && item.ArtifactVersionID);
    if (!isFileBackedItem) {
        assertItemIsArtifact(provider, item);
    }
    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, item.SpaceID, dialect);
    if (!perms.hasReach || !perms.canContribute) {
        throw new RemoteOperationError('FORBIDDEN', 'Caller does not have write access in this space.');
    }
    if (item.Band === 'Team' && !perms.canSeeTeamBand) {
        throw new RemoteOperationError('FORBIDDEN', 'Shared-band callers cannot modify Team-band items.');
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }

    let itemArtifactId: string | null = null;
    if (isFileBackedItem && item.ArtifactVersionID) {
        const currentVerRes = await rv.RunView<{ ID: string; ArtifactID: string }>(
            {
                EntityName: ARTIFACT_VERSIONS_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('ID', item.ArtifactVersionID, dialect),
                Fields: ['ID', 'ArtifactID'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            privilegedUser,
        );
        itemArtifactId = currentVerRes.Success ? (currentVerRes.Results?.[0]?.ArtifactID ?? null) : null;
    } else {
        itemArtifactId = extractRecordUuid(item.RecordID);
    }
    if (!itemArtifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }

    await assertCallerHasFiledArtifactAccess(
        provider,
        rv,
        actingUser,
        privilegedUser,
        item,
        itemArtifactId,
        dialect,
        'Edit',
    );

    const versionRes = await rv.RunView<SimpleArtifactVersionRow & { FileID?: string | null }>(
        {
            EntityName: ARTIFACT_VERSIONS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', versionId, dialect),
            Fields: ['ID', 'ArtifactID', 'VersionNumber', 'Name', 'ContentMode', 'Content', 'FileID', 'UserID', '__mj_CreatedAt'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!versionRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load artifact version ${versionId}: ${versionRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const versionRow = versionRes.Results?.[0];
    if (!versionRow) {
        throw new RemoteOperationError('NOT_FOUND', `Artifact version ${versionId} was not found.`);
    }
    if (!UUIDsEqual(versionRow.ArtifactID, itemArtifactId)) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Artifact version does not belong to the artifact referenced by this SpaceItem.',
        );
    }
    if (item.Band === 'Shared' && !perms.canSeeTeamBand && item.PromotedAt) {
        const promotedMs = parseTimestampMs(item.PromotedAt);
        const versionCreatedMs = parseTimestampMs(versionRow.__mj_CreatedAt);
        if (promotedMs !== null && versionCreatedMs !== null && versionCreatedMs < promotedMs) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                'Shared-band callers cannot select pre-promotion Team artifact versions.',
            );
        }
    }

    if (isFileBackedItem && !versionRow.FileID) {
        throw new RemoteOperationError(
            'VALIDATION_ERROR',
            'Target artifact version does not reference a stored file.',
        );
    }

    await ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: SET_ACTIVE_AI_VERSION_OPERATION_KEY,
            source: 'ServerEngine',
            userId: auth.userId,
            allowedEntities: [SPACE_ITEMS_ENTITY],
        },
        async () => {
            const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                SPACE_ITEMS_ENTITY,
                actingUser,
            );
            const loaded = await itemEntity.Load(item.ID);
            if (!loaded) {
                throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${item.ID} could not be loaded.`);
            }
            itemEntity.ArtifactVersionID = versionRow.ID;
            if (isFileBackedItem && versionRow.FileID) {
                itemEntity.RecordID = `ID|${versionRow.FileID}`;
            }
            const saved = await itemEntity.Save();
            if (!saved) {
                const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                throw new RemoteOperationError('EXECUTION_ERROR', `Failed to update active AI version: ${detail}`);
            }
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(item.ID),
        ArtifactID: NormalizeUUID(itemArtifactId),
        ActiveVersionID: NormalizeUUID(versionRow.ID),
        VersionNumber: versionRow.VersionNumber,
    };
}

export async function runRollbackSpaceDocVersion(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: RollbackSpaceDocVersionInput,
): Promise<RollbackSpaceDocVersionResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    const targetVersionId = normalizeNoticeUuid(input?.TargetVersionID);
    if (!spaceItemId || !targetVersionId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItemID and TargetVersionID must be valid UUIDs.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    assertItemIsArtifact(provider, item);
    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, item.SpaceID, dialect);
    if (!perms.hasReach || !perms.canContribute) {
        throw new RemoteOperationError('FORBIDDEN', 'Caller does not have write access in this space.');
    }
    if (item.Band === 'Team' && !perms.canSeeTeamBand) {
        throw new RemoteOperationError('FORBIDDEN', 'Shared-band callers cannot roll back Team-band documents.');
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }

    const itemArtifactId = extractRecordUuid(item.RecordID);
    if (!itemArtifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }

    await assertCallerHasFiledArtifactAccess(
        provider,
        rv,
        actingUser,
        privilegedUser,
        item,
        itemArtifactId,
        dialect,
        'Edit',
    );

    const targetRes = await rv.RunView<SimpleArtifactVersionRow>(
        {
            EntityName: ARTIFACT_VERSIONS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ID', targetVersionId, dialect),
            Fields: ['ID', 'ArtifactID', 'VersionNumber', 'Name', 'ContentMode', 'Content', 'UserID', '__mj_CreatedAt'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!targetRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load target version ${targetVersionId}: ${targetRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const targetVersion = targetRes.Results?.[0];
    if (!targetVersion) {
        throw new RemoteOperationError('NOT_FOUND', `Target artifact version ${targetVersionId} was not found.`);
    }
    if (!UUIDsEqual(targetVersion.ArtifactID, itemArtifactId)) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Target artifact version does not belong to this SpaceItem artifact.',
        );
    }
    if (item.Band === 'Shared' && !perms.canSeeTeamBand && item.PromotedAt) {
        const promotedMs = parseTimestampMs(item.PromotedAt);
        const versionCreatedMs = parseTimestampMs(targetVersion.__mj_CreatedAt);
        if (promotedMs !== null && versionCreatedMs !== null && versionCreatedMs < promotedMs) {
            throw new RemoteOperationError(
                'FORBIDDEN',
                'Shared-band callers cannot roll back to pre-promotion Team artifact versions.',
            );
        }
    }

    const latestVersionNumber = await resolveLatestVersionNumber(rv, itemArtifactId, privilegedUser, dialect);
    const nextVersionNumber = Math.max(latestVersionNumber, targetVersion.VersionNumber) + 1;
    const changeNote = `Rolled back to v${targetVersion.VersionNumber}`;

    const newVersion = await ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY,
            source: 'ServerEngine',
            allowedEntities: [ARTIFACT_VERSIONS_ENTITY, SPACE_ITEMS_ENTITY],
        },
        async () => {
            const created = await provider.GetEntityObject<MJArtifactVersionEntity>(
                ARTIFACT_VERSIONS_ENTITY,
                privilegedUser,
            );
            created.NewRecord();
            created.ArtifactID = itemArtifactId;
            created.VersionNumber = nextVersionNumber;
            created.Name = targetVersion.Name ?? 'Document';
            created.ContentMode = targetVersion.ContentMode === 'File' ? 'File' : NOTE_ARTIFACT_DOCUMENT_CONTENT_MODE;
            created.Content = targetVersion.Content ?? '';
            created.Description = changeNote;
            created.UserID = auth.userId;

            const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                SPACE_ITEMS_ENTITY,
                actingUser,
            );
            const loaded = await itemEntity.Load(item.ID);
            if (!loaded) {
                throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${item.ID} could not be loaded.`);
            }

            const tg = await tryCreateTransactionGroup(provider);
            if (tg) {
                ensureUuidBeforeTransactionEnqueue(created);
                created.TransactionGroup = tg;
                itemEntity.ArtifactVersionID = created.ID;
                itemEntity.TransactionGroup = tg;

                if (!(await created.Save())) {
                    const detail = created.LatestResult?.CompleteMessage || created.LatestResult?.Message || 'Save failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to queue rollback version: ${detail}`);
                }
                if (!(await itemEntity.Save())) {
                    const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to queue SpaceItem active version: ${detail}`);
                }
                const committed = await tg.Submit();
                if (!committed) {
                    const detail =
                        itemEntity.LatestResult?.CompleteMessage ||
                        created.LatestResult?.CompleteMessage ||
                        'Transaction submit failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to commit rollback: ${detail}`);
                }
            } else {
                const versionSaved = await created.Save();
                if (!versionSaved || !created.ID) {
                    const detail = created.LatestResult?.CompleteMessage || created.LatestResult?.Message || 'Save failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to create rollback version: ${detail}`);
                }
                try {
                    itemEntity.ArtifactVersionID = created.ID;
                    const itemSaved = await itemEntity.Save();
                    if (!itemSaved) {
                        const detail = itemEntity.LatestResult?.CompleteMessage || itemEntity.LatestResult?.Message || 'Save failed';
                        throw new RemoteOperationError('EXECUTION_ERROR', `Failed to update SpaceItem active version: ${detail}`);
                    }
                } catch (innerErr) {
                    await safeDeleteEntity(created, 'MJ: Artifact Versions');
                    throw innerErr;
                }
            }

            return created;
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(item.ID),
        ArtifactID: NormalizeUUID(itemArtifactId),
        NewVersionID: NormalizeUUID(newVersion.ID),
        NewVersionNumber: newVersion.VersionNumber,
        RolledBackFromVersionNumber: targetVersion.VersionNumber,
        ChangeNote: changeNote,
    };
}

export async function runCreateSpaceDoc(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: CreateSpaceDocInput,
): Promise<CreateSpaceDocResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const spaceId = normalizeNoticeUuid(input?.SpaceID);
    const title = (input?.Title ?? '').trim();
    if (!spaceId || !title) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'Valid SpaceID and non-empty Title are required.');
    }
    if (input.Band !== undefined && input.Band !== 'Team' && input.Band !== 'Shared') {
        throw new RemoteOperationError('INVALID_INPUT', 'Band must be either "Team" or "Shared".');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, spaceId, dialect);

    if (!perms.hasReach || !perms.canContribute) {
        throw new RemoteOperationError('FORBIDDEN', 'Caller does not have write access in this space.');
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }

    // Default to Team band for staff (CanSeeTeamBand), Shared for participants.
    const requestedBand: Band = input.Band ?? (perms.canSeeTeamBand ? 'Team' : 'Shared');
    if (requestedBand === 'Team' && !perms.canSeeTeamBand) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Shared-band participants cannot create Team-band documents.',
        );
    }
    if (requestedBand === 'Shared' && perms.canSeeTeamBand && !perms.canPromoteBand) {
        throw new RemoteOperationError(
            'FORBIDDEN',
            'Team contributors without CanPromoteBand cannot publish directly to the Shared band.',
        );
    }

    const artifactsEntity = provider.EntityByName(ARTIFACTS_ENTITY);
    const itemsEntity = provider.EntityByName(SPACE_ITEMS_ENTITY);
    if (!artifactsEntity || !itemsEntity) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            'Required MJ: Artifacts or Space Items entity metadata is missing.',
        );
    }

    const rv = RunView.FromMetadataProvider(provider);
    const typeRes = await rv.RunView<{ ID: string }>(
        {
            EntityName: ARTIFACT_TYPES_ENTITY,
            ExtraFilter: buildStringEqualsFilter('Name', MARKDOWN_DOCUMENT_ARTIFACT_TYPE_NAME, dialect),
            Fields: ['ID'],
            ResultType: 'simple',
            MaxRows: 1,
        },
        privilegedUser,
    );
    if (!typeRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `Failed to load artifact type "${MARKDOWN_DOCUMENT_ARTIFACT_TYPE_NAME}": ${typeRes.ErrorMessage ?? 'unknown error'}`,
        );
    }
    const markdownTypeId = typeRes.Results?.[0]?.ID;
    if (!markdownTypeId) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            `MJ has no artifact type named "${MARKDOWN_DOCUMENT_ARTIFACT_TYPE_NAME}".`,
        );
    }

    const folder = input.Folder?.trim() || null;
    const content = input.Content ?? '';

    const created = await ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: CREATE_SPACE_DOC_OPERATION_KEY,
            source: 'ServerEngine',
            allowedEntities: [ARTIFACTS_ENTITY, ARTIFACT_VERSIONS_ENTITY, SPACE_ITEMS_ENTITY],
        },
        async () => {
            // Persist MJ: Artifacts first so actingUser satisfies RLS during SpaceItemEntityServer.ValidateAsync().
            const artifact = await provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS_ENTITY, privilegedUser);
            artifact.NewRecord();
            artifact.Name = title;
            artifact.TypeID = markdownTypeId;
            artifact.UserID = auth.userId;
            artifact.Visibility = 'Always';
            if (input.Description !== undefined) {
                artifact.Description = input.Description;
            }
            if (!(await artifact.Save()) || !artifact.ID) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    artifact.LatestResult?.CompleteMessage || 'Failed to save MJ: Artifacts record.',
                );
            }

            try {
                const promotedAt = new Date();
                const version = await provider.GetEntityObject<MJArtifactVersionEntity>(
                    ARTIFACT_VERSIONS_ENTITY,
                    privilegedUser,
                );
                version.NewRecord();
                version.ArtifactID = artifact.ID;
                version.VersionNumber = 1;
                version.Name = title;
                version.ContentMode = NOTE_ARTIFACT_DOCUMENT_CONTENT_MODE;
                version.Content = content;
                version.UserID = auth.userId;

                const item = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                    SPACE_ITEMS_ENTITY,
                    actingUser,
                );
                item.NewRecord();
                item.SpaceID = spaceId;
                item.EntityID = artifactsEntity.ID;
                item.RecordID = `ID|${artifact.ID}`;
                item.Band = requestedBand;
                item.Folder = folder;
                if (requestedBand === 'Shared') {
                    item.PromotedAt = promotedAt;
                    item.PromotedByUserID = auth.userId;
                }

                const tg = await tryCreateTransactionGroup(provider);
                if (tg) {
                    ensureUuidBeforeTransactionEnqueue(version);
                    ensureUuidBeforeTransactionEnqueue(item);
                    version.TransactionGroup = tg;
                    item.ArtifactVersionID = version.ID;
                    item.TransactionGroup = tg;
                    artifact.DelegateEntityID = itemsEntity.ID;
                    artifact.DelegateRecordID = item.ID;
                    artifact.TransactionGroup = tg;

                    if (!(await version.Save())) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            version.LatestResult?.CompleteMessage || 'Failed to queue MJ: Artifact Versions record.',
                        );
                    }
                    if (!(await item.Save())) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            item.LatestResult?.CompleteMessage || 'Failed to queue SpaceItem record.',
                        );
                    }
                    if (!(await artifact.Save())) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            artifact.LatestResult?.CompleteMessage || 'Failed to queue artifact delegation to SpaceItem.',
                        );
                    }
                    const committed = await tg.Submit();
                    if (!committed) {
                        const detail =
                            item.LatestResult?.CompleteMessage ||
                            version.LatestResult?.CompleteMessage ||
                            artifact.LatestResult?.CompleteMessage ||
                            'Transaction submit failed';
                        throw new RemoteOperationError('EXECUTION_ERROR', `Failed to commit SpaceDoc creation: ${detail}`);
                    }
                } else {
                    if (!(await version.Save()) || !version.ID) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            version.LatestResult?.CompleteMessage || 'Failed to save MJ: Artifact Versions record.',
                        );
                    }
                    try {
                        item.ArtifactVersionID = version.ID;
                        if (!(await item.Save()) || !item.ID) {
                            throw new RemoteOperationError(
                                'EXECUTION_ERROR',
                                item.LatestResult?.CompleteMessage || 'Failed to save SpaceItem record.',
                            );
                        }
                        try {
                            artifact.DelegateEntityID = itemsEntity.ID;
                            artifact.DelegateRecordID = item.ID;
                            if (!(await artifact.Save())) {
                                throw new RemoteOperationError(
                                    'EXECUTION_ERROR',
                                    artifact.LatestResult?.CompleteMessage || 'Failed to bind artifact delegation to SpaceItem.',
                                );
                            }
                        } catch (bindErr) {
                            await safeDeleteEntity(item, 'SpaceItem');
                            throw bindErr;
                        }
                    } catch (itemErr) {
                        await safeDeleteEntity(version, 'MJ: Artifact Versions');
                        throw itemErr;
                    }
                }

                return { artifact, version, item };
            } catch (err) {
                await safeDeleteEntity(artifact, 'MJ: Artifacts');
                throw err;
            }
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(created.item.ID),
        SpaceID: NormalizeUUID(spaceId),
        ArtifactID: NormalizeUUID(created.artifact.ID),
        VersionID: NormalizeUUID(created.version.ID),
        VersionNumber: 1,
        Title: title,
        Band: created.item.Band,
        Folder: created.item.Folder ?? null,
    };
}

export async function runUpdateSpaceDoc(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: UpdateSpaceDocInput,
): Promise<UpdateSpaceDocResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const spaceId = normalizeNoticeUuid(input?.SpaceID);
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    if (!spaceId || !spaceItemId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'Valid SpaceID and SpaceItemID are required.');
    }
    if (typeof input?.Content !== 'string') {
        throw new RemoteOperationError('VALIDATION_ERROR', 'Content must be a string.');
    }
    const trimmedTitle = input.Title !== undefined ? input.Title.trim() : undefined;
    if (input.Title !== undefined && (!trimmedTitle || trimmedTitle.length === 0)) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'Title cannot be empty when provided.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    if (!UUIDsEqual(item.SpaceID, spaceId)) {
        throw new RemoteOperationError('NOT_FOUND', 'SpaceItem does not belong to the requested space.');
    }
    assertItemIsArtifact(provider, item);

    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, spaceId, dialect);
    if (!perms.hasReach || !perms.canContribute) {
        throw new RemoteOperationError('FORBIDDEN', 'Caller does not have write access in this space.');
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }
    if (item.Band === 'Team' && !perms.canSeeTeamBand) {
        throw new RemoteOperationError('FORBIDDEN', 'Shared-band callers cannot edit Team-band documents.');
    }

    const artifactId = extractRecordUuid(item.RecordID);
    if (!artifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }

    const artifactRow = await assertCallerHasFiledArtifactAccess(
        provider,
        rv,
        actingUser,
        privilegedUser,
        item,
        artifactId,
        dialect,
        'Edit',
    );

    const latestVersionNumber = await resolveLatestVersionNumber(rv, artifactId, privilegedUser, dialect);
    const nextVersionNumber = latestVersionNumber + 1;
    const nextTitle = trimmedTitle ?? (artifactRow.Name?.trim() || 'Document');
    const titleChanged = Boolean(trimmedTitle && trimmedTitle !== (artifactRow.Name ?? ''));

    const saved = await ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: UPDATE_SPACE_DOC_OPERATION_KEY,
            source: 'ServerEngine',
            allowedEntities: [ARTIFACTS_ENTITY, ARTIFACT_VERSIONS_ENTITY, SPACE_ITEMS_ENTITY],
        },
        async () => {
            let artifactEntity: MJArtifactEntity | null = null;
            const previousArtifactName = artifactRow.Name ?? '';
            if (titleChanged) {
                artifactEntity = await provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS_ENTITY, privilegedUser);
                const loadedArtifact = await artifactEntity.Load(artifactId);
                if (!loadedArtifact) {
                    throw new RemoteOperationError('NOT_FOUND', `Artifact ${artifactId} could not be loaded.`);
                }
                artifactEntity.Name = nextTitle;
            }

            const newVersion = await provider.GetEntityObject<MJArtifactVersionEntity>(
                ARTIFACT_VERSIONS_ENTITY,
                privilegedUser,
            );
            newVersion.NewRecord();
            newVersion.ArtifactID = artifactId;
            newVersion.VersionNumber = nextVersionNumber;
            newVersion.Name = nextTitle;
            newVersion.ContentMode = NOTE_ARTIFACT_DOCUMENT_CONTENT_MODE;
            newVersion.Content = input.Content;
            newVersion.Description = input.ChangeNote?.trim() || null;
            newVersion.UserID = auth.userId;

            const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                SPACE_ITEMS_ENTITY,
                actingUser,
            );
            const loadedItem = await itemEntity.Load(item.ID);
            if (!loadedItem) {
                throw new RemoteOperationError('NOT_FOUND', `SpaceItem ${item.ID} could not be loaded.`);
            }

            const tg = await tryCreateTransactionGroup(provider);
            if (tg) {
                ensureUuidBeforeTransactionEnqueue(newVersion);
                if (artifactEntity) {
                    artifactEntity.TransactionGroup = tg;
                    if (!(await artifactEntity.Save())) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            artifactEntity.LatestResult?.CompleteMessage || 'Failed to queue artifact title update.',
                        );
                    }
                }
                newVersion.TransactionGroup = tg;
                if (!(await newVersion.Save())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        newVersion.LatestResult?.CompleteMessage || 'Failed to queue new artifact version.',
                    );
                }
                itemEntity.ArtifactVersionID = newVersion.ID;
                itemEntity.TransactionGroup = tg;
                if (!(await itemEntity.Save())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        itemEntity.LatestResult?.CompleteMessage || 'Failed to queue SpaceItem version update.',
                    );
                }
                const committed = await tg.Submit();
                if (!committed) {
                    const detail =
                        itemEntity.LatestResult?.CompleteMessage ||
                        newVersion.LatestResult?.CompleteMessage ||
                        artifactEntity?.LatestResult?.CompleteMessage ||
                        'Transaction submit failed';
                    throw new RemoteOperationError('EXECUTION_ERROR', `Failed to commit SpaceDoc update: ${detail}`);
                }
            } else {
                if (!(await newVersion.Save()) || !newVersion.ID) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        newVersion.LatestResult?.CompleteMessage || 'Failed to save new artifact version.',
                    );
                }
                let updatedArtifactTitle = false;
                try {
                    if (artifactEntity) {
                        if (!(await artifactEntity.Save())) {
                            throw new RemoteOperationError(
                                'EXECUTION_ERROR',
                                artifactEntity.LatestResult?.CompleteMessage || 'Failed to update artifact title.',
                            );
                        }
                        updatedArtifactTitle = true;
                    }
                    itemEntity.ArtifactVersionID = newVersion.ID;
                    if (!(await itemEntity.Save())) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            itemEntity.LatestResult?.CompleteMessage || 'Failed to update SpaceItem active version.',
                        );
                    }
                } catch (innerErr) {
                    if (artifactEntity && updatedArtifactTitle) {
                        try {
                            artifactEntity.Name = previousArtifactName;
                            await artifactEntity.Save();
                        } catch (revertErr) {
                            LogError(
                                `Failed to revert artifact title after SpaceDoc update error: ${revertErr instanceof Error ? revertErr.message : String(revertErr)}`,
                            );
                        }
                    }
                    await safeDeleteEntity(newVersion, 'MJ: Artifact Versions');
                    throw innerErr;
                }
            }

            return { versionId: newVersion.ID };
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(item.ID),
        ArtifactID: NormalizeUUID(artifactId),
        ArtifactVersionID: NormalizeUUID(saved.versionId),
        VersionNumber: nextVersionNumber,
        Title: nextTitle,
    };
}

export async function invokeCollaborationUpdateSpaceDocOperation(
    input: UpdateSpaceDocInput,
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<UpdateSpaceDocResult> {
    return invokeCollaborationShareCheckOperation<UpdateSpaceDocInput, UpdateSpaceDocResult>(
        UPDATE_SPACE_DOC_OPERATION_KEY,
        input,
        provider,
        user,
    );
}

/**
 * Discards an unsaved single-version MJ Doc draft filed in a Space, removing its `SpaceItem`,
 * `MJ: Artifact Versions` v1 row, and `MJ: Artifacts` row atomically without leaving orphaned
 * artifacts. Refuses multi-version documents and documents authored by another user unless
 * the caller holds promote/admin authority in the space.
 */
export async function runDiscardSpaceDocDraft(
    provider: IMetadataProvider,
    actingUser: UserInfo,
    input: DiscardSpaceDocDraftInput,
): Promise<DiscardSpaceDocDraftResult> {
    const auth = validateAuthenticatedCaller(actingUser);
    if (!auth.ok) {
        throw new RemoteOperationError('FORBIDDEN', auth.reason);
    }

    const spaceId = normalizeNoticeUuid(input?.SpaceID);
    const spaceItemId = normalizeNoticeUuid(input?.SpaceItemID);
    if (!spaceId || !spaceItemId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'Valid SpaceID and SpaceItemID are required.');
    }

    const dialect = detectAuditSqlDialect(provider);
    const privilegedUser = await resolvePrivilegedContextUser(provider, actingUser);
    const rv = RunView.FromMetadataProvider(provider);

    const item = await loadSpaceItemRow(rv, spaceItemId, privilegedUser, dialect);
    if (!UUIDsEqual(item.SpaceID, spaceId)) {
        throw new RemoteOperationError('NOT_FOUND', 'SpaceItem does not belong to the requested space.');
    }
    assertItemIsArtifact(provider, item);

    const perms = await resolveSpaceDocPermissions(provider, privilegedUser, actingUser, spaceId, dialect);
    if (!perms.hasReach || !perms.canContribute) {
        throw new RemoteOperationError('FORBIDDEN', 'Caller does not have write access in this space.');
    }
    if (perms.isReadOnlyStatus && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Space is currently read-only.');
    }
    if (item.Band === 'Team' && !perms.canSeeTeamBand) {
        throw new RemoteOperationError('FORBIDDEN', 'Shared-band callers cannot discard Team-band drafts.');
    }

    const artifactId = extractRecordUuid(item.RecordID);
    if (!artifactId) {
        throw new RemoteOperationError('VALIDATION_ERROR', 'SpaceItem does not reference a valid Artifact ID.');
    }

    const artifactRow = await assertCallerHasFiledArtifactAccess(
        provider,
        rv,
        actingUser,
        privilegedUser,
        item,
        artifactId,
        dialect,
        'Edit',
    );

    const isCreator = Boolean(artifactRow.UserID && UUIDsEqual(artifactRow.UserID, auth.userId));
    if (!isCreator && !perms.canPromoteBand && !perms.isOwner && !perms.isAdmin) {
        throw new RemoteOperationError('FORBIDDEN', 'Only the draft creator or a space manager can discard this draft.');
    }

    // Strict draft-only guard: refuse discarding established multi-version documents.
    const versionsRes = await rv.RunView<{ ID: string; VersionNumber: number }>(
        {
            EntityName: ARTIFACT_VERSIONS_ENTITY,
            ExtraFilter: buildUuidEqualsFilter('ArtifactID', artifactId, dialect),
            Fields: ['ID', 'VersionNumber'],
            ResultType: 'simple',
            // row-cap-ok: refuses discard whenever > 1 version exists, so 2 rows is the exact probe bound
            MaxRows: 2,
        },
        privilegedUser,
    );
    if (!versionsRes.Success) {
        throw new RemoteOperationError(
            'EXECUTION_ERROR',
            versionsRes.ErrorMessage || 'Could not inspect document versions before discarding draft.',
        );
    }
    const versions = versionsRes.Results ?? [];
    if (versions.length > 1 || versions.some((v) => v.VersionNumber > 1)) {
        throw new RemoteOperationError('FORBIDDEN', 'Only single-version unsaved drafts can be discarded.');
    }

    const itemsEntity = typeof provider.EntityByName === 'function' ? provider.EntityByName(SPACE_ITEMS_ENTITY) : undefined;
    const isDelegatedToThisItem = Boolean(
        itemsEntity &&
        artifactRow.DelegateEntityID &&
        artifactRow.DelegateRecordID &&
        UUIDsEqual(artifactRow.DelegateEntityID, itemsEntity.ID) &&
        UUIDsEqual(artifactRow.DelegateRecordID, item.ID),
    );
    let canDeleteArtifact = isDelegatedToThisItem;
    if (canDeleteArtifact) {
        const cleanArtifactId = normalizeNoticeUuid(artifactId)!;
        const versionIds = versions
            .map((v) => normalizeNoticeUuid(v.ID))
            .filter((id): id is string => id !== null);
        const recCol = quoteAuditIdentifier('RecordID', dialect);
        const recordCandidates = [
            `ID|${cleanArtifactId}`,
            `ID|${cleanArtifactId.toUpperCase()}`,
            cleanArtifactId,
            cleanArtifactId.toUpperCase(),
        ];
        const refQueries: Array<{
            EntityName: string;
            ExtraFilter: string;
            Fields: string[];
            ResultType: 'simple';
            MaxRows: number;
        }> = [
            {
                EntityName: SPACE_ITEMS_ENTITY,
                ExtraFilter: `${recCol} IN (${recordCandidates.map((r) => `'${r}'`).join(', ')})`,
                Fields: ['ID'],
                ResultType: 'simple',
                // row-cap-ok: checks whether > 1 SpaceItem references this artifact
                MaxRows: 2,
            },
        ];
        let versionSpaceItemIdx = -1;
        if (versionIds.length > 0) {
            versionSpaceItemIdx = refQueries.length;
            refQueries.push({
                EntityName: SPACE_ITEMS_ENTITY,
                ExtraFilter: buildBatchedInFilter('ArtifactVersionID', versionIds, dialect),
                Fields: ['ID'],
                ResultType: 'simple',
                // row-cap-ok: checks whether > 1 SpaceItem pins any version of this artifact
                MaxRows: 2,
            });
        }
        const hasEntity = (name: string): boolean =>
            typeof provider.EntityByName === 'function' && Boolean(provider.EntityByName(name));
        if (hasEntity(RECORD_ARTIFACTS_ENTITY)) {
            refQueries.push({
                EntityName: RECORD_ARTIFACTS_ENTITY,
                ExtraFilter: buildUuidEqualsFilter('ArtifactID', cleanArtifactId, dialect),
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: 1,
            });
        }
        if (versionIds.length > 0 && hasEntity(COLLECTION_ARTIFACTS_ENTITY)) {
            refQueries.push({
                EntityName: COLLECTION_ARTIFACTS_ENTITY,
                ExtraFilter: buildBatchedInFilter('ArtifactVersionID', versionIds, dialect),
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: 1,
            });
        }
        if (versionIds.length > 0 && hasEntity(CONVERSATION_DETAIL_ARTIFACTS_ENTITY)) {
            refQueries.push({
                EntityName: CONVERSATION_DETAIL_ARTIFACTS_ENTITY,
                ExtraFilter: buildBatchedInFilter('ArtifactVersionID', versionIds, dialect),
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: 1,
            });
        }

        const refResults = await rv.RunViews(refQueries, privilegedUser);
        for (let i = 0; i < refQueries.length; i++) {
            const res = refResults[i];
            if (!res?.Success) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    res?.ErrorMessage || `Could not verify ${refQueries[i].EntityName} references before discarding draft.`,
                );
            }
            const rows = (res.Results ?? []) as Array<{ ID: string }>;
            if (i === 0 || i === versionSpaceItemIdx) {
                if (rows.some((r) => !UUIDsEqual(r.ID, item.ID))) {
                    canDeleteArtifact = false;
                }
            } else if (rows.length > 0) {
                canDeleteArtifact = false;
            }
        }
    }

    await ServerOperationScopeManager.Instance.RunWithAuthority(
        {
            operationKey: DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY,
            source: 'ServerEngine',
            userId: auth.userId,
            allowedEntities: canDeleteArtifact
                ? [ARTIFACTS_ENTITY, ARTIFACT_VERSIONS_ENTITY, SPACE_ITEMS_ENTITY]
                : [SPACE_ITEMS_ENTITY],
        },
        async () => {
            const itemEntity = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                SPACE_ITEMS_ENTITY,
                privilegedUser,
            );
            if (!(await itemEntity.Load(item.ID))) {
                throw new RemoteOperationError('NOT_FOUND', 'SpaceItem no longer exists.');
            }
            if (!canDeleteArtifact) {
                if (!(await itemEntity.Delete())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        itemEntity.LatestResult?.CompleteMessage || 'Failed to delete draft SpaceItem.',
                    );
                }
                return;
            }

            if (itemEntity.ArtifactVersionID) {
                itemEntity.ArtifactVersionID = null;
                if (!(await itemEntity.Save())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        itemEntity.LatestResult?.CompleteMessage || 'Failed to clear draft version link.',
                    );
                }
            }

            const artifactEntity = await provider.GetEntityObject<MJArtifactEntity>(
                ARTIFACTS_ENTITY,
                privilegedUser,
            );
            const loadedArtifact = await artifactEntity.Load(artifactId);
            const stillExclusivelyDelegated = Boolean(
                loadedArtifact &&
                itemsEntity &&
                artifactEntity.DelegateEntityID &&
                artifactEntity.DelegateRecordID &&
                UUIDsEqual(artifactEntity.DelegateEntityID, itemsEntity.ID) &&
                UUIDsEqual(artifactEntity.DelegateRecordID, item.ID),
            );
            if (!stillExclusivelyDelegated) {
                if (!(await itemEntity.Delete())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        itemEntity.LatestResult?.CompleteMessage || 'Failed to delete draft SpaceItem.',
                    );
                }
                return;
            }

            if (artifactEntity.DelegateEntityID || artifactEntity.DelegateRecordID) {
                artifactEntity.DelegateEntityID = null;
                artifactEntity.DelegateRecordID = null;
                if (!(await artifactEntity.Save())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        artifactEntity.LatestResult?.CompleteMessage || 'Failed to clear draft delegation link.',
                    );
                }
            }

            for (const ver of versions) {
                const verEntity = await provider.GetEntityObject<MJArtifactVersionEntity>(
                    ARTIFACT_VERSIONS_ENTITY,
                    privilegedUser,
                );
                if (await verEntity.Load(ver.ID)) {
                    if (!(await verEntity.Delete())) {
                        throw new RemoteOperationError(
                            'EXECUTION_ERROR',
                            verEntity.LatestResult?.CompleteMessage || `Failed to delete draft ArtifactVersion ${ver.ID}.`,
                        );
                    }
                }
            }

            if (loadedArtifact) {
                if (!(await artifactEntity.Delete())) {
                    throw new RemoteOperationError(
                        'EXECUTION_ERROR',
                        artifactEntity.LatestResult?.CompleteMessage || `Failed to delete draft Artifact ${artifactId}.`,
                    );
                }
            }

            if (!(await itemEntity.Delete())) {
                throw new RemoteOperationError(
                    'EXECUTION_ERROR',
                    itemEntity.LatestResult?.CompleteMessage || 'Failed to delete draft SpaceItem.',
                );
            }
        },
    );

    return {
        Success: true,
        SpaceItemID: NormalizeUUID(item.ID),
        ArtifactID: NormalizeUUID(artifactId),
    };
}

export async function invokeCollaborationDiscardSpaceDocDraftOperation(
    input: DiscardSpaceDocDraftInput,
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<DiscardSpaceDocDraftResult> {
    return invokeCollaborationShareCheckOperation<DiscardSpaceDocDraftInput, DiscardSpaceDocDraftResult>(
        DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY,
        input,
        provider,
        user,
    );
}

export async function invokeCollaborationShareCheckOperation<TInput, TOutput>(
    operationKey: string,
    input: TInput,
    provider: IMetadataProvider,
    user: UserInfo,
): Promise<TOutput> {
    LoadCollaborationShareCheckOperations();
    const op = MJGlobal.Instance.ClassFactory.CreateInstance<BaseRemotableOperation<TInput, TOutput>>(
        BaseRemotableOperation,
        operationKey,
    );
    if (!op) {
        throw new RemoteOperationError('EXECUTION_ERROR', `Operation '${operationKey}' is not registered.`);
    }
    const result = isRemoteOperationCapableProvider(provider)
        ? await op.Execute(input, { provider, user })
        : await op.ExecuteServer(input, { provider, user, emitProgress: () => {} });
    if (!result.Success || result.Output === undefined) {
        throw new RemoteOperationError(
            result.ResultCode ?? 'EXECUTION_ERROR',
            result.ErrorMessage ?? `Operation '${operationKey}' failed.`,
        );
    }
    return result.Output;
}

@RegisterClass(BaseRemotableOperation, SCAN_SHARE_CHECK_OPERATION_KEY)
export class ScanSpaceItemForShareCheckOperation extends BaseRemotableOperation<
    ScanSpaceItemForShareCheckInput,
    ShareCheckScanResult
> {
    public override readonly OperationKey = SCAN_SHARE_CHECK_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return false;
    }

    protected override async Authorize(
        _input: ScanSpaceItemForShareCheckInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: ScanSpaceItemForShareCheckInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<ShareCheckScanResult> {
        return runScanSpaceItemForShareCheck(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, APPLY_SHARE_CHECK_OPERATION_KEY)
export class ApplyShareCheckAndPromoteOperation extends BaseRemotableOperation<
    ApplyShareCheckAndPromoteInput,
    ApplyShareCheckAndPromoteResult
> {
    public override readonly OperationKey = APPLY_SHARE_CHECK_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [
        ARTIFACTS_ENTITY,
        ARTIFACT_VERSIONS_ENTITY,
        SPACE_ITEMS_ENTITY,
        SPACE_NOTICE_EVENT_ENTITY,
    ] as const;

    protected override async Authorize(
        _input: ApplyShareCheckAndPromoteInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: ApplyShareCheckAndPromoteInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<ApplyShareCheckAndPromoteResult> {
        return runApplyShareCheckAndPromote(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, UNSHARE_SPACE_ITEM_OPERATION_KEY)
export class UnshareSpaceItemOperation extends BaseRemotableOperation<
    UnshareSpaceItemInput,
    UnshareSpaceItemResult
> {
    public override readonly OperationKey = UNSHARE_SPACE_ITEM_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [
        SPACE_ITEMS_ENTITY,
        SPACE_NOTICE_EVENT_ENTITY,
    ] as const;

    protected override async Authorize(
        _input: UnshareSpaceItemInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: UnshareSpaceItemInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<UnshareSpaceItemResult> {
        return runUnshareSpaceItem(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, SET_ACTIVE_AI_VERSION_OPERATION_KEY)
export class SetActiveArtifactVersionForAIOperation extends BaseRemotableOperation<
    SetActiveArtifactVersionForAIInput,
    SetActiveArtifactVersionForAIResult
> {
    public override readonly OperationKey = SET_ACTIVE_AI_VERSION_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [SPACE_ITEMS_ENTITY] as const;

    protected override async Authorize(
        _input: SetActiveArtifactVersionForAIInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: SetActiveArtifactVersionForAIInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<SetActiveArtifactVersionForAIResult> {
        return runSetActiveArtifactVersionForAI(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY)
export class RollbackSpaceDocVersionOperation extends BaseRemotableOperation<
    RollbackSpaceDocVersionInput,
    RollbackSpaceDocVersionResult
> {
    public override readonly OperationKey = ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [
        ARTIFACT_VERSIONS_ENTITY,
        SPACE_ITEMS_ENTITY,
    ] as const;

    protected override async Authorize(
        _input: RollbackSpaceDocVersionInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: RollbackSpaceDocVersionInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<RollbackSpaceDocVersionResult> {
        return runRollbackSpaceDocVersion(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, CREATE_SPACE_DOC_OPERATION_KEY)
export class CreateSpaceDocOperation extends BaseRemotableOperation<
    CreateSpaceDocInput,
    CreateSpaceDocResult
> {
    public override readonly OperationKey = CREATE_SPACE_DOC_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [
        ARTIFACTS_ENTITY,
        ARTIFACT_VERSIONS_ENTITY,
        SPACE_ITEMS_ENTITY,
    ] as const;

    protected override async Authorize(
        _input: CreateSpaceDocInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: CreateSpaceDocInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<CreateSpaceDocResult> {
        return runCreateSpaceDoc(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, UPDATE_SPACE_DOC_OPERATION_KEY)
export class UpdateSpaceDocOperation extends BaseRemotableOperation<
    UpdateSpaceDocInput,
    UpdateSpaceDocResult
> {
    public override readonly OperationKey = UPDATE_SPACE_DOC_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [
        ARTIFACTS_ENTITY,
        ARTIFACT_VERSIONS_ENTITY,
        SPACE_ITEMS_ENTITY,
    ] as const;

    protected override async Authorize(
        _input: UpdateSpaceDocInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: UpdateSpaceDocInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<UpdateSpaceDocResult> {
        return runUpdateSpaceDoc(provider, user, input);
    }
}

@RegisterClass(BaseRemotableOperation, DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY)
export class DiscardSpaceDocDraftOperation extends BaseRemotableOperation<
    DiscardSpaceDocDraftInput,
    DiscardSpaceDocDraftResult
> {
    public override readonly OperationKey = DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY;

    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    public override get GrantsServerWriteAuthority(): boolean {
        return true;
    }

    public override readonly AuthorizedWriteEntities = [
        ARTIFACTS_ENTITY,
        ARTIFACT_VERSIONS_ENTITY,
        SPACE_ITEMS_ENTITY,
    ] as const;

    protected override async Authorize(
        _input: DiscardSpaceDocDraftInput,
        user: UserInfo,
    ): Promise<boolean> {
        const auth = validateAuthenticatedCaller(user);
        if (!auth.ok) {
            throw new RemoteOperationError('FORBIDDEN', auth.reason);
        }
        return true;
    }

    protected override async InternalExecute(
        input: DiscardSpaceDocDraftInput,
        provider: IMetadataProvider,
        user: UserInfo,
        _context: RemoteOpServerContext,
    ): Promise<DiscardSpaceDocDraftResult> {
        return runDiscardSpaceDocDraft(provider, user, input);
    }
}

export function LoadCollaborationShareCheckOperations(): void {
    void ScanSpaceItemForShareCheckOperation;
    void ApplyShareCheckAndPromoteOperation;
    void UnshareSpaceItemOperation;
    void SetActiveArtifactVersionForAIOperation;
    void RollbackSpaceDocVersionOperation;
    void CreateSpaceDocOperation;
    void UpdateSpaceDocOperation;
    void DiscardSpaceDocDraftOperation;
}
