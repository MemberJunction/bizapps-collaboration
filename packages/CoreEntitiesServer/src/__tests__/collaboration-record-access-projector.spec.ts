import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { EntityInfo, UserInfo } from '@memberjunction/core';
import { MJGlobal, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import {
    COLLABORATION_CORE_ARTIFACTS_ENTITY,
    COLLABORATION_CORE_ARTIFACTS_ENTITY_ID,
    COLLABORATION_CORE_CONVERSATIONS_ENTITY,
    COLLABORATION_CORE_CONVERSATIONS_ENTITY_ID,
    COLLABORATION_CORE_FILES_ENTITY,
    COLLABORATION_SPACE_CHATS_ENTITY_ID,
    COLLABORATION_SPACE_GRANTS_ENTITY,
    COLLABORATION_SPACE_ITEMS_ENTITY,
    COLLABORATION_SPACE_ITEMS_ENTITY_ID,
    COLLABORATION_SPACE_MEMBERS_ENTITY_ID,
    COLLABORATION_SPACE_NOTES_ENTITY_ID,
    COLLABORATION_SPACE_TYPE_STATUS_ENTITY,
    COLLABORATION_SPACES_ENTITY_ID,
    SHARED_ANONYMOUS_USER_ID_LITERAL,
    CanonicalizeCollaborationRecordKey,
    CanonicalizeCollaborationSourceKey,
    CollaborationRecordAccessProjector,
    ComputeSpaceChatProjectedGrants,
    ComputeSpaceItemProjectedGrants,
    ComputeSpaceNoteProjectedGrants,
    ComputeSpaceProjectedGrants,
    LoadCollaborationRecordAccessProjector,
    ResolveEffectiveSpaceStatus,
    type IRecordAccessProjector,
    type CollaborationRecordAccessSqlExecutor,
    type CollaborationSqlParam,
    type EffectiveSpaceStatusSnapshot,
    type RecordAccessPrincipalType,
    type RecordAccessSourceKind,
    type SpaceChatProjectionInput,
    type SpaceItemProjectionInput,
    type SpaceNoteProjectionInput,
    type SpaceProjectionInput,
    type SpaceTypeStatusProjectionInput,
} from '../../dist/collaboration-record-access-projector.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, '../../../..');

const CORE_FILES_ENTITY_ID = '29248F34-2837-EF11-86D4-6045BDEE16E6';
const UNRELATED_CORE_ENTITY_ID = 'AA000000-0000-4000-8000-000000000099';
const SPACE_TYPE_ID = '10000000-0000-4000-8000-000000000001';
const STATUS_ACTIVE_ID = '10000000-0000-4000-8000-000000000010';
const STATUS_ARCHIVED_ID = '10000000-0000-4000-8000-000000000011';
const STATUS_HIDDEN_ID = '10000000-0000-4000-8000-000000000012';
const SPACE_A_ID = '20000000-0000-4000-8000-000000000001';
const SPACE_B_ID = '20000000-0000-4000-8000-000000000002';
const OWNER_USER_ID = '30000000-0000-4000-8000-000000000001';
const AUTHOR_USER_ID = '30000000-0000-4000-8000-000000000002';
const ASSISTANT_USER_ID = '30000000-0000-4000-8000-000000000003';
const ITEM_TEAM_ID = '40000000-0000-4000-8000-000000000001';
const ITEM_SHARED_ID = '40000000-0000-4000-8000-000000000002';
const FILE_TEAM_ID = '50000000-0000-4000-8000-000000000001';
const FILE_SHARED_ID = '50000000-0000-4000-8000-000000000002';
const ARTIFACT_VERSION_ID = '51000000-0000-4000-8000-000000000001';
const ARTIFACT_ID = '52000000-0000-4000-8000-000000000001';
const CHAT_GENERAL_ID = '60000000-0000-4000-8000-000000000001';
const CHAT_PRIVATE_ID = '60000000-0000-4000-8000-000000000002';
const CHAT_ASSISTANT_ID = '60000000-0000-4000-8000-000000000003';
const CONV_GENERAL_ID = '61000000-0000-4000-8000-000000000001';
const CONV_PRIVATE_ID = '61000000-0000-4000-8000-000000000002';
const CONV_ASSISTANT_ID = '61000000-0000-4000-8000-000000000003';
const NOTE_SPACE_ID = '70000000-0000-4000-8000-000000000001';
const NOTE_PRIVATE_ID = '70000000-0000-4000-8000-000000000002';

interface StoredGrantRow {
    ID: string;
    EntityID: string;
    RecordUUID: string | null;
    RecordKey: string;
    PrincipalType: RecordAccessPrincipalType;
    PrincipalID: string | null;
    CanRead: boolean;
    CanUpdate: boolean;
    CanDelete: boolean;
    CanShare: boolean;
    MaxVisibilityTier: number;
    InheritUpHierarchy: boolean;
    PropagatesToLinked: boolean;
    SourceKind: RecordAccessSourceKind;
    SourceEntityID: string | null;
    SourceRecordKey: string | null;
    ExpiresAt: Date | null;
}

interface StoredMembershipRow {
    ID: string;
    SourceEntityID: string;
}

interface StoredClosureRow {
    ID: string;
    EntityID: string;
}

function makeUser(id: string): UserInfo {
    return { ID: id, Name: 'Test User', Email: 'test@example.com', Type: 'Owner', IsActive: true } as UserInfo;
}

function makeEntityInfo(id: string, name: string): EntityInfo {
    return { ID: id, Name: name } as EntityInfo;
}

class InMemoryRecordAccessExecutor implements CollaborationRecordAccessSqlExecutor {
    public readonly PlatformKey: 'sqlserver' | 'postgresql';
    public readonly Entities: EntityInfo[];
    public Statuses: SpaceTypeStatusProjectionInput[] = [];
    public Spaces: SpaceProjectionInput[] = [];
    public Items: SpaceItemProjectionInput[] = [];
    public Chats: SpaceChatProjectionInput[] = [];
    public Notes: SpaceNoteProjectionInput[] = [];
    public Grants: StoredGrantRow[] = [];
    public Memberships: StoredMembershipRow[] = [];
    public Closures: StoredClosureRow[] = [];
    public TxDepth = 0;
    public CommitCount = 0;
    public RollbackCount = 0;
    private _nextId = 1;

    constructor(platform: 'sqlserver' | 'postgresql') {
        this.PlatformKey = platform;
        this.Entities = [
            makeEntityInfo(COLLABORATION_SPACES_ENTITY_ID, 'MJ_BizApps_Collaboration: Spaces'),
            makeEntityInfo(COLLABORATION_SPACE_ITEMS_ENTITY_ID, 'MJ_BizApps_Collaboration: Space Items'),
            makeEntityInfo(COLLABORATION_SPACE_CHATS_ENTITY_ID, 'MJ_BizApps_Collaboration: Space Chats'),
            makeEntityInfo(COLLABORATION_SPACE_NOTES_ENTITY_ID, 'MJ_BizApps_Collaboration: Space Notes'),
            makeEntityInfo(CORE_FILES_ENTITY_ID, 'MJ: Files'),
            makeEntityInfo(COLLABORATION_CORE_CONVERSATIONS_ENTITY_ID, 'MJ: Conversations'),
            makeEntityInfo(COLLABORATION_CORE_ARTIFACTS_ENTITY_ID, 'MJ: Artifacts'),
        ];
    }

    public EntityByName(name: string): EntityInfo | undefined {
        return this.Entities.find((e) => e.Name.toLowerCase() === name.toLowerCase());
    }

    public async BeginTransaction(): Promise<void> {
        this.TxDepth++;
    }

    public async CommitTransaction(): Promise<void> {
        assert.ok(this.TxDepth > 0, 'CommitTransaction called without matching BeginTransaction');
        this.TxDepth--;
        this.CommitCount++;
    }

    public async RollbackTransaction(): Promise<void> {
        if (this.TxDepth > 0) {
            this.TxDepth--;
        }
        this.RollbackCount++;
    }

    public async ExecuteSQL<T>(
        query: string,
        parameters: CollaborationSqlParam[] = [],
        options?: { description?: string; ignoreLogging?: boolean; isMutation?: boolean },
    ): Promise<Array<T>> {
        const desc = options?.description ?? '';
        const isPg = this.PlatformKey === 'postgresql';
        if (parameters.length > 0) {
            if (isPg) {
                assert.ok(query.includes('$1'), `Expected PostgreSQL $1 parameter binding in: ${query}`);
                assert.ok(!query.includes('@p0'), `Unexpected SQL Server @p0 parameter binding in PG query: ${query}`);
            } else {
                assert.ok(query.includes('@p0'), `Expected SQL Server @p0 parameter binding in: ${query}`);
                assert.ok(!query.includes('$1'), `Unexpected PostgreSQL $1 parameter binding in T-SQL query: ${query}`);
            }
        }

        if (desc.includes('load SpaceTypeStatus')) {
            return [...this.Statuses] as Array<T>;
        }
        if (desc.includes('load SpaceItem')) {
            return [...this.Items] as Array<T>;
        }
        if (desc.includes('load SpaceChat')) {
            return [...this.Chats] as Array<T>;
        }
        if (desc.includes('load SpaceNote')) {
            return [...this.Notes] as Array<T>;
        }
        if (desc.includes('load Space')) {
            return [...this.Spaces] as Array<T>;
        }
        if (desc === 'CollaborationSyncRecordGrants lookup') {
            const [targetEntityId, recordKey, sourceKind, sourceEntityId, sourceRecordKey] = parameters;
            const matched = this.Grants.filter(
                (g) =>
                    UUIDsEqual(g.EntityID, String(targetEntityId)) &&
                    g.RecordKey.toLowerCase() === String(recordKey).toLowerCase() &&
                    g.SourceKind === String(sourceKind) &&
                    g.SourceEntityID !== null &&
                    UUIDsEqual(g.SourceEntityID, String(sourceEntityId)) &&
                    (g.SourceRecordKey ?? '').toLowerCase() === String(sourceRecordKey).toLowerCase(),
            );
            return matched.map((r) => ({ ...r })) as Array<T>;
        }
        if (desc === 'CollaborationSyncRecordGrants insert') {
            const row: StoredGrantRow = {
                ID: `80000000-0000-4000-8000-${String(this._nextId++).padStart(12, '0')}`,
                EntityID: String(parameters[0]),
                RecordUUID: parameters[1] === null ? null : String(parameters[1]),
                RecordKey: String(parameters[2]),
                PrincipalType: String(parameters[3]) as RecordAccessPrincipalType,
                PrincipalID: parameters[4] === null ? null : String(parameters[4]),
                CanRead: Boolean(parameters[5]),
                CanUpdate: Boolean(parameters[6]),
                CanDelete: Boolean(parameters[7]),
                CanShare: Boolean(parameters[8]),
                MaxVisibilityTier: Number(parameters[9]),
                InheritUpHierarchy: Boolean(parameters[10]),
                PropagatesToLinked: Boolean(parameters[11]),
                SourceKind: String(parameters[12]) as RecordAccessSourceKind,
                SourceEntityID: parameters[13] === null ? null : String(parameters[13]),
                SourceRecordKey: parameters[14] === null ? null : String(parameters[14]),
                ExpiresAt: parameters[15] instanceof Date ? parameters[15] : null,
            };
            this.Grants.push(row);
            return [] as Array<T>;
        }
        if (desc === 'CollaborationSyncRecordGrants update') {
            const id = String(parameters[9]);
            const target = this.Grants.find((g) => UUIDsEqual(g.ID, id));
            assert.ok(target, `Expected existing grant ${id} for update`);
            target.RecordUUID = parameters[0] === null ? null : String(parameters[0]);
            target.CanRead = Boolean(parameters[1]);
            target.CanUpdate = Boolean(parameters[2]);
            target.CanDelete = Boolean(parameters[3]);
            target.CanShare = Boolean(parameters[4]);
            target.MaxVisibilityTier = Number(parameters[5]);
            target.InheritUpHierarchy = Boolean(parameters[6]);
            target.PropagatesToLinked = Boolean(parameters[7]);
            target.ExpiresAt = parameters[8] instanceof Date ? parameters[8] : null;
            return [] as Array<T>;
        }
        if (
            desc === 'CollaborationSyncRecordGrants delete stale' ||
            desc === 'CollaborationReconcileAll delete orphan grants'
        ) {
            const ids = parameters.map((p) => NormalizeUUID(String(p)));
            const idSet = new Set(ids);
            this.Grants = this.Grants.filter((g) => !idSet.has(NormalizeUUID(g.ID)));
            return [] as Array<T>;
        }
        if (
            desc === 'CollaborationReconcileAll orphan scan' ||
            desc === 'CollaborationCheckDrift load actual grants'
        ) {
            const sourceIds = new Set(parameters.map((p) => NormalizeUUID(String(p))));
            const matched = this.Grants.filter(
                (g) => g.SourceEntityID !== null && sourceIds.has(NormalizeUUID(g.SourceEntityID)),
            );
            return matched.map((r) => ({ ...r })) as Array<T>;
        }
        if (desc === 'CollaborationCleanupOnUninstall count grants') {
            const ids = new Set(parameters.map((p) => NormalizeUUID(String(p))));
            const matched = this.Grants.filter(
                (g) =>
                    (g.SourceEntityID !== null && ids.has(NormalizeUUID(g.SourceEntityID))) ||
                    ids.has(NormalizeUUID(g.EntityID)),
            );
            return matched.map((g) => ({ ID: g.ID })) as Array<T>;
        }
        if (desc === 'CollaborationCleanupOnUninstall delete grants') {
            const ids = new Set(parameters.map((p) => NormalizeUUID(String(p))));
            this.Grants = this.Grants.filter(
                (g) =>
                    !(
                        (g.SourceEntityID !== null && ids.has(NormalizeUUID(g.SourceEntityID))) ||
                        ids.has(NormalizeUUID(g.EntityID))
                    ),
            );
            return [] as Array<T>;
        }
        if (desc === 'CollaborationCleanupOnUninstall count memberships') {
            const srcId = NormalizeUUID(String(parameters[0]));
            return this.Memberships.filter((m) => UUIDsEqual(m.SourceEntityID, srcId)).map((m) => ({
                ID: m.ID,
            })) as Array<T>;
        }
        if (desc === 'CollaborationCleanupOnUninstall delete memberships') {
            const srcId = NormalizeUUID(String(parameters[0]));
            this.Memberships = this.Memberships.filter((m) => !UUIDsEqual(m.SourceEntityID, srcId));
            return [] as Array<T>;
        }
        if (desc === 'CollaborationCleanupOnUninstall count closures') {
            const entId = NormalizeUUID(String(parameters[0]));
            return this.Closures.filter((c) => UUIDsEqual(c.EntityID, entId)).map((c) => ({
                ID: c.ID,
            })) as Array<T>;
        }
        if (desc === 'CollaborationCleanupOnUninstall delete closures') {
            const entId = NormalizeUUID(String(parameters[0]));
            this.Closures = this.Closures.filter((c) => !UUIDsEqual(c.EntityID, entId));
            return [] as Array<T>;
        }
        throw new Error(`Unhandled SQL description in test mock: '${desc}' (${query})`);
    }
}

function seedScenario(exec: InMemoryRecordAccessExecutor): void {
    exec.Statuses = [
        {
            ID: STATUS_ACTIVE_ID,
            SpaceTypeID: SPACE_TYPE_ID,
            Sequence: 1,
            IsDefault: true,
            IsTerminal: false,
            Visible: true,
            ReadOnly: false,
        },
        {
            ID: STATUS_ARCHIVED_ID,
            SpaceTypeID: SPACE_TYPE_ID,
            Sequence: 2,
            IsDefault: false,
            IsTerminal: true,
            Visible: true,
            ReadOnly: true,
        },
        {
            ID: STATUS_HIDDEN_ID,
            SpaceTypeID: SPACE_TYPE_ID,
            Sequence: 3,
            IsDefault: false,
            IsTerminal: true,
            Visible: false,
            ReadOnly: true,
        },
    ];
    exec.Spaces = [
        {
            ID: SPACE_A_ID,
            SpaceTypeID: SPACE_TYPE_ID,
            OwnerID: OWNER_USER_ID,
            StatusID: STATUS_ACTIVE_ID,
            ClosedAt: null,
        },
        {
            ID: SPACE_B_ID,
            SpaceTypeID: SPACE_TYPE_ID,
            OwnerID: OWNER_USER_ID,
            StatusID: STATUS_HIDDEN_ID,
            ClosedAt: '2026-12-01T00:00:00Z',
        },
    ];
    exec.Items = [
        {
            ID: ITEM_TEAM_ID,
            SpaceID: SPACE_A_ID,
            EntityID: CORE_FILES_ENTITY_ID,
            RecordID: `ID|${FILE_TEAM_ID}`,
            Band: 'Team',
            ArtifactVersionID: null,
            ArtifactID: null,
        },
        {
            ID: ITEM_SHARED_ID,
            SpaceID: SPACE_A_ID,
            EntityID: CORE_FILES_ENTITY_ID,
            RecordID: FILE_SHARED_ID,
            Band: 'Shared',
            ArtifactVersionID: ARTIFACT_VERSION_ID,
            ArtifactID: ARTIFACT_ID,
        },
    ];
    exec.Chats = [
        {
            ID: CHAT_GENERAL_ID,
            SpaceID: SPACE_A_ID,
            ConversationID: CONV_GENERAL_ID,
            Kind: 'General',
            Status: 'Active',
            OwnerUserID: null,
        },
        {
            ID: CHAT_PRIVATE_ID,
            SpaceID: SPACE_A_ID,
            ConversationID: CONV_PRIVATE_ID,
            Kind: 'Private',
            Status: 'Active',
            OwnerUserID: null,
        },
        {
            ID: CHAT_ASSISTANT_ID,
            SpaceID: SPACE_A_ID,
            ConversationID: CONV_ASSISTANT_ID,
            Kind: 'Assistant',
            Status: 'Active',
            OwnerUserID: ASSISTANT_USER_ID,
        },
    ];
    exec.Notes = [
        {
            ID: NOTE_SPACE_ID,
            SpaceID: SPACE_A_ID,
            Band: 'Shared',
            Visibility: 'Space',
            AuthorUserID: AUTHOR_USER_ID,
        },
        {
            ID: NOTE_PRIVATE_ID,
            SpaceID: SPACE_A_ID,
            Band: 'Team',
            Visibility: 'Private',
            AuthorUserID: AUTHOR_USER_ID,
        },
    ];
}

describe('Record Access Slice 5 — Collaboration Tier-2 Projector & Contract Verification', () => {
    it('canonicalizes UUIDs, ID|<uuid> composite keys, composite strings, and oversized >350-byte keys', () => {
        const rawUuid = CanonicalizeCollaborationRecordKey(`  ${FILE_TEAM_ID.toUpperCase()}  `);
        assert.equal(rawUuid.RecordUUID, NormalizeUUID(FILE_TEAM_ID));
        assert.equal(rawUuid.RecordKey, NormalizeUUID(FILE_TEAM_ID));

        const prefixed = CanonicalizeCollaborationRecordKey(`ID|${FILE_TEAM_ID.toUpperCase()}`);
        assert.equal(prefixed.RecordUUID, NormalizeUUID(FILE_TEAM_ID));
        assert.equal(prefixed.RecordKey, NormalizeUUID(FILE_TEAM_ID));

        const composite = CanonicalizeCollaborationRecordKey('OrgID|10||Code|ABC');
        assert.equal(composite.RecordUUID, null);
        assert.equal(composite.RecordKey, 'orgid|10||code|abc');

        const huge = 'k'.repeat(400);
        const hashed = CanonicalizeCollaborationRecordKey(huge);
        assert.equal(hashed.RecordUUID, null);
        assert.ok(hashed.RecordKey.startsWith('sha256:'));
        assert.equal(hashed.RecordKey.length, 7 + 64);

        const srcUuid = CanonicalizeCollaborationSourceKey(`ID|${ITEM_TEAM_ID}`);
        assert.equal(srcUuid, NormalizeUUID(ITEM_TEAM_ID));

        assert.throws(() => CanonicalizeCollaborationRecordKey('   '), /non-empty/);
        assert.throws(() => CanonicalizeCollaborationSourceKey(''), /non-empty/);
    });

    it('resolves SpaceTypeStatus effective Visible/ReadOnly flags from explicit StatusID, default, terminal, and fallback', () => {
        const statuses: SpaceTypeStatusProjectionInput[] = [
            {
                ID: STATUS_ACTIVE_ID,
                SpaceTypeID: SPACE_TYPE_ID,
                Sequence: 1,
                IsDefault: true,
                IsTerminal: false,
                Visible: true,
                ReadOnly: false,
            },
            {
                ID: STATUS_ARCHIVED_ID,
                SpaceTypeID: SPACE_TYPE_ID,
                Sequence: 2,
                IsDefault: false,
                IsTerminal: true,
                Visible: true,
                ReadOnly: true,
            },
            {
                ID: STATUS_HIDDEN_ID,
                SpaceTypeID: SPACE_TYPE_ID,
                Sequence: 3,
                IsDefault: false,
                IsTerminal: false,
                Visible: false,
                ReadOnly: true,
            },
        ];

        const explicit = ResolveEffectiveSpaceStatus(
            { ID: SPACE_A_ID, SpaceTypeID: SPACE_TYPE_ID, OwnerID: OWNER_USER_ID, StatusID: STATUS_HIDDEN_ID, ClosedAt: null },
            statuses,
        );
        assert.equal(explicit.Visible, false);
        assert.equal(explicit.ReadOnly, true);

        const openDefault = ResolveEffectiveSpaceStatus(
            { ID: SPACE_A_ID, SpaceTypeID: SPACE_TYPE_ID, OwnerID: OWNER_USER_ID, StatusID: null, ClosedAt: null },
            statuses,
        );
        assert.equal(openDefault.Visible, true);
        assert.equal(openDefault.ReadOnly, false);

        const closedTerminal = ResolveEffectiveSpaceStatus(
            { ID: SPACE_A_ID, SpaceTypeID: SPACE_TYPE_ID, OwnerID: OWNER_USER_ID, StatusID: null, ClosedAt: '2026-12-01' },
            statuses,
        );
        assert.equal(closedTerminal.Visible, true);
        assert.equal(closedTerminal.ReadOnly, true);
    });

    it('projects SpaceItem Team (tier 1) vs Shared (tier 2), Artifact parent grants, ReadOnly, and hidden status removal', () => {
        const activeStatus: EffectiveSpaceStatusSnapshot = { SpaceID: NormalizeUUID(SPACE_A_ID), Visible: true, ReadOnly: false };
        const readOnlyStatus: EffectiveSpaceStatusSnapshot = { SpaceID: NormalizeUUID(SPACE_A_ID), Visible: true, ReadOnly: true };
        const hiddenStatus: EffectiveSpaceStatusSnapshot = { SpaceID: NormalizeUUID(SPACE_A_ID), Visible: false, ReadOnly: true };

        const teamTargets = ComputeSpaceItemProjectedGrants(
            {
                ID: ITEM_TEAM_ID,
                SpaceID: SPACE_A_ID,
                EntityID: CORE_FILES_ENTITY_ID,
                RecordID: `ID|${FILE_TEAM_ID}`,
                Band: 'Team',
            },
            activeStatus,
        );
        assert.equal(teamTargets.length, 2);
        assert.equal(teamTargets[0].Grants[0].MaxVisibilityTier, 1);
        assert.equal(teamTargets[0].Grants[0].CanUpdate, true);
        assert.equal(teamTargets[0].Grants[0].InheritUpHierarchy, true);
        assert.ok(UUIDsEqual(teamTargets[1].TargetEntityID, CORE_FILES_ENTITY_ID));
        assert.equal(teamTargets[1].Grants[0].MaxVisibilityTier, 1);
        assert.equal(teamTargets[1].Grants[0].InheritUpHierarchy, true);

        const sharedTargets = ComputeSpaceItemProjectedGrants(
            {
                ID: ITEM_SHARED_ID,
                SpaceID: SPACE_A_ID,
                EntityID: CORE_FILES_ENTITY_ID,
                RecordID: FILE_SHARED_ID,
                Band: 'Shared',
                ArtifactVersionID: ARTIFACT_VERSION_ID,
                ArtifactID: ARTIFACT_ID,
            },
            readOnlyStatus,
        );
        assert.equal(sharedTargets.length, 3);
        assert.equal(sharedTargets[0].Grants[0].MaxVisibilityTier, 2);
        assert.equal(sharedTargets[0].Grants[0].CanUpdate, false);
        assert.ok(UUIDsEqual(sharedTargets[2].TargetEntityID, COLLABORATION_CORE_ARTIFACTS_ENTITY_ID));
        assert.equal(sharedTargets[2].Grants[0].MaxVisibilityTier, 2);
        assert.equal(sharedTargets[2].Grants[0].CanUpdate, false);

        const hiddenTargets = ComputeSpaceItemProjectedGrants(
            {
                ID: ITEM_SHARED_ID,
                SpaceID: SPACE_A_ID,
                EntityID: CORE_FILES_ENTITY_ID,
                RecordID: FILE_SHARED_ID,
                Band: 'Shared',
                ArtifactVersionID: ARTIFACT_VERSION_ID,
                ArtifactID: ARTIFACT_ID,
            },
            hiddenStatus,
        );
        for (const t of hiddenTargets) {
            assert.equal(t.Grants.length, 0, `Hidden space must project zero grants for ${t.TargetEntityID}`);
        }
    });

    it('projects SpaceChat kinds (General/Topic=tier2, Private=tier1, Assistant=owner tier0) and skips anonymous owner', () => {
        const active: EffectiveSpaceStatusSnapshot = { SpaceID: NormalizeUUID(SPACE_A_ID), Visible: true, ReadOnly: false };

        const gen = ComputeSpaceChatProjectedGrants(
            { ID: CHAT_GENERAL_ID, SpaceID: SPACE_A_ID, ConversationID: CONV_GENERAL_ID, Kind: 'General', Status: 'Active', OwnerUserID: null },
            active,
        );
        assert.equal(gen.length, 2);
        assert.equal(gen[0].Grants[0].PrincipalType, 'Space');
        assert.equal(gen[0].Grants[0].MaxVisibilityTier, 2);
        assert.equal(gen[0].Grants[0].InheritUpHierarchy, true);
        assert.ok(UUIDsEqual(gen[1].TargetEntityID, COLLABORATION_CORE_CONVERSATIONS_ENTITY_ID));

        const priv = ComputeSpaceChatProjectedGrants(
            { ID: CHAT_PRIVATE_ID, SpaceID: SPACE_A_ID, ConversationID: CONV_PRIVATE_ID, Kind: 'Private', Status: 'Active', OwnerUserID: null },
            active,
        );
        assert.equal(priv[0].Grants[0].MaxVisibilityTier, 1);
        assert.equal(priv[0].Grants[0].CanUpdate, true);
        assert.equal(priv[0].Grants[0].InheritUpHierarchy, true);

        const privClosed = ComputeSpaceChatProjectedGrants(
            { ID: CHAT_PRIVATE_ID, SpaceID: SPACE_A_ID, ConversationID: CONV_PRIVATE_ID, Kind: 'Private', Status: 'Closed', OwnerUserID: null },
            active,
        );
        assert.equal(privClosed[0].Grants[0].CanUpdate, false);

        const asst = ComputeSpaceChatProjectedGrants(
            { ID: CHAT_ASSISTANT_ID, SpaceID: SPACE_A_ID, ConversationID: CONV_ASSISTANT_ID, Kind: 'Assistant', Status: 'Active', OwnerUserID: ASSISTANT_USER_ID },
            active,
        );
        assert.equal(asst[0].Grants[0].PrincipalType, 'User');
        assert.equal(asst[0].Grants[0].PrincipalID, NormalizeUUID(ASSISTANT_USER_ID));
        assert.equal(asst[0].Grants[0].MaxVisibilityTier, 0);
        assert.equal(asst[0].Grants[0].InheritUpHierarchy, false);

        const anonAsst = ComputeSpaceChatProjectedGrants(
            { ID: CHAT_ASSISTANT_ID, SpaceID: SPACE_A_ID, ConversationID: CONV_ASSISTANT_ID, Kind: 'Assistant', Status: 'Active', OwnerUserID: SHARED_ANONYMOUS_USER_ID_LITERAL },
            active,
        );
        assert.equal(anonAsst[0].Grants.length, 0);
        assert.equal(anonAsst[1].Grants.length, 0);

        const spaceGrants = ComputeSpaceProjectedGrants(
            { ID: SPACE_A_ID, SpaceTypeID: SPACE_TYPE_ID, OwnerID: SHARED_ANONYMOUS_USER_ID_LITERAL, StatusID: STATUS_ACTIVE_ID, ClosedAt: null },
            active,
        );
        assert.equal(spaceGrants[0].Grants.length, 0);
        assert.equal(spaceGrants[1].Grants.length, 1);

        const privateNote = ComputeSpaceNoteProjectedGrants(
            { ID: NOTE_PRIVATE_ID, SpaceID: SPACE_A_ID, Band: 'Team', Visibility: 'Private', AuthorUserID: AUTHOR_USER_ID },
            active,
        );
        assert.equal(privateNote[0].Grants.length, 1);
        assert.equal(privateNote[1].Grants.length, 0);
    });

    for (const platform of ['sqlserver', 'postgresql'] as const) {
        it(`reconciles idempotently, detects drift, handles SpaceTypeStatus visibility flip, and cleans up orphans on ${platform}`, async () => {
            const exec = new InMemoryRecordAccessExecutor(platform);
            seedScenario(exec);
            const projector = CollaborationRecordAccessProjector.Instance;
            const user = makeUser(OWNER_USER_ID);

            // Seed an unrelated Core grant + an orphaned Collaboration grant left by a raw SQL delete
            exec.Grants.push(
                {
                    ID: '90000000-0000-4000-8000-000000000001',
                    EntityID: UNRELATED_CORE_ENTITY_ID,
                    RecordUUID: '91000000-0000-4000-8000-000000000001',
                    RecordKey: '91000000-0000-4000-8000-000000000001',
                    PrincipalType: 'User',
                    PrincipalID: NormalizeUUID(OWNER_USER_ID),
                    CanRead: true,
                    CanUpdate: true,
                    CanDelete: true,
                    CanShare: true,
                    MaxVisibilityTier: 0,
                    InheritUpHierarchy: false,
                    PropagatesToLinked: true,
                    SourceKind: 'Owner',
                    SourceEntityID: UNRELATED_CORE_ENTITY_ID,
                    SourceRecordKey: '91000000-0000-4000-8000-000000000001',
                    ExpiresAt: null,
                },
                {
                    ID: '90000000-0000-4000-8000-000000000002',
                    EntityID: CORE_FILES_ENTITY_ID,
                    RecordUUID: '92000000-0000-4000-8000-000000000002',
                    RecordKey: '92000000-0000-4000-8000-000000000002',
                    PrincipalType: 'Space',
                    PrincipalID: NormalizeUUID(SPACE_A_ID),
                    CanRead: true,
                    CanUpdate: true,
                    CanDelete: false,
                    CanShare: false,
                    MaxVisibilityTier: 2,
                    InheritUpHierarchy: false,
                    PropagatesToLinked: true,
                    SourceKind: 'SpaceItem',
                    SourceEntityID: COLLABORATION_SPACE_ITEMS_ENTITY_ID,
                    SourceRecordKey: '99999999-0000-4000-8000-000000000099',
                    ExpiresAt: null,
                },
            );

            // Drift must be detected before first reconcile
            const driftBefore = await projector.CheckDrift(user, undefined, exec);
            assert.equal(driftBefore.length, 1);
            assert.equal(driftBefore[0].HasDrift, true);
            assert.ok(driftBefore[0].MissingCount > 0);
            assert.equal(driftBefore[0].OrphanedCount, 1);

            // First reconcile populates all expected grants and deletes the orphan (without nesting BeginTransaction)
            const commitBefore = exec.CommitCount;
            const first = await projector.ReconcileAll(user, undefined, exec);
            assert.equal(first.RecordsScanned, 9); // 2 spaces + 2 items + 3 chats + 2 notes
            assert.ok(first.GrantsUpserted > 0);
            assert.equal(first.GrantsDeleted, 1);
            assert.equal(exec.TxDepth, 0);
            assert.equal(exec.CommitCount, commitBefore, 'ReconcileAll must not start a nested transaction');

            // Verify SupportedEntities includes Core targets and omits no-op Space Grants
            assert.ok(projector.SupportedEntities.includes(COLLABORATION_CORE_FILES_ENTITY));
            assert.ok(projector.SupportedEntities.includes(COLLABORATION_CORE_ARTIFACTS_ENTITY));
            assert.ok(projector.SupportedEntities.includes(COLLABORATION_CORE_CONVERSATIONS_ENTITY));
            assert.ok(!projector.SupportedEntities.includes(COLLABORATION_SPACE_GRANTS_ENTITY));

            // Verify Team item got tier 1 on Core MJ: Files and Shared item got tier 2 + Artifact grant
            const fileTeamGrant = exec.Grants.find(
                (g) => UUIDsEqual(g.EntityID, CORE_FILES_ENTITY_ID) && g.RecordUUID === NormalizeUUID(FILE_TEAM_ID),
            );
            assert.ok(fileTeamGrant, 'Expected MJ: Files grant for Team-band SpaceItem');
            assert.equal(fileTeamGrant.MaxVisibilityTier, 1);
            assert.ok(UUIDsEqual(fileTeamGrant.SourceEntityID, COLLABORATION_SPACE_ITEMS_ENTITY_ID));

            const fileSharedGrant = exec.Grants.find(
                (g) => UUIDsEqual(g.EntityID, CORE_FILES_ENTITY_ID) && g.RecordUUID === NormalizeUUID(FILE_SHARED_ID),
            );
            assert.ok(fileSharedGrant, 'Expected MJ: Files grant for Shared-band SpaceItem');
            assert.equal(fileSharedGrant.MaxVisibilityTier, 2);

            const artifactGrant = exec.Grants.find(
                (g) => UUIDsEqual(g.EntityID, COLLABORATION_CORE_ARTIFACTS_ENTITY_ID) && g.RecordUUID === NormalizeUUID(ARTIFACT_ID),
            );
            assert.ok(artifactGrant, 'Expected MJ: Artifacts parent grant for SpaceItem with ArtifactVersionID');
            assert.equal(artifactGrant.MaxVisibilityTier, 2);

            // Second reconcile must be strictly idempotent (zero mutations)
            const second = await projector.ReconcileAll(user, undefined, exec);
            assert.equal(second.GrantsUpserted, 0);
            assert.equal(second.GrantsDeleted, 0);

            // CheckDrift must report clean state
            const driftClean = await projector.CheckDrift(user, undefined, exec);
            assert.equal(driftClean[0].HasDrift, false);
            assert.equal(driftClean[0].MissingCount, 0);
            assert.equal(driftClean[0].OrphanedCount, 0);
            assert.equal(driftClean[0].StaleCount, 0);

            // Direct SyncRecordGrants updates a single SpaceItem grant with ExpiresAt -> CheckDrift detects ExpiresAt drift
            await projector.SyncRecordGrants(
                'MJ: Files',
                `ID|${FILE_TEAM_ID}`,
                'SpaceItem',
                COLLABORATION_SPACE_ITEMS_ENTITY,
                ITEM_TEAM_ID,
                [
                    {
                        PrincipalType: 'Space',
                        PrincipalID: SPACE_A_ID,
                        CanRead: true,
                        CanUpdate: true,
                        MaxVisibilityTier: 1,
                        InheritUpHierarchy: true,
                        ExpiresAt: new Date('2030-01-01T00:00:00.000Z'),
                    },
                ],
                user,
                exec,
            );
            const driftStale = await projector.CheckDrift(user, COLLABORATION_SPACE_ITEMS_ENTITY, exec);
            assert.equal(driftStale[0].HasDrift, true);
            assert.equal(driftStale[0].StaleCount, 1);

            // Flipping SpaceTypeStatus Active -> Visible = false and reconciling SpaceTypeStatus clears Space principal grants
            exec.Statuses[0] = { ...exec.Statuses[0], Visible: false };
            const afterHide = await projector.ReconcileAll(user, COLLABORATION_SPACE_TYPE_STATUS_ENTITY, exec);
            assert.ok(afterHide.GrantsDeleted > 0);
            const remainingSpaceFileGrants = exec.Grants.filter(
                (g) => UUIDsEqual(g.EntityID, CORE_FILES_ENTITY_ID) && g.PrincipalType === 'Space',
            );
            assert.equal(remainingSpaceFileGrants.length, 0);

            // Unrelated Core grant must remain untouched throughout reconciliation
            assert.ok(
                exec.Grants.some((g) => UUIDsEqual(g.EntityID, UNRELATED_CORE_ENTITY_ID)),
                'Unrelated Core grant must not be touched by Collaboration ReconcileAll',
            );
        });
    }

    it('purges every Collaboration grant (including on Core tables), membership, and closure on uninstall while preserving unrelated Core rows', async () => {
        const exec = new InMemoryRecordAccessExecutor('postgresql');
        seedScenario(exec);
        const projector = CollaborationRecordAccessProjector.Instance;
        const user = makeUser(OWNER_USER_ID);

        // Unrelated Core rows that MUST survive uninstall
        exec.Grants.push({
            ID: '95000000-0000-4000-8000-000000000001',
            EntityID: CORE_FILES_ENTITY_ID,
            RecordUUID: '96000000-0000-4000-8000-000000000001',
            RecordKey: '96000000-0000-4000-8000-000000000001',
            PrincipalType: 'User',
            PrincipalID: NormalizeUUID(OWNER_USER_ID),
            CanRead: true,
            CanUpdate: true,
            CanDelete: true,
            CanShare: true,
            MaxVisibilityTier: 0,
            InheritUpHierarchy: false,
            PropagatesToLinked: true,
            SourceKind: 'Owner',
            SourceEntityID: CORE_FILES_ENTITY_ID,
            SourceRecordKey: '96000000-0000-4000-8000-000000000001',
            ExpiresAt: null,
        });
        exec.Memberships.push(
            { ID: 'm-collab-1', SourceEntityID: COLLABORATION_SPACE_MEMBERS_ENTITY_ID },
            { ID: 'm-core-1', SourceEntityID: UNRELATED_CORE_ENTITY_ID },
        );
        exec.Closures.push(
            { ID: 'c-collab-1', EntityID: COLLABORATION_SPACES_ENTITY_ID },
            { ID: 'c-core-1', EntityID: UNRELATED_CORE_ENTITY_ID },
        );

        await projector.ReconcileAll(user, undefined, exec);
        assert.ok(exec.Grants.length > 1, 'Expected Collaboration grants to be materialized before uninstall');

        const cleanup = await projector.CleanupOnUninstall(user, exec);
        assert.ok(cleanup.GrantsDeleted > 0);
        assert.equal(cleanup.MembershipsDeleted, 1);
        assert.equal(cleanup.ClosuresDeleted, 1);

        // Zero Collaboration-sourced grants remain (even on Core MJ: Files, MJ: Conversations, MJ: Artifacts)
        const remainingCollabGrants = exec.Grants.filter((g) =>
            [
                COLLABORATION_SPACES_ENTITY_ID,
                COLLABORATION_SPACE_MEMBERS_ENTITY_ID,
                COLLABORATION_SPACE_ITEMS_ENTITY_ID,
                COLLABORATION_SPACE_CHATS_ENTITY_ID,
                COLLABORATION_SPACE_NOTES_ENTITY_ID,
            ].some((id) => UUIDsEqual(g.SourceEntityID, id) || UUIDsEqual(g.EntityID, id)),
        );
        assert.equal(remainingCollabGrants.length, 0);

        // Unrelated Core grant, membership, and closure survived intact
        assert.equal(exec.Grants.length, 1);
        assert.equal(exec.Memberships.length, 1);
        assert.equal(exec.Memberships[0].ID, 'm-core-1');
        assert.equal(exec.Closures.length, 1);
        assert.equal(exec.Closures[0].ID, 'c-core-1');
    });

    it('registers CollaborationRecordAccessProjector with RecordAccessEngine singleton at boot via LoadCollaborationRecordAccessProjector', () => {
        const registered: IRecordAccessProjector[] = [];
        const store = MJGlobal.Instance.GetGlobalObjectStore() as {
            ___SINGLETON__RecordAccessEngine?: { RegisterProjector(p: IRecordAccessProjector): void };
        };
        const prev = store.___SINGLETON__RecordAccessEngine;
        store.___SINGLETON__RecordAccessEngine = {
            RegisterProjector(p: IRecordAccessProjector): void {
                registered.push(p);
            },
        };
        try {
            const didRegister = LoadCollaborationRecordAccessProjector();
            assert.equal(didRegister, true);
            assert.equal(registered.length, 1);
            assert.equal(registered[0], CollaborationRecordAccessProjector.Instance);
        } finally {
            if (prev === undefined) {
                delete store.___SINGLETON__RecordAccessEngine;
            } else {
                store.___SINGLETON__RecordAccessEngine = prev;
            }
        }
    });

    it('enforces Slice 5 metadata & dual-DB migration invariants (zero Core overrides, zero fn* references, atomic backfill-before-flip)', () => {
        // 1. MaintainClosure on Space.ParentID
        const hierarchyRaw = JSON.parse(
            readFileSync(resolve(REPO_ROOT, 'metadata/entities/.entity-field-hierarchy-configurations.json'), 'utf8'),
        ) as Array<{
            fields: { Name: string };
            relatedEntities: {
                'MJ: Entity Fields': Array<{
                    primaryKey: { ID: string };
                    fields: {
                        Configuration: {
                            Hierarchy: {
                                IsHierarchy: boolean;
                                MaintainClosure: boolean;
                                ClosureInheritanceColumn: string;
                                ClosureInheritanceScope: string;
                            };
                        };
                    };
                }>;
            };
        }>;
        const spacesEntry = hierarchyRaw.find((e) => e.fields.Name === 'MJ_BizApps_Collaboration: Spaces');
        assert.ok(spacesEntry, 'Expected Spaces entry in .entity-field-hierarchy-configurations.json');
        const spaceParentCfg = spacesEntry.relatedEntities['MJ: Entity Fields'].find((f) =>
            f.primaryKey.ID.includes('Name=ParentID'),
        );
        assert.ok(spaceParentCfg, 'Expected MaintainClosure hierarchy config for Space.ParentID');
        assert.equal(spaceParentCfg.fields.Configuration.Hierarchy.MaintainClosure, true);
        assert.equal(spaceParentCfg.fields.Configuration.Hierarchy.ClosureInheritanceColumn, 'InheritsMembership');
        assert.equal(spaceParentCfg.fields.Configuration.Hierarchy.ClosureInheritanceScope, 'Membership');

        // 2. Zero Core entity overrides in .ui-role-permissions.json
        const uiRolePerms = JSON.parse(
            readFileSync(resolve(REPO_ROOT, 'metadata/entities/.ui-role-permissions.json'), 'utf8'),
        ) as Array<{ fields: { Name: string } }>;
        const coreUiOverrides = uiRolePerms.filter((p) => p.fields.Name.startsWith('MJ:'));
        assert.equal(coreUiOverrides.length, 0, 'All Core entity overrides must be deleted from .ui-role-permissions.json');

        // 3. Space Participant permissions all use Native/Native filters (zero '* Outside Collaboration' filters remain)
        const entityPerms = JSON.parse(
            readFileSync(resolve(REPO_ROOT, 'metadata/entity-permissions/.entity-permissions.json'), 'utf8'),
        ) as Array<{ fields: { EntityID: string; ReadRLSFilterID?: string; CreateRLSFilterID?: string; UpdateRLSFilterID?: string; DeleteRLSFilterID?: string } }>;
        const rlsFilterEntries = JSON.parse(
            readFileSync(resolve(REPO_ROOT, 'metadata/row-level-security-filters/.row-level-security-filters.json'), 'utf8'),
        ) as Array<{ fields: { Name: string; PlatformVariants?: string } }>;
        assert.equal(
            rlsFilterEntries.filter((f) => f.fields.Name.includes('Outside Collaboration')).length,
            0,
            'All Core UI "* Outside Collaboration" filters must be deleted',
        );
        const rlsFilterNames = new Set(rlsFilterEntries.map((f) => f.fields.Name));
        for (const perm of entityPerms) {
            for (const key of ['ReadRLSFilterID', 'CreateRLSFilterID', 'UpdateRLSFilterID', 'DeleteRLSFilterID'] as const) {
                const ref = perm.fields[key];
                if (!ref) continue;
                const filterName = ref.replace(/^@lookup:MJ: Row Level Security Filters\.Name=/, '');
                assert.ok(rlsFilterNames.has(filterName), `Permission on ${perm.fields.EntityID} (${key}) references unknown filter '${filterName}'`);
            }
        }

        // 4. Zero references to retired domain fn* functions in RLS filters and queries
        const retiredFns = [
            'fnCollaborationMeetingAccess',
            'fnCollaborationTasks',
            'fnCollaborationCommonAccess',
            'fnCollaborationSpaceAndAncestors',
            'fnCollaborationAncestorMembers',
            'fnCollaborationChatScope',
            'fnCollaborationAccess',
            'fnEffectiveKnowledgeSourceGrants',
            'fnCollaborationSpaceStatuses',
        ];
        const rlsFiltersText = readFileSync(
            resolve(REPO_ROOT, 'metadata/row-level-security-filters/.row-level-security-filters.json'),
            'utf8',
        );
        for (const fnName of retiredFns) {
            assert.ok(!rlsFiltersText.includes(fnName), `Retired function ${fnName} still referenced in RLS filters`);
        }
        assert.ok(!rlsFiltersText.includes("Mode] = N'Add'"), 'SpaceGrant Mode must use Extend/Remove, never invalid Add');
        assert.ok(!rlsFiltersText.includes('Mode" = \'Add\''), 'PG SpaceGrant Mode must use Extend/Remove, never invalid Add');

        const queryFiles = [
            '.collaboration-home-counts.json',
            '.collaboration-home-open-tasks.json',
            '.collaboration-home-invitations.json',
            '.collaboration-space-subtree.json',
            '.collaboration-space-chat-audience.json',
        ];
        const userExecutableQueries = new Set([
            '.collaboration-space-subtree.json',
            '.collaboration-space-chat-audience.json',
        ]);
        for (const qf of queryFiles) {
            const txt = readFileSync(resolve(REPO_ROOT, 'metadata/queries', qf), 'utf8');
            for (const fnName of retiredFns) {
                assert.ok(!txt.includes(fnName), `Retired function ${fnName} still referenced in metadata/queries/${qf}`);
            }
            if (userExecutableQueries.has(qf)) {
                assert.ok(txt.includes('InheritsMembership'), `metadata/queries/${qf} must enforce InheritsMembership`);
                assert.ok(!txt.includes('RecordAccessGrant'), `user-executable metadata/queries/${qf} must not reference unreadable RecordAccessGrant`);
            } else {
                assert.ok(txt.includes('InheritUpHierarchy'), `metadata/queries/${qf} must enforce InheritUpHierarchy`);
            }
        }
        const subtreeSql = readFileSync(resolve(REPO_ROOT, 'metadata/queries/.collaboration-space-subtree.json'), 'utf8');
        assert.ok(subtreeSql.includes('ExcludedEntirely'), 'Subtree query must enforce AgentRetrieval exclusions');
        assert.ok(subtreeSql.includes('ExcludedFromParentScope'), 'Subtree query must enforce ExcludedFromParentScope');

        // 5. Dual-DB migration parity: RecordUUID, closure/PGM triggers, all 9 fn* drops, atomic backfill-before-flip
        const sqlServerMigration = readFileSync(
            resolve(REPO_ROOT, 'migrations/V202612080930__v6.3.x__RecordAccess_Collaboration_Closures_Projections_And_Retire_TVFs.sql'),
            'utf8',
        );
        const pgMigration = readFileSync(
            resolve(REPO_ROOT, 'migrations-pg/V202612080930__v6.3.x__RecordAccess_Collaboration_Closures_Projections_And_Retire_TVFs.pg.sql'),
            'utf8',
        );

        for (const [label, sql] of [
            ['SQL Server', sqlServerMigration],
            ['PostgreSQL', pgMigration],
        ] as const) {
            assert.ok(sql.includes('RecordUUID'), `${label} migration must add computed RecordUUID column on SpaceItem`);
            assert.ok(sql.includes('IDX_SpaceItem_EntityID_RecordUUID'), `${label} migration must create SpaceItem RecordUUID index`);
            assert.ok(sql.includes('trgSpace_ParentID_HierarchyClosure'), `${label} migration must install Space closure trigger`);
            assert.ok(
                sql.includes('trgSpaceMember_ProjectPrincipalGroupMember'),
                `${label} migration must install SpaceMember PrincipalGroupMember trigger`,
            );
            assert.ok(sql.includes('trgSpaceItem_ProjectRecordAccessGrants'), `${label} migration must install live SpaceItem trigger`);
            assert.ok(sql.includes('trgSpaceChat_ProjectRecordAccessGrants'), `${label} migration must install live SpaceChat trigger`);
            assert.ok(sql.includes('trgSpaceNote_ProjectRecordAccessGrants'), `${label} migration must install live SpaceNote trigger`);
            assert.ok(sql.includes('trgSpaceTypeStatus_CascadeRecordAccessGrants'), `${label} migration must install live SpaceTypeStatus cascade trigger`);
            for (const fnName of retiredFns) {
                assert.ok(sql.includes(`DROP FUNCTION IF EXISTS`) && sql.includes(fnName), `${label} migration must drop ${fnName}`);
            }
            const backfillIdx = sql.indexOf('RecordAccessGrant');
            const flipMatch = /"?RecordAccessModel"?\s*=\s*'RecordGrant'/.exec(sql);
            assert.ok(backfillIdx > 0, `${label} migration must backfill RecordAccessGrant`);
            assert.ok(flipMatch !== null, `${label} migration must flip RecordAccessModel to RecordGrant`);
            assert.ok(
                flipMatch.index > backfillIdx,
                `${label} migration must backfill RecordAccessGrant BEFORE flipping RecordAccessModel`,
            );
        }

        // T-SQL RecordUUID LEN=39 guard & sha256 backfill parity
        assert.ok(sqlServerMigration.includes('LEN(LTRIM(RTRIM([RecordID]))) = 39'));
        assert.ok(sqlServerMigration.includes('fn_mj_rls_utf8_sha256'));

        // PostgreSQL must rewrite helper functions with pg_catalog first, InheritUpHierarchy, Mode='Extend', and OWNER TO mj_rls_bypass
        assert.ok(!pgMigration.includes("sg.\"Mode\" = 'Add'"));
        assert.ok(pgMigration.includes('SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp'));
        assert.ok(pgMigration.includes('ALTER FUNCTION __mj_bizappscollaboration."fnCanReadSpaceAgentSourceReceiptRow"'));
        const pgHelperRewriteIdx = pgMigration.indexOf('fnCanReadSpaceAgentSourceReceiptRow');
        const pgDropAccessIdx = pgMigration.indexOf('DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationAccess"');
        assert.ok(pgHelperRewriteIdx > 0 && pgDropAccessIdx > pgHelperRewriteIdx, 'PG helper functions must be rewritten before dropping fnCollaborationAccess');
    });

    it('projects User Tier-0 grants strictly for OwnerUserID and ParticipantUserID on Direct chats', () => {
        const directGrants = ComputeSpaceChatProjectedGrants(
            {
                ID: '99999999-9999-4999-8999-999999999901',
                SpaceID: SPACE_A_ID,
                ConversationID: '99999999-9999-4999-8999-999999999902',
                Kind: 'Direct',
                Status: 'Active',
                OwnerUserID: OWNER_USER_ID,
                ParticipantUserID: AUTHOR_USER_ID,
            },
            { SpaceID: SPACE_A_ID, Visible: true, ReadOnly: false },
        );
        assert.equal(directGrants.length, 2, 'Direct chat must emit 1 target on SpaceChat + 1 target on Conversation');
        const allSpecs = directGrants.flatMap((t) => t.Grants);
        assert.equal(allSpecs.length, 4, 'Direct chat must emit 2 User grants on SpaceChat + 2 User grants on Conversation');
        assert.ok(allSpecs.every((g) => g.PrincipalType === 'User' && g.MaxVisibilityTier === 0 && !g.InheritUpHierarchy));
        const principals = new Set(allSpecs.map((g) => NormalizeUUID(g.PrincipalID)));
        assert.deepEqual([...principals].sort(), [NormalizeUUID(OWNER_USER_ID), NormalizeUUID(AUTHOR_USER_ID)].sort());
    });

    it('excludes removed space members from Direct chat User Tier-0 grants when activeSpaceMemberUserIds is supplied', () => {
        const directGrants = ComputeSpaceChatProjectedGrants(
            {
                ID: '99999999-9999-4999-8999-999999999903',
                SpaceID: SPACE_A_ID,
                ConversationID: '99999999-9999-4999-8999-999999999904',
                Kind: 'Direct',
                Status: 'Active',
                OwnerUserID: OWNER_USER_ID,
                ParticipantUserID: AUTHOR_USER_ID,
            },
            { SpaceID: SPACE_A_ID, Visible: true, ReadOnly: false },
            new Set([NormalizeUUID(OWNER_USER_ID)]), // AUTHOR_USER_ID was removed from the space
        );
        assert.equal(directGrants.length, 2);
        const principals = new Set(directGrants.flatMap((t) => t.Grants).map((g) => NormalizeUUID(g.PrincipalID)));
        assert.deepEqual([...principals], [NormalizeUUID(OWNER_USER_ID)]);
    });
});
