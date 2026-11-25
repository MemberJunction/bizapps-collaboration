/**
 * EnsureSpaceForRecord
 * Returns the space of a given type anchored to an external app's record,
 * creating it on the first call. Safe to call multiple times.
 * Follows extensibility plan § 5. Stage 1: the anchor is a `Space Anchors` row (B14, D26), the space's primary one; the
 * space is found by it (one primary anchor per type for a record), and created with it in one go.
 */

import { type IMetadataProvider, LogError, RunView, type UserInfo, WellKnownUserSource } from '@memberjunction/core';
import { IsValidUUID } from '@memberjunction/global';
import {
    type mjBizAppsCollaborationSpaceAnchorEntity,
    type mjBizAppsCollaborationSpaceEntity,
    type mjBizAppsCollaborationSpaceMemberEntity,
    type mjBizAppsCollaborationSpaceTypeEntity,
} from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngine } from './CollaborationEngine.js';
import { ServerDriverRegistry } from './server-driver-registry.js';
import { canonicalAnchorRecordId, releaseAnchorWrite, vouchAnchorWrite } from './SpaceAnchorEntityServer.js';
import { asMetadata } from './uuid.js';

export interface EnsureSpaceForRecordParams {
    typeCode: string;
    entityName: string;
    recordId: string;
    spaceName?: string;
    /** The anchor's role, for a type whose spaces anchor to more than one record. Default 'primary'. */
    anchorRole?: string;
    /** Whether the space inherits its parent's membership (D22: the creator chooses). Default true. */
    inheritsMembership?: boolean;
    /**
     * The organization a new space belongs to (`MJ_BizApps_Common: Organizations`). Ignored for a sub-space, which takes its
     * parent's; omitted, a top-level space belongs to none. An existing space is returned as it is.
     */
    organizationId?: string | null;
    contextUser: UserInfo;
    provider: IMetadataProvider;
}

/** A provider that can hold the space, its owner seat and its anchor in one transaction (the SQL providers can, and nest). */
type TransactionalProvider = IMetadataProvider & {
    BeginTransaction?: () => Promise<void>;
    CommitTransaction?: () => Promise<void>;
    RollbackTransaction?: () => Promise<void>;
};

function canTransact(provider: TransactionalProvider): provider is TransactionalProvider & Required<Pick<TransactionalProvider, 'BeginTransaction' | 'CommitTransaction' | 'RollbackTransaction'>> {
    return typeof provider.BeginTransaction === 'function'
        && typeof provider.CommitTransaction === 'function'
        && typeof provider.RollbackTransaction === 'function';
}

export async function EnsureSpaceForRecord(
    params: EnsureSpaceForRecordParams
): Promise<mjBizAppsCollaborationSpaceEntity> {
    const metadata = asMetadata(params.provider);
    if (!metadata) {
        throw new Error('Provider cannot create entities.');
    }
    // The organization goes into the space's row as given, so it is checked here first, as createSpace checks it
    const organizationId = params.organizationId?.trim() || null;
    if (organizationId && !IsValidUUID(organizationId)) {
        throw new Error('Space refused: the organization id is not valid.');
    }

    const system = await WellKnownUserSource.Instance.GetSystemUser(params.provider);
    if (!system) {
        throw new Error('System user is not available.');
    }

    const rv = RunView.FromMetadataProvider(params.provider);

    // 1. Resolve Entity ID
    const entityResult = await rv.RunView<{ ID: string }>({
        EntityName: 'MJ: Entities',
        ExtraFilter: `Name = '${params.entityName.replace(/'/g, "''")}'`,
        Fields: ['ID'],
        MaxRows: 1,
        ResultType: 'simple',
    }, system);

    if (!entityResult.Success || !entityResult.Results?.[0]?.ID) {
        throw new Error(`Entity "${params.entityName}" could not be resolved.`);
    }
    const entityId = entityResult.Results[0].ID;
    const entityInfo = metadata.EntityByID(entityId);
    if (!entityInfo) throw new Error(`Entity "${params.entityName}" is not in this provider's metadata.`);
    // The anchor's record id in the one spelling the anchors use, so the lookup and the row agree
    const recordId = canonicalAnchorRecordId(entityInfo, params.recordId);

    // 2. Load Space Type: the anchor is looked up within the type, since one record may anchor a space of each type
    const typeResult = await rv.RunView<mjBizAppsCollaborationSpaceTypeEntity>({
        EntityName: 'MJ_BizApps_Collaboration: Space Types',
        ExtraFilter: `Code = '${params.typeCode.replace(/'/g, "''")}'`,
        ResultType: 'entity_object',
        MaxRows: 1,
    }, system);

    if (!typeResult.Success || !typeResult.Results?.[0]) {
        throw new Error(`Space type with code "${params.typeCode}" not found.`);
    }
    const spaceType = typeResult.Results[0];

    // 3. Check if an anchored space already exists: the primary anchor of a space of this type on this record
    const anchored = async (): Promise<mjBizAppsCollaborationSpaceEntity | null> => {
        const existingResult = await rv.RunView<{ SpaceID: string }>({
            EntityName: 'MJ_BizApps_Collaboration: Space Anchors',
            ExtraFilter: `SpaceTypeID = '${spaceType.ID}' AND EntityID = '${entityId}' AND RecordID = '${recordId.replace(/'/g, "''")}' AND IsPrimary = 1`,
            Fields: ['SpaceID'],
            MaxRows: 1,
            ResultType: 'simple',
            BypassCache: true,
        }, system);
        if (!existingResult.Success || !existingResult.Results?.[0]?.SpaceID) return null;
        const space = await metadata.GetEntityObject<mjBizAppsCollaborationSpaceEntity>(
            'MJ_BizApps_Collaboration: Spaces',
            params.contextUser
        );
        return (await space.Load(existingResult.Results[0].SpaceID)) ? space : null;
    };
    const existing = await anchored();
    if (existing) {
        return existing;
    }

    // 4. Resolve Driver and validate anchor
    const driver = ServerDriverRegistry.Instance.GetDriverForType(spaceType);
    const anchorCtx = {
        actingUser: params.contextUser,
        provider: params.provider,
        spaceType,
        entityName: params.entityName,
        recordId: params.recordId,
    };

    const validation = await driver.ValidateAnchor(anchorCtx);
    if (!validation.ok) {
        throw new Error(validation.message || 'Anchor validation refused creation of space for record.');
    }

    const parentId = await driver.ResolveAnchorParent(anchorCtx);

    // 5. Create the space, seat its owner, then write its primary anchor. The owner is the caller, seated Active as `createSpace`
    // seats the person who makes a space: `OwnerID` alone lets nobody act as owner (a sub-space, for one, needs an owner seat on its
    // parent). The anchor's own gate asks for Configure Spaces; this path is the type's driver's, so the row is vouched for in
    // process (as an upload vouches for its file). The three writes go together or not at all: in one transaction when the provider
    // has them, else by taking back what was written.
    try {
        await CollaborationEngine.Instance.Config(false, system, params.provider);
    } catch (error) {
        throw new Error(`The collaboration settings could not be read: ${error instanceof Error ? error.message : String(error)}`);
    }
    const ownerRole = CollaborationEngine.Instance.SpaceRoleTypeByCode('owner');
    if (!ownerRole) {
        throw new Error("The owner role isn't set up, so the space can't be created.");
    }

    const newSpace = await metadata.GetEntityObject<mjBizAppsCollaborationSpaceEntity>(
        'MJ_BizApps_Collaboration: Spaces',
        params.contextUser
    );
    newSpace.NewRecord();
    newSpace.Name = params.spaceName || `${spaceType.Name}: ${params.recordId}`;
    newSpace.SpaceTypeID = spaceType.ID;
    newSpace.OwnerID = params.contextUser.ID;
    newSpace.ParentID = parentId;
    // A sub-space's organization is its parent's; the space's own validation stamps it. A root takes the one the caller named.
    if (!parentId && organizationId) newSpace.OrganizationID = organizationId;
    newSpace.InheritsMembership = params.inheritsMembership ?? true;

    const provider = params.provider as TransactionalProvider;
    const transactional = canTransact(provider);
    if (transactional) await provider.BeginTransaction();
    let seat: mjBizAppsCollaborationSpaceMemberEntity | null = null;
    let anchorRefused = false;
    try {
        if (!(await newSpace.Save())) {
            throw new Error(newSpace.LatestResult?.CompleteMessage || 'Failed to save new anchored space.');
        }

        seat = await metadata.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>('MJ_BizApps_Collaboration: Space Members', params.contextUser);
        seat.NewRecord();
        seat.SpaceID = newSpace.ID;
        seat.UserID = params.contextUser.ID;
        seat.SpaceRoleTypeID = ownerRole.ID;
        seat.Band = 'Team';
        seat.Status = 'Active';
        if (!(await seat.Save())) {
            const refused = seat.LatestResult?.CompleteMessage ?? 'unknown error';
            seat = null;
            throw new Error(`The space's owner could not be seated: ${refused}`);
        }

        const anchor = await metadata.GetEntityObject<mjBizAppsCollaborationSpaceAnchorEntity>('MJ_BizApps_Collaboration: Space Anchors', params.contextUser);
        anchor.NewRecord();
        anchor.SpaceID = newSpace.ID;
        anchor.SpaceTypeID = spaceType.ID;
        anchor.EntityID = entityId;
        anchor.RecordID = recordId;
        anchor.Role = params.anchorRole?.trim() || 'primary';
        anchor.IsPrimary = true;
        anchor.Sequence = 0;
        vouchAnchorWrite(anchor);
        let anchorSaved = false;
        // From here a failure may be the other call's anchor winning, whether the save refuses or throws
        anchorRefused = true;
        try {
            anchorSaved = await anchor.Save();
        } finally {
            releaseAnchorWrite(anchor);
        }
        if (!anchorSaved) {
            throw new Error(anchor.LatestResult?.CompleteMessage || 'Failed to anchor the new space to its record.');
        }

        if (transactional) await provider.CommitTransaction();
    } catch (error) {
        if (transactional) {
            await provider.RollbackTransaction();
        } else {
            // The space without its anchor would be found by nobody: take back what was written, the seat before its space
            await takeBack(seat, newSpace);
        }
        // Two calls for the same record race: both find no anchor and both write a space, and the database's one primary anchor per
        // type and record (UQ_SpaceAnchor_PrimaryPerType) refuses the second anchor. What this call wrote is gone; the space the
        // other call anchored is the one asked for, so it is returned, as a later call would find it.
        if (anchorRefused) {
            const winner = await anchored();
            if (winner) return winner;
        }
        throw error;
    }

    return newSpace;
}

/** Undoes a half-made space on a provider with no transactions. A failure here is logged: the refusal that caused it is what the caller hears. */
async function takeBack(seat: mjBizAppsCollaborationSpaceMemberEntity | null, space: mjBizAppsCollaborationSpaceEntity): Promise<void> {
    try {
        if (seat && !(await seat.Delete())) {
            LogError(`EnsureSpaceForRecord could not take back the owner seat ${seat.ID}: ${seat.LatestResult?.CompleteMessage ?? 'unknown error'}`);
        }
        if (space.IsSaved && !(await space.Delete())) {
            LogError(`EnsureSpaceForRecord could not take back the space ${space.ID}: ${space.LatestResult?.CompleteMessage ?? 'unknown error'}`);
        }
    } catch (error) {
        LogError(`EnsureSpaceForRecord could not take back a half-made space: ${error instanceof Error ? error.message : String(error)}`);
    }
}
