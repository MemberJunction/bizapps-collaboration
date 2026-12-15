import {
    type IMetadataProvider,
    LogError,
    RunView,
    type RunViewResult,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import {
    type MJNotetakerNoteEntity,
    type MJNotetakerSessionEntity,
    MJResourcePermissionEntity,
    type MJTranscriptEntity,
} from '@memberjunction/core-entities';
import {
    type Band,
    type MemberSnapshot,
    membershipReaches,
    type RoleFlags,
    type SpaceNode,
} from '@mj-biz-apps/collaboration-core';
import { mjBizAppsCollaborationSpaceItemEntity } from '@mj-biz-apps/collaboration-entities';
import { readEveryRow } from './read-every-row.js';
import { asMetadata, parseUuid } from './uuid.js';

export const TRANSCRIPTS_ENTITY_NAME = 'MJ: Transcripts';
export const NOTETAKER_NOTES_ENTITY_NAME = 'MJ: Notetaker Notes';
export const NOTETAKER_SESSIONS_ENTITY_NAME = 'MJ: Notetaker Sessions';

/** Fixed `MJ: Resource Types.ID` values matching MJ Core's sensitive RLS filters. */
export const TRANSCRIPTS_RESOURCE_TYPE_ID = '75118906-967B-49E3-9C6F-AC41DC675986';
export const NOTETAKER_SESSIONS_RESOURCE_TYPE_ID = '349BB2CB-CDF0-4B3C-99A1-D7E0111C4E2A';

const RESOURCE_PERMISSIONS_ENTITY = 'MJ: Resource Permissions';
const SPACE_ITEMS_ENTITY = 'MJ_BizApps_Collaboration: Space Items';
const SPACES_ENTITY = 'MJ_BizApps_Collaboration: Spaces';
const SPACE_MEMBERS_ENTITY = 'MJ_BizApps_Collaboration: Space Members';
const SPACE_ROLES_ENTITY = 'MJ_BizApps_Collaboration: Space Role Types';

export type ShareableTranscriptOrNoteEntity =
    | typeof TRANSCRIPTS_ENTITY_NAME
    | typeof NOTETAKER_NOTES_ENTITY_NAME;

interface SpaceRow {
    ID: string;
    ParentID: string | null;
    InheritsMembership: boolean;
    OwnerID?: string | null;
    ClosedAt: string | null;
}

interface MemberRow {
    ID: string;
    SpaceID: string;
    UserID: string;
    SpaceRoleTypeID: string;
    Band?: string | null;
    Status: string;
}

interface RoleRow {
    ID: string;
    Level?: number;
    MaxGrantableLevel?: number;
    CanInvite?: boolean;
    CanPromoteBand?: boolean;
    CanSeeTeamBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
}

interface SpaceItemRow {
    ID: string;
    SpaceID: string;
    EntityID: string;
    RecordID: string;
    Band: Band;
}

interface ExistingPermissionRow {
    ID: string;
    Type?: string | null;
    UserID: string | null;
    RoleID?: string | null;
    PermissionLevel: string;
    Status: string;
    StartSharingAt?: string | Date | null;
    EndSharingAt?: string | Date | null;
    SharedByUserID?: string | null;
}

function stripRecordIdPrefix(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    const withoutPrefix = trimmed.toLowerCase().startsWith('id|') ? trimmed.slice(3) : trimmed;
    return parseUuid(withoutPrefix);
}

function findEntityByName(
    provider: IMetadataProvider | null | undefined,
    name: string
): { ID: string; Name: string } | null {
    if (!provider) return null;
    if (typeof provider.EntityByName === 'function') {
        const hit = provider.EntityByName(name);
        if (hit) return hit;
    }
    const lower = name.trim().toLowerCase();
    return provider.Entities?.find((e) => e.Name?.trim().toLowerCase() === lower) ?? null;
}

/**
 * Identifies whether `entityId` refers to `MJ: Transcripts` or `MJ: Notetaker Notes`.
 */
export function resolveTranscriptOrNotetakerNoteEntityName(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider | null | undefined,
    entityId: string | null | undefined
): ShareableTranscriptOrNoteEntity | null {
    const cleanId = parseUuid(entityId);
    if (!provider || !cleanId) return null;
    const lower = cleanId.toLowerCase();
    const transcriptEntity = findEntityByName(provider, TRANSCRIPTS_ENTITY_NAME);
    if (transcriptEntity && transcriptEntity.ID.toLowerCase() === lower) {
        return TRANSCRIPTS_ENTITY_NAME;
    }
    const noteEntity = findEntityByName(provider, NOTETAKER_NOTES_ENTITY_NAME);
    if (noteEntity && noteEntity.ID.toLowerCase() === lower) {
        return NOTETAKER_NOTES_ENTITY_NAME;
    }
    return null;
}

/**
 * Verifies fail-closed that `callerUser` is the owner of the referenced `MJ: Transcripts`
 * or `MJ: Notetaker Notes` record (via parent `NotetakerSession.OwnerUserID`).
 * Sharing a transcript or note into a space is strictly a deliberate act by its owner.
 */
export async function verifyOwnerCanShareTranscriptOrNote(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider,
    entityName: ShareableTranscriptOrNoteEntity,
    rawRecordId: string,
    callerUser: UserInfo
): Promise<{ ok: true; ownerUserId: string; resourceRecordId: string; resourceTypeId: string } | { ok: false; message: string }> {
    const callerId = parseUuid(callerUser?.ID);
    const recordId = stripRecordIdPrefix(rawRecordId);
    if (!callerId || !recordId) {
        return {
            ok: false,
            message: 'Item change refused: the caller and target record id must be valid UUIDs.',
        };
    }

    const rv = RunView.FromMetadataProvider(provider);
    if (entityName === TRANSCRIPTS_ENTITY_NAME) {
        const res = await rv.RunView<{ ID: string; OwnerUserID: string | null }>(
            {
                EntityName: TRANSCRIPTS_ENTITY_NAME,
                ExtraFilter: `ID = '${recordId}'`,
                Fields: ['ID', 'OwnerUserID'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            callerUser
        );
        const row = res.Success ? res.Results[0] : undefined;
        const ownerId = parseUuid(row?.OwnerUserID);
        if (!row || !ownerId || ownerId.toLowerCase() !== callerId.toLowerCase()) {
            return {
                ok: false,
                message: 'Item change refused: only the owner of a transcript can share it into a space.',
            };
        }
        return {
            ok: true,
            ownerUserId: ownerId,
            resourceRecordId: recordId,
            resourceTypeId: TRANSCRIPTS_RESOURCE_TYPE_ID,
        };
    }

    // MJ: Notetaker Notes -> ownership lives on the parent NotetakerSession
    const noteRes = await rv.RunView<{ ID: string; NotetakerSessionID: string | null }>(
        {
            EntityName: NOTETAKER_NOTES_ENTITY_NAME,
            ExtraFilter: `ID = '${recordId}'`,
            Fields: ['ID', 'NotetakerSessionID'],
            MaxRows: 1,
            ResultType: 'simple',
        },
        callerUser
    );
    const noteRow = noteRes.Success ? noteRes.Results[0] : undefined;
    const sessionId = parseUuid(noteRow?.NotetakerSessionID);
    if (!noteRow || !sessionId) {
        return {
            ok: false,
            message: 'Item change refused: only the owner of a notetaker note can share it into a space.',
        };
    }

    const sessionRes = await rv.RunView<{ ID: string; OwnerUserID: string | null }>(
        {
            EntityName: NOTETAKER_SESSIONS_ENTITY_NAME,
            ExtraFilter: `ID = '${sessionId}'`,
            Fields: ['ID', 'OwnerUserID'],
            MaxRows: 1,
            ResultType: 'simple',
        },
        callerUser
    );
    const sessionRow = sessionRes.Success ? sessionRes.Results[0] : undefined;
    const ownerId = parseUuid(sessionRow?.OwnerUserID);
    if (!sessionRow || !ownerId || ownerId.toLowerCase() !== callerId.toLowerCase()) {
        return {
            ok: false,
            message: 'Item change refused: only the owner of a notetaker note can share it into a space.',
        };
    }

    return {
        ok: true,
        ownerUserId: ownerId,
        resourceRecordId: sessionId,
        resourceTypeId: NOTETAKER_SESSIONS_RESOURCE_TYPE_ID,
    };
}

/**
 * Deliberate owner-initiated sharing of an `MJ: Transcripts` or `MJ: Notetaker Notes` record
 * into a Space at the owner's chosen band (`Team` or `Shared`).
 *
 * 1. Verifies the caller owns the transcript or note's parent session (fail-closed).
 * 2. Files a `SpaceItem` pointing at the record in `spaceId` with the requested `band`.
 * 3. `SpaceItemEntityServer.Save()` automatically synchronizes `VisibilityScope = 'Shared'`
 *    and `MJ: Resource Permissions` (`View`) for every active seat in that band.
 */
export async function shareTranscriptOrNoteToSpace(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    provider: IMetadataProvider,
    callerUser: UserInfo,
    params: {
        spaceId: string;
        entityName: ShareableTranscriptOrNoteEntity;
        recordId: string;
        band: Band;
        folder?: string | null;
    }
): Promise<{ ok: true; spaceItemId: string } | { ok: false; message: string }> {
    const spaceId = parseUuid(params.spaceId);
    const recordId = stripRecordIdPrefix(params.recordId);
    if (!spaceId || !recordId) {
        return { ok: false, message: 'Share refused: spaceId and recordId must be valid UUIDs.' };
    }

    const ownership = await verifyOwnerCanShareTranscriptOrNote(
        provider,
        params.entityName,
        recordId,
        callerUser
    );
    if (!ownership.ok) {
        return ownership;
    }

    const targetEntity = findEntityByName(provider, params.entityName);
    if (!targetEntity) {
        return { ok: false, message: `Share refused: entity '${params.entityName}' is not registered.` };
    }

    const item = await provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
        SPACE_ITEMS_ENTITY,
        callerUser
    );
    item.NewRecord();
    item.SpaceID = spaceId;
    item.EntityID = targetEntity.ID;
    item.RecordID = recordId;
    item.Band = params.band;
    if (params.folder !== undefined) {
        item.Folder = params.folder;
    }
    const saved = await item.Save();
    if (!saved) {
        return {
            ok: false,
            message: item.LatestResult?.CompleteMessage || 'Could not share item into space.',
        };
    }

    return { ok: true, spaceItemId: item.ID };
}

/**
 * Computes all active user IDs entitled to read a space item at `itemBand` in `spaceId`,
 * walking the space's inheritance chain via `membershipReaches`.
 */
async function collectEntitledUsersForSpaceBand(
    provider: IMetadataProvider,
    systemUser: UserInfo,
    spaceId: string,
    itemBand: Band
): Promise<Set<string> | null> {
    const rv = RunView.FromMetadataProvider(provider);
    const spaces: SpaceNode[] = [];
    const chainIds: string[] = [];
    let cursor: string | null = spaceId;
    const seen = new Set<string>();

    while (cursor && !seen.has(cursor.toLowerCase())) {
        seen.add(cursor.toLowerCase());
        const res: RunViewResult<SpaceRow> = await rv.RunView<SpaceRow>(
            {
                EntityName: SPACES_ENTITY,
                ExtraFilter: `ID = '${cursor}'`,
                Fields: ['ID', 'ParentID', 'InheritsMembership', 'OwnerID', 'ClosedAt'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            systemUser
        );
        if (!res.Success) {
            LogError(`collectEntitledUsersForSpaceBand: failed to read space ${cursor}: ${res.ErrorMessage}`);
            return null;
        }
        const row = res.Results[0];
        if (!row) {
            return new Set<string>();
        }
        // Closed spaces grant zero access
        if (cursor.toLowerCase() === spaceId.toLowerCase() && row.ClosedAt) {
            return new Set<string>();
        }
        const normalizedId = parseUuid(row.ID) ?? row.ID;
        const parentId = row.ParentID ? parseUuid(row.ParentID) : null;
        spaces.push({
            id: normalizedId,
            parentId,
            inheritsMembership: Boolean(row.InheritsMembership),
            ownerId: parseUuid(row.OwnerID) ?? row.OwnerID ?? '',
            agentRetrieval: 'Included',
            allowParentAssignees: true,
            closedAt: row.ClosedAt ? String(row.ClosedAt) : null,
        });
        chainIds.push(normalizedId);
        cursor = row.InheritsMembership ? parentId : null;
    }

    const quotedChain = chainIds.map((id) => `'${id}'`).join(', ');
    let memberRows: MemberRow[];
    let roleRows: RoleRow[];
    try {
        memberRows = await readEveryRow<MemberRow>(
            rv,
            {
                EntityName: SPACE_MEMBERS_ENTITY,
                ExtraFilter: `SpaceID IN (${quotedChain}) AND Status = 'Active'`,
                Fields: ['ID', 'SpaceID', 'UserID', 'SpaceRoleTypeID', 'Band', 'Status'],
            },
            systemUser
        );
        roleRows = await readEveryRow<RoleRow>(
            rv,
            {
                EntityName: SPACE_ROLES_ENTITY,
                ExtraFilter: '',
                Fields: ['ID', 'Level', 'MaxGrantableLevel', 'CanInvite', 'CanPromoteBand', 'CanSeeTeamBand', 'IsOwnerRole', 'CanContribute'],
            },
            systemUser
        );
    } catch (err) {
        LogError(`collectEntitledUsersForSpaceBand: failed to read roster for space ${spaceId}: ${err instanceof Error ? err.message : String(err)}`);
        return null;
    }

    const roleMap = new Map<string, RoleFlags>();
    for (const r of roleRows) {
        const rid = (parseUuid(r.ID) ?? r.ID).toLowerCase();
        roleMap.set(rid, {
            level: r.Level ?? 0,
            maxGrantableLevel: r.MaxGrantableLevel ?? 0,
            canInvite: Boolean(r.CanInvite),
            canPromoteBand: Boolean(r.CanPromoteBand),
            canSeeTeamBand: Boolean(r.CanSeeTeamBand),
            isOwnerRole: Boolean(r.IsOwnerRole),
            canContribute: Boolean(r.CanContribute),
        });
    }

    const snapshots: MemberSnapshot[] = [];
    const candidateUsers = new Set<string>();
    for (const m of memberRows) {
        const uid = parseUuid(m.UserID);
        const sid = parseUuid(m.SpaceID);
        const rid = parseUuid(m.SpaceRoleTypeID)?.toLowerCase();
        const role = rid ? roleMap.get(rid) : undefined;
        if (!uid || !sid || !role) continue;
        snapshots.push({
            userId: uid,
            spaceId: sid,
            status: 'Active',
            band: role.canSeeTeamBand ? 'Team' : 'Shared',
            role,
        });
        candidateUsers.add(uid);
    }

    const entitled = new Set<string>();
    for (const uid of candidateUsers) {
        const reach = membershipReaches(spaces, snapshots, uid, spaceId);
        if (!reach) continue;
        // Team-band items are visible ONLY to seats with canSeeTeamBand; Shared-band items are visible to all seats
        if (itemBand === 'Team' && !reach.role.canSeeTeamBand) {
            continue;
        }
        entitled.add(uid.toLowerCase());
    }
    return entitled;
}

/**
 * Reconciles `MJ: Resource Permissions` (`View`, `Approved`, `Type = 'User'`,
 * `SharedByUserID = systemUser.ID`) for a single `MJ: Transcripts` or
 * `MJ: Notetaker Sessions` resource across ALL open spaces where that transcript
 * (or any note of that notetaker session) is currently filed as a `SpaceItem`.
 *
 * Security invariants:
 * - Space-managed grants are explicitly stamped with `SharedByUserID = systemUser.ID`
 *   (and `PermissionLevel = 'View'`, `Status = 'Approved'`, unbounded `StartSharingAt`/`EndSharingAt`).
 * - NEVER modifies or deletes direct owner/manual shares (`SharedByUserID !== systemUser.ID`),
 *   even when the grantee is also a member of the space roster.
 * - NEVER modifies or auto-approves non-`View`, non-`Approved`, or `Type = 'Role'` rows.
 * - Revokes stale space-managed grants deterministically even after space re-parenting,
 *   disabling `InheritsMembership`, space closure, or space deletion.
 * - Grants entitled seats a space-managed `View` row even when they hold an expired or
 *   time-boxed direct grant.
 * - Reverts `VisibilityScope` from `'Shared'` to `'Private'` ONLY when zero `SpaceItem`
 *   shares and zero remaining `Approved` User or Role `ResourcePermission` rows remain.
 */
export async function syncTranscriptOrNoteResourcePermissions(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    providerOrObject: IMetadataProvider | object,
    entityName: ShareableTranscriptOrNoteEntity,
    rawRecordId: string
): Promise<{ ok: boolean; granted: number; revoked: number; message?: string }> {
    const provider = asMetadata(providerOrObject);
    const recordId = stripRecordIdPrefix(rawRecordId);
    if (!provider || !recordId) {
        return { ok: false, granted: 0, revoked: 0, message: 'Invalid provider or recordId.' };
    }

    const systemUser = await WellKnownUserSource.Instance.GetSystemUser(provider);
    if (!systemUser) {
        return { ok: false, granted: 0, revoked: 0, message: 'System user not available.' };
    }

    const rv = RunView.FromMetadataProvider(provider);
    let resourceTypeId: string;
    let resourceRecordId: string;
    let ownerUserId: string | null = null;
    let targetSpaceItems: SpaceItemRow[] = [];

    if (entityName === TRANSCRIPTS_ENTITY_NAME) {
        const transcriptEntity = findEntityByName(provider, TRANSCRIPTS_ENTITY_NAME);
        if (!transcriptEntity) {
            return { ok: true, granted: 0, revoked: 0 };
        }
        resourceTypeId = TRANSCRIPTS_RESOURCE_TYPE_ID;
        resourceRecordId = recordId;

        const tRes = await rv.RunView<{ ID: string; OwnerUserID: string | null; VisibilityScope: string }>(
            {
                EntityName: TRANSCRIPTS_ENTITY_NAME,
                ExtraFilter: `ID = '${recordId}'`,
                Fields: ['ID', 'OwnerUserID', 'VisibilityScope'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            systemUser
        );
        if (!tRes.Success) {
            return { ok: false, granted: 0, revoked: 0, message: tRes.ErrorMessage };
        }
        ownerUserId = parseUuid(tRes.Results[0]?.OwnerUserID);

        try {
            targetSpaceItems = await readEveryRow<SpaceItemRow>(
                rv,
                {
                    EntityName: SPACE_ITEMS_ENTITY,
                    ExtraFilter: `EntityID = '${transcriptEntity.ID}' AND RecordID IN ('${recordId}', '${recordId.toUpperCase()}', 'ID|${recordId}', 'ID|${recordId.toUpperCase()}')`,
                    Fields: ['ID', 'SpaceID', 'EntityID', 'RecordID', 'Band'],
                },
                systemUser
            );
        } catch (err) {
            return { ok: false, granted: 0, revoked: 0, message: err instanceof Error ? err.message : String(err) };
        }

        if (targetSpaceItems.length > 0 && tRes.Results[0] && tRes.Results[0].VisibilityScope !== 'Shared') {
            const transcriptObj = await provider.GetEntityObject<MJTranscriptEntity>(TRANSCRIPTS_ENTITY_NAME, systemUser);
            if (await transcriptObj.Load(recordId)) {
                transcriptObj.VisibilityScope = 'Shared';
                await transcriptObj.Save();
            }
        }
    } else {
        const noteEntity = findEntityByName(provider, NOTETAKER_NOTES_ENTITY_NAME);
        if (!noteEntity) {
            return { ok: true, granted: 0, revoked: 0 };
        }
        resourceTypeId = NOTETAKER_SESSIONS_RESOURCE_TYPE_ID;

        const noteRes = await rv.RunView<{ ID: string; NotetakerSessionID: string | null }>(
            {
                EntityName: NOTETAKER_NOTES_ENTITY_NAME,
                ExtraFilter: `ID = '${recordId}'`,
                Fields: ['ID', 'NotetakerSessionID'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            systemUser
        );
        if (!noteRes.Success || !noteRes.Results[0]) {
            return { ok: false, granted: 0, revoked: 0, message: noteRes.ErrorMessage || 'Notetaker note not found.' };
        }
        const sessionId = parseUuid(noteRes.Results[0].NotetakerSessionID);
        if (!sessionId) {
            return { ok: false, granted: 0, revoked: 0, message: 'Notetaker note has no valid NotetakerSessionID.' };
        }
        resourceRecordId = sessionId;

        const sessionRes = await rv.RunView<{ ID: string; OwnerUserID: string | null; VisibilityScope: string }>(
            {
                EntityName: NOTETAKER_SESSIONS_ENTITY_NAME,
                ExtraFilter: `ID = '${sessionId}'`,
                Fields: ['ID', 'OwnerUserID', 'VisibilityScope'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            systemUser
        );
        if (!sessionRes.Success) {
            return { ok: false, granted: 0, revoked: 0, message: sessionRes.ErrorMessage };
        }
        ownerUserId = parseUuid(sessionRes.Results[0]?.OwnerUserID);

        // Gather all notes under this NotetakerSession so sharing any note keeps grants accurate
        let siblingNotes: Array<{ ID: string }>;
        try {
            siblingNotes = await readEveryRow<{ ID: string }>(
                rv,
                {
                    EntityName: NOTETAKER_NOTES_ENTITY_NAME,
                    ExtraFilter: `NotetakerSessionID = '${sessionId}'`,
                    Fields: ['ID'],
                },
                systemUser
            );
        } catch (err) {
            return { ok: false, granted: 0, revoked: 0, message: err instanceof Error ? err.message : String(err) };
        }
        const recordKeys = siblingNotes.flatMap((n) => {
            const nid = parseUuid(n.ID) ?? n.ID;
            return [`'${nid}'`, `'${nid.toUpperCase()}'`, `'ID|${nid}'`, `'ID|${nid.toUpperCase()}'`];
        });
        if (recordKeys.length > 0) {
            try {
                targetSpaceItems = await readEveryRow<SpaceItemRow>(
                    rv,
                    {
                        EntityName: SPACE_ITEMS_ENTITY,
                        ExtraFilter: `EntityID = '${noteEntity.ID}' AND RecordID IN (${recordKeys.join(', ')})`,
                        Fields: ['ID', 'SpaceID', 'EntityID', 'RecordID', 'Band'],
                    },
                    systemUser
                );
            } catch (err) {
                return { ok: false, granted: 0, revoked: 0, message: err instanceof Error ? err.message : String(err) };
            }
        }

        if (targetSpaceItems.length > 0 && sessionRes.Results[0] && sessionRes.Results[0].VisibilityScope !== 'Shared') {
            const sessionObj = await provider.GetEntityObject<MJNotetakerSessionEntity>(NOTETAKER_SESSIONS_ENTITY_NAME, systemUser);
            if (await sessionObj.Load(sessionId)) {
                sessionObj.VisibilityScope = 'Shared';
                await sessionObj.Save();
            }
        }
    }

    // Compute union of entitled non-owner users across every sharing SpaceItem
    const desiredUsers = new Set<string>();
    const ownerLower = ownerUserId?.toLowerCase() ?? '';
    const systemUserId = parseUuid(systemUser.ID);
    const systemUserLower = systemUserId?.toLowerCase() ?? '';
    if (!systemUserId) {
        return { ok: false, granted: 0, revoked: 0, message: 'System user ID is not a valid UUID.' };
    }

    for (const item of targetSpaceItems) {
        const sid = parseUuid(item.SpaceID);
        if (!sid) continue;
        const spaceUsers = await collectEntitledUsersForSpaceBand(provider, systemUser, sid, item.Band);
        if (!spaceUsers) {
            return { ok: false, granted: 0, revoked: 0, message: `Failed to compute entitled seats for space ${sid}.` };
        }
        for (const uid of spaceUsers) {
            if (uid !== ownerLower) {
                desiredUsers.add(uid);
            }
        }
    }

    // Load ALL existing ResourcePermission rows (both Type = 'User' and Type = 'Role') so
    // VisibilityScope reconciliation respects Role grants as well as direct User grants.
    let existingRows: ExistingPermissionRow[];
    try {
        existingRows = await readEveryRow<ExistingPermissionRow>(
            rv,
            {
                EntityName: RESOURCE_PERMISSIONS_ENTITY,
                ExtraFilter: `ResourceTypeID = '${resourceTypeId}' AND ResourceRecordID = '${resourceRecordId}'`,
                Fields: ['ID', 'Type', 'UserID', 'RoleID', 'PermissionLevel', 'Status', 'StartSharingAt', 'EndSharingAt', 'SharedByUserID'],
            },
            systemUser
        );
    } catch (err) {
        return { ok: false, granted: 0, revoked: 0, message: err instanceof Error ? err.message : String(err) };
    }

    const usersWithEffectiveUnboundedGrant = new Set<string>();
    let remainingApprovedCount = 0;
    let revoked = 0;
    const canManageBySystemStamp = systemUserLower.length > 0 && systemUserLower !== ownerLower;

    for (const row of existingRows) {
        const isApproved = row.Status === 'Approved';
        const rowType = row.Type ?? (row.UserID ? 'User' : 'Role');
        if (rowType !== 'User') {
            if (isApproved) {
                remainingApprovedCount++;
            }
            continue;
        }

        const uid = parseUuid(row.UserID)?.toLowerCase();
        if (!uid) {
            if (isApproved) {
                remainingApprovedCount++;
            }
            continue;
        }

        const isUnbounded = !row.StartSharingAt && !row.EndSharingAt;
        const sharedByLower = parseUuid(row.SharedByUserID)?.toLowerCase() ?? '';
        const isSpaceManagedGrant =
            canManageBySystemStamp &&
            isApproved &&
            row.PermissionLevel === 'View' &&
            isUnbounded &&
            sharedByLower === systemUserLower;

        if (isSpaceManagedGrant && !desiredUsers.has(uid)) {
            const permObj = await provider.GetEntityObject<MJResourcePermissionEntity>(RESOURCE_PERMISSIONS_ENTITY, systemUser);
            if (await permObj.Load(row.ID)) {
                if (await permObj.Delete()) {
                    revoked++;
                    continue;
                }
            }
        }

        if (isApproved) {
            remainingApprovedCount++;
            // Only an unbounded Approved grant (space-managed or direct) satisfies ongoing space
            // entitlement; expired or time-boxed direct rows must NOT block a space-managed View grant.
            if (isUnbounded) {
                usersWithEffectiveUnboundedGrant.add(uid);
            }
        }
    }

    let granted = 0;
    for (const uid of desiredUsers) {
        if (usersWithEffectiveUnboundedGrant.has(uid)) continue;
        const permObj = await provider.GetEntityObject<MJResourcePermissionEntity>(RESOURCE_PERMISSIONS_ENTITY, systemUser);
        permObj.NewRecord();
        permObj.ResourceTypeID = resourceTypeId;
        permObj.ResourceRecordID = resourceRecordId;
        permObj.Type = 'User';
        permObj.UserID = uid;
        permObj.PermissionLevel = 'View';
        permObj.Status = 'Approved';
        permObj.SharedByUserID = systemUserId;
        if (await permObj.Save()) {
            granted++;
            remainingApprovedCount++;
        } else {
            LogError(`syncTranscriptOrNoteResourcePermissions: failed to save View grant for user ${uid} on ${resourceRecordId}`);
        }
    }

    // Revert VisibilityScope to 'Private' (fail-closed) ONLY when zero SpaceItem shares
    // AND zero remaining Approved (User or Role) ResourcePermission grants remain.
    if (targetSpaceItems.length === 0 && remainingApprovedCount === 0) {
        if (entityName === TRANSCRIPTS_ENTITY_NAME) {
            const transcriptObj = await provider.GetEntityObject<MJTranscriptEntity>(TRANSCRIPTS_ENTITY_NAME, systemUser);
            if (await transcriptObj.Load(resourceRecordId) && transcriptObj.VisibilityScope === 'Shared') {
                transcriptObj.VisibilityScope = 'Private';
                await transcriptObj.Save();
            }
        } else {
            const sessionObj = await provider.GetEntityObject<MJNotetakerSessionEntity>(NOTETAKER_SESSIONS_ENTITY_NAME, systemUser);
            if (await sessionObj.Load(resourceRecordId) && sessionObj.VisibilityScope === 'Shared') {
                sessionObj.VisibilityScope = 'Private';
                await sessionObj.Save();
            }
        }
    }

    return { ok: true, granted, revoked };
}

/**
 * Snapshots all `MJ: Transcripts` and `MJ: Notetaker Notes` items currently filed in `spaceId`
 * (and any child spaces inheriting its membership) so their grants can be reconciled after a
 * destructive space delete.
 */
export async function listSharedTranscriptAndNoteRefsInSpace(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    providerOrObject: IMetadataProvider | object,
    spaceIdInput: string,
    visitedSpaces: Set<string> = new Set<string>()
): Promise<Array<{ entityName: ShareableTranscriptOrNoteEntity; recordId: string }>> {
    const spaceId = parseUuid(spaceIdInput);
    if (!spaceId || visitedSpaces.has(spaceId.toLowerCase())) {
        return [];
    }
    visitedSpaces.add(spaceId.toLowerCase());
    const provider = asMetadata(providerOrObject);
    if (!provider) return [];
    const systemUser = await WellKnownUserSource.Instance.GetSystemUser(provider);
    if (!systemUser) return [];

    const rv = RunView.FromMetadataProvider(provider);
    const transcriptEntity = findEntityByName(provider, TRANSCRIPTS_ENTITY_NAME);
    const noteEntity = findEntityByName(provider, NOTETAKER_NOTES_ENTITY_NAME);
    const entityIds = [transcriptEntity?.ID, noteEntity?.ID].filter((id): id is string => Boolean(id));
    const refs: Array<{ entityName: ShareableTranscriptOrNoteEntity; recordId: string }> = [];

    if (entityIds.length > 0) {
        const quoted = entityIds.map((id) => `'${id}'`).join(', ');
        try {
            const items = await readEveryRow<SpaceItemRow>(
                rv,
                {
                    EntityName: SPACE_ITEMS_ENTITY,
                    ExtraFilter: `SpaceID = '${spaceId}' AND EntityID IN (${quoted})`,
                    Fields: ['ID', 'SpaceID', 'EntityID', 'RecordID', 'Band'],
                },
                systemUser
            );
            for (const item of items) {
                const entityName = resolveTranscriptOrNotetakerNoteEntityName(provider, item.EntityID);
                if (entityName && item.RecordID) {
                    refs.push({ entityName, recordId: item.RecordID });
                }
            }
        } catch (err) {
            LogError(`listSharedTranscriptAndNoteRefsInSpace: failed for ${spaceId}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    try {
        const children = await readEveryRow<{ ID: string; InheritsMembership?: boolean | number | null }>(
            rv,
            {
                EntityName: SPACES_ENTITY,
                ExtraFilter: `ParentID = '${spaceId}'`,
                Fields: ['ID', 'InheritsMembership'],
            },
            systemUser
        );
        for (const child of children) {
            if (!child.InheritsMembership) continue;
            const childRefs = await listSharedTranscriptAndNoteRefsInSpace(provider, child.ID, visitedSpaces);
            refs.push(...childRefs);
        }
    } catch (err) {
        LogError(`listSharedTranscriptAndNoteRefsInSpace: failed reading child spaces for ${spaceId}: ${err instanceof Error ? err.message : String(err)}`);
    }

    return refs;
}

/**
 * Re-synchronizes `MJ: Resource Permissions` for every `MJ: Transcripts` and
 * `MJ: Notetaker Notes` `SpaceItem` in `spaceId` (and child spaces inheriting its membership).
 * Called when seats change (`SpaceMemberEntityServer`) or a space closes/reopens/re-parents (`SpaceEntityServer`).
 */
export async function syncSharedTranscriptAndNoteGrantsForSpace(  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    providerOrObject: IMetadataProvider | object,
    spaceIdInput: string,
    visitedSpaces: Set<string> = new Set<string>()
): Promise<{ ok: boolean; syncedItems: number; message?: string }> {
    const spaceId = parseUuid(spaceIdInput);
    if (!spaceId || visitedSpaces.has(spaceId.toLowerCase())) {
        return { ok: true, syncedItems: 0 };
    }
    visitedSpaces.add(spaceId.toLowerCase());

    const provider = asMetadata(providerOrObject);
    if (!provider) {
        return { ok: false, syncedItems: 0, message: 'Metadata provider not available.' };
    }
    const systemUser = await WellKnownUserSource.Instance.GetSystemUser(provider);
    if (!systemUser) {
        return { ok: false, syncedItems: 0, message: 'System user not available.' };
    }

    const rv = RunView.FromMetadataProvider(provider);
    const transcriptEntity = findEntityByName(provider, TRANSCRIPTS_ENTITY_NAME);
    const noteEntity = findEntityByName(provider, NOTETAKER_NOTES_ENTITY_NAME);
    const entityIds = [transcriptEntity?.ID, noteEntity?.ID].filter((id): id is string => Boolean(id));
    let syncedItems = 0;

    if (entityIds.length > 0) {
        const quoted = entityIds.map((id) => `'${id}'`).join(', ');
        let spaceItems: SpaceItemRow[];
        try {
            spaceItems = await readEveryRow<SpaceItemRow>(
                rv,
                {
                    EntityName: SPACE_ITEMS_ENTITY,
                    ExtraFilter: `SpaceID = '${spaceId}' AND EntityID IN (${quoted})`,
                    Fields: ['ID', 'SpaceID', 'EntityID', 'RecordID', 'Band'],
                },
                systemUser
            );
        } catch (err) {
            return { ok: false, syncedItems: 0, message: err instanceof Error ? err.message : String(err) };
        }

        for (const item of spaceItems) {
            const entityName = resolveTranscriptOrNotetakerNoteEntityName(provider, item.EntityID);
            if (!entityName) continue;
            const res = await syncTranscriptOrNoteResourcePermissions(provider, entityName, item.RecordID);
            if (res.ok) {
                syncedItems++;
            }
        }
    }

    // Recurse into child spaces that inherit membership from this space (dialect-neutral TS filter, ADV-7)
    try {
        const children = await readEveryRow<{ ID: string; InheritsMembership?: boolean | number | null }>(
            rv,
            {
                EntityName: SPACES_ENTITY,
                ExtraFilter: `ParentID = '${spaceId}'`,
                Fields: ['ID', 'InheritsMembership'],
            },
            systemUser
        );
        for (const child of children) {
            if (!child.InheritsMembership) continue;
            const childRes = await syncSharedTranscriptAndNoteGrantsForSpace(provider, child.ID, visitedSpaces);
            syncedItems += childRes.syncedItems;
        }
    } catch (err) {
        LogError(`syncSharedTranscriptAndNoteGrantsForSpace: failed to read child spaces for ${spaceId}: ${err instanceof Error ? err.message : String(err)}`);
    }

    return { ok: true, syncedItems };
}

/** Re-export helper type for typed consumers without re-exporting external entities. */
export type SharedNotetakerNoteSummary = Pick<MJNotetakerNoteEntity, 'ID' | 'NotetakerSessionID'>;
