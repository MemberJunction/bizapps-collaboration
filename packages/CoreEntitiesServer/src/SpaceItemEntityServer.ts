import { BaseEntity, BaseEntityResult, CompositeKey, EntityPermissionType, LogError, RunView, ServerOperationScopeManager, UserInfo, UserRoleInfo, ValidationErrorInfo, ValidationErrorType, type IMetadataProvider, type TransactionGroupBase, type ValidationResult } from '@memberjunction/core';
import { RegisterClass, EscapeSQLString, UUIDsEqual } from '@memberjunction/global';
import { UserCache } from '@memberjunction/generic-database-provider';
import { MJFileEntity } from '@memberjunction/core-entities';
import { ContentUploadIngestor } from '@memberjunction/content-pipeline';
import { FileStorageEngine } from '@memberjunction/storage';
import { authorizeItemWrite, membershipReaches, type Band } from '@mj-biz-apps/collaboration-core';
import { recordItemUse, recordShare } from './library-events.js';
import { mjBizAppsTasksTaskEntity } from '@mj-biz-apps/tasks-entities';
import {
    mjBizAppsCollaborationItemUseEntity,
    mjBizAppsCollaborationShareNoticeEntity,
    mjBizAppsCollaborationSpaceAgentSourceReceiptEntity,
    mjBizAppsCollaborationSpaceItemEntity,
} from '@mj-biz-apps/collaboration-entities';
import { COLLABORATION_SOURCE_RECEIPT_ENTITY } from './ai-run-lockdown.js';
import { deleteSpaceAgentSourceReceiptsForSpaceItem } from './space-agent-source-receipts.js';
import { callerUuid, loadWriteContext, requireSystemUser } from './load-graph.js';
import { refusalOf, resolveSpaceDriver, driverBaseContext, subtypeOf } from './space-driver-call.js';
import type { ItemChangeKind } from './base-space-type-server-driver.js';
import { ServerDriverRegistry } from './server-driver-registry.js';
import { notifySpaceLifecycleSubscribers } from './space-lifecycle-subscribers.js';
import {
    resolveTranscriptOrNotetakerNoteEntityName,
    syncTranscriptOrNoteResourcePermissions,
    verifyOwnerCanShareTranscriptOrNote,
} from './space-transcript-sharing.js';
import { isPrivateWorkSurfaceEntity } from './space-work-activity.js';
import { asMetadata, parseUuid } from './uuid.js';

const ENTITY = 'MJ_BizApps_Collaboration: Space Items';

const SHARE_CHECK_DOC_OPERATION_KEYS: ReadonlyArray<string> = [
    'Collaboration.CreateSpaceDoc',
    'Collaboration.UpdateSpaceDoc',
    'Collaboration.DiscardSpaceDocDraft',
    'Collaboration.ApplyShareCheckAndPromote',
    'Collaboration.UnshareSpaceItem',
    'Collaboration.SetActiveArtifactVersionForAI',
    'Collaboration.RollbackSpaceDocVersion',
];

/** Shipped `MJ: Content Sources` ID for Collaboration's `"Space files"` (`Upload`) source. */
export const SPACE_FILES_CONTENT_SOURCE_ID = 'CA69AB7B-248F-4543-86EE-5E0D00A41B35';

/** The item object this upload created. Another request's item cannot match it. */
const vouchedItems = new WeakSet<object>();

export function vouchStoredFile(item: object): void {
    vouchedItems.add(item);
}

export function releaseStoredFile(item: object): void {
    vouchedItems.delete(item);
}

/**
 * The kind of change an item save is, decided from what changed: a new item is Add; a different space is Move; a band that became
 * Shared is Promote; any other change (a rename, a note) is Update.
 */
export function decideItemKind(change: { isNew: boolean; spaceChanged: boolean; bandChanged: boolean; band: string }): ItemChangeKind {
    if (change.isNew) return 'Add';
    if (change.spaceChanged) return 'Move';
    if (change.bandChanged && change.band === 'Shared') return 'Promote';
    return 'Update';
}

type SpaceItemFieldValue = string | number | boolean | Date | object | null | undefined;

@RegisterClass(BaseEntity, ENTITY)
export class SpaceItemEntityServer extends mjBizAppsCollaborationSpaceItemEntity {
    /** What this save changes, read once. */
    private readChange(): { kind: ItemChangeKind; oldValues: Record<string, SpaceItemFieldValue>; changed: boolean } {
        const isNew = !this.IsSaved;
        return {
            kind: decideItemKind({
                isNew,
                spaceChanged: this.Fields.some((f) => f.Name === 'SpaceID' && f.Dirty),
                bandChanged: this.Fields.some((f) => f.Name === 'Band' && f.Dirty),
                band: this.Band,
            }),
            oldValues: isNew ? {} : this.dirtyOldValues(),
            changed: isNew || this.Fields.some((f) => f.Dirty),
        };
    }

    /** What `Save` read, handed to validation so a save has one reading. Validation called on its own reads for itself. */
    private readingForSave: { kind: ItemChangeKind; oldValues: Record<string, SpaceItemFieldValue>; changed: boolean } | null = null;

    /** What each changed field held before this save, by field name. System columns are left out. */
    private dirtyOldValues(): Record<string, SpaceItemFieldValue> {
        const old: Record<string, SpaceItemFieldValue> = {};
        for (const field of this.Fields) {
            if (field.Dirty && !field.Name.startsWith('__mj_')) old[field.Name] = field.OldValue;
        }
        return old;
    }

    public override get DefaultSkipAsyncValidation(): boolean {
        return false;
    }

    public override async ValidateAsync(): Promise<ValidationResult> {
        // The reading `Save` took, or one taken here before the gate rewrites the band and the stamps when validation runs on its own
        const reading = this.readingForSave ?? this.readChange();
        const result = await super.ValidateAsync();
        const user = this.ContextCurrentUser;
        const caller = callerUuid(user);
        const spaceId = parseUuid(this.SpaceID);
        if (!user || !caller || !spaceId) {
            return fail(result, 'Item change refused: the signer and the space must be real ids.');
        }
        let effectiveActorUser = user;
        let effectiveCallerId = caller;
        const activeDocOpFrame = !ServerOperationScopeManager.Instance.IsInDirectClientCrud()
            ? ServerOperationScopeManager.Instance.GetActiveOperationFrame(SHARE_CHECK_DOC_OPERATION_KEYS, ENTITY)
            : undefined;
        if (activeDocOpFrame?.userId) {
            const scopedActorId = parseUuid(activeDocOpFrame.userId);
            if (!scopedActorId) {
                return fail(result, 'Item change refused: the scoped actor user id is not valid.');
            }
            if (!UUIDsEqual(caller, scopedActorId)) {
                const resolvedActor = await resolveEffectiveDocOpActorUser(this, user, scopedActorId);
                if (!resolvedActor) {
                    return fail(result, 'Item change refused: the scoped actor user could not be resolved.');
                }
                effectiveActorUser = resolvedActor;
                effectiveCallerId = scopedActorId;
            }
        }
        const filesEntity = asMetadata(this.ProviderToUse)?.EntityByName('MJ: Files');
        const isFile = !!filesEntity && !!this.EntityID && UUIDsEqual(this.EntityID, filesEntity.ID);
        let isVerifiedVersionSwitch = false;
        if (isFile) {
            const entityIdDirty = this.Fields.some((f) => f.Dirty && f.Name === 'EntityID');
            const recordIdDirty = this.Fields.some((f) => f.Dirty && f.Name === 'RecordID');
            const versionIdDirty = this.Fields.some((f) => f.Dirty && f.Name === 'ArtifactVersionID');
            const isNewFilePointer = !this.IsSaved || entityIdDirty || recordIdDirty;
            if (
                this.IsSaved &&
                !entityIdDirty &&
                (recordIdDirty || versionIdDirty) &&
                activeDocOpFrame?.operationKey === 'Collaboration.SetActiveArtifactVersionForAI'
            ) {
                isVerifiedVersionSwitch = await isVerifiedActiveVersionFileSwitch(this);
            }
            if (isNewFilePointer && !vouchedItems.has(this) && !isVerifiedVersionSwitch) {
                const isExternal = await isExternalUrlFile(this, effectiveActorUser);
                if (!isExternal) {
                    return fail(result, 'Item change refused: file items must be created through space upload.');
                }
            }
        }
        const previousRaw = this.Fields.find((field) => field.Name === 'SpaceID')?.OldValue as string | null | undefined;
        const previousSpace = previousRaw ? parseUuid(String(previousRaw)) : null;
        if (previousRaw && !previousSpace) {
            return fail(result, 'Item change refused: the saved space id is not valid.');
        }
        const previousBand = this.Fields.find((field) => field.Name === 'Band')?.OldValue as Band | null | undefined;
        let context;
        try {
            context = await loadWriteContext(this, effectiveActorUser, spaceId, null);
        } catch (error) {
            return fail(result, error instanceof Error ? error.message : 'Item change refused: the space could not be read completely.');
        }
        let spaces = context.spaces;
        if (previousSpace && !UUIDsEqual(previousSpace, spaceId) && parseUuid(previousSpace)) {
            try {
                const previous = await loadWriteContext(this, effectiveActorUser, previousSpace, null);
                spaces = [...spaces, ...previous.spaces.filter((space) => !spaces.some((have) => UUIDsEqual(have.id, space.id)))];
                context.memberships.push(...previous.memberships);
            } catch (error) {
                return fail(result, error instanceof Error ? error.message : 'Item change refused: the previous space could not be read.');
            }
        }
        const decision = authorizeItemWrite({
            callerUserId: effectiveCallerId,
            previousSpaceId: this.IsSaved ? (previousSpace ?? spaceId) : null,
            nextSpaceId: spaceId,
            previousBand: this.IsSaved ? (previousBand ?? this.Band) : null,
            nextBand: this.Band,
            now: new Date(),
            spaces,
            memberships: context.memberships,
        });
        if (!decision.ok) {
            return fail(result, decision.message);
        }
        if (this.IsSaved && decision.band === 'Team') {
            const actorReach = membershipReaches(spaces, context.memberships, effectiveCallerId, spaceId);
            if (!actorReach?.role.canSeeTeamBand) {
                return fail(result, 'Item change refused: this role cannot modify Team-band material.');
            }
        }
        const canonical = canonicalRecordId(this);
        if (canonical) {
            this.RecordID = canonical;
        }
        const targetEntityMeta = asMetadata(this.ProviderToUse)?.Entities?.find(
            (e) => UUIDsEqual(e.ID, this.EntityID)
        );
        const readable = await callerCanReadTarget(this, effectiveActorUser);
        if (!readable) {
            const isAuthorizedDocArtifact =
                activeDocOpFrame !== undefined &&
                targetEntityMeta?.Name === 'MJ: Artifacts';
            if (!isAuthorizedDocArtifact && !isVerifiedVersionSwitch) {
                return fail(result, 'Item change refused: the signer cannot read the record this item points at.');
            }
        }
        if (targetEntityMeta && isPrivateWorkSurfaceEntity(targetEntityMeta.Name)) {
            return fail(result, 'Item change refused: private followed work-surface records cannot be filed into a shared space.');
        }
        const transcriptOrNoteEntity = resolveTranscriptOrNotetakerNoteEntityName(
            asMetadata(this.ProviderToUse),
            this.EntityID
        );
        if (transcriptOrNoteEntity) {
            // ADV-3: Owner-only gate applies to creation, repointing, band promotion/demotion, AND cross-space moves
            const isOwnershipGatedChange =
                !this.IsSaved ||
                this.Fields.some(
                    (f) => f.Dirty && (f.Name === 'EntityID' || f.Name === 'RecordID' || f.Name === 'Band' || f.Name === 'SpaceID')
                );
            if (isOwnershipGatedChange) {
                const providerMeta = asMetadata(this.ProviderToUse);
                if (!providerMeta) {
                    return fail(result, 'Item change refused: metadata provider is not available.');
                }
                const ownership = await verifyOwnerCanShareTranscriptOrNote(
                    providerMeta,
                    transcriptOrNoteEntity,
                    this.RecordID,
                    effectiveActorUser
                );
                if (!ownership.ok) {
                    return fail(result, ownership.message);
                }
            }
        } else {
            // ADV-5: Multi-space filing is permitted ONLY for owner-gated MJ: Transcripts & MJ: Notetaker Notes.
            // Every other entity preserves single-space exclusivity so relaxing UQ_SpaceItem_Entity_Record cannot
            // be used to file a Team-band record from Space A into Space B as Shared.
            const isFilingTargetChanged =
                !this.IsSaved ||
                this.Fields.some((f) => f.Dirty && (f.Name === 'EntityID' || f.Name === 'RecordID' || f.Name === 'SpaceID'));
            if (isFilingTargetChanged && this.EntityID && this.RecordID) {
                const providerMeta = asMetadata(this.ProviderToUse);
                const entityUuid = parseUuid(this.EntityID);
                if (!providerMeta || !entityUuid) {
                    return fail(result, 'Item change refused: could not verify single-space uniqueness for this record.');
                }
                let sysUser: UserInfo | null = null;
                try {
                    sysUser = await requireSystemUser(this);
                } catch {
                    sysUser = null;
                }
                if (!sysUser) {
                    return fail(result, 'Item change refused: could not verify single-space uniqueness for this record.');
                }
                const escapedRec = EscapeSQLString(this.RecordID);
                const selfId = this.IsSaved ? parseUuid(this.ID) : null;
                const selfClause = selfId ? ` AND ID <> '${selfId}'` : '';
                const existingRes = await RunView.FromMetadataProvider(providerMeta).RunView<{ ID: string; SpaceID: string }>(
                    {
                        EntityName: ENTITY,
                        ExtraFilter: `EntityID = '${entityUuid}' AND RecordID = '${escapedRec}'${selfClause}`,
                        Fields: ['ID', 'SpaceID'],
                        MaxRows: 1,
                        ResultType: 'simple',
                    },
                    sysUser
                );
                if (!existingRes.Success) {
                    return fail(result, 'Item change refused: could not verify single-space uniqueness for this record.');
                }
                if ((existingRes.Results?.length ?? 0) > 0) {
                    return fail(result, 'Item change refused: this record is already filed in another space.');
                }
            }
        }
        const parented = await filedTaskHasParent(this, effectiveActorUser);
        if (parented) {
            return fail(result, 'Item change refused: a subtask cannot be filed as a space root.');
        }
        this.Band = decision.band;
        if (decision.rewriteStamp) {
            const keepOperationPromotedAt =
                activeDocOpFrame?.operationKey === 'Collaboration.ApplyShareCheckAndPromote' &&
                decision.promotedAt instanceof Date &&
                this.PromotedAt instanceof Date &&
                !Number.isNaN(this.PromotedAt.getTime()) &&
                this.PromotedAt.getTime() <= decision.promotedAt.getTime() &&
                decision.promotedAt.getTime() - this.PromotedAt.getTime() <= 30_000;
            if (!keepOperationPromotedAt) {
                this.PromotedAt = decision.promotedAt;
            }
            this.PromotedByUserID = decision.promotedByUserId;
        } else {
            const at = this.Fields.find((field) => field.Name === 'PromotedAt');
            const by = this.Fields.find((field) => field.Name === 'PromotedByUserID');
            if (at) this.PromotedAt = (at.OldValue as Date | null) ?? null;
            if (by) this.PromotedByUserID = (by.OldValue as string | null) ?? null;
        }

        // Extensibility Driver Validation
        try {
            const spaceInfo = await ServerDriverRegistry.Instance.ResolveSpaceAndType(spaceId, this);
            const itemKind = reading.kind;
            const oldValues = reading.oldValues;

            const driverValidation = await spaceInfo.driver.ValidateItemChange({
                ...(await driverBaseContext(this.ProviderToUse, effectiveActorUser, spaceInfo.space, spaceInfo.spaceType, spaceInfo.configuration)),
                item: this,
                kind: itemKind,
                oldValues,
            });
            if (!driverValidation.ok) {
                return fail(result, driverValidation.message ?? 'Item change refused by driver.');
            }
        } catch (driverErr) {
            return fail(result, driverErr instanceof Error ? driverErr.message : 'Item change refused: driver could not be resolved.');
        }

        return result;
    }

    public override async Save(options?: Parameters<BaseEntity['Save']>[0]): Promise<boolean> {
        const wasNew = !this.IsSaved;
        const previousBand = this.Fields.find((field) => field.Name === 'Band')?.OldValue as Band | null | undefined;
        // One reading per save: taken here, handed to validation, used by the reaction. Dropped when the save is done.
        const own = this.readChange();
        const provider = asMetadata(this.ProviderToUse);
        const filesEntity = provider?.EntityByName('MJ: Files');
        const oldEntityId = !wasNew ? String(own.oldValues.EntityID ?? this.EntityID ?? '') : '';
        const oldTranscriptOrNoteEntity = !wasNew ? resolveTranscriptOrNotetakerNoteEntityName(provider, oldEntityId) : null;
        const oldTranscriptOrNoteRecId = oldTranscriptOrNoteEntity ? String(own.oldValues.RecordID ?? this.RecordID ?? '') : '';
        const wasFileItem = !wasNew && !!filesEntity && oldEntityId.toLowerCase() === filesEntity.ID.toLowerCase();
        const oldRawRecId = wasFileItem ? String(own.oldValues.RecordID ?? this.RecordID ?? '') : '';
        const oldFileId = oldRawRecId ? parseUuid(oldRawRecId.toLowerCase().startsWith('id|') ? oldRawRecId.slice(3) : oldRawRecId) : null;
        const previousSpaceId = parseUuid(String(this.Fields.find((field) => field.Name === 'SpaceID')?.OldValue ?? own.oldValues.SpaceID ?? this.SpaceID ?? ''));
        this.readingForSave = own;
        let ok = false;
        try {
            ok = await super.Save(options);
        } finally {
            this.readingForSave = null;
        }
        const decided = own;
        const user = this.ContextCurrentUser;
        if (!ok || !user || !this.ID) return ok;
        if (oldFileId && provider && filesEntity) {
            const nowFileItem = !!this.EntityID && this.EntityID.toLowerCase() === filesEntity.ID.toLowerCase();
            const nowRawRecId = nowFileItem && this.RecordID ? (this.RecordID.toLowerCase().startsWith('id|') ? this.RecordID.slice(3) : this.RecordID) : '';
            const nowFileId = nowRawRecId ? parseUuid(nowRawRecId) : null;
            if (!nowFileId || nowFileId.toLowerCase() !== oldFileId.toLowerCase()) {
                await cleanupStoredFileIfUnreferenced(provider, this, oldFileId, filesEntity.ID, this.ID, { excludeCurrentItem: false });
            }
        }
        const currentSpaceId = parseUuid(this.SpaceID);
        const spaceChanged = !wasNew && (decided.kind === 'Move' || (!!previousSpaceId && !!currentSpaceId && previousSpaceId.toLowerCase() !== currentSpaceId.toLowerCase()));
        const demotedToTeam = !wasNew && previousBand === 'Shared' && this.Band === 'Team';
        if (provider && (spaceChanged || demotedToTeam)) {
            await invalidateIncompatibleSourceReceipts(provider, this, this.ID, spaceChanged, this.TransactionGroup);
        }
        const becameShared = this.Band === 'Shared' && (wasNew || previousBand !== 'Shared');
        try {
            if (!wasNew && becameShared) await recordItemUse(this, user, this.ID, this.SpaceID, 'promote');
            if (becameShared) await recordShare(this, user, this.ID, this.SpaceID, 'Shared');
        } catch (error) {
            LogError(`Library event was not recorded: ${error instanceof Error ? error.message : String(error)}`);
        }

        // Nothing changed, nothing to tell: MJ's Save returns true for a clean record without writing it
        let spaceTypeCodeForSubscribers: string | null = null;
        if (decided.changed) {
            let typeCode: string | undefined;
            try {
                const spaceInfo = await ServerDriverRegistry.Instance.ResolveSpaceAndType(this.SpaceID, this);
                typeCode = spaceInfo.spaceType.Code;
                spaceTypeCodeForSubscribers = typeCode ?? null;
                await spaceInfo.driver.OnItemChanged({
                    ...(await driverBaseContext(this.ProviderToUse, user, spaceInfo.space, spaceInfo.spaceType, spaceInfo.configuration)),
                    item: this,
                    kind: decided.kind,
                    oldValues: decided.oldValues,
                });
            } catch (driverErr) {
                LogError(`OnItemChanged of space type '${typeCode ?? 'not resolved'}' failed for space ${this.SpaceID} (item ${this.ID}): ${driverErr instanceof Error ? driverErr.message : String(driverErr)}`);
            }
        }

        if (becameShared) {
            notifySpaceLifecycleSubscribers(this.ProviderToUse, {
                spaceId: this.SpaceID,
                spaceTypeCode: spaceTypeCodeForSubscribers,
                actingUserId: user.ID,
                event: 'AfterItemPromoted',
                timestamp: new Date(),
                data: { itemId: this.ID, entityId: this.EntityID, recordId: this.RecordID },
            });
        }

        if (provider && decided.changed) {
            const transcriptOrNote = resolveTranscriptOrNotetakerNoteEntityName(provider, this.EntityID);
            if (transcriptOrNote && this.RecordID) {
                try {
                    const permRes = await syncTranscriptOrNoteResourcePermissions(
                        provider,
                        transcriptOrNote,
                        this.RecordID
                    );
                    if (!permRes.ok) {
                        LogError(`Transcript/Note ResourcePermission sync failed on SpaceItem save (${this.ID}): ${permRes.message ?? ''}`);
                    }
                } catch (permErr) {
                    LogError(`Transcript/Note ResourcePermission sync failed on SpaceItem save (${this.ID}): ${permErr instanceof Error ? permErr.message : String(permErr)}`);
                }
            }
            // ADV-3: If repointed away from a previous transcript/note, reconcile the old record's grants too
            if (
                oldTranscriptOrNoteEntity &&
                oldTranscriptOrNoteRecId &&
                (oldTranscriptOrNoteEntity !== transcriptOrNote || oldTranscriptOrNoteRecId !== this.RecordID)
            ) {
                try {
                    await syncTranscriptOrNoteResourcePermissions(
                        provider,
                        oldTranscriptOrNoteEntity,
                        oldTranscriptOrNoteRecId
                    );
                } catch (oldPermErr) {
                    LogError(`Previous Transcript/Note ResourcePermission sync failed on SpaceItem repoint (${this.ID}): ${oldPermErr instanceof Error ? oldPermErr.message : String(oldPermErr)}`);
                }
            }
        }

        return ok;
    }

    private failDelete(message: string): false {
        const result = new BaseEntityResult();
        result.Success = false;
        result.Type = 'delete';
        result.Message = message;
        this.RegisterResultHistoryEntry(result);
        return false;
    }

    public override async Delete(options?: Parameters<BaseEntity['Delete']>[0]): Promise<boolean> {
        // 1. Permission check FIRST: stop immediately if the caller lacks delete permission.
        // This prevents unauthorized callers from wiping out child history (Item Uses / Share Notices)
        // before MJ's ORM check.
        try {
            this.CheckPermissions(EntityPermissionType.Delete, true);
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            LogError(msg);
            return this.failDelete(msg);
        }

        const currentItemId = this.ID;
        if (!currentItemId || !this.IsSaved) {
            return super.Delete(options);
        }

        // The space type's driver judges the removal, as Remove
        const removalUser = this.ContextCurrentUser;
        if (removalUser && this.SpaceID) {
            const resolved = await resolveSpaceDriver(this, this.ProviderToUse, removalUser, this.SpaceID);
            if (!resolved.ok) return this.failDelete(resolved.message);
            const refusal = refusalOf(await resolved.call.driver.ValidateItemChange({ ...resolved.call.base, item: this, kind: 'Remove' }));
            if (refusal) return this.failDelete(refusal);
        }

        const provider = asMetadata(this.ProviderToUse);
        if (!provider) {
            const msg = `Space item delete failed: metadata provider is not available for item ${currentItemId}`;
            LogError(msg);
            return this.failDelete(msg);
        }

        // 2. Pre-compute file information BEFORE super.Delete(options) is called,
        // because super.Delete clears this.RecordID and this.EntityID upon completion.
        const filesEntity = provider.EntityByName('MJ: Files');
        const isFile = !!filesEntity && !!this.EntityID && this.EntityID.toLowerCase() === filesEntity.ID.toLowerCase();
        const transcriptOrNoteEntityName = resolveTranscriptOrNotetakerNoteEntityName(provider, this.EntityID);
        const rawRecId = this.RecordID;
        const rawId = isFile && rawRecId ? (rawRecId.toLowerCase().startsWith('id|') ? rawRecId.slice(3) : rawRecId) : null;
        const parsedFileId = rawId ? parseUuid(rawId) : null;
        const deletedArtifactVersionId = isFile && this.ArtifactVersionID ? parseUuid(this.ArtifactVersionID) : null;

        // 3. Child deletes (Item Uses & Share Notices) and item delete run atomically in ONE transaction group.
        const isInitiator = !this.TransactionGroup;
        let tg = this.TransactionGroup;
        if (isInitiator) {
            try {
                tg = await provider.CreateTransactionGroup();
            } catch (error) {
                const msg = `Space item delete failed to create transaction group: ${error instanceof Error ? error.message : String(error)}`;
                LogError(msg);
                return this.failDelete(msg);
            }
        }

        const loadedUses: mjBizAppsCollaborationItemUseEntity[] = [];
        const loadedNotices: mjBizAppsCollaborationShareNoticeEntity[] = [];
        const loadedReceipts: mjBizAppsCollaborationSpaceAgentSourceReceiptEntity[] = [];

        try {
            const system = await requireSystemUser(this);
            const rv = RunView.FromMetadataProvider(provider);

            const usesRes = await rv.RunView<mjBizAppsCollaborationItemUseEntity>({
                EntityName: 'MJ_BizApps_Collaboration: Item Uses',
                ExtraFilter: `ItemID = '${currentItemId}'`,
                ResultType: 'entity_object',
                IgnoreMaxRows: true,
            }, system);
            if (!usesRes || !usesRes.Success) {
                const msg = `Space item reference cleanup: failed to query Item Uses for item ${currentItemId}: ${usesRes?.ErrorMessage ?? 'RunView failed'}`;
                LogError(msg);
                return this.failDelete(msg);
            }

            if (usesRes.Results && usesRes.Results.length > 0) {
                for (const useEntity of usesRes.Results) {
                    loadedUses.push(useEntity);
                    useEntity.TransactionGroup = tg;
                    const queued = await useEntity.Delete();
                    if (!queued) {
                        const msg = `Space item reference cleanup: failed to queue delete for Item Use ${useEntity.ID}`;
                        LogError(msg);
                        return this.failDelete(msg);
                    }
                }
            }

            const noticesRes = await rv.RunView<mjBizAppsCollaborationShareNoticeEntity>({
                EntityName: 'MJ_BizApps_Collaboration: Share Notices',
                ExtraFilter: `ItemID = '${currentItemId}'`,
                ResultType: 'entity_object',
                IgnoreMaxRows: true,
            }, system);
            if (!noticesRes || !noticesRes.Success) {
                const msg = `Space item reference cleanup: failed to query Share Notices for item ${currentItemId}: ${noticesRes?.ErrorMessage ?? 'RunView failed'}`;
                LogError(msg);
                return this.failDelete(msg);
            }

            if (noticesRes.Results && noticesRes.Results.length > 0) {
                for (const noticeEntity of noticesRes.Results) {
                    loadedNotices.push(noticeEntity);
                    noticeEntity.TransactionGroup = tg;
                    const queued = await noticeEntity.Delete();
                    if (!queued) {
                        const msg = `Space item reference cleanup: failed to queue delete for Share Notice ${noticeEntity.ID}`;
                        LogError(msg);
                        return this.failDelete(msg);
                    }
                }
            }

            const receiptsDeleted = await deleteSpaceAgentSourceReceiptsForSpaceItem({
                provider,
                systemUser: system,
                spaceItemId: currentItemId,
                transactionGroup: tg,
            });
            loadedReceipts.push(...receiptsDeleted);

            this.TransactionGroup = tg;
            const itemQueued = await super.Delete(options);
            if (!itemQueued) {
                const msg = this.LatestResult?.CompleteMessage || `Space item delete failed to queue delete for item ${currentItemId}`;
                LogError(msg);
                if (!this.LatestResult || this.LatestResult.Success) {
                    this.failDelete(msg);
                }
                return false;
            }

            if (isInitiator && tg) {
                const submitted = await tg.Submit();
                if (!submitted) {
                    const msg = `Space item delete transaction failed for item ${currentItemId}`;
                    LogError(msg);
                    return this.failDelete(msg);
                }
            } else if (!isInitiator && tg) {
                // Inside a caller's transaction group:
                // Hook file cleanup to run only when caller's transaction group commits successfully.
                if ((parsedFileId || deletedArtifactVersionId) && filesEntity && typeof tg.TransactionNotifications$?.subscribe === 'function') {
                    const fileIdToClean = parsedFileId;
                    const versionIdToClean = deletedArtifactVersionId;
                    const filesEntityId = filesEntity.ID;
                    const currentId = currentItemId;
                    tg.TransactionNotifications$.subscribe(async (notification) => {
                        if (notification?.success) {
                            await cleanupStoredFilesForDeletedItem(provider, this, fileIdToClean, versionIdToClean, filesEntityId, currentId);
                        }
                    });
                }
                if (transcriptOrNoteEntityName && rawRecId && typeof tg.TransactionNotifications$?.subscribe === 'function') {
                    const targetEntityName = transcriptOrNoteEntityName;
                    const targetRecordId = rawRecId;
                    tg.TransactionNotifications$.subscribe(async (notification) => {
                        if (notification?.success) {
                            await syncTranscriptOrNoteResourcePermissions(provider, targetEntityName, targetRecordId);
                        }
                    });
                }
                return true;
            }
        } catch (error) {
            const msg = `Space item delete transaction failed: ${error instanceof Error ? error.message : String(error)}`;
            LogError(msg);
            return this.failDelete(msg);
        } finally {
            if (isInitiator) {
                (this as { TransactionGroup?: TransactionGroupBase }).TransactionGroup = undefined;
                for (const u of loadedUses) {
                    (u as { TransactionGroup?: TransactionGroupBase }).TransactionGroup = undefined;
                }
                for (const n of loadedNotices) {
                    (n as { TransactionGroup?: TransactionGroupBase }).TransactionGroup = undefined;
                }
                for (const r of loadedReceipts) {
                    r.TransactionGroup = null;
                }
            }
        }

        // 4. Stored file cleanup and transcript/note ResourcePermission reconciliation run AFTER commit!
        if ((parsedFileId || deletedArtifactVersionId) && filesEntity) {
            await cleanupStoredFilesForDeletedItem(provider, this, parsedFileId, deletedArtifactVersionId, filesEntity.ID, currentItemId);
        }
        if (transcriptOrNoteEntityName && rawRecId) {
            try {
                const permRes = await syncTranscriptOrNoteResourcePermissions(
                    provider,
                    transcriptOrNoteEntityName,
                    rawRecId
                );
                if (!permRes.ok) {
                    LogError(`Transcript/Note ResourcePermission sync failed on SpaceItem delete (${currentItemId}): ${permRes.message ?? ''}`);
                }
            } catch (permErr) {
                LogError(`Transcript/Note ResourcePermission sync failed on SpaceItem delete (${currentItemId}): ${permErr instanceof Error ? permErr.message : String(permErr)}`);
            }
        }

        return true;
    }
}

async function cleanupStoredFilesForDeletedItem(
    provider: IMetadataProvider,
    contextEntity: BaseEntity,
    activeFileId: string | null,
    deletedArtifactVersionId: string | null,
    filesEntityId: string,
    deletedItemId: string,
): Promise<void> {
    const fileIds = new Map<string, string>();
    if (activeFileId) {
        fileIds.set(activeFileId.toLowerCase(), activeFileId);
    }
    if (deletedArtifactVersionId) {
        try {
            const sys = await requireSystemUser(contextEntity);
            const rvw = RunView.FromMetadataProvider(provider);
            const verRes = await rvw.RunView<{ ID: string; ArtifactID: string | null }>({
                EntityName: 'MJ: Artifact Versions',
                ExtraFilter: `ID = '${EscapeSQLString(deletedArtifactVersionId)}'`,
                Fields: ['ID', 'ArtifactID'],
                ResultType: 'simple',
                MaxRows: 1,
            }, sys);
            const artifactId = verRes.Success ? parseUuid(verRes.Results?.[0]?.ArtifactID) : null;
            if (artifactId) {
                const allVersRes = await rvw.RunView<{ ID: string; FileID: string | null }>({
                    EntityName: 'MJ: Artifact Versions',
                    ExtraFilter: `ArtifactID = '${EscapeSQLString(artifactId)}' AND FileID IS NOT NULL`,
                    Fields: ['ID', 'FileID'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded artifact version history cleanup on item deletion
                    MaxRows: 500,
                }, sys);
                if (allVersRes.Success && allVersRes.Results) {
                    for (const row of allVersRes.Results) {
                        const fid = parseUuid(row.FileID);
                        if (fid) fileIds.set(fid.toLowerCase(), fid);
                    }
                }
            }
        } catch (error) {
            LogError(`Space item deleted-version file enumeration failed for ${deletedItemId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    for (const fileId of fileIds.values()) {
        await cleanupStoredFileIfUnreferenced(provider, contextEntity, fileId, filesEntityId, deletedItemId, { excludeCurrentItem: true });
    }
}

function recordIdInFilter(uuids: ReadonlyArray<string>): string {
    const candidates = Array.from(
        new Set(
            uuids.flatMap((id) => {
                const upper = id.toUpperCase();
                const lower = id.toLowerCase();
                return [
                    `ID|${id}`,
                    `ID|${upper}`,
                    `ID|${lower}`,
                    `id|${upper}`,
                    `id|${lower}`,
                    id,
                    upper,
                    lower,
                ];
            }),
        ),
    ).map((v) => `'${EscapeSQLString(v)}'`);
    return `RecordID IN (${candidates.join(', ')})`;
}

async function cleanupStoredFileIfUnreferenced(
    provider: IMetadataProvider,
    contextEntity: BaseEntity,
    fileId: string,
    filesEntityId: string,
    currentItemId: string,
    options?: { excludeCurrentItem?: boolean },
): Promise<void> {
    const excludeCurrentItem = options?.excludeCurrentItem !== false;
    try {
        const sys = await requireSystemUser(contextEntity);
        const rvw = RunView.FromMetadataProvider(provider);
        const escapedFileId = EscapeSQLString(fileId);
        const escapedFilesEntityId = EscapeSQLString(filesEntityId);
        const escapedCurrentItemId = EscapeSQLString(currentItemId);
        const recIdFilter = recordIdInFilter([fileId]);
        const [otherItemsRes, fileVersionsRes] = await rvw.RunViews([
            {
                EntityName: ENTITY,
                ExtraFilter: `EntityID = '${escapedFilesEntityId}' AND ${recIdFilter} AND ID <> '${escapedCurrentItemId}'`,
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: 1,
            },
            {
                EntityName: 'MJ: Artifact Versions',
                ExtraFilter: `FileID = '${escapedFileId}'`,
                Fields: ['ID', 'ArtifactID'],
                ResultType: 'simple',
                // row-cap-ok: bounded check for artifacts referencing this stored file
                MaxRows: 100,
            },
        ], sys);
        if (!otherItemsRes || !otherItemsRes.Success) {
            LogError(`Space item file count query failed for ${fileId}: ${otherItemsRes?.ErrorMessage ?? 'RunView failed'}`);
            return;
        }
        if ((otherItemsRes.Results?.length ?? 0) > 0) {
            return;
        }
        if (!fileVersionsRes || !fileVersionsRes.Success) {
            LogError(`Space item artifact-version reference query failed for ${fileId}: ${fileVersionsRes?.ErrorMessage ?? 'RunView failed'}`);
            return;
        }

        const artifactIds = Array.from(
            new Set(
                ((fileVersionsRes.Results as Array<{ ID: string; ArtifactID: string | null }> | undefined) ?? [])
                    .map((row) => parseUuid(row.ArtifactID))
                    .filter((id): id is string => id !== null),
            ),
        );
        if (artifactIds.length > 0) {
            const artFilter = artifactIds.map((id) => `'${EscapeSQLString(id)}'`).join(', ');
            const siblingVersRes = await rvw.RunView<{ ID: string }>({
                EntityName: 'MJ: Artifact Versions',
                ExtraFilter: `ArtifactID IN (${artFilter})`,
                Fields: ['ID'],
                ResultType: 'simple',
                // row-cap-ok: bounded artifact version history check before deleting stored file
                MaxRows: 500,
            }, sys);
            if (!siblingVersRes || !siblingVersRes.Success) {
                LogError(`Space item sibling version query failed for ${fileId}: ${siblingVersRes?.ErrorMessage ?? 'RunView failed'}`);
                return;
            }
            const siblingVersionIds = (siblingVersRes.Results ?? [])
                .map((row) => parseUuid(row.ID))
                .filter((id): id is string => id !== null);
            const excludeClause = excludeCurrentItem ? ` AND ID <> '${escapedCurrentItemId}'` : '';
            const refChecks: Array<{ EntityName: string; ExtraFilter: string; Fields: string[]; ResultType: 'simple'; MaxRows: number }> = [];
            if (siblingVersionIds.length > 0) {
                const verList = siblingVersionIds.map((id) => `'${EscapeSQLString(id)}'`).join(', ');
                refChecks.push({
                    EntityName: ENTITY,
                    ExtraFilter: `ArtifactVersionID IN (${verList})${excludeClause}`,
                    Fields: ['ID'],
                    ResultType: 'simple',
                    MaxRows: 1,
                });
            }
            refChecks.push({
                EntityName: ENTITY,
                ExtraFilter: `${recordIdInFilter(artifactIds)}${excludeClause}`,
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: 1,
            });
            const hasEntity = (name: string): boolean =>
                typeof provider.EntityByName === 'function' && Boolean(provider.EntityByName(name));
            if (hasEntity('MJ: Record Artifacts')) {
                refChecks.push({
                    EntityName: 'MJ: Record Artifacts',
                    ExtraFilter: `ArtifactID IN (${artFilter})`,
                    Fields: ['ID'],
                    ResultType: 'simple',
                    MaxRows: 1,
                });
            }
            if (siblingVersionIds.length > 0) {
                const verList = siblingVersionIds.map((id) => `'${EscapeSQLString(id)}'`).join(', ');
                if (hasEntity('MJ: Collection Artifacts')) {
                    refChecks.push({
                        EntityName: 'MJ: Collection Artifacts',
                        ExtraFilter: `ArtifactVersionID IN (${verList})`,
                        Fields: ['ID'],
                        ResultType: 'simple',
                        MaxRows: 1,
                    });
                }
                if (hasEntity('MJ: Conversation Detail Artifacts')) {
                    refChecks.push({
                        EntityName: 'MJ: Conversation Detail Artifacts',
                        ExtraFilter: `ArtifactVersionID IN (${verList})`,
                        Fields: ['ID'],
                        ResultType: 'simple',
                        MaxRows: 1,
                    });
                }
            }
            const refResults = await rvw.RunViews(refChecks, sys);
            for (const res of refResults) {
                if (!res || !res.Success) {
                    LogError(`Space item artifact retention query failed for ${fileId}: ${res?.ErrorMessage ?? 'RunView failed'}`);
                    return;
                }
                if ((res.Results?.length ?? 0) > 0) {
                    // File belongs to an artifact still pinned by an active SpaceItem (version history preserved).
                    return;
                }
            }
        }

        await cleanupStoredItemFile(provider, sys, fileId);
    } catch (error) {
        LogError(`Space item file cleanup: ${error instanceof Error ? error.message : String(error)}`);
    }
}

async function cleanupStoredItemFile(provider: IMetadataProvider, user: UserInfo, fileId: string): Promise<void> {
    removeSpaceFileFromContentPipeline(provider, user, fileId);

    let storagePath: string | null = null;
    let accountId: string | null = null;
    let fileEntity: MJFileEntity | null = null;

    try {
        fileEntity = await provider.GetEntityObject<MJFileEntity>('MJ: Files', user);
        if (await fileEntity.Load(fileId)) {
            storagePath = fileEntity.ProviderKey;
            const providerId = fileEntity.ProviderID;
            await FileStorageEngine.Instance.Config(false, user, provider);
            const accounts = FileStorageEngine.Instance.GetAccountsByProviderID(providerId);
            const resolved = accounts[0] ? { account: accounts[0] } : FileStorageEngine.Instance.ResolveStorageAccount();
            if (resolved) {
                accountId = resolved.account.ID;
            }
        }
    } catch (error) {
        LogError(`Space item file lookup: ${error instanceof Error ? error.message : String(error)}`);
    }

    let objectGone = false;
    if (storagePath && accountId) {
        try {
            const driver = await FileStorageEngine.Instance.GetDriver(accountId, user);
            objectGone = await driver.DeleteObject(storagePath);
        } catch (error) {
            LogError(`Space item storage cleanup: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    // The Library's artifact over this file (stage 1): its versions name the file row, so they and their artifact go first
    try {
        const rv = RunView.FromMetadataProvider(provider);
        const versions = await rv.RunView<{ ID: string; ArtifactID: string }>({
            EntityName: 'MJ: Artifact Versions',
            ExtraFilter: `FileID = '${fileId}'`,
            Fields: ['ID', 'ArtifactID'],
            ResultType: 'simple',
            MaxRows: 100,
        }, user);
        const artifactIds = new Set<string>();
        for (const row of versions.Success ? versions.Results ?? [] : []) {
            const version = await provider.GetEntityObject<BaseEntity>('MJ: Artifact Versions', user);
            if (await version.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: row.ID }])) && (await version.Delete())) artifactIds.add(row.ArtifactID);
        }
        for (const artifactId of artifactIds) {
            const left = await rv.RunView<{ ID: string }>({ EntityName: 'MJ: Artifact Versions', ExtraFilter: `ArtifactID = '${artifactId}'`, Fields: ['ID'], ResultType: 'simple', MaxRows: 1 }, user);
            if (left.Success && (left.Results?.length ?? 0) === 0) {
                const artifact = await provider.GetEntityObject<BaseEntity>('MJ: Artifacts', user);
                if (await artifact.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: artifactId }]))) await artifact.Delete();
            }
        }
    } catch (error) {
        LogError(`Space item artifact cleanup: ${error instanceof Error ? error.message : String(error)}`);
    }

    await detachContentItemsFromFile(provider, user, fileId);

    let rowGone = false;
    if (fileEntity && fileEntity.IsSaved) {
        rowGone = await deleteFileRow(fileEntity);
        if (!rowGone) {
            // The upload's ingest runs alongside this delete and can attach its Content Item after the detach above, which
            // blocks the row (FK_ContentItem_File). Detach again and try once more.
            await detachContentItemsFromFile(provider, user, fileId);
            rowGone = await deleteFileRow(fileEntity);
        }
    }
    if ((storagePath && !objectGone) || !rowGone) {
        LogError(`Space item file cleanup incomplete for ${fileId}: object=${objectGone} row=${rowGone}.`);
    }
}

/** Clears FileID on the Content Items that name this file, so the file row can be deleted; the items stay as tombstones. */
async function detachContentItemsFromFile(provider: IMetadataProvider, user: UserInfo, fileId: string): Promise<void> {
    if (typeof provider.EntityByName !== 'function' || !provider.EntityByName('MJ: Content Items')) {
        return;
    }
    try {
        const rv = RunView.FromMetadataProvider(provider);
        const linked = await rv.RunView<{ ID: string }>(
            {
                EntityName: 'MJ: Content Items',
                ExtraFilter: `FileID = '${fileId}'`,
                Fields: ['ID'],
                ResultType: 'simple',
                BypassCache: true,
            },
            user,
        );
        for (const row of linked.Success ? linked.Results ?? [] : []) {
            const ci = await provider.GetEntityObject<BaseEntity & { FileID?: string | null }>('MJ: Content Items', user);
            if (await ci.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: row.ID }]))) {
                ci.FileID = null;
                if (typeof ci.Set === 'function') {
                    ci.Set('FileID', null);
                }
                await ci.Save();
            }
        }
    } catch (error) {
        LogError(`Space item content item file detachment: ${error instanceof Error ? error.message : String(error)}`);
    }
}

async function deleteFileRow(fileEntity: MJFileEntity): Promise<boolean> {
    try {
        return await fileEntity.Delete();
    } catch (error) {
        LogError(`Space item file row cleanup: ${error instanceof Error ? error.message : String(error)}`);
        return false;
    }
}

// ponytail: if an ingest finishes after its item was deleted, the leftover Content Item's origin is gone,
// so the read filters and VerifyOriginRecords already hide it. A later cleanup can sweep it.
function removeSpaceFileFromContentPipeline(provider: IMetadataProvider, user: UserInfo, fileId: string): void {
    if (typeof provider.EntityByName !== 'function' || !provider.EntityByName('MJ: Content Items')) {
        return;
    }
    try {
        void ContentUploadIngestor.Remove({
            FileID: fileId,
            ContentSourceID: SPACE_FILES_CONTENT_SOURCE_ID,
            RunNow: true,
            ContextUser: user,
            Provider: provider,
        }).catch((error: Error | object | string | number | boolean | null | undefined) => {
            LogError(`Space item content pipeline cleanup: ${error instanceof Error ? error.message : String(error)}`);
        });
    } catch (error) {
        LogError(`Space item content pipeline cleanup: ${error instanceof Error ? error.message : String(error)}`);
    }
}

function canonicalRecordId(item: SpaceItemEntityServer): string | null {
    const provider = asMetadata(item.ProviderToUse);
    const entityId = parseUuid(item.EntityID);
    if (!provider || !entityId || !item.RecordID) {
        return null;
    }
    const info = provider.EntityByID(entityId);
    if (!info) {
        return null;
    }
    try {
        return CompositeKey.FromURLSegment(info, item.RecordID).ToRecordID();
    } catch (error) {
        LogError(`Space item record id: ${error instanceof Error ? error.message : String(error)}`);
        return null;
    }
}

async function filedTaskHasParent(item: SpaceItemEntityServer, user: NonNullable<SpaceItemEntityServer['ContextCurrentUser']>): Promise<boolean> {
    const provider = asMetadata(item.ProviderToUse);
    const tasks = provider?.EntityByName('MJ_BizApps_Tasks: Tasks');
    const entityId = parseUuid(item.EntityID);
    if (!provider || !tasks || !entityId || entityId.toLowerCase() !== tasks.ID.toLowerCase()) return false;
    const raw = item.RecordID ?? '';
    const taskId = raw.toLowerCase().startsWith('id|') ? raw.slice(3) : raw;
    if (!taskId) return false;
    const task = await provider.GetEntityObject<mjBizAppsTasksTaskEntity>(tasks.Name, user);
    if (!(await task.Load(taskId))) return false;
    return !!task.ParentID;
}

async function callerCanReadTarget(item: SpaceItemEntityServer, user: NonNullable<SpaceItemEntityServer['ContextCurrentUser']>): Promise<boolean> {
    const entityId = parseUuid(item.EntityID);
    if (!entityId || !item.RecordID) {
        return false;
    }
    const provider = asMetadata(item.ProviderToUse);
    if (!provider) {
        LogError('Space item target check: the provider has no entity metadata.');
        return false;
    }
    const info = provider.EntityByID(entityId);
    if (!info) {
        return false;
    }
    if (vouchedItems.has(item)) {
        return true;
    }
    let key: CompositeKey;
    try {
        key = CompositeKey.FromURLSegment(info, item.RecordID);
    } catch (error) {
        LogError(`Space item target check: ${error instanceof Error ? error.message : String(error)}`);
        return false;
    }
    try {
        const record = await provider.GetEntityObject(info.Name, user);
        return await record.InnerLoad(key);
    } catch (error) {
        LogError(`Space item target check: ${error instanceof Error ? error.message : String(error)}`);
        return false;
    }
}

const EXTERNAL_URL_PROVIDER_ID = '93dbcfc9-5b2a-48d6-9d95-e93b319c88e5';

async function isVerifiedActiveVersionFileSwitch(item: SpaceItemEntityServer): Promise<boolean> {
    const provider = asMetadata(item.ProviderToUse);
    if (!provider) return false;
    const prevVersionRaw = item.Fields.find((f) => f.Name === 'ArtifactVersionID')?.OldValue;
    const prevVersionId = prevVersionRaw ? parseUuid(String(prevVersionRaw)) : null;
    const nextVersionId = parseUuid(item.ArtifactVersionID);
    const rawRecord = (item.RecordID ?? '').trim();
    const targetFileId = parseUuid(rawRecord.toLowerCase().startsWith('id|') ? rawRecord.slice(3).trim() : rawRecord);
    if (!prevVersionId || !nextVersionId || !targetFileId) return false;
    try {
        const system = await requireSystemUser(item);
        const rv = RunView.FromMetadataProvider(provider);
        const ids = prevVersionId === nextVersionId ? [nextVersionId] : [prevVersionId, nextVersionId];
        const filter = ids.map((id) => `'${EscapeSQLString(id)}'`).join(', ');
        const verRes = await rv.RunView<{ ID: string; ArtifactID: string; FileID: string | null }>({
            EntityName: 'MJ: Artifact Versions',
            ExtraFilter: `ID IN (${filter})`,
            Fields: ['ID', 'ArtifactID', 'FileID'],
            ResultType: 'simple',
            MaxRows: ids.length,
        }, system);
        if (!verRes.Success || !verRes.Results?.length) return false;
        const prevRow = verRes.Results.find((r) => UUIDsEqual(r.ID, prevVersionId));
        const nextRow = verRes.Results.find((r) => UUIDsEqual(r.ID, nextVersionId));
        if (!prevRow?.ArtifactID || !nextRow?.ArtifactID || !nextRow.FileID) return false;
        return UUIDsEqual(prevRow.ArtifactID, nextRow.ArtifactID) && UUIDsEqual(nextRow.FileID, targetFileId);
    } catch (e) {
        LogError(`isVerifiedActiveVersionFileSwitch check failed: ${e instanceof Error ? e.message : String(e)}`);
        return false;
    }
}

async function isExternalUrlFile(item: SpaceItemEntityServer, user: NonNullable<SpaceItemEntityServer['ContextCurrentUser']>): Promise<boolean> {
    const provider = asMetadata(item.ProviderToUse);
    const files = provider?.EntityByName('MJ: Files');
    if (!provider || !files) return false;
    const raw = item.RecordID ?? '';
    const fileId = raw.toLowerCase().startsWith('id|') ? raw.slice(3) : raw;
    if (!fileId) return false;
    try {
        const file = await provider.GetEntityObject<MJFileEntity>(files.Name, user);
        if (await file.Load(fileId)) {
            const providerId = file.ProviderID ? parseUuid(file.ProviderID) : null;
            return providerId === EXTERNAL_URL_PROVIDER_ID;
        }
    } catch (e) {
        LogError(`isExternalUrlFile check failed: ${e instanceof Error ? e.message : String(e)}`);
    }
    return false;
}

async function invalidateIncompatibleSourceReceipts(
    provider: NonNullable<ReturnType<typeof asMetadata>>,
    contextEntity: SpaceItemEntityServer,
    spaceItemId: string,
    spaceChanged: boolean,
    existingTg: TransactionGroupBase | null | undefined,
): Promise<void> {
    const cleanItemId = parseUuid(spaceItemId);
    if (!cleanItemId) return;

    const system = await requireSystemUser(contextEntity);
    const isInitiator = !existingTg && typeof provider.CreateTransactionGroup === 'function';
    const tg = existingTg ?? (isInitiator ? await provider.CreateTransactionGroup() : null);

    let staleReceipts: mjBizAppsCollaborationSpaceAgentSourceReceiptEntity[] = [];
    try {
        staleReceipts = await deleteSpaceAgentSourceReceiptsForSpaceItem({
            provider,
            systemUser: system,
            spaceItemId: cleanItemId,
            sharedOnly: !spaceChanged,
            transactionGroup: tg,
        });
        if (staleReceipts.length === 0) return;

        if (isInitiator && tg) {
            const committed = await tg.Submit();
            if (!committed) {
                const msg = `Space item receipt invalidation failed to commit transaction group for item ${cleanItemId}`;
                LogError(msg);
                throw new Error(msg);
            }
        }
    } finally {
        if (isInitiator) {
            for (const r of staleReceipts) {
                r.TransactionGroup = null;
            }
        }
    }
}

async function resolveEffectiveDocOpActorUser(
    entity: SpaceItemEntityServer,
    user: UserInfo,
    scopedActorId: string,
): Promise<UserInfo | null> {
    if (UUIDsEqual(user.ID, scopedActorId)) {
        return user;
    }
    const cached = (UserCache.Users ?? []).find((u) => UUIDsEqual(u?.ID, scopedActorId));
    if (cached) {
        return cached;
    }
    const providerMeta = asMetadata(entity.ProviderToUse);
    if (!providerMeta) {
        return null;
    }
    let sysUser: UserInfo | null = null;
    try {
        sysUser = await requireSystemUser(entity);
    } catch {
        sysUser = null;
    }
    if (!sysUser) {
        return null;
    }
    try {
        const escapedId = EscapeSQLString(scopedActorId);
        const [userRes, rolesRes] = await RunView.FromMetadataProvider(providerMeta).RunViews(
            [
                {
                    EntityName: 'MJ: Users',
                    ExtraFilter: `ID = '${escapedId}'`,
                    Fields: ['ID', 'Name', 'Email', 'Type', 'IsActive'],
                    MaxRows: 1,
                    ResultType: 'simple',
                },
                {
                    EntityName: 'MJ: User Roles',
                    ExtraFilter: `UserID = '${escapedId}'`,
                    Fields: ['ID', 'UserID', 'RoleID', 'Role'],
                    MaxRows: 100, // row-cap-ok: bounded by single user's roles
                    ResultType: 'simple',
                },
            ],
            sysUser,
        );
        const userRows = (userRes?.Results ?? []) as Array<{
            ID: string;
            Name?: string | null;
            Email?: string | null;
            Type?: string | null;
            IsActive?: boolean | null;
        }>;
        const row = userRows[0];
        if (!userRes?.Success || !row || row.IsActive === false) {
            return null;
        }
        const roleRows = rolesRes?.Success
            ? ((rolesRes.Results ?? []) as Array<{ ID?: string; UserID?: string; RoleID?: string; Role?: string | null }>)
            : [];
        const userRoles = roleRows.map(
            (r) =>
                new UserRoleInfo({
                    ID: r.ID,
                    UserID: r.UserID ?? row.ID,
                    RoleID: r.RoleID,
                    Role: r.Role ?? undefined,
                }),
        );
        return new UserInfo(providerMeta, {
            ID: row.ID,
            Name: row.Name ?? undefined,
            Email: row.Email ?? undefined,
            Type: row.Type ?? undefined,
            IsActive: row.IsActive ?? true,
            UserRoles: userRoles,
        });
    } catch (err) {
        LogError(`SpaceItemEntityServer: failed resolving scoped actor ${scopedActorId}: ${err instanceof Error ? err.message : String(err)}`);
        return null;
    }
}

function fail(result: ValidationResult, message: string): ValidationResult {
    result.Success = false;
    result.Errors.push(new ValidationErrorInfo('Band', message, null, ValidationErrorType.Failure));
    return result;
}

export function LoadSpaceItemEntityServer(): void {
    void SpaceItemEntityServer;
}
