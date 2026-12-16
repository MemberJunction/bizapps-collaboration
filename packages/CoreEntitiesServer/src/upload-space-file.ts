import { CompositeKey, LogError, RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import type { MJArtifactEntity, MJArtifactVersionEntity } from '@memberjunction/core-entities';
import { EscapeSQLString, UUIDsEqual } from '@memberjunction/global';
import { ContentPipelineStartup, ContentUploadIngestor } from '@memberjunction/content-pipeline';
import { authorizeItemWrite, membershipReaches, SPACE_UPLOAD_MAX_BYTES, storedContentType, type Band } from '@mj-biz-apps/collaboration-core';
import { mjBizAppsCollaborationSpaceItemEntity } from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngine } from './CollaborationEngine.js';
import { recordItemUse } from './library-events.js';
import { loadWriteContext } from './load-graph.js';
import {
    releaseStoredFile,
    SPACE_FILES_CONTENT_SOURCE_ID,
    vouchStoredFile,
} from './SpaceItemEntityServer.js';

export { SPACE_FILES_CONTENT_SOURCE_ID };

const FILES = 'MJ: Files';
const ITEMS = 'MJ_BizApps_Collaboration: Space Items';
const ARTIFACTS = 'MJ: Artifacts';
const ARTIFACT_VERSIONS = 'MJ: Artifact Versions';
const ARTIFACT_TYPES = 'MJ: Artifact Types';

/**
 * MJ's artifact type for a file, by its extension first (the server stores most uploads as octet-stream) and its media type second.
 * 'Generic Binary' when nothing fits. The names are MJ's shipped artifact types.
 */
export function artifactTypeNameFor(fileName: string, mimeType: string): string {
    const ext = (fileName.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '');
    const mime = (mimeType ?? '').toLowerCase();
    const byExt: Record<string, string> = {
        doc: 'Word Document', docx: 'Word Document', xls: 'Excel Spreadsheet', xlsx: 'Excel Spreadsheet', csv: 'CSV', pdf: 'PDF',
        png: 'Image', jpg: 'Image', jpeg: 'Image', gif: 'Image', webp: 'Image', bmp: 'Image', svg: 'SVG Image', md: 'Markdown Document',
        json: 'JSON', html: 'HTML', htm: 'HTML', xml: 'XML', txt: 'Generic Text', mp3: 'Audio', wav: 'Audio', m4a: 'Audio', mp4: 'Video', mov: 'Video', webm: 'Video',
    };
    if (byExt[ext]) return byExt[ext];
    if (mime.startsWith('image/')) return mime === 'image/svg+xml' ? 'SVG Image' : 'Image';
    if (mime.startsWith('audio/')) return 'Audio';
    if (mime.startsWith('video/')) return 'Video';
    if (mime === 'application/pdf') return 'PDF';
    if (mime === 'application/json') return 'JSON';
    if (mime === 'text/csv') return 'CSV';
    if (mime === 'text/html') return 'HTML';
    if (mime === 'text/markdown') return 'Markdown Document';
    if (mime.startsWith('text/')) return 'Generic Text';
    return 'Generic Binary';
}

const artifactTypeIds = new Map<string, string>();

/** The id of MJ's artifact type of that name, read once per process. */
async function artifactTypeId(provider: IMetadataProvider, user: UserInfo, name: string): Promise<string> {
    const cached = artifactTypeIds.get(name);
    if (cached) return cached;
    const rows = await RunView.FromMetadataProvider(provider).RunView<{ ID: string }>({
        EntityName: ARTIFACT_TYPES,
        ExtraFilter: `Name = '${EscapeSQLString(name)}'`,
        Fields: ['ID'],
        ResultType: 'simple',
        MaxRows: 1,
    }, user);
    const id = rows.Success ? rows.Results?.[0]?.ID : undefined;
    if (!id) throw new Error(`MJ has no artifact type named "${name}".`);
    artifactTypeIds.set(name, id);
    return id;
}

/** The Library document as an artifact (the design doc): an Artifact and its first Artifact Version in file mode over the MJ: Files row. */
export interface StoredArtifact {
    artifactId: string;
    versionId: string;
}

async function writeArtifact(request: UploadSpaceFileRequest, stored: StoredSpaceFile, fileName: string): Promise<StoredArtifact> {
    const typeId = await artifactTypeId(request.provider, request.storageUser, artifactTypeNameFor(fileName, request.mimeType));
    const artifact = await request.provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS, request.storageUser);
    artifact.NewRecord();
    artifact.Name = fileName;
    artifact.TypeID = typeId;
    artifact.UserID = request.user.ID;
    if (!(await artifact.Save())) throw new Error(`The artifact was not saved: ${artifact.LatestResult?.CompleteMessage ?? ''}`);
    const version = await request.provider.GetEntityObject<MJArtifactVersionEntity>(ARTIFACT_VERSIONS, request.storageUser);
    version.NewRecord();
    version.ArtifactID = artifact.ID;
    version.VersionNumber = 1;
    version.Name = fileName;
    version.ContentMode = 'File';
    version.FileID = stored.fileId;
    version.FileName = fileName;
    version.MimeType = storedContentType(request.mimeType);
    version.ContentSizeBytes = request.content.byteLength;
    version.UserID = request.user.ID;
    if (!(await version.Save())) {
        await artifact.Delete();
        throw new Error(`The artifact version was not saved: ${version.LatestResult?.CompleteMessage ?? ''}`);
    }
    return { artifactId: String(artifact.ID), versionId: String(version.ID) };
}

async function removeArtifact(request: UploadSpaceFileRequest, artifact: StoredArtifact): Promise<void> {
    try {
        if (artifact.versionId) {
            const version = await request.provider.GetEntityObject<MJArtifactVersionEntity>(ARTIFACT_VERSIONS, request.storageUser);
            if (await version.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: artifact.versionId }]))) await version.Delete();
        }
        const row = await request.provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS, request.storageUser);
        if (await row.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: artifact.artifactId }]))) await row.Delete();
    } catch (error) {
        LogError(`Space file artifact cleanup: ${error instanceof Error ? error.message : String(error)}`);
    }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseUuid(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    return UUID_RE.test(trimmed) ? trimmed : null;
}

function parseFileIdFromRecordId(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    const inner = trimmed.toLowerCase().startsWith('id|') ? trimmed.slice(3).trim() : trimmed;
    return parseUuid(inner);
}

async function cleanupNewVersionArtifacts(
    request: UploadSpaceFileRequest,
    createdFreshArtifactId: string | null,
    createdVersionIds: ReadonlyArray<string | null>,
): Promise<void> {
    for (const verId of createdVersionIds) {
        if (!verId) continue;
        try {
            const version = await request.provider.GetEntityObject<MJArtifactVersionEntity>(ARTIFACT_VERSIONS, request.storageUser);
            if (await version.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: verId }]))) {
                await version.Delete();
            }
        } catch (error) {
            LogError(`Space file artifact version cleanup: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    if (createdFreshArtifactId) {
        try {
            const row = await request.provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS, request.storageUser);
            if (await row.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: createdFreshArtifactId }]))) {
                await row.Delete();
            }
        } catch (error) {
            LogError(`Space file artifact cleanup: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
}

/** The bytes and the name. The store writes the MJ: Files row as the storage user. */
export interface SpaceFileUpload {
    content: Uint8Array;
    fileName: string;
    mimeType: string;
    user: UserInfo;
}

export interface StoredSpaceFile {
    fileId: string;
    storagePath: string;
    accountId: string;
}

/** Puts the bytes in MJStorage and can remove that object and its row. */
export interface SpaceFileStore {
    put(input: SpaceFileUpload): Promise<StoredSpaceFile>;
    remove(stored: StoredSpaceFile, user: UserInfo): Promise<boolean>;
}

export interface UploadSpaceFileRequest {
    /** The signed-in member. The space item is saved as this user. */
    user: UserInfo;
    /** The system user. The file row and the storage object are written as this user. */
    storageUser: UserInfo;
    provider: IMetadataProvider;
    store: SpaceFileStore;
    spaceId: string;
    folder: string | null;
    fileName: string;
    mimeType: string;
    content: Uint8Array;
    maxBytes?: number;
    /** When set, appends a new file version to this existing SpaceItem instead of creating a new library row. */
    spaceItemId?: string | null;
    /** Optional change note stored on the new MJ: Artifact Versions row. */
    versionNote?: string | null;
    /** Runs before any bytes are stored. Returns the band the item should request. */
    gate: () => Promise<{ ok: true; band: Band } | { ok: false; message: string }>;
}

export type UploadSpaceFileOutcome =
    | { ok: true; itemId: string; fileId: string; artifactVersionId: string; versionNumber?: number }
    | { ok: false; message: string };

/**
 * One operation. The caller is authorized before anything is stored. The file
 * is stored as the system user, then its artifact (an Artifact and a version in
 * file mode over the file row, as the system user, owned by the caller), then the
 * space item is saved as the caller with the version on it. The item subclass is
 * told, in process, that this file was just stored, so the caller does not need
 * create rights on MJ: Files. If the item is refused, the storage object, the file
 * row and the artifact are all removed.
 */
export async function uploadSpaceFile(request: UploadSpaceFileRequest): Promise<UploadSpaceFileOutcome> {
    const fileName = request.fileName.trim();
    const folder = request.folder?.trim() || null;
    const maxBytes = request.maxBytes ?? SPACE_UPLOAD_MAX_BYTES;
    if (!fileName) {
        return { ok: false, message: 'Upload refused: the file needs a name.' };
    }
    if (folder && folder.length > 200) {
        return { ok: false, message: 'Upload refused: a folder name is at most 200 characters.' };
    }
    if (!request.content.byteLength) {
        return { ok: false, message: 'Upload refused: the file is empty.' };
    }
    if (request.content.byteLength > maxBytes) {
        return { ok: false, message: `Upload refused: files are limited to ${maxBytes} bytes.` };
    }
    const decision = await request.gate();
    if (!decision.ok) {
        return { ok: false, message: decision.message };
    }
    const files = request.provider.EntityByName(FILES);
    if (!files) {
        return { ok: false, message: 'Upload refused: MJ: Files is not in this database.' };
    }

    const existingItemId = request.spaceItemId?.trim() || null;
    if (existingItemId) {
        return uploadNewVersionForExistingItem(request, existingItemId, fileName, files.ID);
    }

    let stored: StoredSpaceFile;
    try {
        stored = await request.store.put({
            content: request.content,
            fileName,
            mimeType: storedContentType(request.mimeType),
            user: request.storageUser,
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        LogError(`Space file upload: ${message}`);
        return { ok: false, message };
    }

    let artifact: StoredArtifact;
    try {
        artifact = await writeArtifact(request, stored, fileName);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        LogError(`Space file artifact: ${message}`);
        await removeStored(request, stored);
        return { ok: false, message };
    }

    const item = await request.provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(ITEMS, request.user);
    item.NewRecord();
    item.SpaceID = request.spaceId;
    item.EntityID = files.ID;
    item.RecordID = `ID|${stored.fileId}`;
    item.ArtifactVersionID = artifact.versionId;
    item.Band = decision.band;
    item.Folder = folder;
    vouchStoredFile(item);
    let saved = false;
    try {
        saved = await item.Save();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        LogError(`Space file item: ${message}`);
        await removeArtifact(request, artifact);
        await removeStored(request, stored);
        return { ok: false, message };
    } finally {
        releaseStoredFile(item);
    }
    if (!saved) {
        const message = item.LatestResult?.CompleteMessage || 'Upload refused: the item was not saved.';
        await removeArtifact(request, artifact);
        await removeStored(request, stored);
        return { ok: false, message };
    }
    // Bind the newly uploaded file's Artifact to this SpaceItem so subsequent version uploads
    // append v2/v3 onto the same Artifact (preserving version history) and non-uploader
    // contributors can switch active versions via SpaceItem permission delegation.
    const itemsEntity = request.provider.EntityByName(ITEMS);
    if (itemsEntity?.ID && item.ID) {
        try {
            const artEntity = await request.provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS, request.storageUser);
            if (await artEntity.InnerLoad(new CompositeKey([{ FieldName: 'ID', Value: artifact.artifactId }]))) {
                artEntity.DelegateEntityID = itemsEntity.ID;
                artEntity.DelegateRecordID = item.ID;
                if (!(await artEntity.Save())) {
                    LogError(`Space file artifact delegate binding failed for ${artifact.artifactId}: ${artEntity.LatestResult?.CompleteMessage ?? 'save failed'}`);
                }
            }
        } catch (error) {
            LogError(`Space file artifact delegate binding failed for ${artifact.artifactId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    if (item.ProviderToUse) {
        const recorded = await recordItemUse(item, request.user, item.ID, request.spaceId, 'upload');
        if (!recorded) {
            LogError('The upload was saved, but the item use was not recorded.');
        }
    }
    startSpaceFileIngest({
        provider: request.provider,
        storageUser: request.storageUser,
        fileId: stored.fileId,
        fileName,
        description: null,
        itemId: item.ID,
    });
    return { ok: true, itemId: item.ID, fileId: stored.fileId, artifactVersionId: artifact.versionId };
}

async function uploadNewVersionForExistingItem(
    request: UploadSpaceFileRequest,
    spaceItemId: string,
    fileName: string,
    filesEntityId: string,
): Promise<UploadSpaceFileOutcome> {
    const item = await request.provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(ITEMS, request.user);
    if (!(await item.Load(spaceItemId))) {
        return { ok: false, message: 'Upload refused: the file could not be found or you do not have access to it.' };
    }
    if (!UUIDsEqual(item.SpaceID, request.spaceId.trim())) {
        return { ok: false, message: 'Upload refused: the file does not belong to this space.' };
    }
    if (!UUIDsEqual(item.EntityID, filesEntityId)) {
        return { ok: false, message: 'Upload refused: new file versions can only be uploaded for file items.' };
    }

    const itemBand: Band = item.Band === 'Team' ? 'Team' : 'Shared';
    if (!CollaborationEngine.Instance.UserMayAccessEverySpace(request.user, request.provider)) {
        let context;
        try {
            context = await loadWriteContext(item, request.user, item.SpaceID, null, null, request.provider);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Upload refused: the space could not be verified.';
            LogError(`Space file new version access check: ${message}`);
            return { ok: false, message };
        }
        const reach = membershipReaches(context.spaces, context.memberships, request.user.ID, item.SpaceID);
        if (!reach || !reach.role.canContribute) {
            return { ok: false, message: 'Upload refused: this seat cannot modify files in this space.' };
        }
        if (itemBand === 'Team' && !reach.role.canSeeTeamBand) {
            return { ok: false, message: 'Upload refused: this seat cannot modify Team-band items.' };
        }
        const authDecision = authorizeItemWrite({
            callerUserId: request.user.ID,
            previousSpaceId: item.SpaceID,
            nextSpaceId: item.SpaceID,
            previousBand: itemBand,
            nextBand: itemBand,
            now: new Date(),
            spaces: context.spaces,
            memberships: context.memberships,
        });
        if (!authDecision.ok) {
            return { ok: false, message: authDecision.message };
        }
    }

    let stored: StoredSpaceFile;
    try {
        stored = await request.store.put({
            content: request.content,
            fileName,
            mimeType: storedContentType(request.mimeType),
            user: request.storageUser,
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        LogError(`Space file new version upload: ${message}`);
        return { ok: false, message };
    }

    const rv = RunView.FromMetadataProvider(request.provider);
    const itemsEntityId = request.provider.EntityByName(ITEMS)?.ID ?? null;
    const previousFileId = parseFileIdFromRecordId(item.RecordID);
    let artifactId: string | null = null;
    let nextVersionNumber = 1;
    let createdFreshArtifactId: string | null = null;
    let createdPriorVersionId: string | null = null;
    let createdVersionId: string | null = null;

    interface PriorVersionSnapshot {
        ID: string;
        ArtifactID: string;
        FileID?: string | null;
        FileName?: string | null;
        MimeType?: string | null;
        ContentSizeBytes?: number | null;
        Name?: string | null;
        UserID?: string | null;
    }

    try {
        let candidateArtifactId: string | null = null;
        let priorVersionRow: PriorVersionSnapshot | null = null;
        if (item.ArtifactVersionID) {
            const curVerRes = await rv.RunView<PriorVersionSnapshot>({
                EntityName: ARTIFACT_VERSIONS,
                ExtraFilter: `ID = '${EscapeSQLString(item.ArtifactVersionID)}'`,
                Fields: ['ID', 'ArtifactID', 'FileID', 'FileName', 'MimeType', 'ContentSizeBytes', 'Name', 'UserID'],
                ResultType: 'simple',
                MaxRows: 1,
            }, request.storageUser);
            if (!curVerRes.Success) {
                throw new Error(curVerRes.ErrorMessage || 'Could not inspect the current artifact version.');
            }
            priorVersionRow = curVerRes.Results?.[0] ?? null;
            candidateArtifactId = priorVersionRow?.ArtifactID ?? null;
        }

        if (candidateArtifactId) {
            const escapedArtifactId = EscapeSQLString(candidateArtifactId);
            const [artRes, versionsRes] = await rv.RunViews([
                {
                    EntityName: ARTIFACTS,
                    ExtraFilter: `ID = '${escapedArtifactId}'`,
                    Fields: ['ID', 'DelegateEntityID', 'DelegateRecordID'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
                {
                    EntityName: ARTIFACT_VERSIONS,
                    ExtraFilter: `ArtifactID = '${escapedArtifactId}'`,
                    OrderBy: 'VersionNumber DESC',
                    Fields: ['ID', 'VersionNumber'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded artifact version scan for version numbering and shared-item verification
                    MaxRows: 500,
                },
            ], request.storageUser);
            if (!artRes?.Success) {
                throw new Error(artRes?.ErrorMessage || 'Could not verify artifact delegation.');
            }
            if (!versionsRes?.Success) {
                throw new Error(versionsRes?.ErrorMessage || 'Could not verify existing artifact versions.');
            }
            const artRow = (artRes.Results as Array<{ ID: string; DelegateEntityID: string | null; DelegateRecordID: string | null }> | undefined)?.[0];
            const versionRows = (versionsRes.Results as Array<{ ID: string; VersionNumber: number }> | undefined) ?? [];
            const isExclusivelyDelegated = Boolean(
                itemsEntityId &&
                artRow?.DelegateEntityID &&
                artRow?.DelegateRecordID &&
                UUIDsEqual(artRow.DelegateEntityID, itemsEntityId) &&
                UUIDsEqual(artRow.DelegateRecordID, item.ID),
            );

            let isSharedAcrossItems = false;
            if (isExclusivelyDelegated) {
                const recordCandidates = Array.from(
                    new Set([
                        `ID|${escapedArtifactId}`,
                        `ID|${EscapeSQLString(candidateArtifactId.toUpperCase())}`,
                        `ID|${EscapeSQLString(candidateArtifactId.toLowerCase())}`,
                        escapedArtifactId,
                        EscapeSQLString(candidateArtifactId.toUpperCase()),
                        EscapeSQLString(candidateArtifactId.toLowerCase()),
                    ]),
                ).map((v) => `'${v}'`);
                const sharedCheckParams: Array<{
                    EntityName: string;
                    ExtraFilter: string;
                    Fields: string[];
                    ResultType: 'simple';
                    MaxRows: number;
                }> = [
                    {
                        EntityName: ITEMS,
                        ExtraFilter: `RecordID IN (${recordCandidates.join(', ')})`,
                        Fields: ['ID'],
                        ResultType: 'simple',
                        // row-cap-ok: checks whether > 1 SpaceItem references this artifact
                        MaxRows: 2,
                    },
                ];
                const versionIds = versionRows.map((v) => EscapeSQLString(v.ID));
                if (versionIds.length > 0) {
                    sharedCheckParams.push({
                        EntityName: ITEMS,
                        ExtraFilter: `ArtifactVersionID IN (${versionIds.map((id) => `'${id}'`).join(', ')})`,
                        Fields: ['ID'],
                        ResultType: 'simple',
                        // row-cap-ok: checks whether > 1 SpaceItem pins any version of this artifact
                        MaxRows: 2,
                    });
                }
                const sharedResults = await rv.RunViews(sharedCheckParams, request.storageUser);
                for (const res of sharedResults) {
                    if (!res.Success) {
                        throw new Error(res.ErrorMessage || 'Could not verify whether this artifact is shared across items.');
                    }
                    if (((res.Results as Array<{ ID: string }> | undefined) ?? []).some((row) => !UUIDsEqual(row.ID, item.ID))) {
                        isSharedAcrossItems = true;
                    }
                }
            }

            if (isExclusivelyDelegated && !isSharedAcrossItems) {
                artifactId = candidateArtifactId;
                const latest = versionRows[0]?.VersionNumber ?? 0;
                nextVersionNumber = Math.max(1, latest + 1);
            }
        }

        if (!artifactId) {
            const typeId = await artifactTypeId(request.provider, request.storageUser, artifactTypeNameFor(fileName, request.mimeType));
            const artifact = await request.provider.GetEntityObject<MJArtifactEntity>(ARTIFACTS, request.storageUser);
            artifact.NewRecord();
            artifact.Name = fileName;
            artifact.TypeID = typeId;
            artifact.UserID = request.user.ID;
            if (itemsEntityId) {
                artifact.DelegateEntityID = itemsEntityId;
                artifact.DelegateRecordID = item.ID;
            }
            if (!(await artifact.Save())) {
                throw new Error(`The artifact was not saved: ${artifact.LatestResult?.CompleteMessage ?? ''}`);
            }
            artifactId = String(artifact.ID);
            createdFreshArtifactId = artifactId;
            nextVersionNumber = 1;

            // Preserve the existing file as version 1 on the newly forked delegated Artifact so
            // legacy/undelegated items, items with null ArtifactVersionID, and items whose prior
            // delegate binding failed retain full version history and do not have v1 cleaned up
            // when SpaceItem.RecordID advances to the new upload.
            if (previousFileId && !UUIDsEqual(previousFileId, stored.fileId)) {
                const matchedPriorVersion = priorVersionRow?.FileID && UUIDsEqual(priorVersionRow.FileID, previousFileId)
                    ? priorVersionRow
                    : null;
                let priorName = matchedPriorVersion?.Name?.trim() || matchedPriorVersion?.FileName?.trim() || '';
                let priorFileName = matchedPriorVersion?.FileName?.trim() || '';
                let priorMimeType = matchedPriorVersion?.MimeType?.trim() || '';
                let priorSize = typeof matchedPriorVersion?.ContentSizeBytes === 'number' ? matchedPriorVersion.ContentSizeBytes : null;
                const priorUserId = matchedPriorVersion?.UserID?.trim() || request.user.ID;

                if (!priorFileName || !priorMimeType) {
                    const prevFileRes = await rv.RunView<{ ID: string; Name: string | null; ContentType: string | null }>({
                        EntityName: FILES,
                        ExtraFilter: `ID = '${EscapeSQLString(previousFileId)}'`,
                        Fields: ['ID', 'Name', 'ContentType'],
                        ResultType: 'simple',
                        MaxRows: 1,
                    }, request.storageUser);
                    if (!prevFileRes?.Success) {
                        throw new Error(prevFileRes?.ErrorMessage || 'Could not inspect the previous file record.');
                    }
                    const prevFile = prevFileRes.Results?.[0];
                    if (!priorFileName && prevFile?.Name?.trim()) priorFileName = prevFile.Name.trim();
                    if (!priorName && prevFile?.Name?.trim()) priorName = prevFile.Name.trim();
                    if (!priorMimeType && prevFile?.ContentType?.trim()) priorMimeType = prevFile.ContentType.trim();
                }

                const priorVersion = await request.provider.GetEntityObject<MJArtifactVersionEntity>(ARTIFACT_VERSIONS, request.storageUser);
                priorVersion.NewRecord();
                priorVersion.ArtifactID = artifactId;
                priorVersion.VersionNumber = 1;
                priorVersion.Name = priorName || 'Previous version';
                priorVersion.ContentMode = 'File';
                priorVersion.FileID = previousFileId;
                priorVersion.FileName = priorFileName || 'Previous version';
                priorVersion.MimeType = priorMimeType || 'application/octet-stream';
                if (priorSize !== null) {
                    priorVersion.ContentSizeBytes = priorSize;
                }
                priorVersion.UserID = priorUserId;
                if (!(await priorVersion.Save())) {
                    throw new Error(`The prior artifact version was not saved: ${priorVersion.LatestResult?.CompleteMessage ?? ''}`);
                }
                createdPriorVersionId = String(priorVersion.ID);
                nextVersionNumber = 2;
            }
        }

        const version = await request.provider.GetEntityObject<MJArtifactVersionEntity>(ARTIFACT_VERSIONS, request.storageUser);
        version.NewRecord();
        version.ArtifactID = artifactId;
        version.VersionNumber = nextVersionNumber;
        version.Name = fileName;
        version.ContentMode = 'File';
        version.FileID = stored.fileId;
        version.FileName = fileName;
        version.MimeType = storedContentType(request.mimeType);
        version.ContentSizeBytes = request.content.byteLength;
        version.UserID = request.user.ID;
        const note = request.versionNote?.trim();
        if (note) {
            version.Description = note.slice(0, 500);
        }
        if (!(await version.Save())) {
            throw new Error(`The artifact version was not saved: ${version.LatestResult?.CompleteMessage ?? ''}`);
        }
        createdVersionId = String(version.ID);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        LogError(`Space file new version artifact: ${message}`);
        await cleanupNewVersionArtifacts(request, createdFreshArtifactId, [createdVersionId, createdPriorVersionId]);
        await removeStored(request, stored);
        return { ok: false, message };
    }

    item.EntityID = filesEntityId;
    item.RecordID = `ID|${stored.fileId}`;
    item.ArtifactVersionID = createdVersionId;
    vouchStoredFile(item);
    let saved = false;
    try {
        saved = await item.Save();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        LogError(`Space file new version item save: ${message}`);
        await cleanupNewVersionArtifacts(request, createdFreshArtifactId, [createdVersionId, createdPriorVersionId]);
        await removeStored(request, stored);
        return { ok: false, message };
    } finally {
        releaseStoredFile(item);
    }
    if (!saved) {
        const message = item.LatestResult?.CompleteMessage || 'Upload refused: the file version was not saved.';
        await cleanupNewVersionArtifacts(request, createdFreshArtifactId, [createdVersionId, createdPriorVersionId]);
        await removeStored(request, stored);
        return { ok: false, message };
    }
    if (item.ProviderToUse) {
        const recorded = await recordItemUse(item, request.user, item.ID, request.spaceId, 'upload');
        if (!recorded) {
            LogError('The new file version was saved, but the item use was not recorded.');
        }
    }
    startSpaceFileIngest({
        provider: request.provider,
        storageUser: request.storageUser,
        fileId: stored.fileId,
        fileName,
        description: request.versionNote?.trim() || null,
        itemId: item.ID,
    });
    return {
        ok: true,
        itemId: item.ID,
        fileId: stored.fileId,
        artifactVersionId: createdVersionId,
        versionNumber: nextVersionNumber,
    };
}

function startSpaceFileIngest(params: {
    provider: IMetadataProvider;
    storageUser: UserInfo;
    fileId: string;
    fileName: string;
    description: string | null;
    itemId: string;
}): void {
    if (typeof params.provider.EntityByName !== 'function' || !params.provider.EntityByName('MJ: Content Items')) {
        return;
    }
    void (async () => {
        try {
            await ContentPipelineStartup.Instance.HandleStartup(params.storageUser, params.provider);
            await ContentUploadIngestor.Ingest({
                ContentSourceID: SPACE_FILES_CONTENT_SOURCE_ID,
                FileID: params.fileId,
                Name: params.fileName,
                Description: params.description,
                Origin: {
                    EntityName: ITEMS,
                    RecordID: params.itemId,
                },
                RunNow: true,
                ContextUser: params.storageUser,
                Provider: params.provider,
            });
        } catch (error) {
            LogError(
                `Space file content pipeline ingest failed for file ${params.fileId} (item ${params.itemId}): ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    })();
}

async function removeStored(request: UploadSpaceFileRequest, stored: StoredSpaceFile): Promise<void> {
    try {
        const removed = await request.store.remove(stored, request.storageUser);
        if (!removed) {
            LogError(`Space file cleanup incomplete for ${stored.fileId}.`);
        }
    } catch (error) {
        LogError(`Space file cleanup: ${error instanceof Error ? error.message : String(error)}`);
    }
}
