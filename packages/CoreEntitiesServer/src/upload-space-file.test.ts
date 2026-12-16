import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WellKnownUserSource, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import type { Band } from '@mj-biz-apps/collaboration-core';
import { CollaborationEngine } from '../dist/CollaborationEngine.js';
import { SpaceItemEntityServer } from '../dist/SpaceItemEntityServer.js';
import { uploadSpaceFile, type SpaceFileStore, type StoredSpaceFile } from '../dist/upload-space-file.js';

const USER = { ID: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE1' } as UserInfo;
const SYSTEM = { ID: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE9' } as UserInfo;
const FILES = '33642155-617E-4825-A2CC-F071A60F3739';

function harness(save: boolean, band: Band = 'Team') {
    const removed: StoredSpaceFile[] = [];
    const storedAs: UserInfo[] = [];
    const mimeTypes: string[] = [];
    const item = {
        ID: '',
        SpaceID: '',
        EntityID: '',
        RecordID: '',
        ArtifactVersionID: null as string | null,
        Band: '' as Band,
        Folder: null as string | null,
        NewRecord() { return undefined; },
        async Save() {
            this.ID = 'ITEM-1';
            return save;
        },
        LatestResult: { CompleteMessage: 'The signer cannot see this space.' },
    };
    /** The Library's artifact (the design doc): an Artifact and a version in file mode over the file row, written as the system user. */
    const artifactRows: Array<{ entity: string; values: Record<string, unknown>; as: UserInfo | undefined }> = [];
    const artifactDeletes: string[] = [];
    function artifactRow(entity: string, as: UserInfo | undefined) {
        const values: Record<string, unknown> = {};
        const baseObj = {
            NewRecord() { return undefined; },
            Set(name: string, value: unknown) { values[name] = value; },
            Get(name: string) { return values[name]; },
            async Save() { values['ID'] = entity === 'MJ: Artifacts' ? 'ARTIFACT-1' : 'VERSION-1'; artifactRows.push({ entity, values, as }); return true; },
            async InnerLoad() { return true; },
            async Delete() { artifactDeletes.push(entity); return true; },
            LatestResult: { CompleteMessage: '' },
        };
        return new Proxy(baseObj, {
            get(target, prop, receiver) {
                if (typeof prop === 'string' && !(prop in target)) return values[prop];
                return Reflect.get(target, prop, receiver);
            },
            set(target, prop, value, receiver) {
                if (typeof prop === 'string' && !(prop in target)) {
                    values[prop] = value;
                    return true;
                }
                return Reflect.set(target, prop, value, receiver);
            },
        });
    }
    let puts = 0;
    const store: SpaceFileStore = {
        async put(input) {
            puts += 1;
            storedAs.push(input.user);
            mimeTypes.push(input.mimeType);
            return { fileId: 'FILE-1', storagePath: 'artifacts/brief.pdf', accountId: 'ACCOUNT-1' };
        },
        async remove(stored) {
            removed.push(stored);
            return true;
        },
    };
    const provider = {
        EntityByName(name: string) {
            return name === 'MJ: Files' ? { ID: FILES } : undefined;
        },
        async GetEntityObject(entity: string, as?: UserInfo) {
            if (entity === 'MJ: Artifacts' || entity === 'MJ: Artifact Versions') return artifactRow(entity, as);
            return item;
        },
        async RunView(params: { EntityName: string; ExtraFilter?: string }) {
            if (params.EntityName === 'MJ: Artifact Types') return { Success: true, Results: [{ ID: `TYPE:${/Name = '([^']*)'/.exec(params.ExtraFilter ?? '')?.[1] ?? ''}` }] };
            return { Success: true, Results: [] };
        },
        async RunViews(paramsList: Array<{ EntityName: string; ExtraFilter?: string }>) {
            return paramsList.map((params) => {
                if (params.EntityName === 'MJ: Artifact Types') return { Success: true, Results: [{ ID: `TYPE:${/Name = '([^']*)'/.exec(params.ExtraFilter ?? '')?.[1] ?? ''}` }] };
                return { Success: true, Results: [] };
            });
        },
    } as unknown as IMetadataProvider;
    return { provider, store, item, removed, storedAs, mimeTypes, puts: () => puts, band, artifactRows, artifactDeletes };
}

const base = {
    spaceId: 'SPACE-1',
    folder: 'Deliverables',
    fileName: 'brief.pdf',
    mimeType: 'application/pdf',
    content: Buffer.from('hello'),
};

describe('uploadSpaceFile', () => {
    it('stores the file as the system user and points one item at the requested band', async () => {
        const { provider, store, item, removed, storedAs, artifactRows } = harness(true, 'Shared');
        const outcome = await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            gate: async () => ({ ok: true, band: 'Shared' }),
        });
        assert.deepEqual(outcome, { ok: true, itemId: 'ITEM-1', fileId: 'FILE-1', artifactVersionId: 'VERSION-1' });
        assert.equal(item.SpaceID, 'SPACE-1');
        assert.equal(item.EntityID, FILES);
        assert.equal(item.RecordID, 'ID|FILE-1');
        assert.equal(item.ArtifactVersionID, 'VERSION-1');
        // The artifact: MJ's PDF type, owned by the caller, written as the system user; its version in file mode over the file row
        assert.deepEqual(artifactRows.map((row) => row.entity), ['MJ: Artifacts', 'MJ: Artifact Versions']);
        assert.equal(artifactRows[0].values['TypeID'], 'TYPE:PDF');
        assert.equal(artifactRows[0].values['UserID'], USER.ID);
        assert.equal(artifactRows[0].as, SYSTEM);
        assert.deepEqual(
            [artifactRows[1].values['ArtifactID'], artifactRows[1].values['ContentMode'], artifactRows[1].values['FileID'], artifactRows[1].values['FileName'], artifactRows[1].values['ContentSizeBytes']],
            ['ARTIFACT-1', 'File', 'FILE-1', 'brief.pdf', 5],
        );
        assert.equal(item.Band, 'Shared');
        assert.equal(item.Folder, 'Deliverables');
        assert.equal(storedAs[0], SYSTEM);
        assert.deepEqual(removed, []);
    });

    it('does not store bytes when the caller is refused', async () => {
        const { provider, store, puts } = harness(true);
        const outcome = await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            gate: async () => ({ ok: false, message: 'Upload refused: the signer does not reach this space.' }),
        });
        assert.equal(outcome.ok, false);
        assert.equal(puts(), 0);
    });

    it('removes the stored file and the artifact when the item is refused', async () => {
        const { provider, store, removed, artifactDeletes } = harness(false);
        const outcome = await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            gate: async () => ({ ok: true, band: 'Team' }),
        });
        assert.equal(outcome.ok, false);
        assert.deepEqual(artifactDeletes, ['MJ: Artifact Versions', 'MJ: Artifacts']);
        assert.equal(removed.length, 1);
        assert.equal(removed[0].fileId, 'FILE-1');
        assert.equal(removed[0].storagePath, 'artifacts/brief.pdf');
    });

    it('does not store an empty file or one over the cap', async () => {
        const { provider, store, puts } = harness(true);
        const empty = await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            content: Buffer.alloc(0),
            gate: async () => ({ ok: true, band: 'Team' }),
        });
        const huge = await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            content: Buffer.from('hello'),
            maxBytes: 4,
            gate: async () => ({ ok: true, band: 'Team' }),
        });
        assert.equal(empty.ok, false);
        assert.equal(huge.ok, false);
        assert.equal(puts(), 0);
    });

    it('stores text/html as text/plain', async () => {
        const { provider, store, mimeTypes } = harness(true);
        await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            mimeType: 'text/html',
            gate: async () => ({ ok: true, band: 'Team' }),
        });
        assert.deepEqual(mimeTypes, ['text/plain']);
    });

    it('uploads a variety of document formats across Shared and Team bands with their resolved MJ Artifact Types and safe stored MIME types', async () => {
        const catalog: Array<{
            fileName: string;
            mimeType: string;
            expectedStoredMime: string;
            expectedArtifactType: string;
            band: Band;
            folder: string;
            content: Buffer;
        }> = [
            {
                fileName: 'executive-brief.pdf',
                mimeType: 'application/pdf',
                expectedStoredMime: 'application/pdf',
                expectedArtifactType: 'TYPE:PDF',
                band: 'Shared',
                folder: 'Briefs',
                content: Buffer.from('%PDF-1.4 executive brief content'),
            },
            {
                fileName: 'statement-of-work.docx',
                mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                expectedStoredMime: 'application/octet-stream',
                expectedArtifactType: 'TYPE:Word Document',
                band: 'Shared',
                folder: 'Contracts',
                content: Buffer.from('PK\x03\x04 word document payload'),
            },
            {
                fileName: 'kpi-financial-model.xlsx',
                mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                expectedStoredMime: 'application/octet-stream',
                expectedArtifactType: 'TYPE:Excel Spreadsheet',
                band: 'Team',
                folder: 'Models',
                content: Buffer.from('PK\x03\x04 excel workbook payload'),
            },
            {
                fileName: 'warehouse-dwell-metrics.csv',
                mimeType: 'text/csv',
                expectedStoredMime: 'text/plain',
                expectedArtifactType: 'TYPE:CSV',
                band: 'Shared',
                folder: 'Data',
                content: Buffer.from('facility,dwell_hours,otif_pct\nChicago,3.8,94.2\n'),
            },
            {
                fileName: 'architecture-decisions.md',
                mimeType: 'text/markdown',
                expectedStoredMime: 'text/plain',
                expectedArtifactType: 'TYPE:Markdown Document',
                band: 'Shared',
                folder: 'Engineering',
                content: Buffer.from('# Architecture ADR-01\n\nUse GraphQL + Row-Level Security.\n'),
            },
            {
                fileName: 'api-contract.json',
                mimeType: 'application/json',
                expectedStoredMime: 'application/octet-stream',
                expectedArtifactType: 'TYPE:JSON',
                band: 'Shared',
                folder: 'Engineering',
                content: Buffer.from(JSON.stringify({ openapi: '3.1.0', info: { title: 'Northwind API' } })),
            },
            {
                fileName: 'onboarding-portal.html',
                mimeType: 'text/html',
                expectedStoredMime: 'text/plain',
                expectedArtifactType: 'TYPE:HTML',
                band: 'Shared',
                folder: 'Snapshots',
                content: Buffer.from('<!doctype html><html><body><h1>Onboarding</h1></body></html>'),
            },
            {
                fileName: 'erp-schema-export.xml',
                mimeType: 'application/xml',
                expectedStoredMime: 'application/octet-stream',
                expectedArtifactType: 'TYPE:XML',
                band: 'Team',
                folder: 'Schemas',
                content: Buffer.from('<?xml version="1.0"?><schema name="NorthwindERP"/>'),
            },
            {
                fileName: 'stakeholder-interview.txt',
                mimeType: 'text/plain',
                expectedStoredMime: 'text/plain',
                expectedArtifactType: 'TYPE:Generic Text',
                band: 'Team',
                folder: 'Notes',
                content: Buffer.from('Interview transcript: Operations VP confirmed Q4 target.'),
            },
            {
                fileName: 'warehouse-floorplan.png',
                mimeType: 'image/png',
                expectedStoredMime: 'image/png',
                expectedArtifactType: 'TYPE:Image',
                band: 'Shared',
                folder: 'Diagrams',
                content: Buffer.from('\x89PNG\r\n\x1a\n floorplan'),
            },
            {
                fileName: 'network-topology.svg',
                mimeType: 'image/svg+xml',
                expectedStoredMime: 'application/octet-stream',
                expectedArtifactType: 'TYPE:SVG Image',
                band: 'Shared',
                folder: 'Diagrams',
                content: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'),
            },
        ];

        for (const doc of catalog) {
            const { provider, store, item, mimeTypes, artifactRows } = harness(true, doc.band);
            const outcome = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider,
                store,
                spaceId: 'SPACE-MULTI',
                folder: doc.folder,
                fileName: doc.fileName,
                mimeType: doc.mimeType,
                content: doc.content,
                gate: async () => ({ ok: true, band: doc.band }),
            });
            assert.equal(outcome.ok, true, `Upload must succeed for ${doc.fileName}`);
            assert.deepEqual(mimeTypes, [doc.expectedStoredMime], `Stored MIME for ${doc.fileName}`);
            assert.equal(artifactRows[0].values['TypeID'], doc.expectedArtifactType, `Artifact TypeID for ${doc.fileName}`);
            assert.equal(artifactRows[1].values['FileName'], doc.fileName, `ArtifactVersion FileName for ${doc.fileName}`);
            assert.equal(artifactRows[1].values['MimeType'], doc.expectedStoredMime, `ArtifactVersion MimeType for ${doc.fileName}`);
            assert.equal(artifactRows[1].values['ContentSizeBytes'], doc.content.byteLength, `ArtifactVersion size for ${doc.fileName}`);
            assert.equal(item.Band, doc.band, `SpaceItem band for ${doc.fileName}`);
            assert.equal(item.Folder, doc.folder, `SpaceItem folder for ${doc.fileName}`);
        }
    });

    it('triggers ContentUploadIngestor.Ingest off the request path and never fails the upload if ingest throws', async () => {
        const { ContentPipelineStartup, ContentUploadIngestor } = await import('@memberjunction/content-pipeline');
        const { SPACE_FILES_CONTENT_SOURCE_ID } = await import('../dist/upload-space-file.js');

        const origStartup = ContentPipelineStartup.Instance.HandleStartup;
        const origIngest = ContentUploadIngestor.Ingest;
        const ingestCalls: Array<Parameters<typeof ContentUploadIngestor.Ingest>[0]> = [];
        let shouldThrow = false;

        ContentPipelineStartup.Instance.HandleStartup = async () => {};
        ContentUploadIngestor.Ingest = async (params) => {
            ingestCalls.push(params);
            if (shouldThrow) {
                throw new Error('Synthetic pipeline failure');
            }
            return {
                ContentItem: {} as never,
                ContentItemID: 'CI-1',
                Created: true,
                EntityRecordDocumentID: 'ERD-1',
                ProcessRunID: 'RUN-1',
                Queued: true,
                ReusedExisting: false,
            };
        };

        try {
            const { provider, store } = harness(true, 'Shared');
            const origEntityByName = provider.EntityByName.bind(provider);
            provider.EntityByName = ((name: string) => {
                if (name === 'MJ: Content Items') return { ID: 'CONTENT-ITEMS-ID' } as never;
                return origEntityByName(name);
            }) as IMetadataProvider['EntityByName'];

            const outcome1 = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider,
                store,
                ...base,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(outcome1.ok, true);
            await new Promise((resolve) => setImmediate(resolve));
            assert.equal(ingestCalls.length, 1);
            assert.equal(ingestCalls[0].ContentSourceID, SPACE_FILES_CONTENT_SOURCE_ID);
            assert.equal(ingestCalls[0].FileID, 'FILE-1');
            assert.equal(ingestCalls[0].Name, 'brief.pdf');
            assert.deepEqual(ingestCalls[0].Origin, {
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                RecordID: 'ITEM-1',
            });
            assert.equal(ingestCalls[0].RunNow, true);
            assert.equal(ingestCalls[0].ContextUser, SYSTEM);

            shouldThrow = true;
            const outcome2 = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider,
                store,
                ...base,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(outcome2.ok, true, 'Upload still succeeds even when ContentUploadIngestor.Ingest throws');
            await new Promise((resolve) => setImmediate(resolve));
            assert.equal(ingestCalls.length, 2);
        } finally {
            ContentPipelineStartup.Instance.HandleStartup = origStartup;
            ContentUploadIngestor.Ingest = origIngest;
        }
    });
});

describe('artifactTypeNameFor', () => {
    it("names MJ's artifact type from the extension first, then the media type, else Generic Binary", async () => {
        const { artifactTypeNameFor } = await import('../dist/upload-space-file.js');
        assert.equal(artifactTypeNameFor('Notes.DOCX', 'application/octet-stream'), 'Word Document');
        assert.equal(artifactTypeNameFor('sheet.xlsx', 'application/octet-stream'), 'Excel Spreadsheet');
        assert.equal(artifactTypeNameFor('brief.pdf', 'application/pdf'), 'PDF');
        assert.equal(artifactTypeNameFor('photo', 'image/png'), 'Image');
        assert.equal(artifactTypeNameFor('readme.md', 'text/markdown'), 'Markdown Document');
        assert.equal(artifactTypeNameFor('data.bin', 'application/octet-stream'), 'Generic Binary');
    });
});

describe('uploadNewVersionForExistingItem security & cleanup (B-P0-2)', () => {
    function existingItemHarness(opts?: {
        itemBand?: Band;
        itemEntityId?: string;
        callerCanSeeTeam?: boolean;
        delegateMatchesItem?: boolean;
        sharedByOtherItem?: boolean;
        saveOutcome?: 'ok' | 'false' | 'throw';
    }) {
        const spaceId = '44444444-4444-4444-8444-444444444401';
        const spaceTypeId = '55555555-5555-4555-8555-555555555501';
        const itemsEntityId = '33333333-3333-4333-8333-333333333302';
        const itemId = '77777777-7777-4777-8777-777777777701';
        const otherItemId = '77777777-7777-4777-8777-777777777702';
        const origArtifactId = '66666666-6666-4666-8666-666666666601';
        const origVersionId = '88888888-8888-4888-8888-888888888801';
        const origFileId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa0';
        const newFileId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
        const roleId = '22222222-2222-4222-8222-222222222201';
        const itemBand = opts?.itemBand ?? 'Team';
        const callerCanSeeTeam = opts?.callerCanSeeTeam ?? true;
        const delegateMatchesItem = opts?.delegateMatchesItem ?? true;
        const saveOutcome = opts?.saveOutcome ?? 'ok';

        const removedFiles: StoredSpaceFile[] = [];
        const artifacts: Array<Record<string, unknown>> = [
            {
                ID: origArtifactId,
                Name: 'Orig',
                DelegateEntityID: delegateMatchesItem ? itemsEntityId : null,
                DelegateRecordID: delegateMatchesItem ? itemId : null,
            },
        ];
        const versions: Array<Record<string, unknown>> = [
            { ID: origVersionId, ArtifactID: origArtifactId, VersionNumber: 1, FileID: origFileId, FileName: 'orig.pdf', MimeType: 'application/pdf', ContentSizeBytes: 4 },
        ];
        const spaceItems: Array<Record<string, unknown>> = [
            {
                ID: itemId,
                SpaceID: spaceId,
                EntityID: opts?.itemEntityId ?? FILES,
                RecordID: `ID|${origFileId}`,
                ArtifactVersionID: origVersionId,
                Band: itemBand,
                Folder: null,
            },
        ];
        if (opts?.sharedByOtherItem) {
            spaceItems.push({
                ID: otherItemId,
                SpaceID: spaceId,
                EntityID: FILES,
                RecordID: `ID|${origArtifactId}`,
                ArtifactVersionID: origVersionId,
                Band: 'Shared',
                Folder: null,
            });
        }

        let seq = 1;
        const nextGuid = (prefix: string) =>
            prefix === 'ART'
                ? `66666666-6666-4666-8666-${String(100 + seq++).padStart(12, '0')}`
                : `88888888-8888-4888-8888-${String(100 + seq++).padStart(12, '0')}`;

        const store: SpaceFileStore = {
            async put() {
                return { fileId: newFileId, storagePath: 'artifacts/v2.pdf', accountId: 'ACCOUNT-1' };
            },
            async remove(stored) {
                removedFiles.push(stored);
                return true;
            },
        };

        const runOne = (params: { EntityName: string; ExtraFilter?: string; OrderBy?: string }) => {
            const filter = params.ExtraFilter ?? '';
            if (params.EntityName === 'MJ: Artifact Types') {
                return { Success: true, Results: [{ ID: 'TYPE-PDF' }] };
            }
            if (params.EntityName === 'MJ: Users') {
                return { Success: true, Results: [SYSTEM] };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Spaces') {
                return {
                    Success: true,
                    Results: [
                        {
                            ID: spaceId,
                            ParentID: null,
                            InheritsMembership: false,
                            OwnerID: '11111111-1111-4111-8111-111111111199',
                            AgentRetrieval: 'Isolated',
                            SpaceTypeID: spaceTypeId,
                            ClosedAt: null,
                            StatusID: null,
                        },
                    ],
                };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Types') {
                return { Success: true, Results: [{ ID: spaceTypeId, InviteApproval: 'Approve', MemberCap: null }] };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                if (filter.includes('Status =') && filter.includes('<>')) {
                    return { Success: true, Results: [{ ID: 'MEM-1' }] };
                }
                if (filter.includes('SpaceRoleTypeID IN (')) {
                    return { Success: true, Results: [] };
                }
                return {
                    Success: true,
                    Results: [
                        {
                            ID: 'MEM-1',
                            SpaceID: spaceId,
                            UserID: USER.ID,
                            SpaceRoleTypeID: roleId,
                            Band: callerCanSeeTeam ? 'Team' : 'Shared',
                            Status: 'Active',
                        },
                    ],
                };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                if (filter.includes('IsOwnerRole = 1')) return { Success: true, Results: [] };
                return {
                    Success: true,
                    Results: [
                        {
                            ID: roleId,
                            Level: 2,
                            MaxGrantableLevel: 2,
                            CanInvite: false,
                            CanPromoteBand: false,
                            CanSeeTeamBand: callerCanSeeTeam,
                            IsOwnerRole: false,
                            CanContribute: true,
                        },
                    ],
                };
            }
            if (params.EntityName === 'MJ: Artifact Versions') {
                if (filter.includes(`ID = '${origVersionId}'`)) {
                    return { Success: true, Results: versions.filter((v) => v['ID'] === origVersionId) };
                }
                const matchArt = /ArtifactID\s*=\s*'([^']+)'/.exec(filter)?.[1];
                const matching = matchArt ? versions.filter((v) => v['ArtifactID'] === matchArt) : [...versions];
                matching.sort((a, b) => Number(b['VersionNumber'] ?? 0) - Number(a['VersionNumber'] ?? 0));
                return { Success: true, Results: matching };
            }
            if (params.EntityName === 'MJ: Artifacts') {
                const matchId = /ID\s*=\s*'([^']+)'/.exec(filter)?.[1];
                return { Success: true, Results: matchId ? artifacts.filter((a) => a['ID'] === matchId) : artifacts };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                if (filter.includes('RecordID IN')) {
                    return {
                        Success: true,
                        Results: spaceItems.filter((s) => filter.includes(String(s['RecordID']))),
                    };
                }
                if (filter.includes('ArtifactVersionID IN')) {
                    return {
                        Success: true,
                        Results: spaceItems.filter((s) => filter.includes(String(s['ArtifactVersionID']))),
                    };
                }
                return { Success: true, Results: spaceItems };
            }
            return { Success: true, Results: [] };
        };

        const provider = {
            EntityByName(name: string) {
                if (name === 'MJ: Files') return { ID: FILES };
                if (name === 'MJ_BizApps_Collaboration: Space Items') return { ID: itemsEntityId };
                if (name === 'MJ: Artifacts') return { ID: '33333333-3333-4333-8333-333333333301' };
                return undefined;
            },
            EntityByID() {
                return undefined;
            },
            async RunView(params: { EntityName: string; ExtraFilter?: string; OrderBy?: string }) {
                return runOne(params);
            },
            async RunViews(paramsList: Array<{ EntityName: string; ExtraFilter?: string; OrderBy?: string }>) {
                return paramsList.map((p) => runOne(p));
            },
            async GetEntityObject(entity: string) {
                if (entity === 'MJ_BizApps_Collaboration: Space Items') {
                    const mockItem = {
                        ID: '',
                        SpaceID: '',
                        EntityID: '',
                        RecordID: '',
                        ArtifactVersionID: null as string | null,
                        Band: itemBand,
                        Folder: null as string | null,
                        LatestResult: { CompleteMessage: 'Item save refused' },
                        async Load(id: string) {
                            const found = spaceItems.find((s) => s['ID'] === id);
                            if (!found) return false;
                            mockItem.ID = String(found['ID'] ?? '');
                            mockItem.SpaceID = String(found['SpaceID'] ?? '');
                            mockItem.EntityID = String(found['EntityID'] ?? '');
                            mockItem.RecordID = String(found['RecordID'] ?? '');
                            mockItem.ArtifactVersionID = (found['ArtifactVersionID'] as string | null) ?? null;
                            mockItem.Band = (found['Band'] as Band) ?? itemBand;
                            return true;
                        },
                        async Save() {
                            if (saveOutcome === 'throw') throw new Error('Simulated item Save throw');
                            if (saveOutcome === 'false') return false;
                            const target = spaceItems.find((s) => s['ID'] === mockItem.ID);
                            if (target) {
                                target['EntityID'] = mockItem.EntityID;
                                target['RecordID'] = mockItem.RecordID;
                                target['ArtifactVersionID'] = mockItem.ArtifactVersionID;
                            }
                            return true;
                        },
                    };
                    return mockItem;
                }
                if (entity === 'MJ: Artifacts' || entity === 'MJ: Artifact Versions') {
                    const values: Record<string, unknown> = {};
                    const targetArr = entity === 'MJ: Artifacts' ? artifacts : versions;
                    const baseObj = {
                        NewRecord() {},
                        Set(k: string, v: unknown) {
                            values[k] = v;
                        },
                        Get(k: string) {
                            return values[k];
                        },
                        async Save() {
                            values['ID'] = nextGuid(entity === 'MJ: Artifacts' ? 'ART' : 'VER');
                            targetArr.push({ ...values });
                            return true;
                        },
                        async InnerLoad(key: { GetValueByFieldName?: (f: string) => unknown; KeyValuePairs?: Array<{ Value: unknown }> }) {
                            const id = key.GetValueByFieldName ? key.GetValueByFieldName('ID') : key.KeyValuePairs?.[0]?.Value;
                            const found = targetArr.find((r) => r['ID'] === id);
                            if (!found) return false;
                            Object.assign(values, found);
                            return true;
                        },
                        async Delete() {
                            const idx = targetArr.findIndex((r) => r['ID'] === values['ID']);
                            if (idx >= 0) targetArr.splice(idx, 1);
                            return true;
                        },
                        LatestResult: { CompleteMessage: '' },
                    };
                    return new Proxy(baseObj, {
                        get(target, prop, receiver) {
                            if (typeof prop === 'string' && !(prop in target)) return values[prop];
                            return Reflect.get(target, prop, receiver);
                        },
                        set(target, prop, value, receiver) {
                            if (typeof prop === 'string' && !(prop in target)) {
                                values[prop] = value;
                                return true;
                            }
                            return Reflect.set(target, prop, value, receiver);
                        },
                    });
                }
                if (entity === 'MJ_BizApps_Collaboration: Item Uses' || entity === 'MJ_BizApps_Collaboration: Share Notices') {
                    return { NewRecord() {}, async Save() { return true; } };
                }
                throw new Error(`Unexpected entity ${entity}`);
            },
        } as unknown as IMetadataProvider;

        const origGetSystemUser = WellKnownUserSource.Instance.GetSystemUser;
        WellKnownUserSource.Instance.GetSystemUser = async () => SYSTEM;
        return {
            provider,
            store,
            spaceId,
            itemId,
            origArtifactId,
            artifacts,
            versions,
            removedFiles,
            restore: () => {
                WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
            },
        };
    }

    it('refuses Shared-band caller updating a Team-band SpaceItem', async () => {
        const h = existingItemHarness({ itemBand: 'Team', callerCanSeeTeam: false });
        try {
            const outcome = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: h.provider,
                store: h.store,
                spaceId: h.spaceId,
                folder: null,
                fileName: 'v2.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: h.itemId,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(outcome.ok, false);
            assert.match(outcome.message, /Team-band/i);
            assert.equal(h.versions.length, 1);
        } finally {
            h.restore();
        }
    });

    it('appends version 2 to exclusively delegated Artifact and forks fresh Artifact when undelegated or shared across SpaceItems', async () => {
        const delegated = existingItemHarness({ itemBand: 'Team', callerCanSeeTeam: true, delegateMatchesItem: true });
        try {
            const res = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: delegated.provider,
                store: delegated.store,
                spaceId: delegated.spaceId,
                folder: null,
                fileName: 'v2.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: delegated.itemId,
                gate: async () => ({ ok: true, band: 'Team' }),
            });
            assert.equal(res.ok, true);
            assert.equal(res.versionNumber, 2);
            assert.equal(delegated.artifacts.length, 1);
            assert.equal(delegated.versions.length, 2);
        } finally {
            delegated.restore();
        }

        for (const mode of [{ delegateMatchesItem: false }, { delegateMatchesItem: true, sharedByOtherItem: true }]) {
            const forked = existingItemHarness({ itemBand: 'Team', callerCanSeeTeam: true, ...mode });
            try {
                const res = await uploadSpaceFile({
                    user: USER,
                    storageUser: SYSTEM,
                    provider: forked.provider,
                    store: forked.store,
                    spaceId: forked.spaceId,
                    folder: null,
                    fileName: 'forked.pdf',
                    mimeType: 'application/pdf',
                    content: Buffer.from('v2'),
                    spaceItemId: forked.itemId,
                    gate: async () => ({ ok: true, band: 'Team' }),
                });
                assert.equal(res.ok, true);
                assert.equal(res.versionNumber, 2, 'Forked Artifact records existing file as v1 and new upload as v2');
                assert.equal(forked.artifacts.length, 2);
                const newVer = forked.versions.find((v) => v['ID'] === res.artifactVersionId);
                assert.notEqual(newVer?.['ArtifactID'], forked.origArtifactId);
                const forkedVers = forked.versions.filter((v) => v['ArtifactID'] === newVer?.['ArtifactID']);
                assert.equal(forkedVers.length, 2, 'Forked Artifact contains both preserved v1 and new v2');
                assert.equal(forkedVers.find((v) => v['VersionNumber'] === 1)?.['FileID'], 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa0');
                assert.equal(forkedVers.find((v) => v['VersionNumber'] === 2)?.['FileID'], 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1');
            } finally {
                forked.restore();
            }
        }
    });

    it('cleans up created ArtifactVersion and forked Artifact when item.Save() returns false or throws', async () => {
        for (const saveOutcome of ['false', 'throw'] as const) {
            const h = existingItemHarness({
                itemBand: 'Team',
                callerCanSeeTeam: true,
                delegateMatchesItem: false,
                saveOutcome,
            });
            try {
                const outcome = await uploadSpaceFile({
                    user: USER,
                    storageUser: SYSTEM,
                    provider: h.provider,
                    store: h.store,
                    spaceId: h.spaceId,
                    folder: null,
                    fileName: 'rollback.pdf',
                    mimeType: 'application/pdf',
                    content: Buffer.from('v2'),
                    spaceItemId: h.itemId,
                    gate: async () => ({ ok: true, band: 'Team' }),
                });
                assert.equal(outcome.ok, false);
                assert.equal(h.artifacts.length, 1, `forked Artifact cleaned up on Save=${saveOutcome}`);
                assert.equal(h.versions.length, 1, `created ArtifactVersion cleaned up on Save=${saveOutcome}`);
                assert.equal(h.removedFiles.length, 1, `stored file cleaned up on Save=${saveOutcome}`);
            } finally {
                h.restore();
            }
        }
    });

    it('refuses uploading a new file version onto a non-MJ:Files item (e.g. MJ:Artifacts Markdown doc)', async () => {
        const ARTIFACTS_ENTITY_ID = '33333333-3333-4333-8333-333333333301';
        const h = existingItemHarness({
            itemBand: 'Team',
            itemEntityId: ARTIFACTS_ENTITY_ID,
            callerCanSeeTeam: true,
            delegateMatchesItem: true,
        });
        let putCalled = false;
        const guardedStore: SpaceFileStore = {
            async put(input) {
                putCalled = true;
                return h.store.put(input);
            },
            remove: h.store.remove,
        };
        try {
            const outcome = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: h.provider,
                store: guardedStore,
                spaceId: h.spaceId,
                folder: null,
                fileName: 'replacement.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: h.itemId,
                gate: async () => ({ ok: true, band: 'Team' }),
            });
            assert.equal(outcome.ok, false);
            assert.match(outcome.message, /file items/i);
            assert.equal(putCalled, false, 'Must refuse before uploading bytes to storage');
            assert.equal(h.versions.length, 1, 'Must not append a file version to an MJ:Artifacts doc');
        } finally {
            h.restore();
        }
    });

    it('stamps DelegateEntityID and DelegateRecordID on a fresh file upload Artifact so v2 appends instead of forking', async () => {
        const ITEMS_ENTITY_ID = '33333333-3333-4333-8333-333333333302';
        const { provider, store, artifactRows } = harness(true, 'Shared');
        const origEntityByName = provider.EntityByName.bind(provider);
        provider.EntityByName = ((name: string) => {
            if (name === 'MJ_BizApps_Collaboration: Space Items') return { ID: ITEMS_ENTITY_ID } as never;
            return origEntityByName(name);
        }) as IMetadataProvider['EntityByName'];

        const outcome = await uploadSpaceFile({
            user: USER,
            storageUser: SYSTEM,
            provider,
            store,
            ...base,
            gate: async () => ({ ok: true, band: 'Shared' }),
        });
        assert.equal(outcome.ok, true);
        const delegateSave = artifactRows.find((r) => r.entity === 'MJ: Artifacts' && r.values['DelegateRecordID'] === 'ITEM-1');
        assert.ok(delegateSave, 'Fresh file upload must bind Artifact DelegateEntityID/DelegateRecordID to the new SpaceItem');
        assert.equal(delegateSave?.values['DelegateEntityID'], ITEMS_ENTITY_ID);
    });
});

describe('uploadNewVersionForExistingItem real SpaceItemEntityServer.Save() + cleanup (R1)', () => {
    function realSaveHarness(opts: {
        mode: 'legacy-undelegated' | 'null-artifact-version' | 'failed-delegate-binding';
        includeSeat?: boolean;
    }) {
        const spaceId = '44444444-4444-4444-8444-444444444401';
        const spaceTypeId = '55555555-5555-4555-8555-555555555501';
        const itemsEntityId = '33333333-3333-4333-8333-333333333302';
        const itemId = '77777777-7777-4777-8777-777777777701';
        const roleId = '22222222-2222-4222-8222-222222222201';
        const oldArtifactId = '66666666-6666-4666-8666-666666666601';
        const oldVersionId = '88888888-8888-4888-8888-888888888801';
        const oldFileId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
        const newFileId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';

        const deletedEntities: Array<{ entity: string; id: string }> = [];
        const filesTable: Array<Record<string, unknown>> = [
            { ID: oldFileId, Name: 'v1.pdf', ContentType: 'application/pdf', ProviderID: '11111111-1111-1111-1111-111111111111', ProviderKey: '' },
        ];
        const artifacts: Array<Record<string, unknown>> =
            opts.mode === 'legacy-undelegated'
                ? [{ ID: oldArtifactId, Name: 'v1.pdf', DelegateEntityID: null, DelegateRecordID: null }]
                : [];
        const versions: Array<Record<string, unknown>> =
            opts.mode === 'legacy-undelegated'
                ? [{ ID: oldVersionId, ArtifactID: oldArtifactId, VersionNumber: 1, FileID: oldFileId, FileName: 'v1.pdf', MimeType: 'application/pdf', ContentSizeBytes: 2 }]
                : [];
        const spaceItems: Array<Record<string, unknown>> =
            opts.mode === 'failed-delegate-binding'
                ? []
                : [
                    {
                        ID: itemId,
                        SpaceID: spaceId,
                        EntityID: FILES,
                        RecordID: `ID|${oldFileId}`,
                        ArtifactVersionID: opts.mode === 'legacy-undelegated' ? oldVersionId : null,
                        Band: 'Shared',
                        Folder: null,
                    },
                ];

        let fileSeq = 0;
        let guidSeq = 10;
        let failFirstDelegateBind = opts.mode === 'failed-delegate-binding';
        const nextUuid = (prefix: string) => `${prefix}-4000-8000-${String(guidSeq++).padStart(12, '0')}`;

        const store: SpaceFileStore = {
            async put(input) {
                fileSeq += 1;
                const fid = opts.mode === 'failed-delegate-binding' && fileSeq === 1 ? oldFileId : newFileId;
                filesTable.push({ ID: fid, Name: input.fileName, ContentType: input.mimeType, ProviderID: '11111111-1111-1111-1111-111111111111', ProviderKey: '' });
                return { fileId: fid, storagePath: `artifacts/${input.fileName}`, accountId: 'ACCOUNT-1' };
            },
            async remove() {
                return true;
            },
        };

        const runOne = (params: { EntityName: string; ExtraFilter?: string }) => {
            const filter = (params.ExtraFilter ?? '').toLowerCase();
            if (params.EntityName === 'MJ: Artifact Types') return { Success: true, Results: [{ ID: 'TYPE-PDF' }] };
            if (params.EntityName === 'MJ: Users') return { Success: true, Results: [SYSTEM] };
            if (params.EntityName === 'MJ: Files') {
                return { Success: true, Results: filesTable.filter((f) => filter.includes(String(f['ID']).toLowerCase())) };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Spaces') {
                return {
                    Success: true,
                    Results: [{ ID: spaceId, ParentID: null, InheritsMembership: false, OwnerID: USER.ID, AgentRetrieval: 'Isolated', SpaceTypeID: spaceTypeId, ClosedAt: null, StatusID: null }],
                };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Types') {
                return { Success: true, Results: [{ ID: spaceTypeId, InviteApproval: 'Approve', MemberCap: null }] };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                if (opts.includeSeat === false) return { Success: true, Results: [] };
                if (filter.includes('spaceroletypeid in (')) return { Success: true, Results: [] };
                return {
                    Success: true,
                    Results: [{ ID: 'MEM-1', SpaceID: spaceId, UserID: USER.ID, SpaceRoleTypeID: roleId, Band: 'Team', Status: 'Active' }],
                };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                if (filter.includes('isownerrole = 1')) return { Success: true, Results: [] };
                return {
                    Success: true,
                    Results: [{ ID: roleId, Level: 100, MaxGrantableLevel: 100, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }],
                };
            }
            if (params.EntityName === 'MJ: Artifacts') {
                return { Success: true, Results: artifacts.filter((a) => !filter || filter.includes(String(a['ID']).toLowerCase())) };
            }
            if (params.EntityName === 'MJ: Artifact Versions') {
                const matched = versions.filter((v) => {
                    if (filter.includes('fileid =')) return filter.includes(String(v['FileID'] ?? '').toLowerCase());
                    if (filter.includes('artifactid in') || filter.includes('artifactid =')) return filter.includes(String(v['ArtifactID'] ?? '').toLowerCase());
                    if (filter.includes('id =') || filter.includes('id in')) return filter.includes(String(v['ID'] ?? '').toLowerCase());
                    return true;
                });
                matched.sort((a, b) => Number(b['VersionNumber'] ?? 0) - Number(a['VersionNumber'] ?? 0));
                return { Success: true, Results: matched };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                const matched = spaceItems.filter((it) => {
                    if (filter.includes(`id <> '${String(it['ID']).toLowerCase()}'`)) return false;
                    if (filter.includes('artifactversionid in')) return Boolean(it['ArtifactVersionID']) && filter.includes(String(it['ArtifactVersionID']).toLowerCase());
                    if (filter.includes('recordid =') || filter.includes('recordid in')) return filter.includes(String(it['RecordID'] ?? '').toLowerCase());
                    return true;
                });
                return { Success: true, Results: matched };
            }
            return { Success: true, Results: [] };
        };

        const provider = {
            EntityByName(name: string) {
                if (name === 'MJ: Files') return { ID: FILES, Name: 'MJ: Files' };
                if (name === 'MJ_BizApps_Collaboration: Space Items') return { ID: itemsEntityId, Name: 'MJ_BizApps_Collaboration: Space Items' };
                return undefined;
            },
            EntityByID(id: string) {
                if (id.toLowerCase() === FILES.toLowerCase()) return { ID: FILES, Name: 'MJ: Files' };
                return undefined;
            },
            async RunView(params: { EntityName: string; ExtraFilter?: string }) {
                return runOne(params);
            },
            async RunViews(list: Array<{ EntityName: string; ExtraFilter?: string }>) {
                return list.map((p) => runOne(p));
            },
            async GetEntityObject(entity: string) {
                if (entity === 'MJ_BizApps_Collaboration: Space Items') {
                    // Build a real SpaceItemEntityServer instance so Save() runs the REAL cleanupStoredFileIfUnreferenced()
                    const inst = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer & {
                        _setSaved: (saved: boolean) => void;
                    };
                    let isSavedState = false;
                    const fieldsMap: Record<string, { Name: string; Dirty: boolean; Value: unknown; OldValue: unknown }> = {
                        SpaceID: { Name: 'SpaceID', Dirty: false, Value: '', OldValue: '' },
                        EntityID: { Name: 'EntityID', Dirty: false, Value: '', OldValue: '' },
                        RecordID: { Name: 'RecordID', Dirty: false, Value: '', OldValue: '' },
                        ArtifactVersionID: { Name: 'ArtifactVersionID', Dirty: false, Value: null, OldValue: null },
                        Band: { Name: 'Band', Dirty: false, Value: 'Shared', OldValue: 'Shared' },
                        Folder: { Name: 'Folder', Dirty: false, Value: null, OldValue: null },
                    };
                    const setProp = (name: string, val: unknown) => {
                        fieldsMap[name].Dirty = fieldsMap[name].OldValue !== val;
                        fieldsMap[name].Value = val;
                    };
                    Object.defineProperties(inst, {
                        ID: { value: '', writable: true },
                        IsSaved: { get: () => isSavedState },
                        _setSaved: { value: (v: boolean) => { isSavedState = v; } },
                        ProviderToUse: { value: provider, writable: true },
                        ContextCurrentUser: { value: USER, writable: true },
                        Fields: { get: () => Object.values(fieldsMap) },
                        SpaceID: { get: () => fieldsMap.SpaceID.Value, set: (v) => setProp('SpaceID', v) },
                        EntityID: { get: () => fieldsMap.EntityID.Value, set: (v) => setProp('EntityID', v) },
                        RecordID: { get: () => fieldsMap.RecordID.Value, set: (v) => setProp('RecordID', v) },
                        ArtifactVersionID: { get: () => fieldsMap.ArtifactVersionID.Value, set: (v) => setProp('ArtifactVersionID', v) },
                        Band: { get: () => fieldsMap.Band.Value, set: (v) => setProp('Band', v) },
                        Folder: { get: () => fieldsMap.Folder.Value, set: (v) => setProp('Folder', v) },
                        NewRecord: {
                            value: () => {
                                inst.ID = '';
                                isSavedState = false;
                            },
                        },
                        Load: {
                            value: async (id: string) => {
                                const found = spaceItems.find((s) => String(s['ID']).toLowerCase() === id.toLowerCase());
                                if (!found) return false;
                                inst.ID = String(found['ID']);
                                isSavedState = true;
                                for (const k of Object.keys(fieldsMap)) {
                                    fieldsMap[k].OldValue = found[k] ?? null;
                                    fieldsMap[k].Value = found[k] ?? null;
                                    fieldsMap[k].Dirty = false;
                                }
                                return true;
                            },
                        },
                    });
                    return inst;
                }
                if (entity === 'MJ: Files') {
                    let loadedId = '';
                    return {
                        ID: '',
                        IsSaved: true,
                        ProviderID: '11111111-1111-1111-1111-111111111111',
                        ProviderKey: '',
                        async Load(id: string) {
                            loadedId = id;
                            this.ID = id;
                            return true;
                        },
                        async Delete() {
                            deletedEntities.push({ entity, id: loadedId });
                            return true;
                        },
                    };
                }
                if (entity === 'MJ: Artifacts' || entity === 'MJ: Artifact Versions') {
                    const values: Record<string, unknown> = {};
                    const targetArr = entity === 'MJ: Artifacts' ? artifacts : versions;
                    let isExisting = false;
                    const baseObj = {
                        NewRecord() {
                            isExisting = false;
                        },
                        async Save() {
                            if (entity === 'MJ: Artifacts' && isExisting && failFirstDelegateBind) {
                                failFirstDelegateBind = false;
                                baseObj.LatestResult = { CompleteMessage: 'Simulated delegate bind failure' };
                                return false;
                            }
                            if (!isExisting || !values['ID']) {
                                values['ID'] = nextUuid(entity === 'MJ: Artifacts' ? '66666666-0000' : '88888888-0000');
                                targetArr.push({ ...values });
                            } else {
                                const idx = targetArr.findIndex((r) => String(r['ID']).toLowerCase() === String(values['ID']).toLowerCase());
                                if (idx >= 0) targetArr[idx] = { ...targetArr[idx], ...values };
                            }
                            return true;
                        },
                        async InnerLoad(key: { GetValueByFieldName?: (f: string) => unknown; KeyValuePairs?: Array<{ Value: unknown }> }) {
                            const id = key.GetValueByFieldName ? key.GetValueByFieldName('ID') : key.KeyValuePairs?.[0]?.Value;
                            const found = targetArr.find((r) => String(r['ID']).toLowerCase() === String(id).toLowerCase());
                            if (!found) return false;
                            Object.assign(values, found);
                            isExisting = true;
                            return true;
                        },
                        async Delete() {
                            deletedEntities.push({ entity, id: String(values['ID'] ?? '') });
                            const idx = targetArr.findIndex((r) => String(r['ID']).toLowerCase() === String(values['ID']).toLowerCase());
                            if (idx >= 0) targetArr.splice(idx, 1);
                            return true;
                        },
                        LatestResult: { CompleteMessage: '' },
                    };
                    return new Proxy(baseObj, {
                        get(target, prop, receiver) {
                            if (typeof prop === 'string' && !(prop in target)) return values[prop];
                            return Reflect.get(target, prop, receiver);
                        },
                        set(target, prop, value, receiver) {
                            if (typeof prop === 'string' && !(prop in target)) {
                                values[prop] = value;
                                return true;
                            }
                            return Reflect.set(target, prop, value, receiver);
                        },
                    });
                }
                if (entity === 'MJ_BizApps_Collaboration: Item Uses' || entity === 'MJ_BizApps_Collaboration: Share Notices') {
                    return { NewRecord() {}, async Save() { return true; } };
                }
                throw new Error(`Unexpected entity ${entity}`);
            },
        } as unknown as IMetadataProvider;

        const baseProto = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const origSuperSave = baseProto.Save;
        baseProto.Save = async function (this: SpaceItemEntityServer & { _setSaved?: (saved: boolean) => void }) {
            if (!this.ID) {
                this.ID = itemId;
                this._setSaved?.(true);
                spaceItems.push({
                    ID: this.ID,
                    SpaceID: this.SpaceID,
                    EntityID: this.EntityID,
                    RecordID: this.RecordID,
                    ArtifactVersionID: this.ArtifactVersionID,
                    Band: this.Band,
                    Folder: this.Folder,
                });
            } else {
                const target = spaceItems.find((s) => String(s['ID']).toLowerCase() === this.ID.toLowerCase());
                if (target) {
                    target['EntityID'] = this.EntityID;
                    target['RecordID'] = this.RecordID;
                    target['ArtifactVersionID'] = this.ArtifactVersionID;
                }
            }
            return true;
        };

        const origGetSystemUser = WellKnownUserSource.Instance.GetSystemUser;
        WellKnownUserSource.Instance.GetSystemUser = async () => SYSTEM;

        return {
            provider,
            store,
            spaceId,
            itemId,
            itemsEntityId,
            oldFileId,
            newFileId,
            artifacts,
            versions,
            spaceItems,
            deletedEntities,
            restore: () => {
                baseProto.Save = origSuperSave;
                WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
            },
        };
    }

    for (const mode of ['legacy-undelegated', 'null-artifact-version', 'failed-delegate-binding'] as const) {
        it(`preserves v1 through real SpaceItemEntityServer.Save() + cleanup when uploading v2 (${mode})`, async () => {
            const h = realSaveHarness({ mode });
            try {
                if (mode === 'failed-delegate-binding') {
                    const v1Res = await uploadSpaceFile({
                        user: USER,
                        storageUser: SYSTEM,
                        provider: h.provider,
                        store: h.store,
                        spaceId: h.spaceId,
                        folder: null,
                        fileName: 'v1.pdf',
                        mimeType: 'application/pdf',
                        content: Buffer.from('v1'),
                        gate: async () => ({ ok: true, band: 'Shared' }),
                    });
                    assert.equal(v1Res.ok, true);
                    // Simulate failed delegate bind left DelegateEntityID null on the v1 Artifact
                    assert.equal(h.artifacts[0]['DelegateEntityID'] ?? null, null);
                }

                const v2Res = await uploadSpaceFile({
                    user: USER,
                    storageUser: SYSTEM,
                    provider: h.provider,
                    store: h.store,
                    spaceId: h.spaceId,
                    folder: null,
                    fileName: 'v2.pdf',
                    mimeType: 'application/pdf',
                    content: Buffer.from('v2'),
                    spaceItemId: h.itemId,
                    gate: async () => ({ ok: true, band: 'Shared' }),
                });
                assert.equal(v2Res.ok, true, v2Res.ok ? '' : v2Res.message);
                assert.equal(v2Res.versionNumber, 2);

                // Critical R1 assertion: real SpaceItemEntityServer.Save() + cleanupStoredFileIfUnreferenced
                // MUST NOT delete the original file, its version, or its artifact!
                assert.deepEqual(
                    h.deletedEntities,
                    [],
                    `Expected zero deletions on v2 upload for ${mode}, got: ${JSON.stringify(h.deletedEntities)}`,
                );

                // The active Artifact is now delegated to itemId and holds BOTH v1 (oldFileId) and v2 (newFileId)
                const activeVer = h.versions.find((v) => v['ID'] === v2Res.artifactVersionId);
                assert.ok(activeVer, 'v2 ArtifactVersion must exist');
                const activeArt = h.artifacts.find((a) => a['ID'] === activeVer!['ArtifactID']);
                assert.equal(activeArt?.['DelegateEntityID'], h.itemsEntityId);
                assert.equal(activeArt?.['DelegateRecordID'], h.itemId);
                const activeVers = h.versions.filter((v) => v['ArtifactID'] === activeVer!['ArtifactID']);
                assert.equal(activeVers.length, 2, 'Active delegated Artifact must hold both v1 and v2');
                assert.equal(activeVers.find((v) => v['VersionNumber'] === 1)?.['FileID'], h.oldFileId);
                assert.equal(activeVers.find((v) => v['VersionNumber'] === 2)?.['FileID'], h.newFileId);
            } finally {
                h.restore();
            }
        });
    }

    it('uses neutral fallback metadata (not v2 filename/MIME) when forked v1 MJ: Files row has null Name/ContentType, and fails closed when MJ: Files lookup errors', async () => {
        const h = realSaveHarness({ mode: 'null-artifact-version' });
        const origRunView = (h.provider as unknown as { RunView: (p: { EntityName: string; ExtraFilter?: string }) => Promise<unknown> }).RunView.bind(h.provider);
        let failFilesLookup = false;
        (h.provider as unknown as { RunView: (p: { EntityName: string; ExtraFilter?: string }) => Promise<unknown> }).RunView = async (p) => {
            if (p.EntityName === 'MJ: Files') {
                if (failFilesLookup) {
                    return { Success: false, ErrorMessage: 'Simulated files lookup outage', Results: [] };
                }
                return { Success: true, Results: [{ ID: h.oldFileId, Name: null, ContentType: null }] };
            }
            return origRunView(p);
        };
        try {
            // 1. Lookup failure fails closed and rolls back created Artifact/stored file
            failFilesLookup = true;
            const failed = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: h.provider,
                store: h.store,
                spaceId: h.spaceId,
                folder: null,
                fileName: 'summary-v2.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: h.itemId,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(failed.ok, false);
            assert.match(failed.message, /Simulated files lookup outage/i);
            assert.equal(h.artifacts.length, 0, 'Forked Artifact must be cleaned up on prior-file lookup failure');

            // 2. Null Name/ContentType falls back to neutral metadata, not v2's filename/MIME type
            failFilesLookup = false;
            const ok = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: h.provider,
                store: h.store,
                spaceId: h.spaceId,
                folder: null,
                fileName: 'summary-v2.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: h.itemId,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(ok.ok, true, ok.ok ? '' : ok.message);
            const v1 = h.versions.find((v) => v['VersionNumber'] === 1);
            assert.equal(v1?.['FileName'], 'Previous version');
            assert.equal(v1?.['MimeType'], 'application/octet-stream');
        } finally {
            h.restore();
        }
    });

    it('requires a contributing seat on new-version uploads unless the caller holds Access Every Space', async () => {
        const h = realSaveHarness({ mode: 'null-artifact-version', includeSeat: false });
        const engine = CollaborationEngine.Instance;
        const prevAdmin = engine.UserMayAdministerSpaces;
        const prevEvery = engine.UserMayAccessEverySpace;
        try {
            engine.UserMayAdministerSpaces = () => true;
            engine.UserMayAccessEverySpace = () => false;

            const refused = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: h.provider,
                store: h.store,
                spaceId: h.spaceId,
                folder: null,
                fileName: 'v2.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: h.itemId,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(refused.ok, false);
            assert.match(refused.message, /seat cannot modify files/i);

            engine.UserMayAdministerSpaces = () => false;
            engine.UserMayAccessEverySpace = () => true;
            const allowed = await uploadSpaceFile({
                user: USER,
                storageUser: SYSTEM,
                provider: h.provider,
                store: h.store,
                spaceId: h.spaceId,
                folder: null,
                fileName: 'v2.pdf',
                mimeType: 'application/pdf',
                content: Buffer.from('v2'),
                spaceItemId: h.itemId,
                gate: async () => ({ ok: true, band: 'Shared' }),
            });
            assert.equal(allowed.ok, true, allowed.ok ? '' : allowed.message);
        } finally {
            engine.UserMayAdministerSpaces = prevAdmin;
            engine.UserMayAccessEverySpace = prevEvery;
            h.restore();
        }
    });
});

