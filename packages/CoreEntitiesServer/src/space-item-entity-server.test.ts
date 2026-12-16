import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { seedAppSettings } from './app-settings.test-support.ts';
import {
    BaseEntity,
    EntityPermissionType,
    ServerOperationScopeManager,
    TransactionGroupBase,
    UserInfo,
    UserRoleInfo,
    WellKnownUserSource,
    type EntityInfo,
    type IMetadataProvider,
    type IRunViewProvider,
} from '@memberjunction/core';
import {
    USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME,
    USER_CONNECTED_ACCOUNT_ENTITY_NAME,
    USER_CONNECTED_ACCOUNT_TOKEN_ENTITY_NAME,
    USER_WORK_SURFACE_PREFERENCE_ENTITY_NAME,
    WORK_ACTIVITY_ENTITY_NAME,
} from '@memberjunction/core-entities';
import { UserCache } from '@memberjunction/generic-database-provider';
import { BaseSpaceTypeServerDriver, type ItemChangeContext } from '../dist/base-space-type-server-driver.js';
import { ServerDriverRegistry } from '../dist/server-driver-registry.js';
import { COLLABORATION_SOURCE_RECEIPT_ENTITY } from '../dist/ai-run-lockdown.js';
import { SpaceAgentSourceReceiptEntityServer } from '../dist/SpaceAgentSourceReceiptEntityServer.js';
import { SpaceItemEntityServer, vouchStoredFile, releaseStoredFile } from '../dist/SpaceItemEntityServer.js';

// The one configuration starts from the app's settings row (B16): seeded here, as the shipped metadata seeds it
let restoreAppSettingsRow: () => void;
before(() => { restoreAppSettingsRow = seedAppSettings(); });
after(() => restoreAppSettingsRow());

function stubObject<T extends object>(value: object): T {
    return value as T;
}

describe('SpaceItemEntityServer file ownership and validation', () => {
    let origGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let origResolveSpaceAndType: typeof ServerDriverRegistry.Instance.ResolveSpaceAndType;
    before(() => {
        const src = WellKnownUserSource.Instance;
        origGetSystemUser = src.GetSystemUser.bind(src);
        src.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
        // A delete asks the space type's driver first; these tests are about files, so the space's driver is the default one
        origResolveSpaceAndType = ServerDriverRegistry.Instance.ResolveSpaceAndType.bind(ServerDriverRegistry.Instance);
        ServerDriverRegistry.Instance.ResolveSpaceAndType = async () =>
            stubObject<Awaited<ReturnType<typeof origResolveSpaceAndType>>>({ driver: new BaseSpaceTypeServerDriver(), space: {}, spaceType: {} });
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = origResolveSpaceAndType;
    });

    const partialUser: Partial<UserInfo> = {
        ID: '11111111-1111-4111-8111-111111111111',
        UserRoles: [{ Role: 'UI' } as Partial<UserRoleInfo> as UserRoleInfo],
    };
    const user = partialUser as UserInfo;

    const FILES_ENTITY_ID = '33642155-617e-4825-a2cc-f071a60f3739';
    const OTHER_ENTITY_ID = '55555555-5555-4555-8555-555555555555';
    const SPACE_ID = '22222222-2222-4222-8222-222222222222';
    const FILE_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    const ROLE_ID = '44444444-4444-4444-8444-444444444444';

    function mockProvider(options?: { fileProviderId?: string }): IMetadataProvider {
        const mock = {
            EntityByName(name: string) {
                if (name === 'MJ: Files') return { ID: FILES_ENTITY_ID, Name: 'MJ: Files' } as ReturnType<IMetadataProvider['EntityByName']>;
                if (name === 'MJ_BizApps_Tasks: Tasks') return { ID: OTHER_ENTITY_ID, Name: 'MJ_BizApps_Tasks: Tasks' } as ReturnType<IMetadataProvider['EntityByName']>;
                return undefined;
            },
            EntityByID(id: string) {
                if (id.toLowerCase() === FILES_ENTITY_ID.toLowerCase()) return { ID: FILES_ENTITY_ID, Name: 'MJ: Files' } as ReturnType<IMetadataProvider['EntityByID']>;
                return undefined;
            },
            async RunView(params: { EntityName: string }) {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Spaces') {
                    return { Success: true, Results: [{ ID: SPACE_ID, ParentID: null, SpaceTypeID: null, AgentRetrieval: 'Inherited', AllowParentAssignees: true }] };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                    return { Success: true, Results: [{ ID: ROLE_ID, Level: 100, MaxGrantableLevel: 100, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }] };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                    return { Success: true, Results: [{ ID: 'mem-1', SpaceID: SPACE_ID, UserID: user.ID, Status: 'Active', Band: 'Team', SpaceRoleTypeID: ROLE_ID }] };
                }
                return { Success: true, Results: [] };
            },
            async RunViews(views: Array<{ EntityName: string }>) {
                return views.map((v) => {
                    if (v.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                        return { Success: true, Results: [{ ID: 'mem-1', SpaceID: SPACE_ID, UserID: user.ID, Status: 'Active', Band: 'Team', SpaceRoleTypeID: ROLE_ID }] };
                    }
                    if (v.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                        return { Success: true, Results: [{ ID: ROLE_ID, Level: 100, MaxGrantableLevel: 100, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }] };
                    }
                    return { Success: true, Results: [] };
                });
            },
            async GetEntityObject(_entityName: string) {
                return stubObject<BaseEntity>({
                    ProviderID: options?.fileProviderId,
                    async Load() { return true; },
                    async InnerLoad() { return true; },
                    async Delete() { return true; },
                });
            },
        };
        return stubObject<IMetadataProvider>(mock);
    }

    it('refuses saving a new file item that was not vouched through space upload', async () => {
        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ContextCurrentUser: { value: user, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: '99999999-9999-4999-8999-999999999999', writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_ID}`, writable: true },
            Band: { value: 'Shared', writable: true },
            ProviderToUse: { value: mockProvider(), writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: true, Value: SPACE_ID },
                    { Name: 'EntityID', Dirty: true, Value: FILES_ENTITY_ID },
                    { Name: 'RecordID', Dirty: true, Value: `ID|${FILE_ID}` },
                    { Name: 'Band', Dirty: true, Value: 'Shared' },
                ],
                writable: true,
            },
        });

        // Mock ValidateAsync super call
        const originalValidateAsync = Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = async function () {
            return { Success: true, Errors: [] };
        };

        try {
            const res = await SpaceItemEntityServer.prototype.ValidateAsync.call(item);
            assert.equal(res.Success, false);
            assert.equal(res.Errors.length, 1);
            assert.equal(res.Errors[0].Message, 'Item change refused: file items must be created through space upload.');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = originalValidateAsync;
        }
    });

    it('refuses changing an existing item to point to a file without voucher', async () => {
        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ContextCurrentUser: { value: user, writable: true },
            IsSaved: { value: true, writable: true },
            ID: { value: '99999999-9999-4999-8999-999999999999', writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_ID}`, writable: true },
            Band: { value: 'Shared', writable: true },
            ProviderToUse: { value: mockProvider(), writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: false, Value: SPACE_ID },
                    { Name: 'EntityID', Dirty: true, Value: FILES_ENTITY_ID, OldValue: OTHER_ENTITY_ID },
                    { Name: 'RecordID', Dirty: true, Value: `ID|${FILE_ID}` },
                    { Name: 'Band', Dirty: false, Value: 'Shared' },
                ],
                writable: true,
            },
        });

        const originalValidateAsync = Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = async function () {
            return { Success: true, Errors: [] };
        };

        try {
            const res = await SpaceItemEntityServer.prototype.ValidateAsync.call(item);
            assert.equal(res.Success, false);
            assert.equal(res.Errors[0].Message, 'Item change refused: file items must be created through space upload.');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = originalValidateAsync;
        }
    });

    it('allows vouched file item through vouchStoredFile', async () => {
        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ContextCurrentUser: { value: user, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: '99999999-9999-4999-8999-999999999999', writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_ID}`, writable: true },
            Band: { value: 'Shared', writable: true },
            ProviderToUse: { value: mockProvider(), writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: true, Value: SPACE_ID },
                    { Name: 'EntityID', Dirty: true, Value: FILES_ENTITY_ID },
                    { Name: 'RecordID', Dirty: true, Value: `ID|${FILE_ID}` },
                    { Name: 'Band', Dirty: true, Value: 'Shared' },
                ],
                writable: true,
            },
            PromotedAt: { value: null, writable: true },
            PromotedByUserID: { value: null, writable: true },
        });

        vouchStoredFile(item);
        try {
            const originalValidateAsync = Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync;
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = async function () {
                return { Success: true, Errors: [] };
            };

            try {
                const res = await SpaceItemEntityServer.prototype.ValidateAsync.call(item);
                assert.equal(res.Success, true, 'Vouched item should validate successfully');
                assert.equal(res.Errors.length, 0, 'Vouched item should have no validation errors');
            } finally {
                Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = originalValidateAsync;
            }
        } finally {
            releaseStoredFile(item);
        }
    });

    it('allows external URL file item without voucher', async () => {
        const providerWithExternalFile = mockProvider({ fileProviderId: '93dbcfc9-5b2a-48d6-9d95-e93b319c88e5' });

        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ContextCurrentUser: { value: user, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: '99999999-9999-4999-8999-999999999999', writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_ID}`, writable: true },
            Band: { value: 'Shared', writable: true },
            ProviderToUse: { value: providerWithExternalFile, writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: true, Value: SPACE_ID },
                    { Name: 'EntityID', Dirty: true, Value: FILES_ENTITY_ID },
                    { Name: 'RecordID', Dirty: true, Value: `ID|${FILE_ID}` },
                    { Name: 'Band', Dirty: true, Value: 'Shared' },
                ],
                writable: true,
            },
            PromotedAt: { value: null, writable: true },
            PromotedByUserID: { value: null, writable: true },
        });

        const originalValidateAsync = Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = async function () {
            return { Success: true, Errors: [] };
        };

        try {
            const res = await SpaceItemEntityServer.prototype.ValidateAsync.call(item);
            assert.equal(res.Success, true, 'External URL file item should validate successfully without voucher');
            assert.equal(res.Errors.length, 0, 'External URL file item should have no validation errors');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).ValidateAsync = originalValidateAsync;
        }
    });

    interface MockProviderOptions {
        itemsRunViewResult?: Array<{ ID: string }>;
        runViewFails?: boolean;
        submitFails?: boolean;
        onFileCleanup?: () => void;
        usesResult?: Array<{ ID: string }>;
        noticesResult?: Array<{ ID: string }>;
        receiptsResult?: Array<{ ID: string }>;
        onChildDelete?: (entityName: string, entity: BaseEntity) => void;
        onRunView?: (params: { EntityName: string; ResultType?: string; IgnoreMaxRows?: boolean; ExtraFilter?: string }) => void;
    }

    function createDeleteMockProvider(opts: MockProviderOptions = {}): IMetadataProvider {
        const mockTg: Partial<TransactionGroupBase> = {
            AddTransaction() {},
            async Submit() { return !opts.submitFails; },
        };

        const mock = {
            EntityByName(name: string) {
                if (name === 'MJ: Files') return { ID: FILES_ENTITY_ID, Name: 'MJ: Files' } as ReturnType<IMetadataProvider['EntityByName']>;
                return undefined;
            },
            EntityByID(id: string) {
                if (id.toLowerCase() === FILES_ENTITY_ID.toLowerCase()) return { ID: FILES_ENTITY_ID, Name: 'MJ: Files' } as ReturnType<IMetadataProvider['EntityByID']>;
                return undefined;
            },
            async CreateTransactionGroup() {
                return mockTg as TransactionGroupBase;
            },
            async RunView(params: { EntityName: string; ResultType?: string; IgnoreMaxRows?: boolean; ExtraFilter?: string }) {
                opts.onRunView?.(params);
                if (opts.runViewFails && params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                    return { Success: false, ErrorMessage: 'Database connection failed', Results: [] };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Item Uses') {
                    const results = (opts.usesResult ?? []).map((r) => {
                        const ent = {
                            ID: r.ID,
                            TransactionGroup: undefined as TransactionGroupBase | undefined,
                            async Delete() {
                                opts.onChildDelete?.(params.EntityName, stubObject<BaseEntity>(ent));
                                return true;
                            },
                        };
                        return ent;
                    });
                    return { Success: true, Results: results };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Share Notices') {
                    const results = (opts.noticesResult ?? []).map((r) => {
                        const ent = {
                            ID: r.ID,
                            TransactionGroup: undefined as TransactionGroupBase | undefined,
                            async Delete() {
                                opts.onChildDelete?.(params.EntityName, stubObject<BaseEntity>(ent));
                                return true;
                            },
                        };
                        return ent;
                    });
                    return { Success: true, Results: results };
                }
                if (params.EntityName === COLLABORATION_SOURCE_RECEIPT_ENTITY) {
                    const results = (opts.receiptsResult ?? []).map((r) => {
                        const ent: SpaceAgentSourceReceiptEntityServer = Object.create(SpaceAgentSourceReceiptEntityServer.prototype);
                        Object.defineProperties(ent, {
                            ID: { value: r.ID, writable: true },
                            ContextCurrentUser: { value: { ID: '00000000-0000-0000-0000-000000000000', Type: 'Owner', UserRoles: [] }, writable: true },
                            TransactionGroup: { value: null, writable: true },
                            Delete: {
                                value: async () => {
                                    const origSuperDelete = Object.getPrototypeOf(SpaceAgentSourceReceiptEntityServer.prototype).Delete;
                                    Object.getPrototypeOf(SpaceAgentSourceReceiptEntityServer.prototype).Delete = async () => true;
                                    try {
                                        const ok = await SpaceAgentSourceReceiptEntityServer.prototype.Delete.call(ent);
                                        if (ok) {
                                            opts.onChildDelete?.(params.EntityName, ent);
                                        }
                                        return ok;
                                    } finally {
                                        Object.getPrototypeOf(SpaceAgentSourceReceiptEntityServer.prototype).Delete = origSuperDelete;
                                    }
                                },
                                writable: true,
                            },
                        });
                        return ent;
                    });
                    return { Success: true, Results: results };
                }
                return { Success: true, Results: opts.itemsRunViewResult ?? [] };
            },
            async RunViews(views: Array<{ EntityName: string; ExtraFilter?: string }>) {
                if (opts.runViewFails) {
                    return views.map(() => ({ Success: false, ErrorMessage: 'Database connection failed', Results: [] }));
                }
                return views.map((v) => {
                    if (v.EntityName === 'MJ: Artifact Versions') {
                        return { Success: true, Results: [] };
                    }
                    return { Success: true, Results: opts.itemsRunViewResult ?? [] };
                });
            },
            async GetEntityObject(entityName: string) {
                if (entityName === 'MJ: Files') {
                    opts.onFileCleanup?.();
                }
                const entity = {
                    TransactionGroup: undefined as TransactionGroupBase | undefined,
                    async Load() { return true; },
                    async Delete() {
                        opts.onChildDelete?.(entityName, stubObject<BaseEntity>(entity));
                        return true;
                    },
                };
                return stubObject<BaseEntity>(entity);
            },
        };
        return stubObject<IMetadataProvider>(mock);
    }

    function createMockItem(provider: IMetadataProvider, recordId: string = `ID|${FILE_ID}`): SpaceItemEntityServer {
        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ID: { value: 'item-1', writable: true },
            SpaceID: { value: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2', writable: true },
            IsSaved: { value: true, writable: true },
            TransactionGroup: { value: undefined, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: recordId, writable: true },
            ArtifactVersionID: { value: null, writable: true },
            ProviderToUse: { value: provider, writable: true },
            ContextCurrentUser: { value: user, writable: true },
            CheckPermissions: { value: () => true, writable: true },
            _resultHistory: { value: [], writable: true },
        });
        return item;
    }

    it('Delete() returns false when caller lacks delete permission without touching references or file', async () => {
        let queryRun = false;
        let tgCreated = false;
        const providerMock = {
            async CreateTransactionGroup() {
                tgCreated = true;
                const mockTg: Partial<TransactionGroupBase> = {
                    AddTransaction() {},
                    async Submit() { return true; },
                };
                return mockTg as TransactionGroupBase;
            },
            async RunView() {
                queryRun = true;
                return { Success: true, Results: [] };
            },
        };
        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ID: { value: 'item-1', writable: true },
            SpaceID: { value: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2', writable: true },
            IsSaved: { value: true, writable: true },
            ProviderToUse: { value: stubObject<IMetadataProvider>(providerMock), writable: true },
            ContextCurrentUser: { value: user, writable: true },
            CheckPermissions: {
                value: (_type: EntityPermissionType, throwError: boolean) => {
                    if (throwError) {
                        throw new Error('User does NOT have permission to Delete Space Item records.');
                    }
                    return false;
                },
                writable: true,
            },
            _resultHistory: { value: [], writable: true },
        });

        const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
        assert.equal(ok, false, 'Delete must return false when caller lacks delete permission');
        assert.equal(queryRun, false, 'No queries should run when delete permission is refused');
        assert.equal(tgCreated, false, 'No transaction should be created when delete permission is refused');
        assert.ok(item.LatestResult, 'LatestResult must be recorded on refusal');
        assert.equal(item.LatestResult.Success, false);
        assert.equal(item.LatestResult.Type, 'delete');
        assert.match(item.LatestResult.CompleteMessage, /permission/i);
    });

    it('Delete() skips file cleanup when other items still point to the file', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [{ ID: 'other-item-id' }],
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider);

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true);
            assert.equal(cleanupCalled, false, 'Cleanup should not be called when another item points to the file');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() calls file cleanup when no other item points to the file', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [],
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider);

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true);
            assert.equal(cleanupCalled, true, 'Cleanup should be called when no other items point to the file');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() preserves file and skips cleanup when count query fails', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            runViewFails: true,
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider);

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true);
            assert.equal(cleanupCalled, false, 'File cleanup must NOT run when count query fails');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() skips cleanup when file record id is unparseable', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [],
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider, "invalid'quote--id");

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true);
            assert.equal(cleanupCalled, false, 'File cleanup must NOT run when RecordID is not a valid UUID');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() returns false and skips file cleanup when transaction commit fails', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            submitFails: true,
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider);

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, false, 'Delete must return false when transaction commit fails');
            assert.equal(cleanupCalled, false, 'File cleanup must NOT run when transaction commit fails');
            assert.equal(item.TransactionGroup, undefined, 'TransactionGroup must be cleared on failed submit');
            assert.ok(item.LatestResult, 'LatestResult must be recorded on commit failure');
            assert.equal(item.LatestResult.Success, false);
            assert.equal(item.LatestResult.Type, 'delete');
            assert.match(item.LatestResult.CompleteMessage, /transaction failed/i);
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() queues child uses and share notices into the same transaction group with IgnoreMaxRows: true', async () => {
        const queuedEntities: Array<{ name: string; tg: TransactionGroupBase | undefined }> = [];
        const runViewCalls: Array<{ EntityName: string; ResultType?: string; IgnoreMaxRows?: boolean }> = [];
        let createdTg: TransactionGroupBase | undefined;
        const provider = createDeleteMockProvider({
            usesResult: [{ ID: 'use-1' }],
            noticesResult: [{ ID: 'notice-1' }],
            onChildDelete: (name, ent) => {
                queuedEntities.push({ name, tg: ent.TransactionGroup });
            },
            onRunView: (params) => {
                runViewCalls.push(params);
            },
        });
        const originalCreateTg = provider.CreateTransactionGroup;
        provider.CreateTransactionGroup = async () => {
            const tg = await originalCreateTg();
            createdTg = tg;
            return tg;
        };

        const item = createMockItem(provider);
        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            queuedEntities.push({ name: 'item', tg: this.TransactionGroup });
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true);
            assert.equal(queuedEntities.length, 3, 'Use, notice, and item must all be queued');
            assert.ok(createdTg, 'Transaction group should be created');
            assert.equal(queuedEntities[0].name, 'MJ_BizApps_Collaboration: Item Uses');
            assert.equal(queuedEntities[0].tg, createdTg);
            assert.equal(queuedEntities[1].name, 'MJ_BizApps_Collaboration: Share Notices');
            assert.equal(queuedEntities[1].tg, createdTg);
            assert.equal(queuedEntities[2].name, 'item');
            assert.equal(queuedEntities[2].tg, createdTg);

            const usesCall = runViewCalls.find((c) => c.EntityName === 'MJ_BizApps_Collaboration: Item Uses');
            assert.ok(usesCall, 'Item Uses RunView call must occur');
            assert.equal(usesCall.IgnoreMaxRows, true, 'Item Uses query must set IgnoreMaxRows: true');
            assert.equal(usesCall.ResultType, 'entity_object', 'Item Uses query must set ResultType: entity_object');

            const noticesCall = runViewCalls.find((c) => c.EntityName === 'MJ_BizApps_Collaboration: Share Notices');
            assert.ok(noticesCall, 'Share Notices RunView call must occur');
            assert.equal(noticesCall.IgnoreMaxRows, true, 'Share Notices query must set IgnoreMaxRows: true');
            assert.equal(noticesCall.ResultType, 'entity_object', 'Share Notices query must set ResultType: entity_object');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() clears transaction group on failure so a retry starts fresh with a new transaction group', async () => {
        let shouldFail = true;
        let createdGroupsCount = 0;
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [],
        });
        provider.CreateTransactionGroup = async () => {
            createdGroupsCount++;
            return stubObject<TransactionGroupBase>({
                AddTransaction() {},
                async Submit() { return !shouldFail; },
            });
        };

        const item = createMockItem(provider);
        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            // First call fails
            const firstOk = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(firstOk, false, 'First attempt fails');
            assert.equal(item.TransactionGroup, undefined, 'Item transaction group cleared after failure');
            assert.equal(createdGroupsCount, 1);

            // Second call succeeds
            shouldFail = false;
            const secondOk = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(secondOk, true, 'Retry attempt succeeds');
            assert.equal(createdGroupsCount, 2, 'Retry created a fresh transaction group');
            assert.equal(item.TransactionGroup, undefined, 'Item transaction group cleared after success');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() inside caller transaction group defers cleanup to TransactionNotifications$', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [],
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider);

        type NotificationCallback = (n: { success: boolean }) => void;
        const subscribers: NotificationCallback[] = [];
        const callerTg = stubObject<TransactionGroupBase>({
            AddTransaction() {},
            async Submit() { return true; },
            TransactionNotifications$: {
                subscribe(cb: NotificationCallback) {
                    subscribers.push(cb);
                    return { unsubscribe() {} };
                },
            },
        });

        item.TransactionGroup = callerTg;

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true, 'Delete queues in caller group and returns true');
            assert.equal(cleanupCalled, false, 'File cleanup must NOT run before caller group commits');
            assert.equal(subscribers.length, 1, 'Subscribed to TransactionNotifications$');

            // Emit success
            await subscribers[0]({ success: true });
            assert.equal(cleanupCalled, true, 'File cleanup runs after TransactionNotifications$ reports success');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() inside caller transaction group skips file cleanup when caller group fails', async () => {
        let cleanupCalled = false;
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [],
            onFileCleanup: () => { cleanupCalled = true; },
        });
        const item = createMockItem(provider);

        type NotificationCallback = (n: { success: boolean }) => void;
        const subscribers: NotificationCallback[] = [];
        const callerTg = stubObject<TransactionGroupBase>({
            AddTransaction() {},
            async Submit() { return false; },
            TransactionNotifications$: {
                subscribe(cb: NotificationCallback) {
                    subscribers.push(cb);
                    return { unsubscribe() {} };
                },
            },
        });

        item.TransactionGroup = callerTg;

        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };

        try {
            const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(ok, true, 'Delete queues in caller group and returns true');
            assert.equal(subscribers.length, 1, 'Subscribed to TransactionNotifications$');

            // Emit failure
            await subscribers[0]({ success: false });
            assert.equal(cleanupCalled, false, 'File cleanup must NOT run when caller group fails');
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Delete() calls ContentUploadIngestor.Remove and clears tombstone ContentItem.FileID when last SpaceItem is deleted', async () => {
        const { ContentPipelineStartup, ContentUploadIngestor } = await import('@memberjunction/content-pipeline');
        const { SPACE_FILES_CONTENT_SOURCE_ID } = await import('../dist/SpaceItemEntityServer.js');

        const origStartup = ContentPipelineStartup.Instance.HandleStartup;
        const origRemove = ContentUploadIngestor.Remove;
        const removeCalls: Array<Parameters<typeof ContentUploadIngestor.Remove>[0]> = [];
        let clearedTombstoneFileId: string | null | undefined = 'initial';

        ContentPipelineStartup.Instance.HandleStartup = async () => {};
        ContentUploadIngestor.Remove = async (params) => {
            removeCalls.push(params);
            return { DeletedItemCount: 1, ProcessRunIDs: ['RUN-DEL-1'], ContentItemIDs: ['CI-TOMBSTONE-1'], DependentsMarked: 0 };
        };

        try {
            const provider = createDeleteMockProvider({ itemsRunViewResult: [] });
            const origEntityByName = provider.EntityByName.bind(provider);
            provider.EntityByName = ((name: string) => {
                if (name === 'MJ: Content Items') return { ID: 'CONTENT-ITEMS-ID', Name: 'MJ: Content Items' } as never;
                return origEntityByName(name);
            }) as IMetadataProvider['EntityByName'];

            type MockRunViewFn = (params: { EntityName: string; ExtraFilter?: string }) => Promise<object>;
            const origRunView = (Reflect.get(provider, 'RunView') as MockRunViewFn).bind(provider);
            Reflect.set(provider, 'RunView', async (params: { EntityName: string; ExtraFilter?: string }) => {
                if (params.EntityName === 'MJ: Content Items') {
                    return { Success: true, Results: [{ ID: 'CI-TOMBSTONE-1' }] };
                }
                return origRunView(params);
            });

            const origGetEntityObject = provider.GetEntityObject.bind(provider);
            provider.GetEntityObject = (async (entityName: string, contextUser?: UserInfo) => {
                if (entityName === 'MJ: Content Items') {
                    const ciEntity = {
                        FileID: FILE_ID as string | null,
                        async InnerLoad() { return true; },
                        async Save() {
                            clearedTombstoneFileId = this.FileID;
                            return true;
                        },
                    };
                    return stubObject<BaseEntity>(ciEntity);
                }
                return origGetEntityObject(entityName, contextUser);
            }) as IMetadataProvider['GetEntityObject'];

            const item = createMockItem(provider);
            const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
                return true;
            };
            try {
                const ok = await SpaceItemEntityServer.prototype.Delete.call(item);
                assert.equal(ok, true);
                assert.equal(removeCalls.length, 1);
                assert.equal(removeCalls[0].FileID?.toLowerCase(), FILE_ID.toLowerCase());
                assert.equal(removeCalls[0].ContentSourceID, SPACE_FILES_CONTENT_SOURCE_ID);
                assert.equal(removeCalls[0].RunNow, true);
                assert.equal(clearedTombstoneFileId, null, 'Tombstone ContentItem.FileID cleared before MJ: Files row delete');
            } finally {
                Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
            }
        } finally {
            ContentPipelineStartup.Instance.HandleStartup = origStartup;
            ContentUploadIngestor.Remove = origRemove;
        }
    });

    it('Delete() detaches again and retries the file row when an ingest attaches a Content Item after the first detach', async () => {
        const { ContentPipelineStartup, ContentUploadIngestor } = await import('@memberjunction/content-pipeline');
        const origStartup = ContentPipelineStartup.Instance.HandleStartup;
        const origRemove = ContentUploadIngestor.Remove;
        ContentPipelineStartup.Instance.HandleStartup = async () => {};
        ContentUploadIngestor.Remove = async () => ({ DeletedItemCount: 0, ProcessRunIDs: [], ContentItemIDs: [], DependentsMarked: 0 });

        // The upload's ingest lands its Content Item between the first detach and the first row delete
        let lateItemAttached = false;
        const detached: string[] = [];
        let rowDeletes = 0;
        try {
            const provider = createDeleteMockProvider({ itemsRunViewResult: [] });
            const origEntityByName = provider.EntityByName.bind(provider);
            provider.EntityByName = ((name: string) => {
                if (name === 'MJ: Content Items') return { ID: 'CONTENT-ITEMS-ID', Name: 'MJ: Content Items' } as never;
                return origEntityByName(name);
            }) as IMetadataProvider['EntityByName'];
            type MockRunViewFn = (params: { EntityName: string }) => Promise<object>;
            const origRunView = (Reflect.get(provider, 'RunView') as MockRunViewFn).bind(provider);
            Reflect.set(provider, 'RunView', async (params: { EntityName: string }) => {
                if (params.EntityName === 'MJ: Content Items') {
                    return { Success: true, Results: lateItemAttached ? [{ ID: 'CI-LATE' }] : [] };
                }
                return origRunView(params);
            });
            const origGetEntityObject = provider.GetEntityObject.bind(provider);
            provider.GetEntityObject = (async (entityName: string, contextUser?: UserInfo) => {
                if (entityName === 'MJ: Content Items') {
                    return stubObject<BaseEntity>({
                        FileID: FILE_ID as string | null,
                        async InnerLoad() { return true; },
                        async Save() { detached.push('CI-LATE'); lateItemAttached = false; return true; },
                    });
                }
                if (entityName === 'MJ: Files') {
                    return stubObject<BaseEntity>({
                        IsSaved: true,
                        ProviderKey: null,
                        async Load() { return true; },
                        async Delete() {
                            rowDeletes++;
                            if (rowDeletes === 1) {
                                lateItemAttached = true;
                                return false;
                            }
                            return !lateItemAttached;
                        },
                    });
                }
                return origGetEntityObject(entityName, contextUser);
            }) as IMetadataProvider['GetEntityObject'];

            const item = createMockItem(provider);
            const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
                return true;
            };
            try {
                assert.equal(await SpaceItemEntityServer.prototype.Delete.call(item), true);
                assert.equal(rowDeletes, 2, 'the file row is tried again after the first delete fails');
                assert.deepEqual(detached, ['CI-LATE'], 'the late Content Item is detached before the retry');
            } finally {
                Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
            }
        } finally {
            ContentPipelineStartup.Instance.HandleStartup = origStartup;
            ContentUploadIngestor.Remove = origRemove;
        }
    });

    it('Delete() cleans up referencing Space Agent Source Receipts in the same TransactionGroup even inside RunInClientCrudBoundary', async () => {
        const deletedReceipts: string[] = [];
        const provider = createDeleteMockProvider({
            itemsRunViewResult: [{ ID: 'other-item-id' }],
            receiptsResult: [{ ID: 'receipt-1' }, { ID: 'receipt-2' }],
            onChildDelete: (entityName, entity) => {
                if (entityName === COLLABORATION_SOURCE_RECEIPT_ENTITY && entity instanceof SpaceAgentSourceReceiptEntityServer) {
                    assert.ok(entity.TransactionGroup, 'Receipt delete must share the SpaceItem TransactionGroup');
                    deletedReceipts.push(entity.ID);
                }
            },
        });

        const item = createMockItem(provider);
        const originalDelete = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = async function () {
            return true;
        };
        try {
            const ok = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() =>
                SpaceItemEntityServer.prototype.Delete.call(item),
            );
            assert.equal(ok, true, 'SpaceItem delete must succeed when receipts exist');
            assert.deepEqual(deletedReceipts, ['receipt-1', 'receipt-2']);
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Delete = originalDelete;
        }
    });

    it('Save() invalidates Shared Space Agent Source Receipts when Band demotes Shared -> Team (CR-1)', async () => {
        const itemId = 'aaaaaaaa-0000-4000-8000-000000000011';
        const receiptFilters: string[] = [];
        const deletedReceipts: string[] = [];
        const provider = createDeleteMockProvider({
            receiptsResult: [{ ID: 'stale-shared-receipt' }],
            onRunView: (params) => {
                if (params.EntityName === COLLABORATION_SOURCE_RECEIPT_ENTITY && params.ExtraFilter) {
                    receiptFilters.push(params.ExtraFilter);
                    assert.equal(params.IgnoreMaxRows, true);
                }
            },
            onChildDelete: (entityName, entity) => {
                if (entityName === COLLABORATION_SOURCE_RECEIPT_ENTITY && entity instanceof SpaceAgentSourceReceiptEntityServer) {
                    deletedReceipts.push(entity.ID);
                }
            },
        });

        const item = createMockItem(provider);
        Object.defineProperties(item, {
            ID: { value: itemId, writable: true },
            Band: { value: 'Team', writable: true },
            EntityID: { value: OTHER_ENTITY_ID, writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: false, Value: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2', OldValue: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2' },
                    { Name: 'Band', Dirty: true, Value: 'Team', OldValue: 'Shared' },
                    { Name: 'EntityID', Dirty: false, Value: OTHER_ENTITY_ID, OldValue: OTHER_ENTITY_ID },
                    { Name: 'RecordID', Dirty: false, Value: `ID|${FILE_ID}`, OldValue: `ID|${FILE_ID}` },
                ],
                writable: true,
            },
        });

        const originalSave = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Save;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Save = async () => true;
        try {
            const ok = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() =>
                SpaceItemEntityServer.prototype.Save.call(item),
            );
            assert.equal(ok, true);
            assert.deepEqual(deletedReceipts, ['stale-shared-receipt']);
            assert.equal(receiptFilters.length, 1);
            assert.ok(receiptFilters[0].includes(`SpaceItemID = '${itemId}'`));
            assert.ok(receiptFilters[0].includes("Band = 'Shared'"));
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Save = originalSave;
        }
    });

    it('Save() invalidates all Space Agent Source Receipts when SpaceItem moves to another space (CR-1)', async () => {
        const itemId = 'aaaaaaaa-0000-4000-8000-000000000012';
        const oldSpaceId = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2';
        const newSpaceId = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE3';
        const receiptFilters: string[] = [];
        const deletedReceipts: string[] = [];
        const provider = createDeleteMockProvider({
            receiptsResult: [{ ID: 'moved-receipt-shared' }, { ID: 'moved-receipt-team' }],
            onRunView: (params) => {
                if (params.EntityName === COLLABORATION_SOURCE_RECEIPT_ENTITY && params.ExtraFilter) {
                    receiptFilters.push(params.ExtraFilter);
                    assert.equal(params.IgnoreMaxRows, true);
                }
            },
            onChildDelete: (entityName, entity) => {
                if (entityName === COLLABORATION_SOURCE_RECEIPT_ENTITY && entity instanceof SpaceAgentSourceReceiptEntityServer) {
                    deletedReceipts.push(entity.ID);
                }
            },
        });

        const item = createMockItem(provider);
        Object.defineProperties(item, {
            ID: { value: itemId, writable: true },
            SpaceID: { value: newSpaceId, writable: true },
            Band: { value: 'Shared', writable: true },
            EntityID: { value: OTHER_ENTITY_ID, writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: true, Value: newSpaceId, OldValue: oldSpaceId },
                    { Name: 'Band', Dirty: false, Value: 'Shared', OldValue: 'Shared' },
                    { Name: 'EntityID', Dirty: false, Value: OTHER_ENTITY_ID, OldValue: OTHER_ENTITY_ID },
                    { Name: 'RecordID', Dirty: false, Value: `ID|${FILE_ID}`, OldValue: `ID|${FILE_ID}` },
                ],
                writable: true,
            },
        });

        const originalSave = Object.getPrototypeOf(SpaceItemEntityServer.prototype).Save;
        Object.getPrototypeOf(SpaceItemEntityServer.prototype).Save = async () => true;
        try {
            const ok = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() =>
                SpaceItemEntityServer.prototype.Save.call(item),
            );
            assert.equal(ok, true);
            assert.deepEqual(deletedReceipts, ['moved-receipt-shared', 'moved-receipt-team']);
            assert.equal(receiptFilters.length, 1);
            assert.equal(receiptFilters[0], `SpaceItemID = '${itemId}'`);
        } finally {
            Object.getPrototypeOf(SpaceItemEntityServer.prototype).Save = originalSave;
        }
    });

    it('ValidateAsync permits Collaboration.UpdateSpaceDoc for Space Contributor under Artifact RLS while still enforcing authorizeItemWrite (B-P0-1)', async () => {
        const CONTRIBUTOR_ID = '11111111-1111-4111-8111-111111111111';
        const ARTIFACT_ID = '99999999-1111-4111-8111-111111111111';
        const ARTIFACT_ENTITY_ID = '77777777-1111-4111-8111-111111111111';
        const ROLE_SHARED_CONTRIB = '44444444-4444-4444-8444-444444444445';
        const baseProvider = mockProvider();

        const docProvider: Partial<IMetadataProvider & IRunViewProvider> = {
            Entities: [
                stubObject<EntityInfo>({ ID: ARTIFACT_ENTITY_ID, Name: 'MJ: Artifacts' }),
            ],
            EntityByName(name: string) {
                if (name === 'MJ: Artifacts') return stubObject<EntityInfo>({ ID: ARTIFACT_ENTITY_ID, Name: 'MJ: Artifacts' });
                return baseProvider.EntityByName(name);
            },
            EntityByID(id: string) {
                if (id.toLowerCase() === ARTIFACT_ENTITY_ID.toLowerCase()) {
                    return stubObject<EntityInfo>({ ID: ARTIFACT_ENTITY_ID, Name: 'MJ: Artifacts' });
                }
                return baseProvider.EntityByID(id);
            },
            async GetEntityObject<T extends BaseEntity>(entityName: string): Promise<T> {
                if (entityName === 'MJ: Artifacts') {
                    // Simulate Artifact UserID RLS returning false for another author's artifact
                    return stubObject<T>({
                        InnerLoad: async () => false,
                    });
                }
                return baseProvider.GetEntityObject(entityName) as Promise<T>;
            },
            async RunView<T>(params: Parameters<IRunViewProvider['RunView']>[0], userArg?: UserInfo) {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                    return {
                        Success: true,
                        Results: [{ ID: ROLE_SHARED_CONTRIB, Level: 10, MaxGrantableLevel: 10, CanInvite: false, CanPromoteBand: false, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true }] as unknown as T[],
                        RowCount: 1,
                        TotalRowCount: 1,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                    };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                    return {
                        Success: true,
                        Results: [{ ID: 'mem-c1', SpaceID: SPACE_ID, UserID: CONTRIBUTOR_ID, Status: 'Active', Band: 'Shared', SpaceRoleTypeID: ROLE_SHARED_CONTRIB }] as unknown as T[],
                        RowCount: 1,
                        TotalRowCount: 1,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                    };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                    return { Success: true, Results: [] as T[], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
                }
                return (baseProvider as unknown as IRunViewProvider).RunView<T>(params, userArg);
            },
            async RunViews<T>(paramsList: Parameters<IRunViewProvider['RunViews']>[0], userArg?: UserInfo) {
                return Promise.all(paramsList.map((p) => docProvider.RunView!(p, userArg)));
            },
        };

        const makeDocSpaceItem = (band: 'Shared' | 'Team') => {
            const item = createMockItem(stubObject<IMetadataProvider>(docProvider));
            Object.defineProperties(item, {
                IsSaved: { value: true, writable: true },
                ContextCurrentUser: { value: { ID: CONTRIBUTOR_ID, Name: 'Contributor' }, writable: true },
                ID: { value: '88888888-2222-4222-8222-222222222222', writable: true },
                SpaceID: { value: SPACE_ID, writable: true },
                Band: { value: band, writable: true },
                EntityID: { value: ARTIFACT_ENTITY_ID, writable: true },
                RecordID: { value: `ID|${ARTIFACT_ID}`, writable: true },
                PromotedAt: { value: null, writable: true },
                PromotedByUserID: { value: null, writable: true },
                Fields: {
                    value: [
                        { Name: 'SpaceID', Dirty: false, Value: SPACE_ID, OldValue: SPACE_ID },
                        { Name: 'Band', Dirty: false, Value: band, OldValue: band },
                        { Name: 'EntityID', Dirty: false, Value: ARTIFACT_ENTITY_ID, OldValue: ARTIFACT_ENTITY_ID },
                        { Name: 'RecordID', Dirty: false, Value: `ID|${ARTIFACT_ID}`, OldValue: `ID|${ARTIFACT_ID}` },
                        { Name: 'ArtifactVersionID', Dirty: true, Value: 'ver-2', OldValue: 'ver-1' },
                    ],
                    writable: true,
                },
            });
            return item;
        };

        // Direct client CRUD without doc op fails closed on Artifact RLS check
        const directRes = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() =>
            SpaceItemEntityServer.prototype.ValidateAsync.call(makeDocSpaceItem('Shared')),
        );
        assert.equal(directRes.Success, false);

        // Collaboration.UpdateSpaceDoc scope passes for Shared contributor updating Shared doc
        const scopedSharedRes = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.UpdateSpaceDoc',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                userId: CONTRIBUTOR_ID,
            },
            () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeDocSpaceItem('Shared')),
        );
        assert.equal(scopedSharedRes.Success, true, scopedSharedRes.Errors.map((e) => e.Message).join('; '));

        // Still fails closed for Team-band write attempted by Shared-only contributor
        const scopedTeamRes = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.UpdateSpaceDoc',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                userId: CONTRIBUTOR_ID,
            },
            () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeDocSpaceItem('Team')),
        );
        assert.equal(scopedTeamRes.Success, false);
    });

    it('resolves genuine UserInfo prototype instance for activeDocOpFrame.userId and passes effectiveActorUser to driver checks (Smaller #12)', async () => {
        const SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000';
        const SCOPED_ACTOR_ID = '11111111-1111-4111-8111-111111111111';
        const UNRESOLVED_ACTOR_ID = '11111111-1111-4111-8111-999999999999';
        const ARTIFACT_ID = '99999999-1111-4111-8111-111111111111';
        const ARTIFACT_ENTITY_ID = '77777777-1111-4111-8111-111111111111';
        const ROLE_SHARED_CONTRIB = '44444444-4444-4444-8444-444444444445';
        const baseProvider = mockProvider();

        const observedActors: UserInfo[] = [];
        class CapturingDriver extends BaseSpaceTypeServerDriver {
            public override ValidateItemChange(ctx: ItemChangeContext) {
                observedActors.push(ctx.actingUser);
                return { ok: true };
            }
        }
        const heldResolve = ServerDriverRegistry.Instance.ResolveSpaceAndType;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = async () =>
            stubObject<Awaited<ReturnType<typeof heldResolve>>>({
                driver: new CapturingDriver(),
                space: {},
                spaceType: {},
                configuration: undefined,
            });

        const docProvider: Partial<IMetadataProvider & IRunViewProvider> = {
            Entities: [stubObject<EntityInfo>({ ID: ARTIFACT_ENTITY_ID, Name: 'MJ: Artifacts' })],
            EntityByName(name: string) {
                if (name === 'MJ: Artifacts') return stubObject<EntityInfo>({ ID: ARTIFACT_ENTITY_ID, Name: 'MJ: Artifacts' });
                return baseProvider.EntityByName(name);
            },
            EntityByID(id: string) {
                if (id.toLowerCase() === ARTIFACT_ENTITY_ID.toLowerCase()) {
                    return stubObject<EntityInfo>({ ID: ARTIFACT_ENTITY_ID, Name: 'MJ: Artifacts' });
                }
                return baseProvider.EntityByID(id);
            },
            async GetEntityObject<T extends BaseEntity>(entityName: string): Promise<T> {
                if (entityName === 'MJ: Artifacts') {
                    return stubObject<T>({ InnerLoad: async () => true });
                }
                return baseProvider.GetEntityObject(entityName) as Promise<T>;
            },
            async RunView<T>(params: Parameters<IRunViewProvider['RunView']>[0], userArg?: UserInfo) {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                    return {
                        Success: true,
                        Results: [{ ID: ROLE_SHARED_CONTRIB, Level: 10, MaxGrantableLevel: 10, CanInvite: false, CanPromoteBand: false, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true }] as unknown as T[],
                        RowCount: 1,
                        TotalRowCount: 1,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                    };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                    return {
                        Success: true,
                        Results: [{ ID: 'mem-c1', SpaceID: SPACE_ID, UserID: SCOPED_ACTOR_ID, Status: 'Active', Band: 'Shared', SpaceRoleTypeID: ROLE_SHARED_CONTRIB }] as unknown as T[],
                        RowCount: 1,
                        TotalRowCount: 1,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                    };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                    return { Success: true, Results: [] as T[], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
                }
                if (params.EntityName === 'MJ: Users' || params.EntityName === 'MJ: User Roles') {
                    return { Success: true, Results: [] as T[], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
                }
                return (baseProvider as unknown as IRunViewProvider).RunView<T>(params, userArg);
            },
            async RunViews<T>(paramsList: Parameters<IRunViewProvider['RunViews']>[0], userArg?: UserInfo) {
                return Promise.all(paramsList.map((p) => docProvider.RunView!(p, userArg)));
            },
        };

        const mdStub = stubObject<IMetadataProvider>(docProvider);
        const genuineActor = new UserInfo(mdStub, {
            ID: SCOPED_ACTOR_ID,
            Name: 'Genuine Actor',
            Email: 'actor@example.com',
            IsActive: true,
            UserRoles: [new UserRoleInfo({ UserID: SCOPED_ACTOR_ID, RoleID: ROLE_SHARED_CONTRIB, Role: 'Space Participant' })],
        });
        const systemUserInstance = new UserInfo(mdStub, {
            ID: SYSTEM_ACTOR_ID,
            Name: 'System',
            Type: 'Owner',
            IsActive: true,
            UserRoles: [],
        });

        const makeItem = () => {
            const item = createMockItem(mdStub);
            Object.defineProperties(item, {
                IsSaved: { value: true, writable: true },
                ContextCurrentUser: { value: systemUserInstance, writable: true },
                ID: { value: '88888888-2222-4222-8222-222222222222', writable: true },
                SpaceID: { value: SPACE_ID, writable: true },
                Band: { value: 'Shared', writable: true },
                EntityID: { value: ARTIFACT_ENTITY_ID, writable: true },
                RecordID: { value: `ID|${ARTIFACT_ID}`, writable: true },
                PromotedAt: { value: null, writable: true },
                PromotedByUserID: { value: null, writable: true },
                Fields: {
                    value: [
                        { Name: 'SpaceID', Dirty: false, Value: SPACE_ID, OldValue: SPACE_ID },
                        { Name: 'Band', Dirty: false, Value: 'Shared', OldValue: 'Shared' },
                        { Name: 'EntityID', Dirty: false, Value: ARTIFACT_ENTITY_ID, OldValue: ARTIFACT_ENTITY_ID },
                        { Name: 'RecordID', Dirty: false, Value: `ID|${ARTIFACT_ID}`, OldValue: `ID|${ARTIFACT_ID}` },
                        { Name: 'ArtifactVersionID', Dirty: true, Value: 'ver-2', OldValue: 'ver-1' },
                    ],
                    writable: true,
                },
            });
            return item;
        };

        const usersDesc = Object.getOwnPropertyDescriptor(UserCache, 'Users');
        let currentUsers: UserInfo[] = [genuineActor];
        Object.defineProperty(UserCache, 'Users', {
            configurable: true,
            get: () => currentUsers,
        });

        try {
            const res = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: 'Collaboration.UpdateSpaceDoc',
                    source: 'ServerEngine',
                    allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                    userId: SCOPED_ACTOR_ID,
                },
                () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeItem()),
            );
            assert.equal(res.Success, true, res.Errors.map((e) => e.Message).join('; '));
            assert.equal(observedActors.length, 1);
            assert.equal(observedActors[0] instanceof UserInfo, true, 'Resolved actor must preserve UserInfo prototype');
            assert.equal(observedActors[0]?.ID, SCOPED_ACTOR_ID);

            // Unresolvable scoped actor fails cleanly instead of spreading System UserInfo
            currentUsers = [];
            const failRes = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: 'Collaboration.UpdateSpaceDoc',
                    source: 'ServerEngine',
                    allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                    userId: UNRESOLVED_ACTOR_ID,
                },
                () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeItem()),
            );
            assert.equal(failRes.Success, false);
            assert.match(failRes.Errors.map((e) => e.Message).join('; '), /scoped actor user could not be resolved/);
        } finally {
            ServerDriverRegistry.Instance.ResolveSpaceAndType = heldResolve;
            if (usersDesc) {
                Object.defineProperty(UserCache, 'Users', usersDesc);
            }
        }
    });
});

describe('SpaceItemEntityServer refuses filing private work-surface records', () => {
    const PRIVATE_REFUSAL = 'Item change refused: private followed work-surface records cannot be filed into a shared space.';
    const signer = { ID: '11111111-1111-4111-8111-111111111111', UserRoles: [{ Role: 'UI' } as Partial<UserRoleInfo> as UserRoleInfo] } as UserInfo;
    const SPACE_ID = '22222222-2222-4222-8222-222222222222';
    const ROLE_ID = '44444444-4444-4444-8444-444444444444';
    const TARGET_ENTITY_ID = '66666666-6666-4666-8666-666666666666';
    const RECORD_ID = '77777777-7777-4777-8777-777777777777';

    // The write gate counts the roster as the system user
    let origGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    before(() => {
        const src = WellKnownUserSource.Instance;
        origGetSystemUser = src.GetSystemUser.bind(src);
        src.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
    });

    /** A space the signer owns, and one target entity the signer can read a record of. */
    function providerFor(targetEntityName: string): IMetadataProvider {
        const target = { ID: TARGET_ENTITY_ID, Name: targetEntityName };
        const rows = (entityName: string): object[] => {
            switch (entityName) {
                case 'MJ_BizApps_Collaboration: Spaces':
                    return [{ ID: SPACE_ID, ParentID: null, SpaceTypeID: null, AgentRetrieval: 'Inherited', AllowParentAssignees: true }];
                case 'MJ_BizApps_Collaboration: Space Role Types':
                    return [{ ID: ROLE_ID, Level: 100, MaxGrantableLevel: 100, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }];
                case 'MJ_BizApps_Collaboration: Space Members':
                    return [{ ID: 'mem-1', SpaceID: SPACE_ID, UserID: signer.ID, Status: 'Active', Band: 'Team', SpaceRoleTypeID: ROLE_ID }];
                default:
                    return [];
            }
        };
        return stubObject<IMetadataProvider>({
            Entities: [target],
            EntityByName: (name: string) => (name === targetEntityName ? target : undefined),
            EntityByID: (id: string) => (id.toLowerCase() === TARGET_ENTITY_ID ? target : undefined),
            RunView: async (params: { EntityName: string }) => ({ Success: true, Results: rows(params.EntityName) }),
            RunViews: async (views: Array<{ EntityName: string }>) => views.map((v) => ({ Success: true, Results: rows(v.EntityName) })),
            // The signer can read the record, so only the private-entity rule can refuse it
            GetEntityObject: async () => stubObject<BaseEntity>({ async Load() { return true; }, async InnerLoad() { return true; } }),
        });
    }

    async function validateNewItem(targetEntityName: string, entityId = TARGET_ENTITY_ID): Promise<{ ok: boolean; messages: string[] }> {
        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ContextCurrentUser: { value: signer, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: '99999999-9999-4999-8999-999999999999', writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            EntityID: { value: entityId, writable: true },
            RecordID: { value: `ID|${RECORD_ID}`, writable: true },
            Band: { value: 'Team', writable: true },
            PromotedAt: { value: null, writable: true },
            PromotedByUserID: { value: null, writable: true },
            ProviderToUse: { value: providerFor(targetEntityName), writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceID', Dirty: true, Value: SPACE_ID },
                    { Name: 'EntityID', Dirty: true, Value: entityId },
                    { Name: 'RecordID', Dirty: true, Value: `ID|${RECORD_ID}` },
                    { Name: 'Band', Dirty: true, Value: 'Team' },
                ],
                writable: true,
            },
        });
        const base = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const originalValidateAsync = base.ValidateAsync;
        base.ValidateAsync = async () => ({ Success: true, Errors: [] });
        try {
            const result = await SpaceItemEntityServer.prototype.ValidateAsync.call(item);
            return { ok: result.Success, messages: result.Errors.map((e: { Message: string }) => e.Message) };
        } finally {
            base.ValidateAsync = originalValidateAsync;
        }
    }

    it('files an ordinary record the signer can read (control: the refusals below come from the private-entity rule)', async () => {
        const result = await validateNewItem('MJ: AI Agents');
        assert.equal(result.ok, true, result.messages.join(' | '));
    });

    for (const entityName of [
        USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME,
        USER_CONNECTED_ACCOUNT_ENTITY_NAME,
        USER_CONNECTED_ACCOUNT_TOKEN_ENTITY_NAME,
        USER_WORK_SURFACE_PREFERENCE_ENTITY_NAME,
        WORK_ACTIVITY_ENTITY_NAME,
    ]) {
        it(`refuses a ${entityName} record even though its owner can read it`, async () => {
            assert.deepEqual((await validateNewItem(entityName)).messages, [PRIVATE_REFUSAL]);
        });
    }

    it('refuses a binding record when the item carries the entity id in upper case', async () => {
        const result = await validateNewItem(USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME, TARGET_ENTITY_ID.toUpperCase());
        assert.deepEqual(result.messages, [PRIVATE_REFUSAL]);
    });
});

describe('SpaceItemEntityServer file-version retention (B3) and SetActiveArtifactVersionForAI switch (Item 3 / B4)', () => {
    const FILES_ENTITY_ID = '33642155-617e-4825-a2cc-f071a60f3739';
    const SPACE_ID = '22222222-2222-4222-8222-222222222222';
    const ROLE_ID = '44444444-4444-4444-8444-444444444444';
    const ITEM_ID = '77777777-7777-4777-8777-777777777701';
    const ARTIFACT_ID = '66666666-6666-4666-8666-666666666601';
    const OTHER_ARTIFACT_ID = '66666666-6666-4666-8666-666666666699';
    const VER_1_ID = '88888888-8888-4888-8888-888888888801';
    const VER_2_ID = '88888888-8888-4888-8888-888888888802';
    const VER_OTHER_ID = '88888888-8888-4888-8888-888888888899';
    const FILE_V1_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    const FILE_V2_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
    const FILE_OTHER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa99';
    const CALLER_ID = '11111111-1111-4111-8111-111111111111';

    let origGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let origResolveSpaceAndType: typeof ServerDriverRegistry.Instance.ResolveSpaceAndType;
    before(() => {
        const src = WellKnownUserSource.Instance;
        origGetSystemUser = src.GetSystemUser.bind(src);
        src.GetSystemUser = async () => stubObject<UserInfo>({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System', Type: 'Owner', UserRoles: [] });
        origResolveSpaceAndType = ServerDriverRegistry.Instance.ResolveSpaceAndType.bind(ServerDriverRegistry.Instance);
        ServerDriverRegistry.Instance.ResolveSpaceAndType = async () =>
            stubObject<Awaited<ReturnType<typeof origResolveSpaceAndType>>>({ driver: new BaseSpaceTypeServerDriver(), space: {}, spaceType: {} });
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = origResolveSpaceAndType;
    });

    function createVersionedFileHarness(opts?: { callerCanReadFileV1?: boolean; itemStillExists?: boolean }) {
        const deletedEntities: Array<{ entity: string; id: string }> = [];
        const versions = [
            { ID: VER_1_ID, ArtifactID: ARTIFACT_ID, FileID: FILE_V1_ID },
            { ID: VER_2_ID, ArtifactID: ARTIFACT_ID, FileID: FILE_V2_ID },
            { ID: VER_OTHER_ID, ArtifactID: OTHER_ARTIFACT_ID, FileID: FILE_OTHER_ID },
        ];
        const liveItems = opts?.itemStillExists === false
            ? []
            : [{ ID: ITEM_ID, EntityID: FILES_ENTITY_ID, RecordID: `ID|${FILE_V2_ID}`, ArtifactVersionID: VER_2_ID }];

        const runOne = (params: { EntityName: string; ExtraFilter?: string }) => {
            const filter = (params.ExtraFilter ?? '').toLowerCase();
            if (params.EntityName === 'MJ_BizApps_Collaboration: Spaces') {
                return { Success: true, Results: [{ ID: SPACE_ID, ParentID: null, SpaceTypeID: null, AgentRetrieval: 'Inherited', AllowParentAssignees: true }] };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Role Types') {
                return { Success: true, Results: [{ ID: ROLE_ID, Level: 50, MaxGrantableLevel: 50, CanInvite: false, CanPromoteBand: false, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true }] };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
                return { Success: true, Results: [{ ID: 'mem-1', SpaceID: SPACE_ID, UserID: CALLER_ID, Status: 'Active', Band: 'Shared', SpaceRoleTypeID: ROLE_ID }] };
            }
            if (params.EntityName === 'MJ: Artifact Versions') {
                const matched = versions.filter((v) => {
                    if (filter.includes('fileid =')) return filter.includes(v.FileID.toLowerCase());
                    if (filter.includes('artifactid in') || filter.includes('artifactid =')) return filter.includes(v.ArtifactID.toLowerCase());
                    if (filter.includes('id in') || filter.includes('id =')) return filter.includes(v.ID.toLowerCase());
                    return true;
                });
                return { Success: true, Results: matched };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                const matched = liveItems.filter((it) => {
                    if (filter.includes(`id <> '${ITEM_ID.toLowerCase()}'`)) return false;
                    if (filter.includes('artifactversionid in')) return filter.includes(it.ArtifactVersionID.toLowerCase());
                    if (filter.includes('recordid =') || filter.includes('recordid in')) return filter.includes(it.RecordID.toLowerCase());
                    return true;
                });
                return { Success: true, Results: matched };
            }
            if (params.EntityName === 'MJ: Users' || params.EntityName === 'MJ: User Roles') {
                return { Success: true, Results: [] };
            }
            return { Success: true, Results: [] };
        };

        const mockTg: Partial<TransactionGroupBase> = {
            AddTransaction() {},
            async Submit() { return true; },
        };

        const provider = stubObject<IMetadataProvider>({
            EntityByName: (name: string) => (name === 'MJ: Files' ? stubObject<EntityInfo>({ ID: FILES_ENTITY_ID, Name: 'MJ: Files' }) : undefined),
            EntityByID: (id: string) => (id.toLowerCase() === FILES_ENTITY_ID.toLowerCase() ? stubObject<EntityInfo>({ ID: FILES_ENTITY_ID, Name: 'MJ: Files' }) : undefined),
            CreateTransactionGroup: async () => mockTg as TransactionGroupBase,
            RunView: async (params: { EntityName: string; ExtraFilter?: string }) => runOne(params),
            RunViews: async (list: Array<{ EntityName: string; ExtraFilter?: string }>) => list.map((p) => runOne(p)),
            GetEntityObject: async (entityName: string, contextUser?: UserInfo) => {
                let loadedId = '';
                const obj = {
                    ID: '',
                    IsSaved: true,
                    ProviderID: '11111111-1111-1111-1111-111111111111',
                    ProviderKey: '',
                    TransactionGroup: undefined as TransactionGroupBase | undefined,
                    async Load(id: string) {
                        loadedId = id;
                        obj.ID = id;
                        if (entityName === 'MJ: Files' && contextUser?.ID === CALLER_ID && id.toLowerCase() === FILE_V1_ID.toLowerCase() && opts?.callerCanReadFileV1 === false) {
                            return false;
                        }
                        return true;
                    },
                    async InnerLoad(key: { GetValueByFieldName?: (f: string) => string; KeyValuePairs?: Array<{ Value: string }> }) {
                        const id = key.GetValueByFieldName ? key.GetValueByFieldName('ID') : (key.KeyValuePairs?.[0]?.Value ?? '');
                        loadedId = id;
                        obj.ID = id;
                        if (entityName === 'MJ: Files' && contextUser?.ID === CALLER_ID && id.toLowerCase() === FILE_V1_ID.toLowerCase() && opts?.callerCanReadFileV1 === false) {
                            return false;
                        }
                        return true;
                    },
                    async Delete() {
                        deletedEntities.push({ entity: entityName, id: loadedId });
                        if (entityName === 'MJ: Artifact Versions') {
                            const idx = versions.findIndex((v) => v.ID.toLowerCase() === loadedId.toLowerCase());
                            if (idx >= 0) versions.splice(idx, 1);
                        }
                        return true;
                    },
                };
                return stubObject<BaseEntity>(obj);
            },
        });

        return { provider, deletedEntities };
    }

    it('preserves prior file version on Save() when updating RecordID from v1 to v2 or switching v2 back to v1 (B3)', async () => {
        const { provider, deletedEntities } = createVersionedFileHarness({ itemStillExists: true });
        const caller = new UserInfo(provider, {
            ID: CALLER_ID,
            Name: 'Contributor',
            Email: 'contrib@example.com',
            IsActive: true,
            UserRoles: [new UserRoleInfo({ UserID: CALLER_ID, RoleID: ROLE_ID, Role: 'Space Participant' })],
        });

        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ID: { value: ITEM_ID, writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            IsSaved: { value: true, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_V2_ID}`, writable: true },
            ArtifactVersionID: { value: VER_2_ID, writable: true },
            Band: { value: 'Shared', writable: true },
            ProviderToUse: { value: provider, writable: true },
            ContextCurrentUser: { value: caller, writable: true },
            Fields: {
                value: [
                    { Name: 'EntityID', Dirty: false, Value: FILES_ENTITY_ID, OldValue: FILES_ENTITY_ID },
                    { Name: 'RecordID', Dirty: true, Value: `ID|${FILE_V2_ID}`, OldValue: `ID|${FILE_V1_ID}` },
                    { Name: 'ArtifactVersionID', Dirty: true, Value: VER_2_ID, OldValue: VER_1_ID },
                ],
                writable: true,
            },
        });

        const baseProto = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const origSave = baseProto.Save;
        baseProto.Save = async () => true;
        try {
            const saved = await SpaceItemEntityServer.prototype.Save.call(item);
            assert.equal(saved, true);
            assert.deepEqual(
                deletedEntities,
                [],
                'Updating a versioned MJ:Files SpaceItem from v1 to v2 must NOT delete v1 file, ArtifactVersion, or Artifact',
            );
        } finally {
            baseProto.Save = origSave;
        }
    });

    it('cleans up ALL file versions (v1 and v2) when the SpaceItem itself is deleted (B3)', async () => {
        const { provider, deletedEntities } = createVersionedFileHarness({ itemStillExists: false });
        const caller = new UserInfo(provider, {
            ID: CALLER_ID,
            Name: 'Contributor',
            Email: 'contrib@example.com',
            IsActive: true,
            UserRoles: [new UserRoleInfo({ UserID: CALLER_ID, RoleID: ROLE_ID, Role: 'Space Participant' })],
        });

        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ID: { value: ITEM_ID, writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            IsSaved: { value: true, writable: true },
            TransactionGroup: { value: undefined, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_V2_ID}`, writable: true },
            ArtifactVersionID: { value: VER_2_ID, writable: true },
            ProviderToUse: { value: provider, writable: true },
            ContextCurrentUser: { value: caller, writable: true },
            CheckPermissions: { value: () => true, writable: true },
            _resultHistory: { value: [], writable: true },
        });

        const baseProto = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const origDelete = baseProto.Delete;
        baseProto.Delete = async () => true;
        try {
            const deleted = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(deleted, true);
            const deletedFileIds = deletedEntities.filter((e) => e.entity === 'MJ: Files').map((e) => e.id.toLowerCase()).sort();
            const deletedVersionIds = deletedEntities.filter((e) => e.entity === 'MJ: Artifact Versions').map((e) => e.id.toLowerCase()).sort();
            const deletedArtifactIds = deletedEntities.filter((e) => e.entity === 'MJ: Artifacts').map((e) => e.id.toLowerCase());
            assert.deepEqual(deletedFileIds, [FILE_V1_ID, FILE_V2_ID].sort(), 'Both v1 and v2 MJ:Files rows must be deleted');
            assert.deepEqual(deletedVersionIds, [VER_1_ID, VER_2_ID].sort(), 'Both v1 and v2 ArtifactVersions must be deleted');
            assert.deepEqual(deletedArtifactIds, [ARTIFACT_ID], 'Parent Artifact must be deleted once unreferenced');
        } finally {
            baseProto.Delete = origDelete;
        }
    });

    it('preserves file versions on SpaceItem.Delete() when an external MJ: Collection Artifacts row still references the artifact', async () => {
        const { provider, deletedEntities } = createVersionedFileHarness({ itemStillExists: false });
        const origEntityByName = provider.EntityByName.bind(provider);
        const origRunViews = (provider as unknown as IRunViewProvider).RunViews.bind(provider);
        provider.EntityByName = ((name: string) => {
            if (name === 'MJ: Collection Artifacts') return stubObject<EntityInfo>({ ID: '33333333-3333-4333-8333-333333333311', Name: name });
            return origEntityByName(name);
        }) as IMetadataProvider['EntityByName'];
        (provider as unknown as IRunViewProvider).RunViews = (async (list: Array<{ EntityName: string; ExtraFilter?: string }>) => {
            const baseResults = await origRunViews(list);
            return list.map((q, idx) =>
                q.EntityName === 'MJ: Collection Artifacts'
                    ? { Success: true, Results: [{ ID: 'coll-art-1' }], RowCount: 1, TotalRowCount: 1, ExecutionTime: 1, ErrorMessage: '' }
                    : baseResults[idx],
            );
        }) as IRunViewProvider['RunViews'];

        const caller = new UserInfo(provider, {
            ID: CALLER_ID,
            Name: 'Contributor',
            Email: 'contrib@example.com',
            IsActive: true,
            UserRoles: [new UserRoleInfo({ UserID: CALLER_ID, RoleID: ROLE_ID, Role: 'Space Participant' })],
        });

        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ID: { value: ITEM_ID, writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            IsSaved: { value: true, writable: true },
            TransactionGroup: { value: undefined, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_V2_ID}`, writable: true },
            ArtifactVersionID: { value: VER_2_ID, writable: true },
            ProviderToUse: { value: provider, writable: true },
            ContextCurrentUser: { value: caller, writable: true },
            CheckPermissions: { value: () => true, writable: true },
            _resultHistory: { value: [], writable: true },
        });

        const baseProto = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const origDelete = baseProto.Delete;
        baseProto.Delete = async () => true;
        try {
            const deleted = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(deleted, true);
            assert.deepEqual(deletedEntities, [], 'Must NOT delete stored files or ArtifactVersions still attached to a Collection');
        } finally {
            baseProto.Delete = origDelete;
        }
    });

    it('allows SetActiveArtifactVersionForAI file version switch even when caller cannot read prior version FileID via RLS (B4) and rejects spoofed or cross-artifact switches (Item 3)', async () => {
        const { provider } = createVersionedFileHarness({ callerCanReadFileV1: false, itemStillExists: true });
        const caller = new UserInfo(provider, {
            ID: CALLER_ID,
            Name: 'Non-Uploader Contributor',
            Email: 'nonuploader@example.com',
            IsActive: true,
            UserRoles: [new UserRoleInfo({ UserID: CALLER_ID, RoleID: ROLE_ID, Role: 'Space Participant' })],
        });

        const usersDesc = Object.getOwnPropertyDescriptor(UserCache, 'Users');
        Object.defineProperty(UserCache, 'Users', { configurable: true, get: () => [caller] });

        const makeSwitchItem = (nextVersionId: string, nextFileId: string) => {
            const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
            Object.defineProperties(item, {
                ID: { value: ITEM_ID, writable: true },
                SpaceID: { value: SPACE_ID, writable: true },
                IsSaved: { value: true, writable: true },
                EntityID: { value: FILES_ENTITY_ID, writable: true },
                RecordID: { value: `ID|${nextFileId}`, writable: true },
                ArtifactVersionID: { value: nextVersionId, writable: true },
                Band: { value: 'Shared', writable: true },
                PromotedAt: { value: null, writable: true },
                PromotedByUserID: { value: null, writable: true },
                ProviderToUse: { value: provider, writable: true },
                ContextCurrentUser: { value: caller, writable: true },
                Fields: {
                    value: [
                        { Name: 'SpaceID', Dirty: false, Value: SPACE_ID, OldValue: SPACE_ID },
                        { Name: 'EntityID', Dirty: false, Value: FILES_ENTITY_ID, OldValue: FILES_ENTITY_ID },
                        { Name: 'RecordID', Dirty: true, Value: `ID|${nextFileId}`, OldValue: `ID|${FILE_V2_ID}` },
                        { Name: 'ArtifactVersionID', Dirty: true, Value: nextVersionId, OldValue: VER_2_ID },
                        { Name: 'Band', Dirty: false, Value: 'Shared', OldValue: 'Shared' },
                    ],
                    writable: true,
                },
            });
            return item;
        };

        const baseProto = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const origValidateAsync = baseProto.ValidateAsync;
        baseProto.ValidateAsync = async () => ({ Success: true, Errors: [] });

        try {
            // 1. Legitimate SetActiveArtifactVersionForAI switch v2 -> v1 passes even though callerCanReadFileV1 is false (B4)
            const validSwitch = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: 'Collaboration.SetActiveArtifactVersionForAI',
                    source: 'ServerEngine',
                    allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                    userId: CALLER_ID,
                },
                () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeSwitchItem(VER_1_ID, FILE_V1_ID)),
            );
            assert.equal(validSwitch.Success, true, validSwitch.Errors.map((e) => e.Message).join('; '));

            // 2. Mismatched FileID (target version is v1, but RecordID points to FILE_OTHER_ID) is refused
            const mismatchedFile = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: 'Collaboration.SetActiveArtifactVersionForAI',
                    source: 'ServerEngine',
                    allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                    userId: CALLER_ID,
                },
                () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeSwitchItem(VER_1_ID, FILE_OTHER_ID)),
            );
            assert.equal(mismatchedFile.Success, false);

            // 3. Cross-artifact version switch (VER_OTHER_ID belongs to OTHER_ARTIFACT_ID) is refused
            const crossArtifact = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: 'Collaboration.SetActiveArtifactVersionForAI',
                    source: 'ServerEngine',
                    allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                    userId: CALLER_ID,
                },
                () => SpaceItemEntityServer.prototype.ValidateAsync.call(makeSwitchItem(VER_OTHER_ID, FILE_OTHER_ID)),
            );
            assert.equal(crossArtifact.Success, false);

            // 4. Direct client CRUD without SetActiveArtifactVersionForAI authority is refused
            const directCrud = await ServerOperationScopeManager.Instance.RunInClientCrudBoundary(() =>
                SpaceItemEntityServer.prototype.ValidateAsync.call(makeSwitchItem(VER_1_ID, FILE_V1_ID)),
            );
            assert.equal(directCrud.Success, false);

            // 5. Same-FileID version switch (recordIdDirty === false, ArtifactVersionID dirty) also passes for non-uploader
            const sameFileItem = makeSwitchItem(VER_1_ID, FILE_V1_ID);
            Object.defineProperty(sameFileItem, 'Fields', {
                value: [
                    { Name: 'SpaceID', Dirty: false, Value: SPACE_ID, OldValue: SPACE_ID },
                    { Name: 'EntityID', Dirty: false, Value: FILES_ENTITY_ID, OldValue: FILES_ENTITY_ID },
                    { Name: 'RecordID', Dirty: false, Value: `ID|${FILE_V1_ID}`, OldValue: `ID|${FILE_V1_ID}` },
                    { Name: 'ArtifactVersionID', Dirty: true, Value: VER_1_ID, OldValue: VER_2_ID },
                    { Name: 'Band', Dirty: false, Value: 'Shared', OldValue: 'Shared' },
                ],
                writable: true,
            });
            const sameFileSwitch = await ServerOperationScopeManager.Instance.RunWithAuthority(
                {
                    operationKey: 'Collaboration.SetActiveArtifactVersionForAI',
                    source: 'ServerEngine',
                    allowedEntities: ['MJ_BizApps_Collaboration: Space Items'],
                    userId: CALLER_ID,
                },
                () => SpaceItemEntityServer.prototype.ValidateAsync.call(sameFileItem),
            );
            assert.equal(sameFileSwitch.Success, true, sameFileSwitch.Errors.map((e) => e.Message).join('; '));
        } finally {
            baseProto.ValidateAsync = origValidateAsync;
            if (usersDesc) Object.defineProperty(UserCache, 'Users', usersDesc);
        }
    });

    it('preserves stored file on Delete() when another SpaceItem holds RecordID with different UUID casing (PostgreSQL case-sensitive TEXT parity)', async () => {
        const OTHER_ITEM_ID = '77777777-7777-4777-8777-777777777702';
        const { provider, deletedEntities } = createVersionedFileHarness({ itemStillExists: false });
        const origRunViews = (provider as unknown as IRunViewProvider).RunViews.bind(provider);
        // Simulate case-sensitive PostgreSQL TEXT comparison where another SpaceItem holds UPPERCASE RecordID
        // while MJ: Artifact Versions returned lowercase FileID / ArtifactID.
        const siblingUpperRecordId = `ID|${FILE_V1_ID.toUpperCase()}`;
        (provider as unknown as IRunViewProvider).RunViews = (async (list: Array<{ EntityName: string; ExtraFilter?: string }>) => {
            const baseResults = await origRunViews(list);
            return list.map((q, idx) => {
                if (q.EntityName === 'MJ_BizApps_Collaboration: Space Items' && q.ExtraFilter && q.ExtraFilter.includes('RecordID')) {
                    const exactMatch = q.ExtraFilter.includes(`'${siblingUpperRecordId}'`);
                    return {
                        Success: true,
                        Results: exactMatch ? [{ ID: OTHER_ITEM_ID }] : [],
                        RowCount: exactMatch ? 1 : 0,
                        TotalRowCount: exactMatch ? 1 : 0,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                    };
                }
                return baseResults[idx];
            });
        }) as IRunViewProvider['RunViews'];

        const caller = new UserInfo(provider, {
            ID: CALLER_ID,
            Name: 'Contributor',
            Email: 'contrib@example.com',
            IsActive: true,
            UserRoles: [new UserRoleInfo({ UserID: CALLER_ID, RoleID: ROLE_ID, Role: 'Space Participant' })],
        });

        const item = Object.create(SpaceItemEntityServer.prototype) as SpaceItemEntityServer;
        Object.defineProperties(item, {
            ID: { value: ITEM_ID, writable: true },
            SpaceID: { value: SPACE_ID, writable: true },
            IsSaved: { value: true, writable: true },
            TransactionGroup: { value: undefined, writable: true },
            EntityID: { value: FILES_ENTITY_ID, writable: true },
            RecordID: { value: `ID|${FILE_V2_ID}`, writable: true },
            ArtifactVersionID: { value: VER_2_ID, writable: true },
            ProviderToUse: { value: provider, writable: true },
            ContextCurrentUser: { value: caller, writable: true },
            CheckPermissions: { value: () => true, writable: true },
            _resultHistory: { value: [], writable: true },
        });

        const baseProto = Object.getPrototypeOf(SpaceItemEntityServer.prototype);
        const origDelete = baseProto.Delete;
        baseProto.Delete = async () => true;
        try {
            const deleted = await SpaceItemEntityServer.prototype.Delete.call(item);
            assert.equal(deleted, true);
            const deletedFileIds = deletedEntities.filter((e) => e.entity === 'MJ: Files').map((e) => e.id.toLowerCase());
            assert.equal(deletedFileIds.includes(FILE_V1_ID.toLowerCase()), false, 'Must NOT delete v1 file still referenced by another SpaceItem with uppercase RecordID');
            assert.equal(deletedFileIds.includes(FILE_V2_ID.toLowerCase()), true, 'Unreferenced v2 file is still cleaned up');
        } finally {
            baseProto.Delete = origDelete;
        }
    });
});


