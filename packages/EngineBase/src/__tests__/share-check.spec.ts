import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    AuthorizationInfo,
    BaseRemotableOperation,
    type EntityInfo,
    type IMetadataProvider,
    type IRunViewProvider,
    ProviderType,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { ArtifactPermissionEngine } from '@memberjunction/core-entities';
import { MJGlobal } from '@memberjunction/global';
import {
    APPLY_SHARE_CHECK_OPERATION_KEY,
    ApplyShareCheckAndPromoteOperation,
    CREATE_SPACE_DOC_OPERATION_KEY,
    CreateSpaceDocOperation,
    DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY,
    DiscardSpaceDocDraftOperation,
    invokeCollaborationUpdateSpaceDocOperation,
    LoadCollaborationShareCheckOperations,
    RegisterCollaborationShareCheckEnhancer,
    ResetCollaborationShareCheckEnhancer,
    ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY,
    RollbackSpaceDocVersionOperation,
    runApplyShareCheckAndPromote,
    runCreateSpaceDoc,
    runDiscardSpaceDocDraft,
    runRollbackSpaceDocVersion,
    runScanSpaceItemForShareCheck,
    runSetActiveArtifactVersionForAI,
    runUnshareSpaceItem,
    runUpdateSpaceDoc,
    resolveCollaborationSpaceAccess,
    SCAN_SHARE_CHECK_OPERATION_KEY,
    ScanSpaceItemForShareCheckOperation,
    SET_ACTIVE_AI_VERSION_OPERATION_KEY,
    SetActiveArtifactVersionForAIOperation,
    SPACE_NOTICE_EVENT_ENTITY,
    UNSHARE_SPACE_ITEM_OPERATION_KEY,
    UnshareSpaceItemOperation,
    UPDATE_SPACE_DOC_OPERATION_KEY,
    UpdateSpaceDocOperation,
} from '../index.js';

interface MockRow {
    ID: string;
    SpaceID?: string;
    ParentID?: string | null;
    OrganizationID?: string | null;
    OwnerID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    ClosedAt?: string | Date | null;
    UserID?: string;
    SpaceRoleTypeID?: string;
    Band?: 'Shared' | 'Team';
    Status?: string;
    CanSeeTeamBand?: boolean;
    CanPromoteBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
    IsActive?: boolean;
    Visible?: boolean;
    ReadOnly?: boolean;
    AgentRetrieval?: boolean;
    EntityID?: string;
    RecordID?: string;
    Folder?: string | null;
    ArtifactVersionID?: string | null;
    PromotedAt?: Date | string | null;
    PromotedByUserID?: string | null;
    ArtifactID?: string;
    VersionNumber?: number;
    Name?: string | null;
    TypeID?: string;
    __mj_CreatedAt?: Date | string | null;
    Visibility?: string;
    ContentMode?: string | null;
    Content?: string | null;
    FileID?: string | null;
    Description?: string | null;
    DelegateEntityID?: string | null;
    DelegateRecordID?: string | null;
    EventKind?: string;
    Title?: string;
    Body?: string | null;
}

const PROMOTER_ID = '11111111-1111-4111-8111-111111111101';
const PARTICIPANT_ID = '11111111-1111-4111-8111-111111111102';
const TEAM_NOPROMOTE_ID = '11111111-1111-4111-8111-111111111103';
const GUEST_ID = '11111111-1111-4111-8111-111111111104';
const OUTSIDER_ID = '11111111-1111-4111-8111-111111111188';
const SPACE_ID = '44444444-4444-4444-8444-444444444401';
const PARENT_SPACE_ID = '44444444-4444-4444-8444-444444444410';
const CHILD_SPACE_ID = '44444444-4444-4444-8444-444444444411';
const ROLE_PROMOTER_ID = '22222222-2222-4222-8222-222222222201';
const ROLE_PARTICIPANT_ID = '22222222-2222-4222-8222-222222222202';
const ROLE_TEAM_NOPROMOTE_ID = '22222222-2222-4222-8222-222222222203';
const ROLE_GUEST_ID = '22222222-2222-4222-8222-222222222204';
const STATUS_ARCHIVED_ID = '88888888-8888-4888-8888-888888888890';
const STATUS_CLOSED_ID = '88888888-8888-4888-8888-888888888891';
const ARTIFACTS_ENTITY_ID = '33333333-3333-4333-8333-333333333301';
const SPACE_ITEMS_ENTITY_ID = '33333333-3333-4333-8333-333333333302';
const NON_ARTIFACT_ENTITY_ID = '33333333-3333-4333-8333-333333333303';
const MARKDOWN_TYPE_ID = '33333333-3333-4333-8333-333333333399';
const ARTIFACT_ID = '55555555-5555-4555-8555-555555555501';
const OTHER_ARTIFACT_ID = '55555555-5555-4555-8555-555555555599';
const VERSION_1_ID = '66666666-6666-4666-8666-666666666601';
const VERSION_OTHER_ID = '66666666-6666-4666-8666-666666666699';
const SPACE_ITEM_ID = '77777777-7777-4777-8777-777777777701';

function makeUser(id: string): UserInfo {
    const u: Partial<UserInfo> = {
        ID: id,
        Name: `User-${id.slice(-4)}`,
        Email: `user-${id.slice(-4)}@meridian.com`,
        Type: 'User',
        IsActive: true,
        IsMagicLinkAnonymous: false,
        UserRoles: [],
    };
    return u as UserInfo;
}

function matchesFilter(row: MockRow, rawFilter: string | undefined): boolean {
    if (!rawFilter || rawFilter.trim() === '') return true;
    const clauses = rawFilter.split(/\s+AND\s+/i).map((c) => c.trim());
    for (const clause of clauses) {
        if (clause === '1 = 0') return false;
        const eq = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s*=\s*(.+)$/.exec(clause);
        if (eq) {
            const field = eq[1];
            const rawVal = eq[2].trim();
            const val = rawVal.startsWith("'") && rawVal.endsWith("'") ? rawVal.slice(1, -1).replace(/''/g, "'") : rawVal;
            const actual = row[field as keyof MockRow];
            if (typeof actual === 'boolean') {
                if ((val === '1' || val.toLowerCase() === 'true') !== actual) return false;
            } else if (String(actual ?? '').toLowerCase() !== val.toLowerCase()) {
                return false;
            }
            continue;
        }
        const inMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (inMatch) {
            const field = inMatch[1];
            const allowed = inMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, '').toLowerCase());
            const actual = String(row[field as keyof MockRow] ?? '').toLowerCase();
            if (!allowed.includes(actual)) return false;
        }
    }
    return true;
}

class GenericMockEntity implements MockRow {
    public ID = '';
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;
    [key: string]: string | number | boolean | Date | null | undefined | object | (() => void);

    constructor(
        private readonly rows: MockRow[],
        private readonly nextId: () => string,
    ) {}

    public NewRecord(): void {
        this.ID = '';
    }

    public async Load(id: string): Promise<boolean> {
        const found = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!found) return false;
        Object.assign(this, found);
        return true;
    }

    public async Save(): Promise<boolean> {
        const assignedId = this.ID || this.nextId();
        const snapshot: MockRow = { ID: assignedId };
        for (const [k, v] of Object.entries(this)) {
            if (k === 'ID' || k === 'rows' || k === 'nextId' || k === 'LatestResult' || typeof v === 'function') continue;
            (snapshot as Record<string, string | number | boolean | Date | null | undefined>)[k] = v as
                | string
                | number
                | boolean
                | Date
                | null
                | undefined;
        }
        if (!this.ID) {
            this.ID = assignedId;
            this.rows.push(snapshot);
            return true;
        }
        const idx = this.rows.findIndex((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (idx >= 0) {
            this.rows[idx] = { ...this.rows[idx], ...snapshot };
        } else {
            this.rows.push(snapshot);
        }
        return true;
    }

    public async Delete(): Promise<boolean> {
        const idx = this.rows.findIndex((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (idx >= 0) {
            this.rows.splice(idx, 1);
            return true;
        }
        return false;
    }
}

function createHarness() {
    let seq = 1;
    const nextId = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

    const tables: Record<string, MockRow[]> = {
        'MJ_BizApps_Collaboration: Spaces': [
            {
                ID: SPACE_ID,
                ParentID: null,
                OwnerID: '11111111-1111-4111-8111-111111111199',
                InheritsMembership: false,
                StatusID: null,
            },
        ],
        'MJ_BizApps_Collaboration: Space Members': [
            {
                ID: '88888888-8888-4888-8888-888888888801',
                SpaceID: SPACE_ID,
                UserID: PROMOTER_ID,
                SpaceRoleTypeID: ROLE_PROMOTER_ID,
                Band: 'Team',
                Status: 'Active',
            },
            {
                ID: '88888888-8888-4888-8888-888888888802',
                SpaceID: SPACE_ID,
                UserID: PARTICIPANT_ID,
                SpaceRoleTypeID: ROLE_PARTICIPANT_ID,
                Band: 'Shared',
                Status: 'Active',
            },
        ],
        'MJ_BizApps_Collaboration: Space Role Types': [
            {
                ID: ROLE_PROMOTER_ID,
                CanSeeTeamBand: true,
                CanPromoteBand: true,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_PARTICIPANT_ID,
                CanSeeTeamBand: false,
                CanPromoteBand: false,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_TEAM_NOPROMOTE_ID,
                CanSeeTeamBand: true,
                CanPromoteBand: false,
                IsOwnerRole: false,
                CanContribute: true,
                IsActive: true,
            },
            {
                ID: ROLE_GUEST_ID,
                CanSeeTeamBand: false,
                CanPromoteBand: false,
                IsOwnerRole: false,
                CanContribute: false,
                IsActive: true,
            },
        ],
        'MJ_BizApps_Collaboration: Space Type Status': [
            { ID: STATUS_ARCHIVED_ID, Code: 'archived', Visible: false, ReadOnly: true, AgentRetrieval: false },
            { ID: STATUS_CLOSED_ID, Code: 'closed', Visible: true, ReadOnly: true, AgentRetrieval: true },
        ],
        'MJ_BizApps_Collaboration: Space Items': [
            {
                ID: SPACE_ITEM_ID,
                SpaceID: SPACE_ID,
                EntityID: ARTIFACTS_ENTITY_ID,
                RecordID: `ID|${ARTIFACT_ID}`,
                Band: 'Team',
                Folder: 'Deliverables',
                ArtifactVersionID: VERSION_1_ID,
                PromotedAt: null,
                PromotedByUserID: null,
            },
        ],
        'MJ: Artifacts': [
            {
                ID: ARTIFACT_ID,
                Name: 'Q4 Advisory Brief',
                TypeID: MARKDOWN_TYPE_ID,
                UserID: PROMOTER_ID,
                DelegateEntityID: SPACE_ITEMS_ENTITY_ID,
                DelegateRecordID: SPACE_ITEM_ID,
            },
        ],
        'MJ: Artifact Versions': [
            {
                ID: VERSION_1_ID,
                ArtifactID: ARTIFACT_ID,
                VersionNumber: 1,
                Name: 'Q4 Advisory Brief',
                ContentMode: 'Text',
                Content: '# Brief\n[INTERNAL] Keep discount floor at 15%.\nContact: lead@meridian.com\nClient milestone ready.',
                UserID: PROMOTER_ID,
            },
            {
                ID: VERSION_OTHER_ID,
                ArtifactID: OTHER_ARTIFACT_ID,
                VersionNumber: 1,
                Name: 'Unrelated Doc',
                ContentMode: 'Text',
                Content: 'Other artifact content',
                UserID: PROMOTER_ID,
            },
        ],
        'MJ: Artifact Types': [{ ID: MARKDOWN_TYPE_ID, Name: 'Markdown Document' }],
        [SPACE_NOTICE_EVENT_ENTITY]: [],
    };

    const runOne = <T>(params: RunViewParams): RunViewResult<T> => {
        let rows = (tables[params.EntityName] ?? []).filter((r) => matchesFilter(r, params.ExtraFilter));
        if (params.OrderBy?.toLowerCase().includes('versionnumber desc')) {
            rows = [...rows].sort((a, b) => (b.VersionNumber ?? 0) - (a.VersionNumber ?? 0));
        }
        const limited = typeof params.MaxRows === 'number' && params.MaxRows > 0 ? rows.slice(0, params.MaxRows) : rows;
        return {
            Success: true,
            Results: limited as T[],
            UserViewRunID: '',
            RowCount: limited.length,
            TotalRowCount: rows.length,
            ExecutionTime: 1,
            ErrorMessage: '',
        };
    };

    const entityByNameMap: Record<string, EntityInfo> = {
        'MJ: Artifacts': { ID: ARTIFACTS_ENTITY_ID, Name: 'MJ: Artifacts' } as EntityInfo,
        'MJ_BizApps_Collaboration: Space Items': { ID: SPACE_ITEMS_ENTITY_ID, Name: 'MJ_BizApps_Collaboration: Space Items' } as EntityInfo,
    };

    const spaceItemSaveUsers: string[] = [];

    const provider: Partial<IMetadataProvider & IRunViewProvider> = {
        ProviderType: ProviderType.Database,
        Entities: Object.values(entityByNameMap),
        Authorizations: [],
        EntityByName: (name: string) => entityByNameMap[name],
        RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => runOne<T>(params),
        RunViews: async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => paramsList.map((p) => runOne(p)),
        GetEntityObject: async <T>(entityName: string, contextUser?: UserInfo): Promise<T> => {
            if (entityName === 'MJ_BizApps_Collaboration: Space Items' && contextUser?.ID) {
                spaceItemSaveUsers.push(contextUser.ID);
            }
            if (!tables[entityName]) {
                tables[entityName] = [];
            }
            return new GenericMockEntity(tables[entityName], nextId) as T;
        },
    };

    return { tables, spaceItemSaveUsers, provider: provider as IMetadataProvider & IRunViewProvider };
}

describe('MJ Docs Version Control & Share Check BaseRemotableOperation RPCs', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        ResetCollaborationShareCheckEnhancer();
    });

    it('registers all 7 Share Check & Doc version operations in ClassFactory', () => {
        LoadCollaborationShareCheckOperations();
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, SCAN_SHARE_CHECK_OPERATION_KEY),
        ).toBeInstanceOf(ScanSpaceItemForShareCheckOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, APPLY_SHARE_CHECK_OPERATION_KEY),
        ).toBeInstanceOf(ApplyShareCheckAndPromoteOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, UNSHARE_SPACE_ITEM_OPERATION_KEY),
        ).toBeInstanceOf(UnshareSpaceItemOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, SET_ACTIVE_AI_VERSION_OPERATION_KEY),
        ).toBeInstanceOf(SetActiveArtifactVersionForAIOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY),
        ).toBeInstanceOf(RollbackSpaceDocVersionOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, CREATE_SPACE_DOC_OPERATION_KEY),
        ).toBeInstanceOf(CreateSpaceDocOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, UPDATE_SPACE_DOC_OPERATION_KEY),
        ).toBeInstanceOf(UpdateSpaceDocOperation);
        expect(
            MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, DISCARD_SPACE_DOC_DRAFT_OPERATION_KEY),
        ).toBeInstanceOf(DiscardSpaceDocDraftOperation);
    });

    it('enforces CanPromoteBand on Scan/Apply+Promote/Unshare, forks redacted ArtifactID so unredacted v1 cannot be reached (B-P0-3), and records audit notices', async () => {
        const { tables, spaceItemSaveUsers, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);
        const participant = makeUser(PARTICIPANT_ID);

        // Participant without CanPromoteBand is refused
        await expect(
            runScanSpaceItemForShareCheck(provider, participant, { SpaceItemID: SPACE_ITEM_ID }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Staff with CanPromoteBand scans and gets heuristic findings + recipient breakdown
        // SPACE_ID has unseated Owner (...1199) + PROMOTER_ID (Team) = 2 internal, PARTICIPANT_ID (Shared) = 1 external
        const scan = await runScanSpaceItemForShareCheck(provider, promoter, { SpaceItemID: SPACE_ITEM_ID });
        expect(scan.scannerMode).toBe('heuristic');
        expect(scan.findings.length).toBe(2);
        expect(scan.recipientSummary.internalCount).toBe(2);
        expect(scan.recipientSummary.externalCount).toBe(1);

        // Optional AI enhancer hook switches scannerMode to ai-assisted
        RegisterCollaborationShareCheckEnhancer({
            Name: 'MockAiEnhancer',
            EnhanceFindings: async (req) => [...req.HeuristicFindings],
        });
        const aiScan = await runScanSpaceItemForShareCheck(provider, promoter, { SpaceItemID: SPACE_ITEM_ID });
        expect(aiScan.scannerMode).toBe('ai-assisted');

        // Apply redactions & promote to Shared -> FORKS a brand-new ArtifactID with clean VersionNumber = 1!
        const applied = await runApplyShareCheckAndPromote(provider, promoter, {
            SpaceItemID: SPACE_ITEM_ID,
            Findings: scan.findings.map((f) => ({ saysNow: f.saysNow, becomes: f.becomes, apply: true })),
        });
        expect(applied.Success).toBe(true);
        expect(applied.Band).toBe('Shared');
        expect(applied.CreatedNewVersion).toBe(true);
        expect(applied.ArtifactID.toLowerCase()).not.toBe(ARTIFACT_ID.toLowerCase());
        expect(applied.VersionNumber).toBe(1);
        expect(applied.RedactionsApplied).toBe(2);
        expect(applied.AuditNoticeID).not.toBeNull();
        // B-P0-1: SpaceItem loaded & saved using actingUser (promoter), NOT system user
        expect(spaceItemSaveUsers).toContain(PROMOTER_ID);

        const itemRow = tables['MJ_BizApps_Collaboration: Space Items'][0];
        expect(itemRow.Band).toBe('Shared');
        expect(itemRow.RecordID?.toLowerCase()).toBe(`id|${applied.ArtifactID.toLowerCase()}`);
        expect(itemRow.ArtifactVersionID?.toLowerCase()).toBe(applied.VersionID.toLowerCase());

        const forkedV1 = tables['MJ: Artifact Versions'].find((v) => v.ID.toLowerCase() === applied.VersionID.toLowerCase());
        expect(forkedV1?.ArtifactID?.toLowerCase()).toBe(applied.ArtifactID.toLowerCase());
        expect(forkedV1?.VersionNumber).toBe(1);
        expect(forkedV1?.Content).not.toContain('[INTERNAL]');
        expect(forkedV1?.Content).toContain('[REDACTED EMAIL]');
        expect(tables[SPACE_NOTICE_EVENT_ENTITY].length).toBe(1);

        // Critical B-P0-3 check: rollback or SetActiveAI targeting old unredacted Team VERSION_1_ID is FORBIDDEN!
        await expect(
            runRollbackSpaceDocVersion(provider, participant, {
                SpaceItemID: SPACE_ITEM_ID,
                TargetVersionID: VERSION_1_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        await expect(
            runSetActiveArtifactVersionForAI(provider, participant, {
                SpaceItemID: SPACE_ITEM_ID,
                ArtifactVersionID: VERSION_1_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Unshare moves item back to Team and logs audit notice
        const unshared = await runUnshareSpaceItem(provider, promoter, {
            SpaceItemID: SPACE_ITEM_ID,
            Reason: 'Revising appendix',
        });
        expect(unshared.Band).toBe('Team');
        expect(tables['MJ_BizApps_Collaboration: Space Items'][0].Band).toBe('Team');
        expect(tables[SPACE_NOTICE_EVENT_ENTITY].length).toBe(2);
    });

    it('verifies artifact version ownership on SetActiveArtifactVersionForAI and rolls back to vN+1', async () => {
        const { tables, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);

        // Cross-artifact version hijacking is strictly forbidden
        await expect(
            runSetActiveArtifactVersionForAI(provider, promoter, {
                SpaceItemID: SPACE_ITEM_ID,
                ArtifactVersionID: VERSION_OTHER_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        const rollback = await runRollbackSpaceDocVersion(provider, promoter, {
            SpaceItemID: SPACE_ITEM_ID,
            TargetVersionID: VERSION_1_ID,
        });
        expect(rollback.Success).toBe(true);
        expect(rollback.NewVersionNumber).toBe(2);
        expect(rollback.RolledBackFromVersionNumber).toBe(1);
        expect(rollback.ChangeNote).toBe('Rolled back to v1');

        const active = await runSetActiveArtifactVersionForAI(provider, promoter, {
            SpaceItemID: SPACE_ITEM_ID,
            ArtifactVersionID: VERSION_1_ID,
        });
        expect(active.ActiveVersionID.toLowerCase()).toBe(VERSION_1_ID);
        expect(tables['MJ_BizApps_Collaboration: Space Items'][0].ArtifactVersionID?.toLowerCase()).toBe(VERSION_1_ID);
    });

    it('creates a new Space MJ Doc defaulting to Team for staff and refusing Team creation by Shared participants', async () => {
        const { tables, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);
        const participant = makeUser(PARTICIPANT_ID);

        const created = await runCreateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            Title: 'Delivery Playbook',
            Content: '# Playbook\nInitial draft.',
            Folder: 'Working',
        });
        expect(created.Success).toBe(true);
        expect(created.Band).toBe('Team');
        expect(created.VersionNumber).toBe(1);
        expect(created.Folder).toBe('Working');

        const artifact = tables['MJ: Artifacts'].find((a) => a.ID.toLowerCase() === created.ArtifactID.toLowerCase());
        expect(artifact?.DelegateEntityID).toBe(SPACE_ITEMS_ENTITY_ID);
        expect(artifact?.DelegateRecordID?.toLowerCase()).toBe(created.SpaceItemID.toLowerCase());

        await expect(
            runCreateSpaceDoc(provider, participant, {
                SpaceID: SPACE_ID,
                Title: 'Attempted Team Doc',
                Band: 'Team',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // B-P0-3: Invalid Band returns INVALID_INPUT; Team contributor lacking CanPromoteBand cannot publish directly to Shared
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '88888888-8888-4888-8888-888888888803',
            SpaceID: SPACE_ID,
            UserID: TEAM_NOPROMOTE_ID,
            SpaceRoleTypeID: ROLE_TEAM_NOPROMOTE_ID,
            Band: 'Team',
            Status: 'Active',
        });
        const teamNoPromote = makeUser(TEAM_NOPROMOTE_ID);
        await expect(
            runCreateSpaceDoc(provider, promoter, {
                SpaceID: SPACE_ID,
                Title: 'Bad Band Doc',
                Band: 'Public' as 'Shared',
            }),
        ).rejects.toMatchObject({ ResultCode: 'INVALID_INPUT' });
        await expect(
            runCreateSpaceDoc(provider, teamNoPromote, {
                SpaceID: SPACE_ID,
                Title: 'Escalated Shared Doc',
                Band: 'Shared',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });

    it('implements Collaboration.UpdateSpaceDoc (F-P0-3) and enforces band, read-only, non-artifact, and pre-promotion version guards (B-P0-3)', async () => {
        const { tables, spaceItemSaveUsers, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);
        const participant = makeUser(PARTICIPANT_ID);

        // Create a Team doc and edit via UpdateSpaceDoc
        const doc = await runCreateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            Title: 'Initial Title',
            Content: 'Draft v1',
            Band: 'Team',
        });

        // Shared caller cannot edit a Team doc via UpdateSpaceDoc
        await expect(
            runUpdateSpaceDoc(provider, participant, {
                SpaceID: SPACE_ID,
                SpaceItemID: doc.SpaceItemID,
                Content: 'Hijacked edit',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Outsider cannot edit
        await expect(
            runUpdateSpaceDoc(provider, makeUser(OUTSIDER_ID), {
                SpaceID: SPACE_ID,
                SpaceItemID: doc.SpaceItemID,
                Content: 'Outsider edit',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Promoter updates Content, Title, and ChangeNote via invokeCollaborationUpdateSpaceDocOperation -> v2
        const updated = await invokeCollaborationUpdateSpaceDocOperation(
            {
                SpaceID: SPACE_ID,
                SpaceItemID: doc.SpaceItemID,
                Content: 'Updated v2 body',
                Title: 'Revised Title',
                ChangeNote: 'Added executive pricing guardrail',
            },
            provider,
            promoter,
        );
        expect(updated.Success).toBe(true);
        expect(updated.VersionNumber).toBe(2);
        expect(updated.Title).toBe('Revised Title');
        expect(spaceItemSaveUsers).toContain(PROMOTER_ID);
        const updatedArtifact = tables['MJ: Artifacts'].find(
            (a) => a.ID.toLowerCase() === doc.ArtifactID.toLowerCase(),
        );
        expect(updatedArtifact?.Name).toBe('Revised Title');
        const updatedVersion = tables['MJ: Artifact Versions'].find(
            (v) => v.ID.toLowerCase() === updated.ArtifactVersionID.toLowerCase(),
        );
        expect(updatedVersion?.Description).toBe('Added executive pricing guardrail');

        // Blank ChangeNote persists null Description rather than whitespace
        const updatedBlankNote = await runUpdateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            SpaceItemID: doc.SpaceItemID,
            Content: 'Updated v3 body',
            ChangeNote: '   ',
        });
        const v3Row = tables['MJ: Artifact Versions'].find(
            (v) => v.ID.toLowerCase() === updatedBlankNote.ArtifactVersionID.toLowerCase(),
        );
        expect(v3Row?.Description).toBeNull();

        // Pre-promotion __mj_CreatedAt guard blocks Shared participant from rolling back / pinning legacy Team v1 after promotion
        const legacyItem = tables['MJ_BizApps_Collaboration: Space Items'].find(
            (i) => i.ID.toLowerCase() === SPACE_ITEM_ID.toLowerCase(),
        )!;
        legacyItem.Band = 'Shared';
        legacyItem.PromotedAt = new Date('2026-12-10T12:00:00.000Z');
        tables['MJ: Artifact Versions'][0].__mj_CreatedAt = '2026-12-10T11:00:00.000Z';
        const v2PostPromoId = '66666666-6666-4666-8666-666666666602';
        tables['MJ: Artifact Versions'].push({
            ID: v2PostPromoId,
            ArtifactID: ARTIFACT_ID,
            VersionNumber: 2,
            Name: 'Q4 Advisory Brief',
            ContentMode: 'Text',
            Content: 'Clean post-promotion shared content',
            UserID: PROMOTER_ID,
            __mj_CreatedAt: '2026-12-10T12:05:00.000Z',
        });
        legacyItem.ArtifactVersionID = v2PostPromoId;

        await expect(
            runSetActiveArtifactVersionForAI(provider, participant, {
                SpaceItemID: SPACE_ITEM_ID,
                ArtifactVersionID: VERSION_1_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        await expect(
            runRollbackSpaceDocVersion(provider, participant, {
                SpaceItemID: SPACE_ITEM_ID,
                TargetVersionID: VERSION_1_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Post-promotion version IS permitted for Shared contributor
        const okPin = await runSetActiveArtifactVersionForAI(provider, participant, {
            SpaceItemID: SPACE_ITEM_ID,
            ArtifactVersionID: v2PostPromoId,
        });
        expect(okPin.VersionNumber).toBe(2);

        // Non-artifact SpaceItem EntityID fails VALIDATION_ERROR across RPCs
        const nonArtifactItemId = '77777777-7777-4777-8777-777777777788';
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: nonArtifactItemId,
            SpaceID: SPACE_ID,
            EntityID: NON_ARTIFACT_ENTITY_ID,
            RecordID: `ID|${ARTIFACT_ID}`,
            Band: 'Shared',
            Folder: null,
            ArtifactVersionID: VERSION_1_ID,
        });
        await expect(
            runScanSpaceItemForShareCheck(provider, promoter, { SpaceItemID: nonArtifactItemId }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });
        await expect(
            runUpdateSpaceDoc(provider, promoter, {
                SpaceID: SPACE_ID,
                SpaceItemID: nonArtifactItemId,
                Content: 'Should reject',
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });
    });

    it('enforces nearest-seat-wins child narrowing and closed/hidden ancestor blocking (B-P0-4)', async () => {
        const { tables, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);

        // Parent space owned by PROMOTER_ID; Child inherits membership, EXCEPT PROMOTER_ID has a direct Shared Participant seat on Child!
        tables['MJ_BizApps_Collaboration: Spaces'].push(
            {
                ID: PARENT_SPACE_ID,
                ParentID: null,
                OwnerID: PROMOTER_ID,
                InheritsMembership: true,
                StatusID: null,
                ClosedAt: null,
            },
            {
                ID: CHILD_SPACE_ID,
                ParentID: PARENT_SPACE_ID,
                OwnerID: '11111111-1111-4111-8111-111111111199',
                InheritsMembership: true,
                StatusID: null,
                ClosedAt: null,
            },
        );
        tables['MJ_BizApps_Collaboration: Space Members'].push(
            {
                ID: '88888888-8888-4888-8888-888888888811',
                SpaceID: PARENT_SPACE_ID,
                UserID: PROMOTER_ID,
                SpaceRoleTypeID: ROLE_PROMOTER_ID,
                Band: 'Team',
                Status: 'Active',
            },
            {
                ID: '88888888-8888-4888-8888-888888888812',
                SpaceID: CHILD_SPACE_ID,
                UserID: PROMOTER_ID,
                SpaceRoleTypeID: ROLE_PARTICIPANT_ID,
                Band: 'Shared',
                Status: 'Active',
            },
        );
        const childOwnerId = '11111111-1111-4111-8111-111111111199';
        const childItemId = '77777777-7777-4777-8777-777777777711';
        const childArtifactId = '55555555-5555-4555-8555-555555555511';
        const childVersionId = '66666666-6666-4666-8666-666666666611';
        tables['MJ: Artifacts'].push({
            ID: childArtifactId,
            Name: 'Child Space Doc',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: childOwnerId,
            DelegateEntityID: SPACE_ITEMS_ENTITY_ID,
            DelegateRecordID: childItemId,
        });
        tables['MJ: Artifact Versions'].push({
            ID: childVersionId,
            ArtifactID: childArtifactId,
            VersionNumber: 1,
            Name: 'Child Space Doc',
            ContentMode: 'Text',
            Content: '# Child\n[INTERNAL] Margin note.',
            UserID: childOwnerId,
        });
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: childItemId,
            SpaceID: CHILD_SPACE_ID,
            EntityID: ARTIFACTS_ENTITY_ID,
            RecordID: `ID|${childArtifactId}`,
            Band: 'Team',
            Folder: null,
            ArtifactVersionID: childVersionId,
        });

        // Child Shared seat MUST override Parent Owner/Promoter seat!
        await expect(
            runScanSpaceItemForShareCheck(provider, promoter, { SpaceItemID: childItemId }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        await expect(
            runCreateSpaceDoc(provider, promoter, {
                SpaceID: CHILD_SPACE_ID,
                Title: 'Should Not Land In Team',
                Band: 'Team',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Check computeRecipientSummary nearest-seat-wins via Scan on a child item scanned by an Owner on Child
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '88888888-8888-4888-8888-888888888813',
            SpaceID: CHILD_SPACE_ID,
            UserID: childOwnerId,
            SpaceRoleTypeID: ROLE_PROMOTER_ID,
            Band: 'Team',
            Status: 'Active',
        });
        const scanChild = await runScanSpaceItemForShareCheck(provider, makeUser(childOwnerId), {
            SpaceItemID: childItemId,
        });
        // childOwnerId is Team (1) and PROMOTER_ID narrowed to Shared on child is Outside (1)!
        expect(scanChild.recipientSummary.internalCount).toBe(1);
        expect(scanChild.recipientSummary.externalCount).toBe(1);

        // Closed ancestor makes inherited Child read-only and blocks writes!
        const inheritedOnlyChildId = '44444444-4444-4444-8444-444444444412';
        tables['MJ_BizApps_Collaboration: Spaces'].push({
            ID: inheritedOnlyChildId,
            ParentID: PARENT_SPACE_ID,
            OwnerID: childOwnerId,
            InheritsMembership: true,
            StatusID: null,
            ClosedAt: null,
        });
        const parentRow = tables['MJ_BizApps_Collaboration: Spaces'].find(
            (s) => s.ID.toLowerCase() === PARENT_SPACE_ID.toLowerCase(),
        )!;
        parentRow.StatusID = STATUS_CLOSED_ID;
        parentRow.ClosedAt = '2026-12-01T00:00:00.000Z';

        await expect(
            runCreateSpaceDoc(provider, promoter, {
                SpaceID: inheritedOnlyChildId,
                Title: 'Closed Ancestor Blocks',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Hidden (Archived) ancestor completely blocks reach for inherited members!
        parentRow.StatusID = STATUS_ARCHIVED_ID;
        await expect(
            runCreateSpaceDoc(provider, promoter, {
                SpaceID: inheritedOnlyChildId,
                Title: 'Archived Ancestor Blocks',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });

    it('blocks UpdateSpaceDoc and RollbackSpaceDocVersion on undelegated read-only artifacts owned by another user (PR #85 blocking security probe)', async () => {
        const { tables, provider } = createHarness();
        const participant = makeUser(PARTICIPANT_ID);
        const externalOwnerId = '11111111-1111-4111-8111-111111111177';
        const externalOwner = makeUser(externalOwnerId);
        const externalArtifactId = '55555555-5555-4555-8555-555555555577';
        const externalVersion1Id = '66666666-6666-4666-8666-666666666677';
        const filedSharedItemId = '77777777-7777-4777-8777-777777777777';

        // Artifact owned by another user, with NO delegate to this SpaceItem, filed into the space as Shared
        tables['MJ: Artifacts'].push({
            ID: externalArtifactId,
            Name: 'Original Read-Only Doc',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: externalOwnerId,
            DelegateEntityID: null,
            DelegateRecordID: null,
        });
        tables['MJ: Artifact Versions'].push({
            ID: externalVersion1Id,
            ArtifactID: externalArtifactId,
            VersionNumber: 1,
            Name: 'Original Read-Only Doc',
            ContentMode: 'Text',
            Content: 'original content',
            UserID: externalOwnerId,
            __mj_CreatedAt: '2026-12-10T12:00:00.000Z',
        });
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: filedSharedItemId,
            SpaceID: SPACE_ID,
            EntityID: ARTIFACTS_ENTITY_ID,
            RecordID: `ID|${externalArtifactId}`,
            Band: 'Shared',
            Folder: 'Deliverables',
            ArtifactVersionID: externalVersion1Id,
            PromotedAt: null,
            PromotedByUserID: null,
        });

        // Shared contributor MUST be blocked from overwriting/renaming or rolling back an undelegated artifact they cannot edit!
        await expect(
            runUpdateSpaceDoc(provider, participant, {
                SpaceID: SPACE_ID,
                SpaceItemID: filedSharedItemId,
                Title: 'Renamed By Participant',
                Content: 'overwritten by participant',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        await expect(
            runRollbackSpaceDocVersion(provider, participant, {
                SpaceItemID: filedSharedItemId,
                TargetVersionID: externalVersion1Id,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // SetActiveArtifactVersionForAI MUST ALSO block undelegated artifacts the caller cannot edit!
        const externalVersion2Id = '66666666-6666-4666-8666-666666666678';
        tables['MJ: Artifact Versions'].push({
            ID: externalVersion2Id,
            ArtifactID: externalArtifactId,
            VersionNumber: 2,
            Name: 'Original Read-Only Doc',
            ContentMode: 'Text',
            Content: 'second version',
            UserID: externalOwnerId,
            __mj_CreatedAt: '2026-12-10T13:00:00.000Z',
        });
        await expect(
            runSetActiveArtifactVersionForAI(provider, participant, {
                SpaceItemID: filedSharedItemId,
                ArtifactVersionID: externalVersion2Id,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Verify artifact name, version list, and active SpaceItem.ArtifactVersionID are completely untouched!
        const untouchedArtifact = tables['MJ: Artifacts'].find((a) => a.ID === externalArtifactId)!;
        const untouchedVersions = tables['MJ: Artifact Versions'].filter((v) => v.ArtifactID === externalArtifactId);
        const untouchedItem = tables['MJ_BizApps_Collaboration: Space Items'].find((i) => i.ID === filedSharedItemId)!;
        expect(untouchedArtifact.Name).toBe('Original Read-Only Doc');
        expect(untouchedVersions.length).toBe(2);
        expect(untouchedVersions[0].Content).toBe('original content');
        expect(untouchedItem.ArtifactVersionID).toBe(externalVersion1Id);

        // Artifact delegated to a DIFFERENT SpaceItem MUST also be rejected by Update AND SetActiveArtifactVersionForAI!
        untouchedArtifact.DelegateEntityID = SPACE_ITEMS_ENTITY_ID;
        untouchedArtifact.DelegateRecordID = SPACE_ITEM_ID; // different item!
        await expect(
            runUpdateSpaceDoc(provider, participant, {
                SpaceID: SPACE_ID,
                SpaceItemID: filedSharedItemId,
                Content: 'wrong delegate attempt',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        await expect(
            runSetActiveArtifactVersionForAI(provider, participant, {
                SpaceItemID: filedSharedItemId,
                ArtifactVersionID: externalVersion2Id,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // The artifact's own author (who also has space contribute access) CAN edit and switch active version!
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '88888888-8888-4888-8888-888888888877',
            SpaceID: SPACE_ID,
            UserID: externalOwnerId,
            SpaceRoleTypeID: ROLE_PARTICIPANT_ID,
            Band: 'Shared',
            Status: 'Active',
        });
        untouchedArtifact.DelegateEntityID = null;
        untouchedArtifact.DelegateRecordID = null;
        const ownerPinned = await runSetActiveArtifactVersionForAI(provider, externalOwner, {
            SpaceItemID: filedSharedItemId,
            ArtifactVersionID: externalVersion2Id,
        });
        expect(ownerPinned.Success).toBe(true);
        expect(ownerPinned.ActiveVersionID).toBe(externalVersion2Id);
        const ownerUpdated = await runUpdateSpaceDoc(provider, externalOwner, {
            SpaceID: SPACE_ID,
            SpaceItemID: filedSharedItemId,
            Title: 'Author Updated Title',
            Content: 'author edit',
        });
        expect(ownerUpdated.Success).toBe(true);
        expect(ownerUpdated.VersionNumber).toBe(3);

        // Once delegated to THIS exact SpaceItem, the Shared contributor CAN update, switch active version, and roll back!
        const delegatedTarget = tables['MJ: Artifacts'].find((a) => a.ID === externalArtifactId)!;
        delegatedTarget.DelegateEntityID = SPACE_ITEMS_ENTITY_ID;
        delegatedTarget.DelegateRecordID = filedSharedItemId;
        const delegatedPinned = await runSetActiveArtifactVersionForAI(provider, participant, {
            SpaceItemID: filedSharedItemId,
            ArtifactVersionID: externalVersion1Id,
        });
        expect(delegatedPinned.Success).toBe(true);
        expect(delegatedPinned.ActiveVersionID).toBe(externalVersion1Id);
        const delegatedUpdate = await runUpdateSpaceDoc(provider, participant, {
            SpaceID: SPACE_ID,
            SpaceItemID: filedSharedItemId,
            Content: 'delegated contributor edit',
        });
        expect(delegatedUpdate.Success).toBe(true);
        expect(delegatedUpdate.VersionNumber).toBe(4);

        const delegatedRollback = await runRollbackSpaceDocVersion(provider, participant, {
            SpaceItemID: filedSharedItemId,
            TargetVersionID: externalVersion1Id,
        });
        expect(delegatedRollback.Success).toBe(true);
        expect(delegatedRollback.NewVersionNumber).toBe(5);
    });

    it('enforces Unshare CanPromoteBand, SetActiveAI Team-band, and Rollback contribute guards (PR #85 mutation coverage)', async () => {
        const { tables, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);
        const participant = makeUser(PARTICIPANT_ID);
        const teamNoPromote = makeUser(TEAM_NOPROMOTE_ID);
        const guest = makeUser(GUEST_ID);

        tables['MJ_BizApps_Collaboration: Space Members'].push(
            {
                ID: '88888888-8888-4888-8888-888888888805',
                SpaceID: SPACE_ID,
                UserID: TEAM_NOPROMOTE_ID,
                SpaceRoleTypeID: ROLE_TEAM_NOPROMOTE_ID,
                Band: 'Team',
                Status: 'Active',
            },
            {
                ID: '88888888-8888-4888-8888-888888888806',
                SpaceID: SPACE_ID,
                UserID: GUEST_ID,
                SpaceRoleTypeID: ROLE_GUEST_ID,
                Band: 'Shared',
                Status: 'Active',
            },
        );

        // 1. SetActiveArtifactVersionForAI Team-band guard: Shared contributor cannot pin a Team-band item
        await expect(
            runSetActiveArtifactVersionForAI(provider, participant, {
                SpaceItemID: SPACE_ITEM_ID,
                ArtifactVersionID: VERSION_1_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Promote item to Shared so we can test Unshare & Rollback contribute guards
        const itemRow = tables['MJ_BizApps_Collaboration: Space Items'].find((i) => i.ID === SPACE_ITEM_ID)!;
        itemRow.Band = 'Shared';

        // 2. RollbackSpaceDocVersion contribute guard: read-only guest with reach cannot roll back a Shared item
        await expect(
            runRollbackSpaceDocVersion(provider, guest, {
                SpaceItemID: SPACE_ITEM_ID,
                TargetVersionID: VERSION_1_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 3. UnshareSpaceItem CanPromoteBand guard: Team contributor without CanPromoteBand is FORBIDDEN; promoter succeeds
        await expect(
            runUnshareSpaceItem(provider, teamNoPromote, {
                SpaceItemID: SPACE_ITEM_ID,
                Reason: 'Unauthorized unshare',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        expect(itemRow.Band).toBe('Shared');

        const unshared = await runUnshareSpaceItem(provider, promoter, {
            SpaceItemID: SPACE_ITEM_ID,
            Reason: 'Pull back to Team',
        });
        expect(unshared.Success).toBe(true);
        expect(unshared.Band).toBe('Team');
        expect(
            tables['MJ_BizApps_Collaboration: Space Items'].find((i) => i.ID === SPACE_ITEM_ID)?.Band,
        ).toBe('Team');
    });

    it('blocks Share Check read and fork-takeover on private undelegated artifacts owned by another user (REQ #1)', async () => {
        const { tables, provider } = createHarness();
        const ownerUserAId = '11111111-1111-4111-8111-111111111171';
        const promoterUserB = makeUser(PROMOTER_ID);
        const privateArtifactId = '55555555-5555-4555-8555-555555555571';
        const privateVersionId = '66666666-6666-4666-8666-666666666671';
        const filedTeamItemId = '77777777-7777-4777-8777-777777777771';

        // User A owns a private undelegated artifact filed into the space as Team
        tables['MJ: Artifacts'].push({
            ID: privateArtifactId,
            Name: 'User A Private Margin Sheet',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: ownerUserAId,
            DelegateEntityID: null,
            DelegateRecordID: null,
        });
        tables['MJ: Artifact Versions'].push({
            ID: privateVersionId,
            ArtifactID: privateArtifactId,
            VersionNumber: 1,
            Name: 'User A Private Margin Sheet',
            ContentMode: 'Text',
            Content: 'CONFIDENTIAL: Internal margin is 42%. Secret token: TOP-SECRET-PAYLOAD.',
            UserID: ownerUserAId,
        });
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: filedTeamItemId,
            SpaceID: SPACE_ID,
            EntityID: ARTIFACTS_ENTITY_ID,
            RecordID: `ID|${privateArtifactId}`,
            Band: 'Team',
            Folder: 'Working',
            ArtifactVersionID: privateVersionId,
        });

        const artifactCountBefore = tables['MJ: Artifacts'].length;
        const versionCountBefore = tables['MJ: Artifact Versions'].length;

        // 1. User B (even with CanPromoteBand) CANNOT scan User A's private undelegated artifact (zero content leaked)
        await expect(
            runScanSpaceItemForShareCheck(provider, promoterUserB, { SpaceItemID: filedTeamItemId }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 2. User B CANNOT fork-takeover via ApplyShareCheckAndPromote (with redaction OR zero redactions)
        await expect(
            runApplyShareCheckAndPromote(provider, promoterUserB, {
                SpaceItemID: filedTeamItemId,
                Findings: [{ saysNow: 'CONFIDENTIAL', becomes: 'CONFIDENTIAL', apply: true }],
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        await expect(
            runApplyShareCheckAndPromote(provider, promoterUserB, {
                SpaceItemID: filedTeamItemId,
                Findings: [],
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // Zero forked artifacts or versions created; SpaceItem remains Team pointing to original artifact
        expect(tables['MJ: Artifacts'].length).toBe(artifactCountBefore);
        expect(tables['MJ: Artifact Versions'].length).toBe(versionCountBefore);
        const itemAfter = tables['MJ_BizApps_Collaboration: Space Items'].find((i) => i.ID === filedTeamItemId)!;
        expect(itemAfter.Band).toBe('Team');
        expect(itemAfter.RecordID).toBe(`ID|${privateArtifactId}`);

        // 3. Fail-closed on ResolvePermissions error
        const permSpy = vi
            .spyOn(ArtifactPermissionEngine.Instance, 'ResolvePermissions')
            .mockRejectedValueOnce(new Error('Simulated permission service outage'));
        await expect(
            runScanSpaceItemForShareCheck(provider, promoterUserB, { SpaceItemID: filedTeamItemId }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
        expect(permSpy).toHaveBeenCalledTimes(1);

        // 4. Explicit CanRead grants Scan, while lacking CanShare still blocks ApplyShareCheckAndPromote
        permSpy.mockResolvedValue({
            ArtifactID: privateArtifactId,
            CanRead: true,
            CanEdit: false,
            CanDelete: false,
            CanShare: false,
            Source: 'ArtifactPermission',
            Reason: 'Explicit Read grant only',
        });
        const allowedScan = await runScanSpaceItemForShareCheck(provider, promoterUserB, {
            SpaceItemID: filedTeamItemId,
        });
        expect(allowedScan.artifactId.toLowerCase()).toBe(privateArtifactId);
        await expect(
            runApplyShareCheckAndPromote(provider, promoterUserB, {
                SpaceItemID: filedTeamItemId,
                Findings: [],
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 5. Explicit CanShare grants ApplyShareCheckAndPromote
        permSpy.mockResolvedValue({
            ArtifactID: privateArtifactId,
            CanRead: true,
            CanEdit: false,
            CanDelete: false,
            CanShare: true,
            Source: 'ArtifactPermission',
            Reason: 'Explicit Share grant',
        });
        const promoted = await runApplyShareCheckAndPromote(provider, promoterUserB, {
            SpaceItemID: filedTeamItemId,
            Findings: [{ saysNow: 'TOP-SECRET-PAYLOAD', becomes: '[REDACTED]', apply: true }],
        });
        expect(promoted.Success).toBe(true);
        expect(promoted.Band).toBe('Shared');
    });

    it('includes a space owner without an explicit SpaceMember row in computeRecipientSummary internalCount (Nit #3)', async () => {
        const { tables, provider } = createHarness();
        const standaloneSpaceId = '44444444-4444-4444-8444-444444444455';
        const unseatedOwnerId = '11111111-1111-4111-8111-111111111155';
        const standaloneArtifactId = '55555555-5555-4555-8555-555555555555';
        const standaloneVersionId = '66666666-6666-4666-8666-666666666655';
        const standaloneItemId = '77777777-7777-4777-8777-777777777755';

        tables['MJ_BizApps_Collaboration: Spaces'].push({
            ID: standaloneSpaceId,
            ParentID: null,
            OwnerID: unseatedOwnerId,
            InheritsMembership: false,
            StatusID: null,
        });
        // ONLY 1 Shared participant has a SpaceMember row; the Owner has NO SpaceMember row!
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '88888888-8888-4888-8888-888888888855',
            SpaceID: standaloneSpaceId,
            UserID: PARTICIPANT_ID,
            SpaceRoleTypeID: ROLE_PARTICIPANT_ID,
            Band: 'Shared',
            Status: 'Active',
        });
        tables['MJ: Artifacts'].push({
            ID: standaloneArtifactId,
            Name: 'Owner Standalone Doc',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: unseatedOwnerId,
            DelegateEntityID: SPACE_ITEMS_ENTITY_ID,
            DelegateRecordID: standaloneItemId,
        });
        tables['MJ: Artifact Versions'].push({
            ID: standaloneVersionId,
            ArtifactID: standaloneArtifactId,
            VersionNumber: 1,
            Name: 'Owner Standalone Doc',
            ContentMode: 'Text',
            Content: 'Clean summary ready to share.',
            UserID: unseatedOwnerId,
        });
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: standaloneItemId,
            SpaceID: standaloneSpaceId,
            EntityID: ARTIFACTS_ENTITY_ID,
            RecordID: `ID|${standaloneArtifactId}`,
            Band: 'Team',
            Folder: null,
            ArtifactVersionID: standaloneVersionId,
        });

        const scan = await runScanSpaceItemForShareCheck(provider, makeUser(unseatedOwnerId), {
            SpaceItemID: standaloneItemId,
        });
        expect(scan.recipientSummary.internalCount).toBe(1);
        expect(scan.recipientSummary.externalCount).toBe(1);
        expect(scan.recipientSummary.totalCount).toBe(2);
        expect(scan.recipientSummary.label).toBe('1 team · 1 outside');
    });

    it('discards a single-version SpaceDoc draft atomically without orphan artifacts and refuses multi-version docs', async () => {
        const { tables, provider } = createHarness();
        const participant = makeUser(PARTICIPANT_ID);
        const promoter = makeUser(PROMOTER_ID);

        // Shared contributor creates a new draft doc
        const created = await runCreateSpaceDoc(provider, participant, {
            SpaceID: SPACE_ID,
            Title: 'Scratch Draft',
            Content: '# Scratch Draft\n\n',
            Band: 'Shared',
        });
        expect(tables['MJ_BizApps_Collaboration: Space Items'].some((r) => r['ID'] === created.SpaceItemID)).toBe(true);
        expect(tables['MJ: Artifacts'].some((r) => r['ID'] === created.ArtifactID)).toBe(true);
        expect(tables['MJ: Artifact Versions'].some((r) => r['ArtifactID'] === created.ArtifactID)).toBe(true);

        // Discarding removes SpaceItem + Artifact Version + Artifact cleanly (zero orphans)
        const discarded = await runDiscardSpaceDocDraft(provider, participant, {
            SpaceID: SPACE_ID,
            SpaceItemID: created.SpaceItemID,
        });
        expect(discarded.Success).toBe(true);
        expect(tables['MJ_BizApps_Collaboration: Space Items'].some((r) => r['ID'] === created.SpaceItemID)).toBe(false);
        expect(tables['MJ: Artifacts'].some((r) => r['ID'] === created.ArtifactID)).toBe(false);
        expect(tables['MJ: Artifact Versions'].some((r) => r['ArtifactID'] === created.ArtifactID)).toBe(false);

        // Create a second doc and save v2 -> multi-version doc MUST be refused
        const multi = await runCreateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            Title: 'Established Doc',
            Content: 'v1',
            Band: 'Team',
        });
        await runUpdateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            SpaceItemID: multi.SpaceItemID,
            Content: 'v2',
        });
        await expect(
            runDiscardSpaceDocDraft(provider, promoter, {
                SpaceID: SPACE_ID,
                SpaceItemID: multi.SpaceItemID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });
    });

    it('unfiles only the SpaceItem without deleting undelegated or shared Artifacts, and surfaces delete failures instead of swallowing (B-P0-3)', async () => {
        const { tables, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);

        // 1. Undelegated Artifact authored by promoter: discard removes ONLY SpaceItem, preserves Artifact & Version
        const undelegatedArtifactId = '55555555-5555-4555-8555-555555555571';
        const undelegatedVersionId = '66666666-6666-4666-8666-666666666671';
        const undelegatedItemId = '77777777-7777-4777-8777-777777777771';
        tables['MJ: Artifacts'].push({
            ID: undelegatedArtifactId,
            Name: 'Personal Artifact',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: PROMOTER_ID,
            DelegateEntityID: null,
            DelegateRecordID: null,
        });
        tables['MJ: Artifact Versions'].push({
            ID: undelegatedVersionId,
            ArtifactID: undelegatedArtifactId,
            VersionNumber: 1,
            Name: 'Personal Artifact',
            ContentMode: 'Text',
            Content: 'Keep me intact',
            UserID: PROMOTER_ID,
        });
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: undelegatedItemId,
            SpaceID: SPACE_ID,
            EntityID: ARTIFACTS_ENTITY_ID,
            RecordID: `ID|${undelegatedArtifactId}`,
            Band: 'Team',
            ArtifactVersionID: undelegatedVersionId,
        });

        const unfileRes = await runDiscardSpaceDocDraft(provider, promoter, {
            SpaceID: SPACE_ID,
            SpaceItemID: undelegatedItemId,
        });
        expect(unfileRes.Success).toBe(true);
        expect(tables['MJ_BizApps_Collaboration: Space Items'].some((r) => r['ID'] === undelegatedItemId)).toBe(false);
        expect(tables['MJ: Artifacts'].some((r) => r['ID'] === undelegatedArtifactId)).toBe(true);
        expect(tables['MJ: Artifact Versions'].some((r) => r['ID'] === undelegatedVersionId)).toBe(true);

        // 2. Delegated to item A, ALSO referenced by item B -> discard item A preserves Artifact & Version
        const sharedArtifactId = '55555555-5555-4555-8555-555555555572';
        const sharedVersionId = '66666666-6666-4666-8666-666666666672';
        const itemAId = '77777777-7777-4777-8777-777777777772';
        const itemBId = '77777777-7777-4777-8777-777777777773';
        tables['MJ: Artifacts'].push({
            ID: sharedArtifactId,
            Name: 'Cross-Space Artifact',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: PROMOTER_ID,
            DelegateEntityID: SPACE_ITEMS_ENTITY_ID,
            DelegateRecordID: itemAId,
        });
        tables['MJ: Artifact Versions'].push({
            ID: sharedVersionId,
            ArtifactID: sharedArtifactId,
            VersionNumber: 1,
            Name: 'Cross-Space Artifact',
            ContentMode: 'Text',
            Content: 'Referenced by item B',
            UserID: PROMOTER_ID,
        });
        tables['MJ_BizApps_Collaboration: Space Items'].push(
            {
                ID: itemAId,
                SpaceID: SPACE_ID,
                EntityID: ARTIFACTS_ENTITY_ID,
                RecordID: `ID|${sharedArtifactId}`,
                Band: 'Team',
                ArtifactVersionID: sharedVersionId,
            },
            {
                ID: itemBId,
                SpaceID: SPACE_ID,
                EntityID: ARTIFACTS_ENTITY_ID,
                RecordID: `ID|${sharedArtifactId}`,
                Band: 'Team',
                ArtifactVersionID: sharedVersionId,
            },
        );
        await runDiscardSpaceDocDraft(provider, promoter, {
            SpaceID: SPACE_ID,
            SpaceItemID: itemAId,
        });
        expect(tables['MJ_BizApps_Collaboration: Space Items'].some((r) => r['ID'] === itemAId)).toBe(false);
        expect(tables['MJ: Artifacts'].some((r) => r['ID'] === sharedArtifactId)).toBe(true);
        expect(tables['MJ: Artifact Versions'].some((r) => r['ID'] === sharedVersionId)).toBe(true);

        // 3. Referenced by MJ: Collection Artifacts -> preserves Artifact & Version
        const collDraft = await runCreateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            Title: 'Collected Draft',
            Content: 'Saved in collection',
            Band: 'Team',
        });
        const collVerId = tables['MJ: Artifact Versions'].find((v) => v['ArtifactID'] === collDraft.ArtifactID)?.ID as string;
        const origEntityByName = provider.EntityByName.bind(provider);
        provider.EntityByName = (name: string) => {
            if (name === 'MJ: Collection Artifacts') {
                return { ID: '33333333-3333-4333-8333-333333333311', Name: name } as EntityInfo;
            }
            return origEntityByName(name);
        };
        tables['MJ: Collection Artifacts'] = [
            { ID: '88888888-8888-4888-8888-888888888871', ArtifactVersionID: collVerId },
        ];
        await runDiscardSpaceDocDraft(provider, promoter, {
            SpaceID: SPACE_ID,
            SpaceItemID: collDraft.SpaceItemID,
        });
        expect(tables['MJ_BizApps_Collaboration: Space Items'].some((r) => r['ID'] === collDraft.SpaceItemID)).toBe(false);
        expect(tables['MJ: Artifacts'].some((r) => r['ID'] === collDraft.ArtifactID)).toBe(true);

        // 4. Delete failure on ArtifactVersion surfaces EXECUTION_ERROR instead of silently swallowing
        tables['MJ: Collection Artifacts'] = [];
        const errDraft = await runCreateSpaceDoc(provider, promoter, {
            SpaceID: SPACE_ID,
            Title: 'Failing Delete Draft',
            Content: 'Draft',
            Band: 'Team',
        });
        const origGetEntity = provider.GetEntityObject.bind(provider);
        provider.GetEntityObject = (async <T>(entityName: string, contextUser?: UserInfo): Promise<T> => {
            const obj = await origGetEntity(entityName, contextUser);
            if (entityName === 'MJ: Artifact Versions') {
                const verMock = obj as GenericMockEntity;
                verMock.Delete = async () => {
                    verMock.LatestResult = {
                        CompleteMessage: 'Simulated FK lock on ArtifactVersion',
                    };
                    return false;
                };
            }
            return obj as T;
        }) as IMetadataProvider['GetEntityObject'];

        await expect(
            runDiscardSpaceDocDraft(provider, promoter, {
                SpaceID: SPACE_ID,
                SpaceItemID: errDraft.SpaceItemID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'EXECUTION_ERROR' });
        expect(tables['MJ_BizApps_Collaboration: Space Items'].some((r) => r['ID'] === errDraft.SpaceItemID)).toBe(true);
    });

    it('rejects SetActiveArtifactVersionForAI when a file-backed SpaceItem targets an ArtifactVersion with null FileID', async () => {
        const { tables, provider } = createHarness();
        const promoter = makeUser(PROMOTER_ID);
        const filesEntityId = '33333333-3333-4333-8333-333333333304';
        const origEntityByName = provider.EntityByName.bind(provider);
        provider.EntityByName = ((name: string) => {
            if (name === 'MJ: Files') return { ID: filesEntityId, Name: 'MJ: Files' } as EntityInfo;
            return origEntityByName(name);
        }) as IMetadataProvider['EntityByName'];
        const fileItemId = '66666666-6666-4666-8666-666666666688';
        const fileArtId = '55555555-5555-4555-8555-555555555588';
        const fileVer1Id = '44444444-4444-4444-8444-444444444481';
        const nullFileVer2Id = '44444444-4444-4444-8444-444444444482';
        const fileId = '33333333-3333-4333-8333-333333333388';

        tables['MJ: Artifacts'].push({
            ID: fileArtId,
            Name: 'File Artifact',
            TypeID: MARKDOWN_TYPE_ID,
            UserID: PROMOTER_ID,
            DelegateEntityID: SPACE_ITEMS_ENTITY_ID,
            DelegateRecordID: fileItemId,
        });
        tables['MJ: Artifact Versions'].push(
            {
                ID: fileVer1Id,
                ArtifactID: fileArtId,
                VersionNumber: 1,
                Name: 'v1.pdf',
                ContentMode: 'File',
                FileID: fileId,
                UserID: PROMOTER_ID,
            },
            {
                ID: nullFileVer2Id,
                ArtifactID: fileArtId,
                VersionNumber: 2,
                Name: 'text-only',
                ContentMode: 'Text',
                FileID: null,
                UserID: PROMOTER_ID,
            },
        );
        tables['MJ_BizApps_Collaboration: Space Items'].push({
            ID: fileItemId,
            SpaceID: SPACE_ID,
            EntityID: filesEntityId,
            RecordID: `ID|${fileId}`,
            ArtifactVersionID: fileVer1Id,
            Band: 'Team',
        });

        await expect(
            runSetActiveArtifactVersionForAI(provider, promoter, {
                SpaceItemID: fileItemId,
                ArtifactVersionID: nullFileVer2Id,
            }),
        ).rejects.toMatchObject({ ResultCode: 'VALIDATION_ERROR' });
        const itemAfter = tables['MJ_BizApps_Collaboration: Space Items'].find((r) => r['ID'] === fileItemId);
        expect(itemAfter?.['ArtifactVersionID']).toBe(fileVer1Id);
    });

    it('requires an active seat for Administer Spaces callers and stops inheritance across OrganizationID boundaries', async () => {
        const ORG_MERIDIAN = 'aaaaaaaa-0000-4000-8000-000000000001';
        const ORG_NORTHSTAR = 'aaaaaaaa-0000-4000-8000-000000000002';
        const ROLE_UI_ID = 'bbbbbbbb-0000-4000-8000-000000000001';
        const ROLE_DEV_ID = 'bbbbbbbb-0000-4000-8000-000000000002';
        const ROOT_AUTH_ID = '1AB4325C-EBD6-44D3-BA0D-2916DCD3320E';
        const ADMIN_AUTH_ID = 'F22C7B81-D6F8-4439-A4EB-F4C88FC1C9F1';
        const ACCESS_EVERY_SPACE_AUTH_ID = 'DCC5261D-7200-47DC-B19B-E51D42D20A4D';

        const { provider, tables } = createHarness();
        const rootSpace = tables['MJ_BizApps_Collaboration: Spaces'].find((s) => s.ID === SPACE_ID)!;
        rootSpace.OrganizationID = ORG_MERIDIAN;

        const crossOrgParentId = '44444444-4444-4444-8444-444444444420';
        const crossOrgChildId = '44444444-4444-4444-8444-444444444421';
        const noOrgSpaceId = '44444444-4444-4444-8444-444444444422';
        tables['MJ_BizApps_Collaboration: Spaces'].push(
            {
                ID: crossOrgParentId,
                ParentID: null,
                OrganizationID: ORG_NORTHSTAR,
                OwnerID: OUTSIDER_ID,
                InheritsMembership: false,
                StatusID: null,
                ClosedAt: null,
            },
            {
                ID: crossOrgChildId,
                ParentID: crossOrgParentId,
                OrganizationID: ORG_MERIDIAN,
                OwnerID: PROMOTER_ID,
                InheritsMembership: true,
                StatusID: null,
                ClosedAt: null,
            },
            {
                ID: noOrgSpaceId,
                ParentID: null,
                OrganizationID: null,
                OwnerID: PROMOTER_ID,
                InheritsMembership: false,
                StatusID: null,
                ClosedAt: null,
            },
        );
        tables['MJ_BizApps_Collaboration: Space Members'].push({
            ID: '99999999-9999-4999-8999-999999999920',
            SpaceID: crossOrgParentId,
            UserID: OUTSIDER_ID,
            SpaceRoleTypeID: ROLE_PROMOTER_ID,
            Band: 'Team',
            Status: 'Active',
        });

        const rootAuth = new AuthorizationInfo();
        rootAuth.ID = ROOT_AUTH_ID;
        rootAuth.Name = 'Collaboration';
        rootAuth.ParentID = '';
        rootAuth.IsActive = true;
        Object.defineProperty(rootAuth, 'UserCanExecute', { value: () => false });

        const adminAuth = new AuthorizationInfo();
        adminAuth.ID = ADMIN_AUTH_ID;
        adminAuth.Name = 'Administer Spaces';
        adminAuth.ParentID = ROOT_AUTH_ID;
        adminAuth.IsActive = true;
        Object.defineProperty(adminAuth, 'UserCanExecute', {
            value: (u: UserInfo) =>
                (u.UserRoles ?? []).some((ur) => ur.RoleID?.toLowerCase() === ROLE_UI_ID.toLowerCase()),
        });

        const accessEverySpaceAuth = new AuthorizationInfo();
        accessEverySpaceAuth.ID = ACCESS_EVERY_SPACE_AUTH_ID;
        accessEverySpaceAuth.Name = 'Access Every Space';
        accessEverySpaceAuth.ParentID = ROOT_AUTH_ID;
        accessEverySpaceAuth.IsActive = true;
        Object.defineProperty(accessEverySpaceAuth, 'UserCanExecute', {
            value: (u: UserInfo) =>
                (u.UserRoles ?? []).some((ur) => ur.RoleID?.toLowerCase() === ROLE_DEV_ID.toLowerCase()),
        });

        Object.defineProperty(provider, 'Authorizations', {
            value: [rootAuth, adminAuth, accessEverySpaceAuth],
            configurable: true,
        });

        const unseatedUiUser = makeUser(OUTSIDER_ID);
        unseatedUiUser.UserRoles = [{ RoleID: ROLE_UI_ID, Role: 'UI' }] as UserInfo['UserRoles'];
        const unseatedDevUser = makeUser('11111111-1111-4111-8111-111111111189');
        unseatedDevUser.UserRoles = [{ RoleID: ROLE_DEV_ID, Role: 'Developer' }] as UserInfo['UserRoles'];
        const systemUser = makeUser(PROMOTER_ID);

        // 1. Unseated caller holding Administer Spaces gets zero reach on org-scoped and org-less spaces
        for (const targetSpace of [SPACE_ID, noOrgSpaceId]) {
            const access = await resolveCollaborationSpaceAccess(provider, systemUser, unseatedUiUser, targetSpace, 'mssql');
            expect(access.hasReach).toBe(false);
            expect(access.canSeeTeamBand).toBe(false);
            expect(access.canPromoteBand).toBe(false);
            expect(access.canContribute).toBe(false);
            expect(access.isAdmin).toBe(false);
        }

        // 2. Share Check on a Team document requires an active seat
        await expect(
            runScanSpaceItemForShareCheck(provider, unseatedUiUser, {
                SpaceItemID: SPACE_ITEM_ID,
                SpaceID: SPACE_ID,
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 3. Doc creation on an unseated space requires an active seat
        await expect(
            runCreateSpaceDoc(provider, unseatedUiUser, {
                SpaceID: SPACE_ID,
                Title: 'Unauthorized Draft',
                Content: 'Should not save',
                Band: 'Team',
            }),
        ).rejects.toMatchObject({ ResultCode: 'FORBIDDEN' });

        // 4. Parent traversal stops when OrganizationID differs between child (Meridian) and parent (Northstar)
        const crossOrgAccess = await resolveCollaborationSpaceAccess(
            provider,
            systemUser,
            unseatedUiUser,
            crossOrgChildId,
            'mssql',
        );
        expect(crossOrgAccess.hasReach).toBe(false);
        expect(crossOrgAccess.chainSpaceIds).toEqual([crossOrgChildId]);

        // 5. Unseated caller holding Access Every Space receives full space reach
        const devAccess = await resolveCollaborationSpaceAccess(provider, systemUser, unseatedDevUser, SPACE_ID, 'mssql');
        expect(devAccess.hasReach).toBe(true);
        expect(devAccess.canSeeTeamBand).toBe(true);
        expect(devAccess.canPromoteBand).toBe(true);
        expect(devAccess.canContribute).toBe(true);
        expect(devAccess.isAdmin).toBe(true);
    });
});
