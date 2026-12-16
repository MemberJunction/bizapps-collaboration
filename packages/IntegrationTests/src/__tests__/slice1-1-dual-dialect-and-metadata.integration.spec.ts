import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseAction } from '@memberjunction/actions';
import { type ActionParam } from '@memberjunction/actions-base';
import {
    ProviderType,
    type IMetadataProvider,
    type IRunViewProvider,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
    WellKnownUserSource,
} from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import {
    COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME,
    COLLABORATION_WEEKLY_DIGEST_NOTIFICATION_TYPE_NAME,
    NT1_NOTIFICATION_TYPE_NAMES,
} from '@mj-biz-apps/collaboration-core';
import {
    type CollaborationCommsV2Transport,
    type CommsV2TransportDispatchRequest,
    LoadCollaborationDigestOperations,
    LoadRunScopedSpaceDigestsAction,
    LoadSpaceDigestCheckpointEntityServer,
    RegisterCollaborationCommsV2Transport,
    ResetCollaborationCommsV2Transport,
    RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
    SPACE_DIGEST_CHECKPOINT_ENTITY,
    SPACE_NOTICE_EVENT_ENTITY,
    USER_NOTIFICATION_PREFERENCES_ENTITY,
    USER_NOTIFICATION_TYPES_ENTITY,
    USER_SETTINGS_ENTITY,
    USERS_ENTITY,
} from '@mj-biz-apps/collaboration-core-entities-server';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');

interface SchemaArtifacts {
    entityIds: Set<string>;
    fieldIds: Set<string>;
    nonDefaultConstraints: Set<string>;
    indexes: Set<string>;
    views: Set<string>;
    procedures: Set<string>;
}

interface WorldRow {
    ID: string;
    Name?: string | null;
    Email?: string | null;
    Type?: string | null;
    IsActive?: boolean;
    ParentID?: string | null;
    SpaceTypeID?: string;
    OwnerID?: string;
    InheritsMembership?: boolean;
    StatusID?: string | null;
    SpaceID?: string | null;
    UserID?: string;
    SpaceRoleTypeID?: string;
    Band?: string;
    Status?: string;
    CanSeeTeamBand?: boolean;
    IsOwnerRole?: boolean;
    CanContribute?: boolean;
    Visible?: boolean;
    ReadOnly?: boolean;
    ActorUserID?: string | null;
    EventKind?: string;
    Title?: string;
    Body?: string | null;
    TargetEntityID?: string | null;
    TargetRecordID?: string | null;
    MetadataJSON?: string | null;
    EventTimestamp?: string | Date;
    Cadence?: string;
    LastDeliveredTimestamp?: string | Date;
    LastDeliveredRecordID?: string | null;
    LastDeliveredAt?: string | Date;
    ItemsIncludedCount?: number;
    NotificationTypeID?: string;
    DefaultInApp?: boolean;
    DefaultEmail?: boolean;
    DefaultSMS?: boolean;
    AllowUserPreference?: boolean;
    __mj_CreatedAt?: string | Date;
}

class InMemoryCheckpointProxy {
    public ID = '';
    public UserID = '';
    public SpaceID: string | null = null;
    public Cadence = 'Daily';
    public LastDeliveredTimestamp: Date = new Date(0);
    public LastDeliveredRecordID: string | null = null;
    public LastDeliveredAt: Date = new Date();
    public ItemsIncludedCount = 0;
    public Status = 'Active';
    public LatestResult: { CompleteMessage?: string; Message?: string } | null = null;

    constructor(
        private readonly rows: WorldRow[],
        private readonly allocateId: () => string,
    ) {}

    public NewRecord(): void {
        this.ID = '';
    }

    public async Load(id: string): Promise<boolean> {
        const hit = this.rows.find((r) => r.ID.toLowerCase() === id.toLowerCase());
        if (!hit) return false;
        Object.assign(this, hit);
        return true;
    }

    public async Save(): Promise<boolean> {
        if (!this.ID) this.ID = this.allocateId();
        const saved: WorldRow = {
            ID: this.ID,
            UserID: this.UserID,
            SpaceID: this.SpaceID,
            Cadence: this.Cadence,
            LastDeliveredTimestamp: this.LastDeliveredTimestamp,
            LastDeliveredRecordID: this.LastDeliveredRecordID,
            LastDeliveredAt: this.LastDeliveredAt,
            ItemsIncludedCount: this.ItemsIncludedCount,
            Status: this.Status,
        };
        const idx = this.rows.findIndex((r) => r.ID.toLowerCase() === this.ID.toLowerCase());
        if (idx >= 0) this.rows[idx] = saved;
        else this.rows.push(saved);
        return true;
    }
}

function sha256Hex(filePath: string): string {
    return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function collectMatches(content: string, regex: RegExp): Set<string> {
    const out = new Set<string>();
    for (const m of content.matchAll(regex)) {
        if (m[1]) out.add(m[1].toLowerCase());
    }
    return out;
}

function extractSqlSchemaArtifacts(sqlDir: string, files: string[]): SchemaArtifacts {
    const entityIds = new Set<string>();
    const fieldIds = new Set<string>();
    const nonDefaultConstraints = new Set<string>();
    const indexes = new Set<string>();
    const views = new Set<string>();
    const procedures = new Set<string>();

    for (const file of files) {
        const sql = readFileSync(resolve(sqlDir, file), 'utf8');
        for (const stmt of sql.matchAll(/INSERT INTO\s+[\["\w.${}\]]+\.?[\["]?Entity[\]"]?\s*\([^)]*\)[\s\S]*?;/gi)) {
            for (const m of stmt[0].matchAll(/(?:VALUES|,)\s*\(\s*N?'([0-9a-f-]{36})'/gi)) {
                entityIds.add(m[1].toLowerCase());
            }
        }
        for (const m of sql.matchAll(/WHERE\s+[\["]?ID[\]"]?\s*=\s*N?'([0-9a-f-]{36})'[\s\S]{0,160}?EntityField/gi)) {
            fieldIds.add(m[1].toLowerCase());
        }
        for (const stmt of sql.matchAll(/INSERT INTO\s+[\["\w.${}\]]+\.?[\["]?EntityField[\]"]?\s*\([^)]*\)[\s\S]*?;/gi)) {
            for (const m of stmt[0].matchAll(/(?:VALUES|,)\s*\(\s*N?'([0-9a-f-]{36})'/gi)) {
                fieldIds.add(m[1].toLowerCase());
            }
        }
        for (const c of collectMatches(sql, /\bCONSTRAINT\s+[\["]?((?:PK|FK|UQ|CK)_[\w]+)[\]"]?/gi)) {
            nonDefaultConstraints.add(c);
        }
        for (const ix of collectMatches(sql, /\bCREATE\s+(?:UNIQUE\s+)?(?:NONCLUSTERED\s+)?INDEX\s+(?:IF NOT EXISTS\s+)?[\["]?([\w]+)[\]"]?/gi)) {
            indexes.add(ix);
        }
        for (const vw of collectMatches(sql, /\bCREATE\s+(?:OR ALTER\s+|OR REPLACE\s+)?VIEW\s+(?:[\["\w.${}\]]+\.)?[\["]?(vw[\w]+)[\]"]?/gi)) {
            views.add(vw);
        }
        for (const sp of collectMatches(sql, /\bCREATE\s+(?:OR ALTER\s+|OR REPLACE\s+)?(?:PROC|PROCEDURE|FUNCTION)\s+(?:[\["\w.${}\]]+\.)?[\["]?(sp[\w]+)[\]"]?/gi)) {
            procedures.add(sp);
        }
    }

    return { entityIds, fieldIds, nonDefaultConstraints, indexes, views, procedures };
}

function makeWorldUser(id: string, type: 'Owner' | 'User' = 'User'): UserInfo {
    const partial: Partial<UserInfo> = {
        ID: id,
        Name: `WorldUser-${id.slice(-4)}`,
        Email: `world-${id.slice(-4)}@example.com`,
        Type: type,
        IsActive: true,
        UserRoles: [],
    };
    return partial as UserInfo;
}

function splitWorldAnd(filter: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let inQuote = false;
    let start = 0;
    for (let i = 0; i < filter.length; i++) {
        const ch = filter[i];
        if (ch === "'") {
            inQuote = !inQuote;
            continue;
        }
        if (inQuote) continue;
        if (ch === '(') depth += 1;
        else if (ch === ')') depth = Math.max(0, depth - 1);
        else if (depth === 0 && /^\s+AND\s+/i.test(filter.slice(i))) {
            const match = /^\s+AND\s+/i.exec(filter.slice(i))!;
            parts.push(filter.slice(start, i).trim());
            i += match[0].length - 1;
            start = i + 1;
        }
    }
    const tail = filter.slice(start).trim();
    if (tail) parts.push(tail);
    return parts;
}

function matchesWorldFilter(row: WorldRow, extraFilter: string | undefined): boolean {
    if (!extraFilter || extraFilter.trim() === '') return true;
    for (const clause of splitWorldAnd(extraFilter)) {
        if (clause === '1 = 0') return false;

        const keyset =
            /^\(\s*[\["]?EventTimestamp[\]"]?\s*>\s*'([^']+)'\s+OR\s+\(\s*[\["]?EventTimestamp[\]"]?\s*=\s*'([^']+)'\s+AND\s+[\["]?ID[\]"]?\s*>\s*'([^']+)'\s*\)\s*\)$/i.exec(
                clause,
            );
        if (keyset) {
            const cursorMs = Date.parse(keyset[1]);
            const cursorId = keyset[3].toLowerCase();
            const rowMs =
                row.EventTimestamp instanceof Date
                    ? row.EventTimestamp.getTime()
                    : Date.parse(String(row.EventTimestamp ?? ''));
            const rowId = row.ID.toLowerCase();
            if (!(rowMs > cursorMs || (rowMs === cursorMs && rowId > cursorId))) return false;
            continue;
        }

        const lte = /^[\["]?EventTimestamp[\]"]?\s*<=\s*'([^']+)'$/i.exec(clause);
        if (lte) {
            const boundMs = Date.parse(lte[1]);
            const rowMs =
                row.EventTimestamp instanceof Date
                    ? row.EventTimestamp.getTime()
                    : Date.parse(String(row.EventTimestamp ?? ''));
            if (!(rowMs <= boundMs)) return false;
            continue;
        }

        const isNull = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IS\s+NULL$/i.exec(clause);
        if (isNull) {
            const val = row[isNull[1] as keyof WorldRow];
            if (val !== null && val !== undefined) return false;
            continue;
        }

        const inMatch = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s+IN\s*\(([^)]+)\)$/i.exec(clause);
        if (inMatch) {
            const field = inMatch[1] as keyof WorldRow;
            const allowed = inMatch[2]
                .split(',')
                .map((s) => s.trim().replace(/^'/, '').replace(/'$/, '').toLowerCase());
            const actual = String(row[field] ?? '').toLowerCase();
            if (!allowed.includes(actual)) return false;
            continue;
        }

        const eq = /^[\["]?([A-Za-z0-9_]+)[\]"]?\s*=\s*(.+)$/.exec(clause);
        if (eq) {
            const key = eq[1] as keyof WorldRow;
            const raw = eq[2].trim();
            const unquoted = raw.startsWith("'") && raw.endsWith("'") ? raw.slice(1, -1).replace(/''/g, "'") : raw;
            const actual = row[key];
            if (typeof actual === 'boolean') {
                if ((unquoted === '1' || unquoted.toLowerCase() === 'true') !== actual) return false;
            } else if (String(actual ?? '').toLowerCase() !== unquoted.toLowerCase()) {
                return false;
            }
        }
    }
    return true;
}

describe('REQ-1.1.1 / REQ-1.1.2 / REQ-1.1.3 Dual-dialect schema, declarative metadata, and cross-stack digest action', () => {
    const dispatched: CommsV2TransportDispatchRequest[] = [];
    let savedGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;

    beforeEach(() => {
        dispatched.length = 0;
        LoadCollaborationDigestOperations();
        LoadSpaceDigestCheckpointEntityServer();
        LoadRunScopedSpaceDigestsAction();
        savedGetSystemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () =>
            makeWorldUser('00000000-0000-0000-0000-000000000000', 'Owner');

        const spy: CollaborationCommsV2Transport = {
            Name: 'Slice11IntegrationSpyCommsV2',
            Dispatch: async (req) => {
                dispatched.push(req);
                return {
                    Success: true,
                    DeliveredChannels: ['InApp', 'Email'],
                    InAppNotificationID: `inapp-${req.Payload.RecipientUserID.slice(-4)}`,
                    EmailDispatched: req.Payload.Channels.Email,
                };
            },
        };
        RegisterCollaborationCommsV2Transport(spy);
    });

    afterEach(() => {
        WellKnownUserSource.Instance.GetSystemUser = savedGetSystemUser;
        ResetCollaborationCommsV2Transport();
    });

    it('REQ-1.1.1: verifies dual-dialect SQL Server <-> PostgreSQL migration parity, split-bake provenance headers, and 6-category schema equivalence', () => {
        const sqlDir = resolve(repoRoot, 'migrations');
        const pgDir = resolve(repoRoot, 'migrations-pg');
        const sqlFiles = readdirSync(sqlDir)
            .filter((f) => f.endsWith('.sql'))
            .sort();
        const pgFiles = readdirSync(pgDir)
            .filter((f) => f.endsWith('.pg.sql'))
            .sort();

        expect(sqlFiles.length).toBeGreaterThanOrEqual(13);
        expect(pgFiles).toEqual(sqlFiles.map((f) => f.replace(/\.sql$/, '.pg.sql')));
        expect(sqlFiles.some((f) => f.includes('Metadata_Sync'))).toBe(false);
        expect(pgFiles.some((f) => f.includes('Metadata_Sync'))).toBe(false);

        const provenanceRegex =
            /^-- @mj-pg-provenance: split-bake v1 source=([^\s]+?) source-sha256=([0-9a-f]{64}) mode=(baked|needs-hand-rebaked)$/;
        const newProvenanceFiles = new Set([
            'V202611252359__v0.2.x__Space_ImageURL.sql',
            'V202612152210__v7.0.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql',
        ]);

        for (const sqlFile of sqlFiles) {
            const pgFile = sqlFile.replace(/\.sql$/, '.pg.sql');
            const sqlText = readFileSync(resolve(sqlDir, sqlFile), 'utf8');
            const pgText = readFileSync(resolve(pgDir, pgFile), 'utf8');
            const firstLine = pgText.split(/\r?\n/, 1)[0] ?? '';
            if (newProvenanceFiles.has(sqlFile) || firstLine.startsWith('-- @mj-pg-provenance:')) {
                const match = provenanceRegex.exec(firstLine);
                expect(match, `${pgFile} line 1 must carry split-bake v1 provenance header`).not.toBeNull();
                expect(match![1]).toBe(sqlFile);
                expect(match![2]).toBe(sha256Hex(resolve(sqlDir, sqlFile)));
            }

            // Guard invariants across PG migrations
            expect(pgText).not.toMatch(/spDeleteUnneededEntityFields/i);
            if (pgFile.startsWith('V')) {
                expect(pgText).not.toMatch(/INSERT INTO[^\n]*"EntityField"\s*\([^)]*"Sequence"[^)]*\)\s*VALUES\s*\(\s*\d+/i);
                const sqlFileViews = collectMatches(sqlText, /\bCREATE\s+(?:OR\s+ALTER\s+)?VIEW\s+(?:[\["\w.${}\]]+\.)?[\["]?(vw[\w]+)[\]"]?/gi);
                const pgFileViews = collectMatches(pgText, /\bCREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+(?:[\["\w.${}\]]+\.)?[\["]?(vw[\w]+)[\]"]?/gi);
                for (const vw of sqlFileViews) {
                    expect(pgFileViews.has(vw), `${pgFile} missing per-migration view ${vw} from ${sqlFile}`).toBe(true);
                }
                const sqlFileProcs = collectMatches(sqlText, /\bCREATE\s+(?:OR\s+ALTER\s+)?(?:PROC|PROCEDURE|FUNCTION)\s+(?:[\["\w.${}\]]+\.)?[\["]?(sp[\w]+)[\]"]?/gi);
                const pgFileProcs = collectMatches(pgText, /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:PROC|PROCEDURE|FUNCTION)\s+(?:[\["\w.${}\]]+\.)?[\["]?(sp[\w]+)[\]"]?/gi);
                for (const sp of sqlFileProcs) {
                    expect(pgFileProcs.has(sp), `${pgFile} missing per-migration routine ${sp} from ${sqlFile}`).toBe(true);
                }
            }
        }

        // Category equivalence across SQL Server and PostgreSQL
        const sqlArtifacts = extractSqlSchemaArtifacts(sqlDir, sqlFiles);
        const pgArtifacts = extractSqlSchemaArtifacts(pgDir, pgFiles);
        const allPgLower = pgFiles.map((f) => readFileSync(resolve(pgDir, f), 'utf8').toLowerCase()).join('\n');

        expect(sqlArtifacts.entityIds.size).toBeGreaterThan(0);
        for (const id of sqlArtifacts.entityIds) {
            expect(pgArtifacts.entityIds.has(id) || allPgLower.includes(id), `PG migrations missing Entity ${id}`).toBe(true);
        }
        for (const id of sqlArtifacts.fieldIds) {
            expect(pgArtifacts.fieldIds.has(id) || allPgLower.includes(id), `PG migrations missing EntityField ${id}`).toBe(true);
        }
        for (const c of sqlArtifacts.nonDefaultConstraints) {
            expect(pgArtifacts.nonDefaultConstraints.has(c), `PG migrations missing constraint ${c}`).toBe(true);
        }
        for (const ix of sqlArtifacts.indexes) {
            if (!ix.startsWith('ix_')) continue;
            expect(pgArtifacts.indexes.has(ix), `PG migrations missing index ${ix}`).toBe(true);
        }
        for (const vw of sqlArtifacts.views) {
            expect(pgArtifacts.views.has(vw), `PG migrations missing view ${vw}`).toBe(true);
        }
        for (const sp of sqlArtifacts.procedures) {
            expect(pgArtifacts.procedures.has(sp), `PG migrations missing routine ${sp}`).toBe(true);
        }

        // Specific check for Space.ImageURL PG migration completeness (latest additive schema change)
        const imageUrlPg = readFileSync(resolve(pgDir, 'V202611252359__v0.2.x__Space_ImageURL.pg.sql'), 'utf8');
        expect(imageUrlPg).toContain('"ImageURL" TEXT NULL');
        expect(imageUrlPg).toContain('5a604436-9f95-472a-89ba-42f5af8316c8');
        expect(imageUrlPg).toContain('"vwSpaces"');
        expect(imageUrlPg).toContain('WITH (security_invoker = true)');
        expect(imageUrlPg).toContain('"spCreateSpace"');
        expect(imageUrlPg).toContain('"spUpdateSpace"');
        expect(imageUrlPg).toContain('"spDeleteSpace"');
        expect(imageUrlPg).toContain('"trg_update_space"');
        expect(imageUrlPg).toContain('p_imageurl_clear');

        // Verify Phase 1 dual-dialect parity (Priorities/OKRs/KPIs, Outlook/Teams calendar sync, Assistant indexing in/self/off, contact privacy)
        const phase1SqlName = 'V202612152210__v7.0.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql';
        const phase1PgName = 'V202612152210__v7.0.x__Space_Priorities_Calendar_Indexing_And_Privacy.pg.sql';
        const phase1Sql = readFileSync(resolve(sqlDir, phase1SqlName), 'utf8');
        const phase1Pg = readFileSync(resolve(pgDir, phase1PgName), 'utf8');

        for (const constraintName of [
            'CK_Space_PriorityLevel',
            'CK_Space_CalendarSyncProvider',
            'CK_Space_AssistantIndexingPolicy',
            'CK_Space_ContactPrivacyLevel',
            'CK_SpaceType_DefaultAssistantIndexingPolicy',
            'CK_SpaceType_DefaultContactPrivacyLevel',
            'CK_SpaceMember_ContactPrivacyMode',
        ]) {
            expect(phase1Sql).toContain(constraintName);
            expect(phase1Pg).toContain(constraintName);
        }

        for (const entityFieldId of [
            '511209d7-0094-4aa9-a563-fd12a33a6f4a',
            'f5c82984-7bf7-4801-8893-2222f1515e3a',
            '0f0607f8-7ef2-4fc5-8c79-1901bf7f2130',
            '60d07802-6274-45c7-9b3b-13640e7c3ddb',
            'e456c712-e684-46da-b359-862ce0945251',
            '1ab7c83d-8bbf-41c6-bde4-b5f2baa45072',
            'ed6ff111-2129-46e4-9b9c-2a3257065afd',
            'd087dc8d-ab37-4fcb-9872-3f84383a1567',
            'b65c5025-f4ca-4c9f-a38e-090c724bb254',
            'de74973c-b1e5-4e49-9eb2-b5a0b4ddb8fb',
            'd7f11100-a685-4cc6-8615-19615e50cdf3',
        ]) {
            expect(phase1Sql.toLowerCase()).toContain(entityFieldId);
            expect(phase1Pg.toLowerCase()).toContain(entityFieldId);
        }

        for (const routine of [
            '"vwSpaces"',
            '"vwSpaceTypes"',
            '"vwSpaceMembers"',
            '"spCreateSpace"',
            '"spUpdateSpace"',
            '"spDeleteSpace"',
            '"spCreateSpaceType"',
            '"spUpdateSpaceType"',
            '"spDeleteSpaceType"',
            '"spCreateSpaceMember"',
            '"spUpdateSpaceMember"',
            '"spDeleteSpaceMember"',
            '"trg_update_space"',
            '"trg_update_space_type"',
            '"trg_update_space_member"',
            'security_invoker = true',
        ]) {
            expect(phase1Pg).toContain(routine);
        }
    });

    it('REQ-1.1.2 & REQ-1.1.3: verifies declarative templates, disabled digest scheduled jobs, notification types, action registration, and DefaultNavItems parity', () => {
        const rootSync = JSON.parse(readFileSync(resolve(repoRoot, 'metadata/.mj-sync.json'), 'utf8')) as {
            directoryOrder: string[];
        };
        const idxTemplates = rootSync.directoryOrder.indexOf('templates');
        const idxNotifTypes = rootSync.directoryOrder.indexOf('user-notification-types');
        const idxActions = rootSync.directoryOrder.indexOf('actions');
        const idxScheduledJobs = rootSync.directoryOrder.indexOf('scheduled-jobs');
        expect(idxTemplates).toBeGreaterThanOrEqual(0);
        expect(idxNotifTypes).toBeGreaterThan(idxTemplates);
        expect(idxActions).toBeGreaterThanOrEqual(0);
        expect(idxScheduledJobs).toBeGreaterThan(idxActions);

        // 4 templates + HTML bodies
        const expectedTemplates = [
            {
                meta: '.collaboration-instant-alert-email-template.json',
                html: 'collaboration-instant-alert-email.html',
                name: 'Collaboration Instant Alert - Email',
                tokens: ['{{ Title }}', '{{ SpaceName }}', '{{ DeepLinkUrl }}'],
            },
            {
                meta: '.collaboration-daily-digest-email-template.json',
                html: 'collaboration-daily-digest-email.html',
                name: 'Collaboration Daily Digest - Email',
                tokens: ['{{ Title }}', '{{ SpaceName }}', '{{ SpaceCount }}', '{{ ItemCount }}', '{{ DeepLinkUrl }}'],
            },
            {
                meta: '.collaboration-weekly-digest-email-template.json',
                html: 'collaboration-weekly-digest-email.html',
                name: 'Collaboration Weekly Digest - Email',
                tokens: ['{{ Title }}', '{{ SpaceName }}', '{{ SpaceCount }}', '{{ ItemCount }}', '{{ DeepLinkUrl }}'],
            },
            {
                meta: '.collaboration-space-invite-email-template.json',
                html: 'collaboration-space-invite-email.html',
                name: 'Collaboration Space Invite - Email',
                tokens: ['{{ InviterName }}', '{{ SpaceName }}', '{{ InviteUrl }}', '{{ SignInUrl }}'],
            },
        ];

        for (const tpl of expectedTemplates) {
            const metaPath = resolve(repoRoot, 'metadata/templates', tpl.meta);
            const htmlPath = resolve(repoRoot, 'metadata/templates/templates', tpl.html);
            expect(existsSync(metaPath), `Missing ${tpl.meta}`).toBe(true);
            expect(existsSync(htmlPath), `Missing ${tpl.html}`).toBe(true);

            const metaRows = JSON.parse(readFileSync(metaPath, 'utf8')) as Array<{
                primaryKey?: { ID?: string };
                fields: { Name: string };
                relatedEntities?: {
                    'MJ: Template Contents'?: Array<{ primaryKey?: { ID?: string }; fields: { TypeID: string } }>;
                    'MJ: Template Params'?: Array<{ primaryKey?: { ID?: string }; fields: { Name: string } }>;
                };
            }>;
            expect(metaRows[0].primaryKey?.ID).toBeTruthy();
            expect(metaRows[0].fields.Name).toBe(tpl.name);
            const html = readFileSync(htmlPath, 'utf8');
            for (const token of tpl.tokens) {
                expect(html).toContain(token);
            }
        }

        // User notification types reference templates and preserve DefaultEmail opt-in/out invariants
        const notifTypes = JSON.parse(
            readFileSync(resolve(repoRoot, 'metadata/user-notification-types/.user-notification-types.json'), 'utf8'),
        ) as Array<{
            primaryKey: { ID: string };
            fields: { Name: string; DefaultEmail: number | boolean; EmailTemplateID?: string };
        }>;
        const instant = notifTypes.find((n) => n.fields.Name === NT1_NOTIFICATION_TYPE_NAMES.Mention);
        const digest = notifTypes.find((n) => n.fields.Name === COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME);
        const weeklyDigest = notifTypes.find((n) => n.fields.Name === COLLABORATION_WEEKLY_DIGEST_NOTIFICATION_TYPE_NAME);
        const invite = notifTypes.find((n) => n.fields.Name === 'Collaboration: Space Invite');
        expect(instant?.fields.EmailTemplateID).toBe('@lookup:MJ: Templates.Name=Collaboration Instant Alert - Email');
        expect(digest?.fields.EmailTemplateID).toBe('@lookup:MJ: Templates.Name=Collaboration Daily Digest - Email');
        expect(weeklyDigest?.fields.EmailTemplateID).toBe('@lookup:MJ: Templates.Name=Collaboration Weekly Digest - Email');
        expect(invite?.fields.EmailTemplateID).toBe('@lookup:MJ: Templates.Name=Collaboration Space Invite - Email');

        // Scheduled jobs disabled by default + Action metadata present
        const jobs = JSON.parse(
            readFileSync(resolve(repoRoot, 'metadata/scheduled-jobs/.collaboration-digest-jobs.json'), 'utf8'),
        ) as Array<{
            primaryKey: { ID: string };
            fields: {
                Name: string;
                Status: string;
                CronExpression: string;
                Configuration:
                    | string
                    | { ActionID: string; Params: Array<{ Name?: string; ActionParamID?: string; Value: string }> };
                JobTypeID: string;
            };
        }>;
        expect(jobs).toHaveLength(2);
        for (const job of jobs) {
            expect(job.primaryKey.ID).toBeTruthy();
            expect(job.fields.Status).toBe('Disabled');
            expect(job.fields.JobTypeID).toBe('@lookup:MJ: Scheduled Job Types.DriverClass=ActionScheduledJobDriver');
            const cfg =
                typeof job.fields.Configuration === 'string'
                    ? (JSON.parse(job.fields.Configuration) as {
                          ActionID: string;
                          Params: Array<{ Name?: string; ActionParamID?: string; Value: string }>;
                      })
                    : job.fields.Configuration;
            expect(cfg.ActionID).toBe(`@lookup:MJ: Actions.Name=${RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME}`);
            expect(
                cfg.Params.some((p) => (p.Name ?? p.ActionParamID ?? '').includes('Cadence')),
            ).toBe(true);
        }

        const actionsJson = JSON.parse(
            readFileSync(resolve(repoRoot, 'metadata/actions/.actions.json'), 'utf8'),
        ) as Array<{
            primaryKey: { ID: string };
            fields: { Name: string };
            relatedEntities?: { 'MJ: Action Params'?: Array<{ fields: { Name: string } }> };
        }>;
        const digestActionEntry = actionsJson.find((a) => a.fields.Name === RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME);
        expect(digestActionEntry).toBeDefined();
        const paramNames = new Set(
            (digestActionEntry?.relatedEntities?.['MJ: Action Params'] ?? []).map((p) => p.fields.Name),
        );
        for (const pName of ['Cadence', 'SpaceID', 'DryRun', 'ForceWindow', 'DeliveredCount', 'SkippedCount', 'CheckpointsAdvancedCount']) {
            expect(paramNames.has(pName), `Action metadata missing param ${pName}`).toBe(true);
        }

        // Application DefaultNavItems parity with Angular BaseResourceComponent @RegisterClass
        const appsJson = JSON.parse(
            readFileSync(resolve(repoRoot, 'metadata/applications/.applications.json'), 'utf8'),
        ) as Array<{ fields: { Name: string; DefaultNavItems: string } }>;
        const navItems = JSON.parse(appsJson[0].fields.DefaultNavItems) as Array<{
            Label: string;
            Icon: string;
            ResourceType: string;
            DriverClass: string;
            isDefault?: boolean;
        }>;
        expect(navItems.length).toBeGreaterThan(0);
        const componentTs = readFileSync(
            resolve(repoRoot, 'packages/Angular/src/lib/collaboration-section.component.ts'),
            'utf8',
        );
        for (const item of navItems) {
            expect(item.ResourceType).toBe('Custom');
            expect(componentTs).toContain(`@RegisterClass(BaseResourceComponent, '${item.DriverClass}')`);
        }
    });

    it('REQ-1.1.2 cross-stack world check: RunScopedSpaceDigestsAction executes via MJ ClassFactory, enforces Band isolation, and advances checkpoints', async () => {
        const orgOwnerId = 'a1000001-0000-4000-8000-000000000001';
        const staffMemberId = 'a1000001-0000-4000-8000-000000000002';
        const clientExtId = 'a1000001-0000-4000-8000-000000000003';
        const removedExtId = 'a1000001-0000-4000-8000-000000000004';

        const orgSpaceId = 'b1000001-0000-4000-8000-000000000001';
        const inheritingChildId = 'b1000001-0000-4000-8000-000000000002';
        const sealedChildId = 'b1000001-0000-4000-8000-000000000003';
        const teamRoleId = '03ad14e2-341a-4ac6-ba9d-e7aa5b31647b';
        const sharedRoleId = '7f565cd3-5e5c-4073-ad3d-55efe85b0d40';
        const activeStatusId = '33333333-3333-4333-8333-333333333301';

        const spaces: WorldRow[] = [
            { ID: orgSpaceId, Name: 'More Cheese Client Engagement', ParentID: null, OwnerID: orgOwnerId, InheritsMembership: false, StatusID: activeStatusId, __mj_CreatedAt: '2026-01-01T00:00:00Z' },
            { ID: inheritingChildId, Name: 'Delivery Milestones', ParentID: orgSpaceId, OwnerID: orgOwnerId, InheritsMembership: true, StatusID: activeStatusId, __mj_CreatedAt: '2026-01-01T00:00:00Z' },
            { ID: sealedChildId, Name: 'Internal Pricing Committee', ParentID: orgSpaceId, OwnerID: orgOwnerId, InheritsMembership: false, StatusID: activeStatusId, __mj_CreatedAt: '2026-01-01T00:00:00Z' },
        ];
        const members: WorldRow[] = [
            { ID: 'c1000001-0000-4000-8000-000000000001', SpaceID: orgSpaceId, UserID: staffMemberId, SpaceRoleTypeID: teamRoleId, Band: 'Team', Status: 'Active', __mj_CreatedAt: '2026-01-01T00:00:00Z' },
            { ID: 'c1000001-0000-4000-8000-000000000002', SpaceID: orgSpaceId, UserID: clientExtId, SpaceRoleTypeID: sharedRoleId, Band: 'Shared', Status: 'Active', __mj_CreatedAt: '2026-01-01T00:00:00Z' },
            { ID: 'c1000001-0000-4000-8000-000000000003', SpaceID: orgSpaceId, UserID: removedExtId, SpaceRoleTypeID: sharedRoleId, Band: 'Shared', Status: 'Removed', __mj_CreatedAt: '2026-01-01T00:00:00Z' },
            { ID: 'c1000001-0000-4000-8000-000000000004', SpaceID: sealedChildId, UserID: staffMemberId, SpaceRoleTypeID: teamRoleId, Band: 'Team', Status: 'Active', __mj_CreatedAt: '2026-01-01T00:00:00Z' },
        ];
        const users: WorldRow[] = [
            { ID: orgOwnerId, Name: 'Maya Lin', Email: 'maya@example.com', Type: 'Owner', IsActive: true },
            { ID: staffMemberId, Name: 'Devon Brooks', Email: 'devon@example.com', Type: 'User', IsActive: true },
            { ID: clientExtId, Name: 'Jordan Client', Email: 'jordan@client.example.com', Type: 'User', IsActive: true },
            { ID: removedExtId, Name: 'Former Partner', Email: 'former@client.example.com', Type: 'User', IsActive: true },
        ];
        const events: WorldRow[] = [
            { ID: 'e1000001-0000-4000-8000-000000000001', SpaceID: orgSpaceId, ActorUserID: orgOwnerId, EventKind: 'Share', Band: 'Shared', Title: 'Shared client agenda uploaded', EventTimestamp: '2026-12-01T07:00:00.000Z' },
            { ID: 'e1000001-0000-4000-8000-000000000002', SpaceID: inheritingChildId, ActorUserID: orgOwnerId, EventKind: 'Mention', Band: 'Team', Title: 'CONFIDENTIAL Team margin note', EventTimestamp: '2026-12-01T07:05:00.000Z' },
            { ID: 'e1000001-0000-4000-8000-000000000003', SpaceID: sealedChildId, ActorUserID: orgOwnerId, EventKind: 'Approval', Band: 'Shared', Title: 'SEALED Pricing Committee discussion', EventTimestamp: '2026-12-01T07:10:00.000Z' },
        ];
        const checkpoints: WorldRow[] = [];
        let cpSeq = 1;

        const providerImpl: Partial<IMetadataProvider & IRunViewProvider> = {
            ProviderType: ProviderType.Database,
            Entities: [],
            RunView: async <T>(params: RunViewParams): Promise<RunViewResult<T>> => {
                let src: WorldRow[] = [];
                switch (params.EntityName) {
                    case 'MJ_BizApps_Collaboration: Spaces':
                        src = spaces;
                        break;
                    case 'MJ_BizApps_Collaboration: Space Members':
                        src = members;
                        break;
                    case 'MJ_BizApps_Collaboration: Space Role Types':
                        src = [
                            { ID: teamRoleId, CanSeeTeamBand: true, IsOwnerRole: false, CanContribute: true, IsActive: true },
                            { ID: sharedRoleId, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true, IsActive: true },
                        ];
                        break;
                    case 'MJ_BizApps_Collaboration: Space Type Status':
                        src = [{ ID: activeStatusId, Visible: true, ReadOnly: false }];
                        break;
                    case SPACE_NOTICE_EVENT_ENTITY:
                        src = events;
                        break;
                    case SPACE_DIGEST_CHECKPOINT_ENTITY:
                        src = checkpoints;
                        break;
                    case USERS_ENTITY:
                        src = users;
                        break;
                    case USER_NOTIFICATION_TYPES_ENTITY:
                        src = [{
                            ID: '4A6D8B1E-2C3F-4E5A-9B7C-1D2E3F4A5B05',
                            Name: COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME,
                            DefaultInApp: true,
                            DefaultEmail: true,
                            DefaultSMS: false,
                            AllowUserPreference: true,
                        }];
                        break;
                    case USER_NOTIFICATION_PREFERENCES_ENTITY:
                    case USER_SETTINGS_ENTITY:
                        src = [];
                        break;
                }
                const extra = typeof params.ExtraFilter === 'string' ? params.ExtraFilter : undefined;
                const filtered = src.filter((r) => matchesWorldFilter(r, extra));
                const orderBy = String(params.OrderBy ?? '').toLowerCase();
                const rows = [...filtered].sort((a, b) => {
                    if (orderBy.includes('eventtimestamp')) {
                        const msA = Date.parse(String(a.EventTimestamp ?? ''));
                        const msB = Date.parse(String(b.EventTimestamp ?? ''));
                        if (msA !== msB) return msA - msB;
                    }
                    return a.ID.toLowerCase().localeCompare(b.ID.toLowerCase());
                });
                return {
                    Success: true,
                    Results: rows.map((r) => ({ ...r }) as T),
                    UserViewRunID: '',
                    RowCount: rows.length,
                    TotalRowCount: rows.length,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            },
            GetEntityObject: async <T>(entityName: string): Promise<T> => {
                if (entityName === SPACE_DIGEST_CHECKPOINT_ENTITY) {
                    return new InMemoryCheckpointProxy(
                        checkpoints,
                        () => `f1000001-0000-4000-8000-${(++cpSeq).toString(16).padStart(12, '0')}`,
                    ) as T;
                }
                throw new Error(`Unexpected entity '${entityName}'`);
            },
        };

        const action = MJGlobal.Instance.ClassFactory.CreateInstance<BaseAction>(
            BaseAction,
            RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
        );
        expect(action).toBeDefined();

        const actionParams: ActionParam[] = [
            { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
            { Name: 'ForceWindow', Type: 'Input', Value: true },
        ];
        type RunParamType = Parameters<BaseAction['Run']>[0];
        const actionMeta = {
            ID: '9E00C080-95EA-4322-8FE2-C9419A710224',
            Name: RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
        } as RunParamType['Action'];
        const result = await action!.Run({
            Action: actionMeta,
            ContextUser: makeWorldUser(orgOwnerId, 'Owner'),
            Filters: [],
            Params: actionParams,
            Provider: providerImpl as IMetadataProvider,
        });

        expect(result.Success).toBe(true);
        expect(result.ResultCode).toBe('SUCCESS');

        const staffDispatch = dispatched.find((d) => d.Payload.RecipientUserID === staffMemberId);
        const clientDispatch = dispatched.find((d) => d.Payload.RecipientUserID === clientExtId);
        const removedDispatch = dispatched.find((d) => d.Payload.RecipientUserID === removedExtId);

        // Staff receives all 3 events (Shared org + Team inheriting child + Sealed committee)
        expect(staffDispatch).toBeDefined();
        expect(staffDispatch?.Payload.Message).toContain('Shared client agenda uploaded');
        expect(staffDispatch?.Payload.Message).toContain('CONFIDENTIAL Team margin note');
        expect(staffDispatch?.Payload.Message).toContain('SEALED Pricing Committee discussion');

        // External Shared client strictly isolated from Team band and sealed non-inheriting sub-spaces
        expect(clientDispatch).toBeDefined();
        expect(clientDispatch?.Payload.Message).toContain('Shared client agenda uploaded');
        expect(clientDispatch?.Payload.Message).not.toContain('CONFIDENTIAL Team margin note');
        expect(clientDispatch?.Payload.Message).not.toContain('SEALED Pricing Committee discussion');

        // Removed external member gets zero digest dispatches
        expect(removedDispatch).toBeUndefined();

        const deliveredParam = actionParams.find((p) => p.Name === 'DeliveredCount');
        const checkpointsParam = actionParams.find((p) => p.Name === 'CheckpointsAdvancedCount');
        expect(Number(deliveredParam?.Value)).toBeGreaterThanOrEqual(2);
        expect(Number(checkpointsParam?.Value)).toBeGreaterThanOrEqual(2);
    });
});

describe('Weekly digest template wiring', () => {
    it('binds Collaboration Weekly Digest - Email to a live MJ: User Notification Types row used for Weekly cadence digests', () => {
        const root = resolve(here, '../../../..');
        const types = JSON.parse(
            readFileSync(resolve(root, 'metadata/user-notification-types/.user-notification-types.json'), 'utf8'),
        ) as Array<{ fields: { Name: string; EmailTemplateID?: string } }>;
        const weeklyType = types.find(
            (t) => t.fields.EmailTemplateID === '@lookup:MJ: Templates.Name=Collaboration Weekly Digest - Email',
        );
        expect(weeklyType).toBeDefined();
    });
});

describe('Slice 1.1 Phase 1 contracted dual-dialect schema migrations', () => {
    it('defines SQL Server and split-baked PG migrations for Priorities/OKRs/KPIs, calendar sync bindings, Assistant indexing policy (in/self/off), and contact privacy fields', () => {
        const root = resolve(here, '../../../..');
        const sqlFiles = readdirSync(resolve(root, 'migrations')).filter((f) => f.endsWith('.sql'));
        const combinedSql = sqlFiles.map((f) => readFileSync(resolve(root, 'migrations', f), 'utf8')).join('\n');
        expect(combinedSql).toMatch(/Priorit|Objective|KeyResult|KPI/i);
        expect(combinedSql).toMatch(/Outlook|Teams|Calendar/i);
        expect(combinedSql).toMatch(/(?:'Included'[\s\S]*'Self Only'[\s\S]*'Excluded'|'in'[\s\S]*'self'[\s\S]*'off')/i);
        expect(combinedSql).toMatch(/Privacy|Private|Visibility/i);
        for (const pgFile of [
            'V202611252359__v0.2.x__Space_ImageURL.pg.sql',
            'V202612152210__v7.0.x__Space_Priorities_Calendar_Indexing_And_Privacy.pg.sql',
        ]) {
            const pgPath = resolve(root, 'migrations-pg', pgFile);
            const pgFirstLine = readFileSync(pgPath, 'utf8').split(/\r?\n/, 1)[0];
            expect(pgFirstLine).toMatch(/^-- @mj-pg-provenance: split-bake v1 /);
        }
    });
});
