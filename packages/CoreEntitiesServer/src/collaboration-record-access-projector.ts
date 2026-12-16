/**
 * Tier-2 Record Access Projector for BizApps Collaboration (Plan §§6.2, 6.4, 7 Slice 5).
 *
 * Implements the frozen MJ Core `IRecordAccessProjector` contract (`SyncRecordGrants`,
 * `ReconcileAll`, `CheckDrift`) plus uninstall teardown cleanup (`CleanupOnUninstall`),
 * projecting stateful Collaboration domain rules (`Space`, `SpaceItem`, `SpaceChat`,
 * `SpaceNote`, and effective `SpaceTypeStatus` visibility/read-only state) into
 * `__mj.RecordAccessGrant`.
 *
 * Inversion-of-control guarantee:
 * - Every grant emitted by Collaboration tags `SourceEntityID` with the originating
 *   `MJ_BizApps_Collaboration:*` entity ID, even when targeting an upstream Core entity
 *   (`MJ: Files`, `MJ: Conversations`, `MJ: Artifacts`) or sibling app entity.
 * - When `mj app remove bizapps-collaboration` runs, MJ Core's `BuildEntityTeardownPlan`
 *   and `CleanupOnUninstall` delete every row whose `SourceEntityID` belongs to
 *   Collaboration, leaving zero orphaned grants on surviving Core tables.
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    DatabaseProviderBase,
    EntityInfo,
    IMetadataProvider,
    Metadata,
    UserInfo,
} from '@memberjunction/core';
import { BaseSingleton, IsValidUUID, MJGlobal, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';

export const COLLABORATION_SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
export const COLLABORATION_SPACE_MEMBERS_ENTITY = 'MJ_BizApps_Collaboration: Space Members';
export const COLLABORATION_SPACE_ITEMS_ENTITY = 'MJ_BizApps_Collaboration: Space Items';
export const COLLABORATION_SPACE_CHATS_ENTITY = 'MJ_BizApps_Collaboration: Space Chats';
export const COLLABORATION_SPACE_NOTES_ENTITY = 'MJ_BizApps_Collaboration: Space Notes';
export const COLLABORATION_SPACE_TYPE_STATUS_ENTITY = 'MJ_BizApps_Collaboration: Space Type Status';
export const COLLABORATION_SPACE_GRANTS_ENTITY = 'MJ_BizApps_Collaboration: Space Grants';
export const COLLABORATION_CORE_FILES_ENTITY = 'MJ: Files';
export const COLLABORATION_CORE_ARTIFACTS_ENTITY = 'MJ: Artifacts';
export const COLLABORATION_CORE_CONVERSATIONS_ENTITY = 'MJ: Conversations';

export const COLLABORATION_SPACES_ENTITY_ID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB';
export const COLLABORATION_SPACE_MEMBERS_ENTITY_ID = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C';
export const COLLABORATION_SPACE_ITEMS_ENTITY_ID = '41165FEC-A52B-469A-A880-3B108C39A65E';
export const COLLABORATION_SPACE_CHATS_ENTITY_ID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2';
export const COLLABORATION_SPACE_NOTES_ENTITY_ID = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9';
export const COLLABORATION_CORE_CONVERSATIONS_ENTITY_ID = '13248F34-2837-EF11-86D4-6045BDEE16E6';
export const COLLABORATION_CORE_ARTIFACTS_ENTITY_ID = 'F48D2341-8667-40BB-BCA8-87D7F80E16CD';
export const SHARED_ANONYMOUS_USER_ID_LITERAL = '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';

const COLLABORATION_SOURCE_ENTITY_IDS: readonly string[] = [
    COLLABORATION_SPACES_ENTITY_ID,
    COLLABORATION_SPACE_MEMBERS_ENTITY_ID,
    COLLABORATION_SPACE_ITEMS_ENTITY_ID,
    COLLABORATION_SPACE_CHATS_ENTITY_ID,
    COLLABORATION_SPACE_NOTES_ENTITY_ID,
];

const RECORD_ACCESS_KEY_MAX_LENGTH = 350;
const RECORD_ACCESS_SOURCE_KEY_MAX_LENGTH = 250;
const SHA256_SURROGATE_PREFIX = 'sha256:';
const CANONICAL_UUID_PATTERN = /^(?:ID\|)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const CANONICAL_TRIM_REGEX = /^[ \t\r\n\f\v\u00a0]+|[ \t\r\n\f\v\u00a0]+$/g;
const BROADCAST_PRINCIPAL_TYPES: ReadonlySet<string> = new Set(['Everyone', 'Public']);
const DELETE_IN_CHUNK_SIZE = 100;

export type RecordAccessPrincipalType =
    | 'User'
    | 'Role'
    | 'Employee'
    | 'Person'
    | 'Company'
    | 'Organization'
    | 'Space'
    | 'Committee'
    | 'OrgSeat'
    | 'Queue'
    | 'Forum'
    | 'Everyone'
    | 'Public';

export type RecordAccessSourceKind =
    | 'Owner'
    | 'Team'
    | 'Company'
    | 'Organization'
    | 'Visibility'
    | 'ParentInherit'
    | 'AccessControlRule'
    | 'ResourcePermission'
    | 'ArtifactPermission'
    | 'CollectionPermission'
    | 'SpaceItem'
    | 'Delegate'
    | 'Projector';

export type RecordAccessVisibilityTier = 0 | 1 | 2 | 3;

/** Canonical Tier-2 grant projection payload matching MJ Core `RecordAccessEngine.ts`. */
export interface RecordAccessGrantSpec {
    readonly PrincipalType: RecordAccessPrincipalType;
    readonly PrincipalID: string | null;
    readonly CanRead: boolean;
    readonly CanUpdate?: boolean;
    readonly CanDelete?: boolean;
    readonly CanShare?: boolean;
    readonly MaxVisibilityTier: RecordAccessVisibilityTier;
    readonly InheritUpHierarchy?: boolean;
    readonly PropagatesToLinked?: boolean;
    readonly ExpiresAt?: Date | null;
}

/** Per-entity reconciliation summary matching MJ Core `RecordAccessEngine.ts`. */
export interface RecordAccessReconcileResult {
    readonly EntityName: string;
    readonly RecordsScanned: number;
    readonly GrantsUpserted: number;
    readonly GrantsDeleted: number;
}

/** Drift comparison result matching MJ Core `RecordAccessEngine.ts`. */
export interface RecordAccessSourceDriftDetail {
    readonly SourceName: string;
    readonly TargetEntityName: string | null;
    readonly ExpectedCount: number;
    readonly ActualCount: number;
    readonly MissingCount: number;
    readonly OrphanedCount: number;
    readonly StaleCount: number;
    readonly ExpectedChecksum: string;
    readonly ActualChecksum: string;
    readonly HasDrift: boolean;
}

/** Frozen Tier-2 projector contract matching MJ Core `IRecordAccessProjector`. */
export interface IRecordAccessProjector {
    readonly SupportedEntities: readonly string[];
    SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: RecordAccessSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo,
    ): Promise<void>;
    ReconcileAll(contextUser: UserInfo, entityName?: string): Promise<RecordAccessReconcileResult>;
    CheckDrift?(contextUser: UserInfo, entityName?: string): Promise<readonly RecordAccessSourceDriftDetail[]>;
}

export type CollaborationSqlParam = string | number | boolean | Date | null;

/** Minimal dual-dialect SQL execution surface compatible with MJ Core `RecordAccessSqlExecutor`. */
export interface CollaborationRecordAccessSqlExecutor {
    readonly PlatformKey: 'sqlserver' | 'postgresql' | 'mssql';
    readonly Entities: EntityInfo[];
    EntityByName(name: string): EntityInfo | undefined;
    ExecuteSQL<T>(
        query: string,
        parameters?: CollaborationSqlParam[],
        options?: { description?: string; ignoreLogging?: boolean; isMutation?: boolean },
        contextUser?: UserInfo,
    ): Promise<Array<T>>;
    BeginTransaction(): Promise<void>;
    CommitTransaction(): Promise<void>;
    RollbackTransaction(): Promise<void>;
}

export interface CanonicalRecordKey {
    readonly RecordUUID: string | null;
    readonly RecordKey: string;
}

export interface EffectiveSpaceStatusSnapshot {
    readonly SpaceID: string;
    readonly Visible: boolean;
    readonly ReadOnly: boolean;
}

export interface SpaceProjectionInput {
    readonly ID: string;
    readonly SpaceTypeID: string;
    readonly OwnerID: string;
    readonly StatusID: string | null;
    readonly ClosedAt: Date | string | null;
}

export interface SpaceTypeStatusProjectionInput {
    readonly ID: string;
    readonly SpaceTypeID: string;
    readonly Sequence: number;
    readonly IsDefault: boolean;
    readonly IsTerminal: boolean;
    readonly Visible: boolean;
    readonly ReadOnly: boolean;
}

export interface SpaceItemProjectionInput {
    readonly ID: string;
    readonly SpaceID: string;
    readonly EntityID: string;
    readonly RecordID: string;
    readonly Band: 'Team' | 'Shared';
    readonly ArtifactVersionID?: string | null;
    readonly ArtifactID?: string | null;
}

export interface SpaceChatProjectionInput {
    readonly ID: string;
    readonly SpaceID: string;
    readonly ConversationID: string;
    readonly Kind: 'General' | 'Private' | 'Topic' | 'Assistant' | 'Direct';
    readonly Status: string;
    readonly OwnerUserID: string | null;
    readonly ParticipantUserID?: string | null;
}

export interface SpaceNoteProjectionInput {
    readonly ID: string;
    readonly SpaceID: string;
    readonly Band: 'Team' | 'Shared';
    readonly Visibility: 'Space' | 'Private';
    readonly AuthorUserID: string;
}

export interface ProjectedGrantTarget {
    readonly TargetEntityID: string;
    readonly RecordKey: string;
    readonly SourceKind: RecordAccessSourceKind;
    readonly SourceEntityID: string;
    readonly SourceRecordKey: string;
    readonly Grants: readonly RecordAccessGrantSpec[];
}

export interface CollaborationUninstallCleanupResult {
    readonly GrantsDeleted: number;
    readonly MembershipsDeleted: number;
    readonly ClosuresDeleted: number;
}

interface ExistingGrantRow {
    ID: string;
    EntityID: string;
    RecordUUID: string | null;
    RecordKey: string;
    PrincipalType: RecordAccessPrincipalType;
    PrincipalID: string | null;
    CanRead: boolean | number;
    CanUpdate: boolean | number;
    CanDelete: boolean | number;
    CanShare: boolean | number;
    MaxVisibilityTier: number;
    InheritUpHierarchy: boolean | number;
    PropagatesToLinked: boolean | number;
    SourceKind: RecordAccessSourceKind;
    SourceEntityID: string | null;
    SourceRecordKey: string | null;
    ExpiresAt: Date | string | null;
}

interface NormalizedGrantRow {
    readonly PrincipalType: RecordAccessPrincipalType;
    readonly PrincipalID: string | null;
    readonly CanRead: boolean;
    readonly CanUpdate: boolean;
    readonly CanDelete: boolean;
    readonly CanShare: boolean;
    readonly MaxVisibilityTier: RecordAccessVisibilityTier;
    readonly InheritUpHierarchy: boolean;
    readonly PropagatesToLinked: boolean;
    readonly ExpiresAt: Date | null;
}

/**
 * Normalizes a raw target record key (`<uuid>`, `'ID|<uuid>'`, composite key, or > 350 UTF-8 bytes)
 * matching MJ Core `CanonicalizeRecordKeyAndUUID` bit-for-bit.
 */
export function CanonicalizeCollaborationRecordKey(rawKey: string): CanonicalRecordKey {
    const trimmed = typeof rawKey === 'string' ? rawKey.replace(CANONICAL_TRIM_REGEX, '') : '';
    if (trimmed.length === 0) {
        throw new Error('CollaborationRecordAccessProjector: recordKey must be a non-empty string.');
    }
    const uuidMatch = CANONICAL_UUID_PATTERN.exec(trimmed);
    if (uuidMatch) {
        const canonicalUuid = NormalizeUUID(uuidMatch[1]);
        return {
            RecordUUID: canonicalUuid,
            RecordKey: canonicalUuid,
        };
    }
    const normalizedRaw = trimmed.toLowerCase();
    if (Buffer.byteLength(normalizedRaw, 'utf8') <= RECORD_ACCESS_KEY_MAX_LENGTH) {
        return {
            RecordUUID: null,
            RecordKey: normalizedRaw,
        };
    }
    const digest = createHash('sha256').update(normalizedRaw, 'utf8').digest('hex');
    return {
        RecordUUID: null,
        RecordKey: `${SHA256_SURROGATE_PREFIX}${digest}`,
    };
}

/**
 * Normalizes a provenance source record key bounded to `RecordAccessGrant.SourceRecordKey` (250 bytes).
 */
export function CanonicalizeCollaborationSourceKey(rawKey: string): string {
    const trimmed = typeof rawKey === 'string' ? rawKey.replace(CANONICAL_TRIM_REGEX, '') : '';
    if (trimmed.length === 0) {
        throw new Error('CollaborationRecordAccessProjector: sourceRecordKey must be a non-empty string.');
    }
    const uuidMatch = CANONICAL_UUID_PATTERN.exec(trimmed);
    if (uuidMatch) {
        return NormalizeUUID(uuidMatch[1]);
    }
    const normalizedRaw = trimmed.toLowerCase();
    if (Buffer.byteLength(normalizedRaw, 'utf8') <= RECORD_ACCESS_SOURCE_KEY_MAX_LENGTH) {
        return normalizedRaw;
    }
    const digest = createHash('sha256').update(normalizedRaw, 'utf8').digest('hex');
    return `${SHA256_SURROGATE_PREFIX}${digest}`;
}

/**
 * Resolves effective `(Visible, ReadOnly)` status for a Space from its `SpaceTypeStatus` list,
 * matching the retired SQL `fnCollaborationSpaceStatuses` and `@mj-biz-apps/collaboration-core` rules.
 */
export function ResolveEffectiveSpaceStatus(
    space: SpaceProjectionInput,
    statuses: readonly SpaceTypeStatusProjectionInput[],
): EffectiveSpaceStatusSnapshot {
    if (space.StatusID) {
        const named = statuses.find((st) => UUIDsEqual(st.ID, space.StatusID));
        if (named) {
            return {
                SpaceID: NormalizeUUID(space.ID),
                Visible: Boolean(named.Visible),
                ReadOnly: Boolean(named.ReadOnly),
            };
        }
    }

    const isClosed = space.ClosedAt !== null && space.ClosedAt !== undefined && String(space.ClosedAt).trim().length > 0;
    const typeStatuses = statuses
        .filter((st) => UUIDsEqual(st.SpaceTypeID, space.SpaceTypeID))
        .sort((a, b) => a.Sequence - b.Sequence);

    const derived = isClosed
        ? typeStatuses.find((st) => st.IsTerminal)
        : typeStatuses.find((st) => st.IsDefault);

    if (derived) {
        return {
            SpaceID: NormalizeUUID(space.ID),
            Visible: Boolean(derived.Visible),
            ReadOnly: Boolean(derived.ReadOnly),
        };
    }

    return {
        SpaceID: NormalizeUUID(space.ID),
        Visible: true,
        ReadOnly: isClosed,
    };
}

/** Computes desired `RecordAccessGrant` projections for a single `Space` row. */
export function ComputeSpaceProjectedGrants(
    space: SpaceProjectionInput,
    status: EffectiveSpaceStatusSnapshot,
): readonly ProjectedGrantTarget[] {
    const spaceKey = NormalizeUUID(space.ID);
    const targets: ProjectedGrantTarget[] = [];

    const ownerGrants: RecordAccessGrantSpec[] = [];
    if (space.OwnerID && IsValidUUID(space.OwnerID) && !UUIDsEqual(space.OwnerID, SHARED_ANONYMOUS_USER_ID_LITERAL)) {
        ownerGrants.push({
            PrincipalType: 'User',
            PrincipalID: NormalizeUUID(space.OwnerID),
            CanRead: true,
            CanUpdate: true,
            CanDelete: false,
            CanShare: true,
            MaxVisibilityTier: 0,
            InheritUpHierarchy: false,
            PropagatesToLinked: true,
        });
    }
    targets.push({
        TargetEntityID: COLLABORATION_SPACES_ENTITY_ID,
        RecordKey: spaceKey,
        SourceKind: 'Owner',
        SourceEntityID: COLLABORATION_SPACES_ENTITY_ID,
        SourceRecordKey: spaceKey,
        Grants: ownerGrants,
    });

    const projectorGrants: RecordAccessGrantSpec[] = status.Visible
        ? [
              {
                  PrincipalType: 'Space',
                  PrincipalID: spaceKey,
                  CanRead: true,
                  CanUpdate: !status.ReadOnly,
                  CanDelete: false,
                  CanShare: false,
                  MaxVisibilityTier: 2,
                  InheritUpHierarchy: true,
                  PropagatesToLinked: true,
              },
          ]
        : [];

    targets.push({
        TargetEntityID: COLLABORATION_SPACES_ENTITY_ID,
        RecordKey: spaceKey,
        SourceKind: 'Projector',
        SourceEntityID: COLLABORATION_SPACES_ENTITY_ID,
        SourceRecordKey: spaceKey,
        Grants: projectorGrants,
    });

    return targets;
}

/**
 * Computes desired `RecordAccessGrant` projections for a `SpaceItem`:
 * - `Band = 'Team'`   -> `MaxVisibilityTier = 1` (visible to Team-band members only)
 * - `Band = 'Shared'` -> `MaxVisibilityTier = 2` (visible to both Team and Shared external participants)
 * - `status.Visible = false` -> emits empty grants (hides item & target record from Space principal)
 * - Projects onto BOTH the `SpaceItem` row AND the linked polymorphic target `(EntityID, RecordID)`
 *   (plus parent `MJ: Artifacts` when `ArtifactVersionID` / `ArtifactID` is linked).
 */
export function ComputeSpaceItemProjectedGrants(
    item: SpaceItemProjectionInput,
    status: EffectiveSpaceStatusSnapshot,
): readonly ProjectedGrantTarget[] {
    const itemKey = NormalizeUUID(item.ID);
    const spaceKey = NormalizeUUID(item.SpaceID);
    const tier: RecordAccessVisibilityTier = item.Band === 'Shared' ? 2 : 1;

    const grantList: RecordAccessGrantSpec[] = status.Visible
        ? [
              {
                  PrincipalType: 'Space',
                  PrincipalID: spaceKey,
                  CanRead: true,
                  CanUpdate: !status.ReadOnly,
                  CanDelete: false,
                  CanShare: false,
                  MaxVisibilityTier: tier,
                  InheritUpHierarchy: true,
                  PropagatesToLinked: true,
              },
          ]
        : [];

    const targets: ProjectedGrantTarget[] = [
        {
            TargetEntityID: COLLABORATION_SPACE_ITEMS_ENTITY_ID,
            RecordKey: itemKey,
            SourceKind: 'SpaceItem',
            SourceEntityID: COLLABORATION_SPACE_ITEMS_ENTITY_ID,
            SourceRecordKey: itemKey,
            Grants: grantList,
        },
    ];

    if (
        item.EntityID &&
        IsValidUUID(item.EntityID) &&
        !UUIDsEqual(item.EntityID, COLLABORATION_SPACE_ITEMS_ENTITY_ID) &&
        typeof item.RecordID === 'string' &&
        item.RecordID.trim().length > 0
    ) {
        targets.push({
            TargetEntityID: item.EntityID.toUpperCase(),
            RecordKey: item.RecordID,
            SourceKind: 'SpaceItem',
            SourceEntityID: COLLABORATION_SPACE_ITEMS_ENTITY_ID,
            SourceRecordKey: itemKey,
            Grants: grantList,
        });
    }

    if (item.ArtifactID && IsValidUUID(item.ArtifactID)) {
        const artifactGrants: RecordAccessGrantSpec[] = status.Visible
            ? [
                  {
                      PrincipalType: 'Space',
                      PrincipalID: spaceKey,
                      CanRead: true,
                      CanUpdate: false,
                      CanDelete: false,
                      CanShare: false,
                      MaxVisibilityTier: tier,
                      InheritUpHierarchy: true,
                      PropagatesToLinked: true,
                  },
              ]
            : [];

        targets.push({
            TargetEntityID: COLLABORATION_CORE_ARTIFACTS_ENTITY_ID,
            RecordKey: NormalizeUUID(item.ArtifactID),
            SourceKind: 'SpaceItem',
            SourceEntityID: COLLABORATION_SPACE_ITEMS_ENTITY_ID,
            SourceRecordKey: `${itemKey}|artifact`,
            Grants: artifactGrants,
        });
    }

    return targets;
}

/**
 * Computes desired `RecordAccessGrant` projections for a `SpaceChat`:
 * - `General` / `Topic` -> `(PrincipalType = 'Space', MaxVisibilityTier = 2)`
 * - `Private`           -> `(PrincipalType = 'Space', MaxVisibilityTier = 1)`
 * - `Assistant`         -> `(PrincipalType = 'User', PrincipalID = OwnerUserID, MaxVisibilityTier = 0)`
 * Projects identically onto both `SpaceChat` and its linked `MJ: Conversations` record.
 */
export function ComputeSpaceChatProjectedGrants(
    chat: SpaceChatProjectionInput,
    status: EffectiveSpaceStatusSnapshot,
    activeSpaceMemberUserIds?: ReadonlySet<string>,
): readonly ProjectedGrantTarget[] {
    const chatKey = NormalizeUUID(chat.ID);
    const spaceKey = NormalizeUUID(chat.SpaceID);
    const canWrite = !status.ReadOnly && chat.Status === 'Active';

    const grantList: RecordAccessGrantSpec[] = [];
    if (status.Visible) {
        if (chat.Kind === 'Assistant' || chat.Kind === 'Direct') {
            const candidateIds: Array<string | null | undefined> =
                chat.Kind === 'Direct' ? [chat.OwnerUserID, chat.ParticipantUserID] : [chat.OwnerUserID];
            const added = new Set<string>();
            for (const rawUid of candidateIds) {
                if (
                    rawUid &&
                    IsValidUUID(rawUid) &&
                    !UUIDsEqual(rawUid, SHARED_ANONYMOUS_USER_ID_LITERAL)
                ) {
                    const normalizedUid = NormalizeUUID(rawUid);
                    if (
                        chat.Kind === 'Direct' &&
                        activeSpaceMemberUserIds !== undefined &&
                        !activeSpaceMemberUserIds.has(normalizedUid)
                    ) {
                        continue;
                    }
                    if (added.has(normalizedUid)) continue;
                    added.add(normalizedUid);
                    grantList.push({
                        PrincipalType: 'User',
                        PrincipalID: normalizedUid,
                        CanRead: true,
                        CanUpdate: canWrite,
                        CanDelete: false,
                        CanShare: false,
                        MaxVisibilityTier: 0,
                        InheritUpHierarchy: false,
                        PropagatesToLinked: true,
                    });
                }
            }
        } else {
            const tier: RecordAccessVisibilityTier = chat.Kind === 'Private' ? 1 : 2;
            grantList.push({
                PrincipalType: 'Space',
                PrincipalID: spaceKey,
                CanRead: true,
                CanUpdate: canWrite,
                CanDelete: false,
                CanShare: false,
                MaxVisibilityTier: tier,
                InheritUpHierarchy: true,
                PropagatesToLinked: true,
            });
        }
    }

    const targets: ProjectedGrantTarget[] = [
        {
            TargetEntityID: COLLABORATION_SPACE_CHATS_ENTITY_ID,
            RecordKey: chatKey,
            SourceKind: 'Projector',
            SourceEntityID: COLLABORATION_SPACE_CHATS_ENTITY_ID,
            SourceRecordKey: chatKey,
            Grants: grantList,
        },
    ];

    if (chat.ConversationID && IsValidUUID(chat.ConversationID)) {
        targets.push({
            TargetEntityID: COLLABORATION_CORE_CONVERSATIONS_ENTITY_ID,
            RecordKey: NormalizeUUID(chat.ConversationID),
            SourceKind: 'Projector',
            SourceEntityID: COLLABORATION_SPACE_CHATS_ENTITY_ID,
            SourceRecordKey: chatKey,
            Grants: grantList,
        });
    }

    return targets;
}

/** Computes desired `RecordAccessGrant` projections for a `SpaceNote`. */
export function ComputeSpaceNoteProjectedGrants(
    note: SpaceNoteProjectionInput,
    status: EffectiveSpaceStatusSnapshot,
): readonly ProjectedGrantTarget[] {
    const noteKey = NormalizeUUID(note.ID);
    const spaceKey = NormalizeUUID(note.SpaceID);
    const targets: ProjectedGrantTarget[] = [];

    const ownerGrants: RecordAccessGrantSpec[] = [];
    if (note.AuthorUserID && IsValidUUID(note.AuthorUserID) && !UUIDsEqual(note.AuthorUserID, SHARED_ANONYMOUS_USER_ID_LITERAL)) {
        ownerGrants.push({
            PrincipalType: 'User',
            PrincipalID: NormalizeUUID(note.AuthorUserID),
            CanRead: true,
            CanUpdate: true,
            CanDelete: true,
            CanShare: false,
            MaxVisibilityTier: 0,
            InheritUpHierarchy: false,
            PropagatesToLinked: false,
        });
    }
    targets.push({
        TargetEntityID: COLLABORATION_SPACE_NOTES_ENTITY_ID,
        RecordKey: noteKey,
        SourceKind: 'Owner',
        SourceEntityID: COLLABORATION_SPACE_NOTES_ENTITY_ID,
        SourceRecordKey: noteKey,
        Grants: ownerGrants,
    });

    const spaceGrants: RecordAccessGrantSpec[] =
        status.Visible && note.Visibility === 'Space'
            ? [
                  {
                      PrincipalType: 'Space',
                      PrincipalID: spaceKey,
                      CanRead: true,
                      CanUpdate: false,
                      CanDelete: false,
                      CanShare: false,
                      MaxVisibilityTier: note.Band === 'Shared' ? 2 : 1,
                      InheritUpHierarchy: true,
                      PropagatesToLinked: false,
                  },
              ]
            : [];

    targets.push({
        TargetEntityID: COLLABORATION_SPACE_NOTES_ENTITY_ID,
        RecordKey: noteKey,
        SourceKind: 'Projector',
        SourceEntityID: COLLABORATION_SPACE_NOTES_ENTITY_ID,
        SourceRecordKey: noteKey,
        Grants: spaceGrants,
    });

    return targets;
}

function isPostgresPlatform(platform: string | undefined): boolean {
    return (platform ?? '').trim().toLowerCase() === 'postgresql';
}

function toBool(val: boolean | number | null | undefined): boolean {
    return val === true || val === 1;
}

function normalizeDate(val: Date | string | null | undefined): Date | null {
    if (val === null || val === undefined) return null;
    const dt = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(dt.getTime())) {
        throw new Error(`CollaborationRecordAccessProjector: invalid ExpiresAt '${String(val)}'.`);
    }
    return dt;
}

function datesEqual(a: Date | null, b: Date | null): boolean {
    if (a === null && b === null) return true;
    if (a === null || b === null) return false;
    return a.getTime() === b.getTime();
}

function validateAndCoalesceGrants(grants: readonly RecordAccessGrantSpec[]): NormalizedGrantRow[] {
    const coalesced = new Map<string, NormalizedGrantRow>();
    for (const grant of grants) {
        const isBroadcast = BROADCAST_PRINCIPAL_TYPES.has(grant.PrincipalType);
        let normalizedPrincipalId: string | null = null;
        if (isBroadcast) {
            if (grant.PrincipalID !== null && grant.PrincipalID !== undefined && grant.PrincipalID.trim().length > 0) {
                throw new Error(`CollaborationRecordAccessProjector: PrincipalType '${grant.PrincipalType}' requires PrincipalID to be null.`);
            }
        } else {
            if (!grant.PrincipalID || !IsValidUUID(grant.PrincipalID)) {
                throw new Error(`CollaborationRecordAccessProjector: PrincipalType '${grant.PrincipalType}' requires a valid UUID PrincipalID.`);
            }
            normalizedPrincipalId = NormalizeUUID(grant.PrincipalID);
        }

        const next: NormalizedGrantRow = {
            PrincipalType: grant.PrincipalType,
            PrincipalID: normalizedPrincipalId,
            CanRead: Boolean(grant.CanRead),
            CanUpdate: Boolean(grant.CanUpdate),
            CanDelete: Boolean(grant.CanDelete),
            CanShare: Boolean(grant.CanShare),
            MaxVisibilityTier: grant.MaxVisibilityTier,
            InheritUpHierarchy: Boolean(grant.InheritUpHierarchy),
            PropagatesToLinked: grant.PropagatesToLinked !== false,
            ExpiresAt: normalizeDate(grant.ExpiresAt),
        };

        const mapKey = `${next.PrincipalType}|${next.PrincipalID ?? 'NULL'}`;
        const prev = coalesced.get(mapKey);
        if (!prev) {
            coalesced.set(mapKey, next);
        } else {
            const combinedTier = Math.max(prev.MaxVisibilityTier, next.MaxVisibilityTier) as RecordAccessVisibilityTier;
            const combinedExpiry =
                prev.ExpiresAt === null || next.ExpiresAt === null
                    ? null
                    : prev.ExpiresAt.getTime() >= next.ExpiresAt.getTime()
                      ? prev.ExpiresAt
                      : next.ExpiresAt;
            coalesced.set(mapKey, {
                PrincipalType: prev.PrincipalType,
                PrincipalID: prev.PrincipalID,
                CanRead: prev.CanRead || next.CanRead,
                CanUpdate: prev.CanUpdate || next.CanUpdate,
                CanDelete: prev.CanDelete || next.CanDelete,
                CanShare: prev.CanShare || next.CanShare,
                MaxVisibilityTier: combinedTier,
                InheritUpHierarchy: prev.InheritUpHierarchy || next.InheritUpHierarchy,
                PropagatesToLinked: prev.PropagatesToLinked || next.PropagatesToLinked,
                ExpiresAt: combinedExpiry,
            });
        }
    }
    return [...coalesced.values()];
}

function grantRowMatches(
    existing: ExistingGrantRow,
    desired: NormalizedGrantRow,
    expectedUuid: string | null,
): boolean {
    const existingUuid = existing.RecordUUID ? NormalizeUUID(existing.RecordUUID) : null;
    const desiredUuid = expectedUuid ? NormalizeUUID(expectedUuid) : null;
    if (existingUuid !== desiredUuid) return false;
    return (
        toBool(existing.CanRead) === desired.CanRead &&
        toBool(existing.CanUpdate) === desired.CanUpdate &&
        toBool(existing.CanDelete) === desired.CanDelete &&
        toBool(existing.CanShare) === desired.CanShare &&
        Number(existing.MaxVisibilityTier) === desired.MaxVisibilityTier &&
        toBool(existing.InheritUpHierarchy) === desired.InheritUpHierarchy &&
        toBool(existing.PropagatesToLinked) === desired.PropagatesToLinked &&
        datesEqual(normalizeDate(existing.ExpiresAt), desired.ExpiresAt)
    );
}

class DialectParamBuilder {
    public readonly Params: CollaborationSqlParam[] = [];
    private readonly _isPg: boolean;

    constructor(isPg: boolean) {
        this._isPg = isPg;
    }

    public Bind(val: CollaborationSqlParam): string {
        this.Params.push(val);
        return this._isPg ? `$${this.Params.length}` : `@p${this.Params.length - 1}`;
    }
}

function computeGrantSignature(row: {
    EntityID: string;
    RecordKey: string;
    PrincipalType: string;
    PrincipalID: string | null;
    CanRead: boolean;
    CanUpdate: boolean;
    CanDelete: boolean;
    CanShare: boolean;
    MaxVisibilityTier: number;
    InheritUpHierarchy: boolean;
    PropagatesToLinked: boolean;
    SourceKind: string;
    SourceEntityID: string;
    SourceRecordKey: string;
    ExpiresAt: Date | null;
}): string {
    return [
        NormalizeUUID(row.EntityID),
        row.RecordKey.toLowerCase(),
        row.PrincipalType,
        row.PrincipalID ? NormalizeUUID(row.PrincipalID) : 'NULL',
        row.CanRead ? '1' : '0',
        row.CanUpdate ? '1' : '0',
        row.CanDelete ? '1' : '0',
        row.CanShare ? '1' : '0',
        String(row.MaxVisibilityTier),
        row.InheritUpHierarchy ? '1' : '0',
        row.PropagatesToLinked ? '1' : '0',
        row.SourceKind,
        NormalizeUUID(row.SourceEntityID),
        row.SourceRecordKey.toLowerCase(),
        row.ExpiresAt ? row.ExpiresAt.toISOString() : 'NULL',
    ].join('|');
}

function hashSignatures(sigs: readonly string[]): string {
    const sorted = [...sigs].sort();
    return createHash('sha256').update(sorted.join('\n'), 'utf8').digest('hex');
}

/**
 * Tier-2 `IRecordAccessProjector` singleton for BizApps Collaboration.
 */
export class CollaborationRecordAccessProjector
    extends BaseSingleton<CollaborationRecordAccessProjector>
    implements IRecordAccessProjector
{
    public readonly SupportedEntities: readonly string[] = [
        COLLABORATION_SPACES_ENTITY,
        COLLABORATION_SPACE_ITEMS_ENTITY,
        COLLABORATION_SPACE_CHATS_ENTITY,
        COLLABORATION_SPACE_NOTES_ENTITY,
        COLLABORATION_SPACE_TYPE_STATUS_ENTITY,
        COLLABORATION_CORE_FILES_ENTITY,
        COLLABORATION_CORE_ARTIFACTS_ENTITY,
        COLLABORATION_CORE_CONVERSATIONS_ENTITY,
    ];

    private _overrideExecutor: CollaborationRecordAccessSqlExecutor | null = null;

    public static get Instance(): CollaborationRecordAccessProjector {
        return super.getInstance<CollaborationRecordAccessProjector>();
    }

    /** Injects a custom SQL executor (used by unit tests and custom hosts). */
    public SetExecutorForTesting(executor: CollaborationRecordAccessSqlExecutor | null): void {
        this._overrideExecutor = executor;
    }

    /**
     * Atomically replaces all grants in `__mj.RecordAccessGrant` matching
     * `(entityName, recordKey, sourceKind, sourceEntityName, sourceRecordKey)` with `grants`.
     */
    public async SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: RecordAccessSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo,
        executor?: CollaborationRecordAccessSqlExecutor,
    ): Promise<void> {
        const sqlExec = this.resolveExecutor(executor);
        const targetEntity = sqlExec.EntityByName(entityName);
        if (!targetEntity) {
            throw new Error(`CollaborationRecordAccessProjector.SyncRecordGrants: unknown target entity '${entityName}'.`);
        }
        const sourceEntity = sqlExec.EntityByName(sourceEntityName);
        if (!sourceEntity) {
            throw new Error(`CollaborationRecordAccessProjector.SyncRecordGrants: unknown source entity '${sourceEntityName}'.`);
        }
        await this.syncGrantsByIds(
            sqlExec,
            targetEntity.ID,
            recordKey,
            sourceKind,
            sourceEntity.ID,
            sourceRecordKey,
            grants,
            contextUser,
            true,
        );
    }

    /**
     * Reconciles all Collaboration Tier-2 grants (`Space`, `SpaceItem`, `SpaceChat`, `SpaceNote`)
     * idempotently inside a single database transaction. Re-running when already in sync produces
     * `GrantsUpserted = 0, GrantsDeleted = 0`.
     */
    public async ReconcileAll(
        contextUser: UserInfo,
        entityName?: string,
        executor?: CollaborationRecordAccessSqlExecutor,
    ): Promise<RecordAccessReconcileResult> {
        const sqlExec = this.resolveExecutor(executor);
        const targetScope = this.resolveReconcileScope(entityName);
        const isPg = isPostgresPlatform(sqlExec.PlatformKey);
        const schema = isPg ? '__mj_bizappscollaboration' : '[__mj_BizAppsCollaboration]';
        const coreSchema = isPg ? '__mj' : '[__mj]';
        const q = (ident: string): string => (isPg ? `"${ident}"` : `[${ident}]`);

        // Note: ReconcileAll intentionally does NOT start a nested transaction because MJ Core's
        // RecordAccessEngine.ReconcileAll already wraps all registered Tier-2 projectors in an
        // outer transaction. Each statement executes inside the caller's active transaction (if any).
        const statuses = await sqlExec.ExecuteSQL<SpaceTypeStatusProjectionInput>(
            `SELECT ${q('ID')}, ${q('SpaceTypeID')}, ${q('Sequence')}, ${q('IsDefault')}, ${q('IsTerminal')}, ${q('Visible')}, ${q('ReadOnly')} FROM ${schema}.${q('SpaceTypeStatus')}`,
            [],
            { description: 'CollaborationReconcileAll load SpaceTypeStatus', ignoreLogging: true },
            contextUser,
        );
        const spaces = await sqlExec.ExecuteSQL<SpaceProjectionInput>(
            `SELECT ${q('ID')}, ${q('SpaceTypeID')}, ${q('OwnerID')}, ${q('StatusID')}, ${q('ClosedAt')} FROM ${schema}.${q('Space')}`,
            [],
            { description: 'CollaborationReconcileAll load Space', ignoreLogging: true },
            contextUser,
        );

        const statusBySpace = new Map<string, EffectiveSpaceStatusSnapshot>();
        for (const s of spaces) {
            statusBySpace.set(NormalizeUUID(s.ID), ResolveEffectiveSpaceStatus(s, statuses));
        }

        const desiredTargets: ProjectedGrantTarget[] = [];
        const activeSourceEntityIds: string[] = [];
        let recordsScanned = 0;

        if (targetScope.includeSpaces) {
            activeSourceEntityIds.push(COLLABORATION_SPACES_ENTITY_ID);
            for (const s of spaces) {
                recordsScanned++;
                const st = statusBySpace.get(NormalizeUUID(s.ID))!;
                desiredTargets.push(...ComputeSpaceProjectedGrants(s, st));
            }
        }

        if (targetScope.includeItems) {
            activeSourceEntityIds.push(COLLABORATION_SPACE_ITEMS_ENTITY_ID);
            const items = await sqlExec.ExecuteSQL<SpaceItemProjectionInput>(
                `SELECT si.${q('ID')}, si.${q('SpaceID')}, si.${q('EntityID')}, si.${q('RecordID')}, si.${q('Band')}, si.${q('ArtifactVersionID')}, av.${q('ArtifactID')} ` +
                    `FROM ${schema}.${q('SpaceItem')} AS si ` +
                    `LEFT JOIN ${coreSchema}.${q('ArtifactVersion')} AS av ON av.${q('ID')} = si.${q('ArtifactVersionID')}`,
                [],
                { description: 'CollaborationReconcileAll load SpaceItem', ignoreLogging: true },
                contextUser,
            );
            for (const item of items) {
                recordsScanned++;
                const st = statusBySpace.get(NormalizeUUID(item.SpaceID)) ?? {
                    SpaceID: NormalizeUUID(item.SpaceID),
                    Visible: false,
                    ReadOnly: true,
                };
                desiredTargets.push(...ComputeSpaceItemProjectedGrants(item, st));
            }
        }

        if (targetScope.includeChats) {
            activeSourceEntityIds.push(COLLABORATION_SPACE_CHATS_ENTITY_ID);
            const chats = await sqlExec.ExecuteSQL<SpaceChatProjectionInput>(
                `SELECT ${q('ID')}, ${q('SpaceID')}, ${q('ConversationID')}, ${q('Kind')}, ${q('Status')}, ${q('OwnerUserID')}, ${q('ParticipantUserID')} FROM ${schema}.${q('SpaceChat')}`,
                [],
                { description: 'CollaborationReconcileAll load SpaceChat', ignoreLogging: true },
                contextUser,
            );
            const hasDirectChats = chats.some((c) => c.Kind === 'Direct');
            const activeMembersBySpace = hasDirectChats
                ? await this.loadActiveReachableMembersBySpace(sqlExec, coreSchema, q, contextUser)
                : undefined;
            for (const chat of chats) {
                recordsScanned++;
                const normalizedSpaceId = NormalizeUUID(chat.SpaceID);
                const st = statusBySpace.get(normalizedSpaceId) ?? {
                    SpaceID: normalizedSpaceId,
                    Visible: false,
                    ReadOnly: true,
                };
                const activeSet =
                    chat.Kind === 'Direct' && activeMembersBySpace
                        ? (activeMembersBySpace.get(normalizedSpaceId) ?? new Set<string>())
                        : undefined;
                desiredTargets.push(...ComputeSpaceChatProjectedGrants(chat, st, activeSet));
            }
        }

        if (targetScope.includeNotes) {
            activeSourceEntityIds.push(COLLABORATION_SPACE_NOTES_ENTITY_ID);
            const notes = await sqlExec.ExecuteSQL<SpaceNoteProjectionInput>(
                `SELECT ${q('ID')}, ${q('SpaceID')}, ${q('Band')}, ${q('Visibility')}, ${q('AuthorUserID')} FROM ${schema}.${q('SpaceNote')}`,
                [],
                { description: 'CollaborationReconcileAll load SpaceNote', ignoreLogging: true },
                contextUser,
            );
            for (const note of notes) {
                recordsScanned++;
                const st = statusBySpace.get(NormalizeUUID(note.SpaceID)) ?? {
                    SpaceID: NormalizeUUID(note.SpaceID),
                    Visible: false,
                    ReadOnly: true,
                };
                desiredTargets.push(...ComputeSpaceNoteProjectedGrants(note, st));
            }
        }

        let grantsUpserted = 0;
        let grantsDeleted = 0;

        const activePartitionKeys = new Set<string>();
        for (const target of desiredTargets) {
            const canonicalRec = CanonicalizeCollaborationRecordKey(target.RecordKey);
            const canonicalSrc = CanonicalizeCollaborationSourceKey(target.SourceRecordKey);
            activePartitionKeys.add(
                `${NormalizeUUID(target.TargetEntityID)}|${canonicalRec.RecordKey}|${target.SourceKind}|${NormalizeUUID(target.SourceEntityID)}|${canonicalSrc}`,
            );
            const stats = await this.syncGrantsByIds(
                sqlExec,
                target.TargetEntityID,
                target.RecordKey,
                target.SourceKind,
                target.SourceEntityID,
                target.SourceRecordKey,
                target.Grants,
                contextUser,
                false,
            );
            grantsUpserted += stats.GrantsUpserted;
            grantsDeleted += stats.GrantsDeleted;
        }

        // Purge any orphaned Collaboration-sourced grants whose source rows were deleted via raw SQL
        if (activeSourceEntityIds.length > 0) {
            const ragTbl = `${coreSchema}.${q('RecordAccessGrant')}`;
            const pb = new DialectParamBuilder(isPg);
            const inList = activeSourceEntityIds.map((id) => pb.Bind(id)).join(', ');
            const existingAll = await sqlExec.ExecuteSQL<ExistingGrantRow>(
                `SELECT ${q('ID')}, ${q('EntityID')}, ${q('RecordUUID')}, ${q('RecordKey')}, ${q('PrincipalType')}, ${q('PrincipalID')}, ` +
                    `${q('CanRead')}, ${q('CanUpdate')}, ${q('CanDelete')}, ${q('CanShare')}, ${q('MaxVisibilityTier')}, ` +
                    `${q('InheritUpHierarchy')}, ${q('PropagatesToLinked')}, ${q('SourceKind')}, ${q('SourceEntityID')}, ${q('SourceRecordKey')}, ${q('ExpiresAt')} ` +
                    `FROM ${ragTbl} WHERE ${q('SourceEntityID')} IN (${inList})`,
                pb.Params,
                { description: 'CollaborationReconcileAll orphan scan', ignoreLogging: true },
                contextUser,
            );

            const orphanIds: string[] = [];
            for (const row of existingAll) {
                const partKey = `${NormalizeUUID(row.EntityID)}|${String(row.RecordKey).toLowerCase()}|${row.SourceKind}|${row.SourceEntityID ? NormalizeUUID(row.SourceEntityID) : ''}|${String(row.SourceRecordKey ?? '').toLowerCase()}`;
                if (!activePartitionKeys.has(partKey)) {
                    orphanIds.push(row.ID);
                }
            }

            for (let i = 0; i < orphanIds.length; i += DELETE_IN_CHUNK_SIZE) {
                const chunk = orphanIds.slice(i, i + DELETE_IN_CHUNK_SIZE);
                const delPb = new DialectParamBuilder(isPg);
                const delIn = chunk.map((id) => delPb.Bind(id)).join(', ');
                await sqlExec.ExecuteSQL(
                    `DELETE FROM ${ragTbl} WHERE ${q('ID')} IN (${delIn})`,
                    delPb.Params,
                    { description: 'CollaborationReconcileAll delete orphan grants', isMutation: true },
                    contextUser,
                );
                grantsDeleted += chunk.length;
            }
        }

        return {
            EntityName: entityName ?? 'MJ_BizApps_Collaboration:*',
            RecordsScanned: recordsScanned,
            GrantsUpserted: grantsUpserted,
            GrantsDeleted: grantsDeleted,
        };
    }

    /**
     * Read-only drift verification integrated into `mj rls reconcile --check-grants`.
     * Compares expected Tier-2 Collaboration grants against `__mj.RecordAccessGrant`.
     */
    public async CheckDrift(
        contextUser: UserInfo,
        entityName?: string,
        executor?: CollaborationRecordAccessSqlExecutor,
    ): Promise<readonly RecordAccessSourceDriftDetail[]> {
        const sqlExec = this.resolveExecutor(executor);
        const targetScope = this.resolveReconcileScope(entityName);
        const isPg = isPostgresPlatform(sqlExec.PlatformKey);
        const schema = isPg ? '__mj_bizappscollaboration' : '[__mj_BizAppsCollaboration]';
        const coreSchema = isPg ? '__mj' : '[__mj]';
        const q = (ident: string): string => (isPg ? `"${ident}"` : `[${ident}]`);

        const statuses = await sqlExec.ExecuteSQL<SpaceTypeStatusProjectionInput>(
            `SELECT ${q('ID')}, ${q('SpaceTypeID')}, ${q('Sequence')}, ${q('IsDefault')}, ${q('IsTerminal')}, ${q('Visible')}, ${q('ReadOnly')} FROM ${schema}.${q('SpaceTypeStatus')}`,
            [],
            { description: 'CollaborationCheckDrift load SpaceTypeStatus', ignoreLogging: true },
            contextUser,
        );
        const spaces = await sqlExec.ExecuteSQL<SpaceProjectionInput>(
            `SELECT ${q('ID')}, ${q('SpaceTypeID')}, ${q('OwnerID')}, ${q('StatusID')}, ${q('ClosedAt')} FROM ${schema}.${q('Space')}`,
            [],
            { description: 'CollaborationCheckDrift load Space', ignoreLogging: true },
            contextUser,
        );
        const statusBySpace = new Map<string, EffectiveSpaceStatusSnapshot>();
        for (const s of spaces) {
            statusBySpace.set(NormalizeUUID(s.ID), ResolveEffectiveSpaceStatus(s, statuses));
        }

        const expectedTargets: ProjectedGrantTarget[] = [];
        const sourceIds: string[] = [];

        if (targetScope.includeSpaces) {
            sourceIds.push(COLLABORATION_SPACES_ENTITY_ID);
            for (const s of spaces) {
                expectedTargets.push(...ComputeSpaceProjectedGrants(s, statusBySpace.get(NormalizeUUID(s.ID))!));
            }
        }
        if (targetScope.includeItems) {
            sourceIds.push(COLLABORATION_SPACE_ITEMS_ENTITY_ID);
            const items = await sqlExec.ExecuteSQL<SpaceItemProjectionInput>(
                `SELECT si.${q('ID')}, si.${q('SpaceID')}, si.${q('EntityID')}, si.${q('RecordID')}, si.${q('Band')}, si.${q('ArtifactVersionID')}, av.${q('ArtifactID')} ` +
                    `FROM ${schema}.${q('SpaceItem')} AS si ` +
                    `LEFT JOIN ${coreSchema}.${q('ArtifactVersion')} AS av ON av.${q('ID')} = si.${q('ArtifactVersionID')}`,
                [],
                { description: 'CollaborationCheckDrift load SpaceItem', ignoreLogging: true },
                contextUser,
            );
            for (const item of items) {
                const st = statusBySpace.get(NormalizeUUID(item.SpaceID)) ?? {
                    SpaceID: NormalizeUUID(item.SpaceID),
                    Visible: false,
                    ReadOnly: true,
                };
                expectedTargets.push(...ComputeSpaceItemProjectedGrants(item, st));
            }
        }
        if (targetScope.includeChats) {
            sourceIds.push(COLLABORATION_SPACE_CHATS_ENTITY_ID);
            const chats = await sqlExec.ExecuteSQL<SpaceChatProjectionInput>(
                `SELECT ${q('ID')}, ${q('SpaceID')}, ${q('ConversationID')}, ${q('Kind')}, ${q('Status')}, ${q('OwnerUserID')}, ${q('ParticipantUserID')} FROM ${schema}.${q('SpaceChat')}`,
                [],
                { description: 'CollaborationCheckDrift load SpaceChat', ignoreLogging: true },
                contextUser,
            );
            const hasDirectChats = chats.some((c) => c.Kind === 'Direct');
            const activeMembersBySpace = hasDirectChats
                ? await this.loadActiveReachableMembersBySpace(sqlExec, coreSchema, q, contextUser)
                : undefined;
            for (const chat of chats) {
                const normalizedSpaceId = NormalizeUUID(chat.SpaceID);
                const st = statusBySpace.get(normalizedSpaceId) ?? {
                    SpaceID: normalizedSpaceId,
                    Visible: false,
                    ReadOnly: true,
                };
                const activeSet =
                    chat.Kind === 'Direct' && activeMembersBySpace
                        ? (activeMembersBySpace.get(normalizedSpaceId) ?? new Set<string>())
                        : undefined;
                expectedTargets.push(...ComputeSpaceChatProjectedGrants(chat, st, activeSet));
            }
        }
        if (targetScope.includeNotes) {
            sourceIds.push(COLLABORATION_SPACE_NOTES_ENTITY_ID);
            const notes = await sqlExec.ExecuteSQL<SpaceNoteProjectionInput>(
                `SELECT ${q('ID')}, ${q('SpaceID')}, ${q('Band')}, ${q('Visibility')}, ${q('AuthorUserID')} FROM ${schema}.${q('SpaceNote')}`,
                [],
                { description: 'CollaborationCheckDrift load SpaceNote', ignoreLogging: true },
                contextUser,
            );
            for (const note of notes) {
                const st = statusBySpace.get(NormalizeUUID(note.SpaceID)) ?? {
                    SpaceID: NormalizeUUID(note.SpaceID),
                    Visible: false,
                    ReadOnly: true,
                };
                expectedTargets.push(...ComputeSpaceNoteProjectedGrants(note, st));
            }
        }

        const expectedByKey = new Map<string, string>();
        for (const t of expectedTargets) {
            const rec = CanonicalizeCollaborationRecordKey(t.RecordKey);
            const srcKey = CanonicalizeCollaborationSourceKey(t.SourceRecordKey);
            for (const g of validateAndCoalesceGrants(t.Grants)) {
                const pk = `${NormalizeUUID(t.TargetEntityID)}|${rec.RecordKey}|${g.PrincipalType}|${g.PrincipalID ?? 'NULL'}|${t.SourceKind}|${NormalizeUUID(t.SourceEntityID)}|${srcKey}`;
                expectedByKey.set(
                    pk,
                    computeGrantSignature({
                        EntityID: t.TargetEntityID,
                        RecordKey: rec.RecordKey,
                        PrincipalType: g.PrincipalType,
                        PrincipalID: g.PrincipalID,
                        CanRead: g.CanRead,
                        CanUpdate: g.CanUpdate,
                        CanDelete: g.CanDelete,
                        CanShare: g.CanShare,
                        MaxVisibilityTier: g.MaxVisibilityTier,
                        InheritUpHierarchy: g.InheritUpHierarchy,
                        PropagatesToLinked: g.PropagatesToLinked,
                        SourceKind: t.SourceKind,
                        SourceEntityID: t.SourceEntityID,
                        SourceRecordKey: srcKey,
                        ExpiresAt: g.ExpiresAt,
                    }),
                );
            }
        }

        const ragTbl = `${coreSchema}.${q('RecordAccessGrant')}`;
        const pb = new DialectParamBuilder(isPg);
        const inList = sourceIds.map((id) => pb.Bind(id)).join(', ');
        const actualRows =
            sourceIds.length > 0
                ? await sqlExec.ExecuteSQL<ExistingGrantRow>(
                      `SELECT ${q('ID')}, ${q('EntityID')}, ${q('RecordUUID')}, ${q('RecordKey')}, ${q('PrincipalType')}, ${q('PrincipalID')}, ` +
                          `${q('CanRead')}, ${q('CanUpdate')}, ${q('CanDelete')}, ${q('CanShare')}, ${q('MaxVisibilityTier')}, ` +
                          `${q('InheritUpHierarchy')}, ${q('PropagatesToLinked')}, ${q('SourceKind')}, ${q('SourceEntityID')}, ${q('SourceRecordKey')}, ${q('ExpiresAt')} ` +
                          `FROM ${ragTbl} WHERE ${q('SourceEntityID')} IN (${inList})`,
                      pb.Params,
                      { description: 'CollaborationCheckDrift load actual grants', ignoreLogging: true },
                      contextUser,
                  )
                : [];

        const actualByKey = new Map<string, string>();
        for (const r of actualRows) {
            const pk = `${NormalizeUUID(r.EntityID)}|${String(r.RecordKey).toLowerCase()}|${r.PrincipalType}|${r.PrincipalID ? NormalizeUUID(r.PrincipalID) : 'NULL'}|${r.SourceKind}|${r.SourceEntityID ? NormalizeUUID(r.SourceEntityID) : ''}|${String(r.SourceRecordKey ?? '').toLowerCase()}`;
            actualByKey.set(
                pk,
                computeGrantSignature({
                    EntityID: r.EntityID,
                    RecordKey: String(r.RecordKey),
                    PrincipalType: r.PrincipalType,
                    PrincipalID: r.PrincipalID,
                    CanRead: toBool(r.CanRead),
                    CanUpdate: toBool(r.CanUpdate),
                    CanDelete: toBool(r.CanDelete),
                    CanShare: toBool(r.CanShare),
                    MaxVisibilityTier: Number(r.MaxVisibilityTier),
                    InheritUpHierarchy: toBool(r.InheritUpHierarchy),
                    PropagatesToLinked: toBool(r.PropagatesToLinked),
                    SourceKind: r.SourceKind,
                    SourceEntityID: r.SourceEntityID ?? '',
                    SourceRecordKey: String(r.SourceRecordKey ?? ''),
                    ExpiresAt: normalizeDate(r.ExpiresAt),
                }),
            );
        }

        let missing = 0;
        let stale = 0;
        let orphaned = 0;

        for (const [k, sig] of expectedByKey) {
            const act = actualByKey.get(k);
            if (!act) {
                missing++;
            } else if (act !== sig) {
                stale++;
            }
        }
        for (const k of actualByKey.keys()) {
            if (!expectedByKey.has(k)) {
                orphaned++;
            }
        }

        const expectedChecksum = hashSignatures([...expectedByKey.values()]);
        const actualChecksum = hashSignatures([...actualByKey.values()]);

        return [
            {
                SourceName: 'CollaborationRecordAccessProjector',
                TargetEntityName: entityName ?? null,
                ExpectedCount: expectedByKey.size,
                ActualCount: actualByKey.size,
                MissingCount: missing,
                OrphanedCount: orphaned,
                StaleCount: stale,
                ExpectedChecksum: expectedChecksum,
                ActualChecksum: actualChecksum,
                HasDrift: missing > 0 || orphaned > 0 || stale > 0 || expectedChecksum !== actualChecksum,
            },
        ];
    }

    /**
     * Uninstall cleanup hook invoked when removing `bizapps-collaboration` (`mj app remove`),
     * purging all Collaboration-originated rows from `__mj.RecordAccessGrant` (including grants
     * projected onto surviving Core tables like `MJ: Files`, `MJ: Conversations`, and `MJ: Artifacts`),
     * `__mj.PrincipalGroupMember`, and `__mj.RecordHierarchyClosure`.
     */
    public async CleanupOnUninstall(
        contextUser: UserInfo,
        executor?: CollaborationRecordAccessSqlExecutor,
    ): Promise<CollaborationUninstallCleanupResult> {
        const sqlExec = this.resolveExecutor(executor);
        const isPg = isPostgresPlatform(sqlExec.PlatformKey);
        const coreSchema = isPg ? '__mj' : '[__mj]';
        const q = (ident: string): string => (isPg ? `"${ident}"` : `[${ident}]`);

        await sqlExec.BeginTransaction();
        try {
            const pbGrants = new DialectParamBuilder(isPg);
            const grantIn = COLLABORATION_SOURCE_ENTITY_IDS.map((id) => pbGrants.Bind(id)).join(', ');
            const existingGrants = await sqlExec.ExecuteSQL<{ ID: string }>(
                `SELECT ${q('ID')} FROM ${coreSchema}.${q('RecordAccessGrant')} WHERE ${q('SourceEntityID')} IN (${grantIn}) OR ${q('EntityID')} IN (${grantIn})`,
                pbGrants.Params,
                { description: 'CollaborationCleanupOnUninstall count grants', ignoreLogging: true },
                contextUser,
            );
            const pbDelGrants = new DialectParamBuilder(isPg);
            const delGrantIn = COLLABORATION_SOURCE_ENTITY_IDS.map((id) => pbDelGrants.Bind(id)).join(', ');
            await sqlExec.ExecuteSQL(
                `DELETE FROM ${coreSchema}.${q('RecordAccessGrant')} WHERE ${q('SourceEntityID')} IN (${delGrantIn}) OR ${q('EntityID')} IN (${delGrantIn})`,
                pbDelGrants.Params,
                { description: 'CollaborationCleanupOnUninstall delete grants', isMutation: true },
                contextUser,
            );

            const pbPgm = new DialectParamBuilder(isPg);
            const pgmSrc = pbPgm.Bind(COLLABORATION_SPACE_MEMBERS_ENTITY_ID);
            const existingMemberships = await sqlExec.ExecuteSQL<{ ID: string }>(
                `SELECT ${q('ID')} FROM ${coreSchema}.${q('PrincipalGroupMember')} WHERE ${q('SourceEntityID')} = ${pgmSrc}`,
                pbPgm.Params,
                { description: 'CollaborationCleanupOnUninstall count memberships', ignoreLogging: true },
                contextUser,
            );
            const pbDelPgm = new DialectParamBuilder(isPg);
            const delPgmSrc = pbDelPgm.Bind(COLLABORATION_SPACE_MEMBERS_ENTITY_ID);
            await sqlExec.ExecuteSQL(
                `DELETE FROM ${coreSchema}.${q('PrincipalGroupMember')} WHERE ${q('SourceEntityID')} = ${delPgmSrc}`,
                pbDelPgm.Params,
                { description: 'CollaborationCleanupOnUninstall delete memberships', isMutation: true },
                contextUser,
            );

            const pbRhc = new DialectParamBuilder(isPg);
            const rhcEnt = pbRhc.Bind(COLLABORATION_SPACES_ENTITY_ID);
            const existingClosures = await sqlExec.ExecuteSQL<{ ID: string }>(
                `SELECT ${q('ID')} FROM ${coreSchema}.${q('RecordHierarchyClosure')} WHERE ${q('EntityID')} = ${rhcEnt}`,
                pbRhc.Params,
                { description: 'CollaborationCleanupOnUninstall count closures', ignoreLogging: true },
                contextUser,
            );
            const pbDelRhc = new DialectParamBuilder(isPg);
            const delRhcEnt = pbDelRhc.Bind(COLLABORATION_SPACES_ENTITY_ID);
            await sqlExec.ExecuteSQL(
                `DELETE FROM ${coreSchema}.${q('RecordHierarchyClosure')} WHERE ${q('EntityID')} = ${delRhcEnt}`,
                pbDelRhc.Params,
                { description: 'CollaborationCleanupOnUninstall delete closures', isMutation: true },
                contextUser,
            );

            await sqlExec.CommitTransaction();
            return {
                GrantsDeleted: existingGrants.length,
                MembershipsDeleted: existingMemberships.length,
                ClosuresDeleted: existingClosures.length,
            };
        } catch (err) {
            await sqlExec.RollbackTransaction();
            throw err;
        }
    }

    private async syncGrantsByIds(
        sqlExec: CollaborationRecordAccessSqlExecutor,
        targetEntityId: string,
        rawRecordKey: string,
        sourceKind: RecordAccessSourceKind,
        sourceEntityId: string,
        rawSourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo,
        manageTransaction: boolean,
    ): Promise<{ GrantsUpserted: number; GrantsDeleted: number }> {
        const canonicalTarget = CanonicalizeCollaborationRecordKey(rawRecordKey);
        const canonicalSourceKey = CanonicalizeCollaborationSourceKey(rawSourceRecordKey);
        const desired = validateAndCoalesceGrants(grants);
        const isPg = isPostgresPlatform(sqlExec.PlatformKey);
        const coreSchema = isPg ? '__mj' : '[__mj]';
        const q = (ident: string): string => (isPg ? `"${ident}"` : `[${ident}]`);
        const ragTbl = `${coreSchema}.${q('RecordAccessGrant')}`;

        if (manageTransaction) {
            await sqlExec.BeginTransaction();
        }
        try {
            const selPb = new DialectParamBuilder(isPg);
            const selectSql =
                `SELECT ${q('ID')}, ${q('EntityID')}, ${q('RecordUUID')}, ${q('RecordKey')}, ${q('PrincipalType')}, ${q('PrincipalID')}, ` +
                `${q('CanRead')}, ${q('CanUpdate')}, ${q('CanDelete')}, ${q('CanShare')}, ` +
                `${q('MaxVisibilityTier')}, ${q('InheritUpHierarchy')}, ${q('PropagatesToLinked')}, ${q('SourceKind')}, ${q('SourceEntityID')}, ${q('SourceRecordKey')}, ${q('ExpiresAt')} ` +
                `FROM ${ragTbl} ` +
                `WHERE ${q('EntityID')} = ${selPb.Bind(targetEntityId)} ` +
                `AND ${q('RecordKey')} = ${selPb.Bind(canonicalTarget.RecordKey)} ` +
                `AND ${q('SourceKind')} = ${selPb.Bind(sourceKind)} ` +
                `AND ${q('SourceEntityID')} = ${selPb.Bind(sourceEntityId)} ` +
                `AND ${q('SourceRecordKey')} = ${selPb.Bind(canonicalSourceKey)}`;

            const existingRows = await sqlExec.ExecuteSQL<ExistingGrantRow>(
                selectSql,
                selPb.Params,
                { description: 'CollaborationSyncRecordGrants lookup', ignoreLogging: true },
                contextUser,
            );

            const desiredByPrincipal = new Map<string, NormalizedGrantRow>();
            for (const row of desired) {
                desiredByPrincipal.set(`${row.PrincipalType}|${row.PrincipalID ?? 'NULL'}`, row);
            }

            const existingByPrincipal = new Map<string, ExistingGrantRow>();
            const deleteIds: string[] = [];
            for (const row of existingRows) {
                const key = `${row.PrincipalType}|${row.PrincipalID ? NormalizeUUID(row.PrincipalID) : 'NULL'}`;
                if (!desiredByPrincipal.has(key) || existingByPrincipal.has(key)) {
                    deleteIds.push(row.ID);
                } else {
                    existingByPrincipal.set(key, row);
                }
            }

            let grantsDeleted = 0;
            for (let i = 0; i < deleteIds.length; i += DELETE_IN_CHUNK_SIZE) {
                const chunk = deleteIds.slice(i, i + DELETE_IN_CHUNK_SIZE);
                const delPb = new DialectParamBuilder(isPg);
                const inExpr = chunk.map((id) => delPb.Bind(id)).join(', ');
                await sqlExec.ExecuteSQL(
                    `DELETE FROM ${ragTbl} WHERE ${q('ID')} IN (${inExpr})`,
                    delPb.Params,
                    { description: 'CollaborationSyncRecordGrants delete stale', isMutation: true },
                    contextUser,
                );
                grantsDeleted += chunk.length;
            }

            let grantsUpserted = 0;
            for (const [key, spec] of desiredByPrincipal) {
                const current = existingByPrincipal.get(key);
                if (current) {
                    if (grantRowMatches(current, spec, canonicalTarget.RecordUUID)) {
                        continue;
                    }
                    const updPb = new DialectParamBuilder(isPg);
                    const updSql =
                        `UPDATE ${ragTbl} SET ` +
                        `${q('RecordUUID')} = ${updPb.Bind(canonicalTarget.RecordUUID)}, ` +
                        `${q('CanRead')} = ${updPb.Bind(spec.CanRead)}, ` +
                        `${q('CanUpdate')} = ${updPb.Bind(spec.CanUpdate)}, ` +
                        `${q('CanDelete')} = ${updPb.Bind(spec.CanDelete)}, ` +
                        `${q('CanShare')} = ${updPb.Bind(spec.CanShare)}, ` +
                        `${q('MaxVisibilityTier')} = ${updPb.Bind(spec.MaxVisibilityTier)}, ` +
                        `${q('InheritUpHierarchy')} = ${updPb.Bind(spec.InheritUpHierarchy)}, ` +
                        `${q('PropagatesToLinked')} = ${updPb.Bind(spec.PropagatesToLinked)}, ` +
                        `${q('ExpiresAt')} = ${updPb.Bind(spec.ExpiresAt)} ` +
                        `WHERE ${q('ID')} = ${updPb.Bind(current.ID)}`;
                    await sqlExec.ExecuteSQL(
                        updSql,
                        updPb.Params,
                        { description: 'CollaborationSyncRecordGrants update', isMutation: true },
                        contextUser,
                    );
                    grantsUpserted++;
                } else {
                    const insPb = new DialectParamBuilder(isPg);
                    const cols = [
                        'EntityID',
                        'RecordUUID',
                        'RecordKey',
                        'PrincipalType',
                        'PrincipalID',
                        'CanRead',
                        'CanUpdate',
                        'CanDelete',
                        'CanShare',
                        'MaxVisibilityTier',
                        'InheritUpHierarchy',
                        'PropagatesToLinked',
                        'SourceKind',
                        'SourceEntityID',
                        'SourceRecordKey',
                        'ExpiresAt',
                    ];
                    const vals = [
                        insPb.Bind(targetEntityId),
                        insPb.Bind(canonicalTarget.RecordUUID),
                        insPb.Bind(canonicalTarget.RecordKey),
                        insPb.Bind(spec.PrincipalType),
                        insPb.Bind(spec.PrincipalID),
                        insPb.Bind(spec.CanRead),
                        insPb.Bind(spec.CanUpdate),
                        insPb.Bind(spec.CanDelete),
                        insPb.Bind(spec.CanShare),
                        insPb.Bind(spec.MaxVisibilityTier),
                        insPb.Bind(spec.InheritUpHierarchy),
                        insPb.Bind(spec.PropagatesToLinked),
                        insPb.Bind(sourceKind),
                        insPb.Bind(sourceEntityId),
                        insPb.Bind(canonicalSourceKey),
                        insPb.Bind(spec.ExpiresAt),
                    ];
                    await sqlExec.ExecuteSQL(
                        `INSERT INTO ${ragTbl} (${cols.map(q).join(', ')}) VALUES (${vals.join(', ')})`,
                        insPb.Params,
                        { description: 'CollaborationSyncRecordGrants insert', isMutation: true },
                        contextUser,
                    );
                    grantsUpserted++;
                }
            }

            if (manageTransaction) {
                await sqlExec.CommitTransaction();
            }
            return { GrantsUpserted: grantsUpserted, GrantsDeleted: grantsDeleted };
        } catch (err) {
            if (manageTransaction) {
                await sqlExec.RollbackTransaction();
            }
            throw err;
        }
    }

    private resolveReconcileScope(entityName?: string): {
        includeSpaces: boolean;
        includeItems: boolean;
        includeChats: boolean;
        includeNotes: boolean;
    } {
        if (!entityName || entityName.trim().length === 0) {
            return { includeSpaces: true, includeItems: true, includeChats: true, includeNotes: true };
        }
        const norm = entityName.trim().toLowerCase();
        if (norm === COLLABORATION_SPACE_TYPE_STATUS_ENTITY.toLowerCase()) {
            // Status changes impact Space, SpaceItem, SpaceChat, and SpaceNote visibility simultaneously
            return { includeSpaces: true, includeItems: true, includeChats: true, includeNotes: true };
        }
        return {
            includeSpaces: norm === COLLABORATION_SPACES_ENTITY.toLowerCase(),
            includeItems:
                norm === COLLABORATION_SPACE_ITEMS_ENTITY.toLowerCase() ||
                norm === COLLABORATION_CORE_FILES_ENTITY.toLowerCase() ||
                norm === COLLABORATION_CORE_ARTIFACTS_ENTITY.toLowerCase(),
            includeChats:
                norm === COLLABORATION_SPACE_CHATS_ENTITY.toLowerCase() ||
                norm === COLLABORATION_CORE_CONVERSATIONS_ENTITY.toLowerCase(),
            includeNotes: norm === COLLABORATION_SPACE_NOTES_ENTITY.toLowerCase(),
        };
    }

    private async loadActiveReachableMembersBySpace(
        sqlExec: CollaborationRecordAccessSqlExecutor,
        coreSchema: string,
        q: (id: string) => string,
        contextUser?: UserInfo,
    ): Promise<Map<string, Set<string>>> {
        const isActiveExpr = sqlExec.PlatformKey === 'postgresql' ? 'TRUE' : '1';
        const rows = await sqlExec.ExecuteSQL<{ SpaceID: string; UserID: string }>(
            `SELECT DISTINCT COALESCE(rhc.${q('DescendantUUID')}, pgm.${q('PrincipalID')}) AS ${q('SpaceID')}, pgm.${q('MemberID')} AS ${q('UserID')} ` +
                `FROM ${coreSchema}.${q('PrincipalGroupMember')} AS pgm ` +
                `LEFT JOIN ${coreSchema}.${q('RecordHierarchyClosure')} AS rhc ` +
                `ON rhc.${q('EntityID')} = '${COLLABORATION_SPACES_ENTITY_ID}' ` +
                `AND rhc.${q('InheritanceScope')} = 'Membership' ` +
                `AND rhc.${q('AncestorUUID')} = pgm.${q('PrincipalID')} ` +
                `WHERE pgm.${q('PrincipalType')} = 'Space' ` +
                `AND pgm.${q('MemberType')} = 'User' ` +
                `AND pgm.${q('IsActive')} = ${isActiveExpr}`,
            [],
            { description: 'CollaborationProjector load active space members for Direct chats', ignoreLogging: true },
            contextUser,
        );
        const bySpace = new Map<string, Set<string>>();
        for (const row of rows) {
            if (!row.SpaceID || !row.UserID) continue;
            const spaceId = NormalizeUUID(row.SpaceID);
            const userId = NormalizeUUID(row.UserID);
            let set = bySpace.get(spaceId);
            if (!set) {
                set = new Set<string>();
                bySpace.set(spaceId, set);
            }
            set.add(userId);
        }
        return bySpace;
    }

    private resolveExecutor(explicit?: CollaborationRecordAccessSqlExecutor): CollaborationRecordAccessSqlExecutor {
        if (explicit) return explicit;
        if (this._overrideExecutor) return this._overrideExecutor;
        const provider: IMetadataProvider = Metadata.Provider;
        if (provider instanceof DatabaseProviderBase) {
            const dbProvider = provider;
            const platformKey = dbProvider.PlatformKey === 'postgresql' ? 'postgresql' : 'sqlserver';
            return {
                PlatformKey: platformKey,
                Entities: dbProvider.Entities,
                EntityByName: (name: string) => dbProvider.EntityByName(name),
                ExecuteSQL: <T>(
                    query: string,
                    parameters?: CollaborationSqlParam[],
                    options?: { description?: string; ignoreLogging?: boolean; isMutation?: boolean },
                    contextUser?: UserInfo,
                ) => dbProvider.ExecuteSQL<T>(query, parameters, options, contextUser),
                BeginTransaction: () => dbProvider.BeginTransaction(),
                CommitTransaction: () => dbProvider.CommitTransaction(),
                RollbackTransaction: () => dbProvider.RollbackTransaction(),
            };
        }
        throw new Error(
            'CollaborationRecordAccessProjector requires a DatabaseProviderBase or explicit CollaborationRecordAccessSqlExecutor.',
        );
    }
}

interface RecordAccessEngineRegistryLike {
    RegisterProjector(projector: IRecordAccessProjector): void;
}

export interface RecordAccessEngineModuleLike {
    RecordAccessEngine?: {
        Instance?: RecordAccessEngineRegistryLike;
    };
}

interface RecordAccessGlobalStoreLike {
    ___SINGLETON__RecordAccessEngine?: RecordAccessEngineRegistryLike;
}

function tryRegisterFromModule(
    mod: RecordAccessEngineModuleLike | null | undefined,
    projector: IRecordAccessProjector,
): boolean {
    const instance = mod?.RecordAccessEngine?.Instance;
    if (instance && typeof instance.RegisterProjector === 'function') {
        instance.RegisterProjector(projector);
        return true;
    }
    return false;
}

function tryRegisterWithRecordAccessEngine(
    projector: IRecordAccessProjector,
    resolveEngineModule?: () => RecordAccessEngineModuleLike | null,
): boolean {
    const store = MJGlobal.Instance.GetGlobalObjectStore() as RecordAccessGlobalStoreLike | null;
    const fromStore = store?.___SINGLETON__RecordAccessEngine;
    if (fromStore && typeof fromStore.RegisterProjector === 'function') {
        fromStore.RegisterProjector(projector);
        return true;
    }
    if (resolveEngineModule) {
        try {
            if (tryRegisterFromModule(resolveEngineModule(), projector)) {
                return true;
            }
        } catch {
            // Host-provided resolver failed; continue to standard resolution paths.
        }
    }
    for (const anchor of [import.meta.url, pathToFileURL(resolve(process.cwd(), 'package.json')).href]) {
        try {
            const req = createRequire(anchor);
            const mod = req('@memberjunction/core-entities-server') as RecordAccessEngineModuleLike;
            if (tryRegisterFromModule(mod, projector)) {
                return true;
            }
        } catch {
            // Pre-Slice-2 Core runtime or strict pnpm package without direct peer: try next anchor.
        }
    }
    return false;
}

export function LoadCollaborationRecordAccessProjector(
    resolveEngineModule?: () => RecordAccessEngineModuleLike | null,
): boolean {
    return tryRegisterWithRecordAccessEngine(CollaborationRecordAccessProjector.Instance, resolveEngineModule);
}
