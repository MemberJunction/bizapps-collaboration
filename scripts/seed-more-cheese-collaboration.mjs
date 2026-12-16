#!/usr/bin/env node
/**
 * International Cheese Federation (ICF) — "More Cheese" BizApps Collaboration Showcase Seeder
 *
 * Self-contained, 100% public-safe, idempotent seeder populating a rich ICF multi-space
 * collaboration world:
 *   - 7 ICF MJ Users (Claire Dubois auto-login presenter + Team members + Outside Space Participant
 *     Lucas Moreau + Unaffiliated Observer Sofia Morales for zero-leak RLS testing)
 *   - 6 ICF Spaces across Workspace, Working Group (sealed), Project (inheriting), Team,
 *     Community, and Cohort types
 *   - Dual-band MJ Docs (MJ: Artifacts Markdown Documents + Artifact Versions + SpaceItems with
 *     DelegateEntityID/DelegateRecordID band-isolated permissions)
 *   - Team, Shared, and author-Private Space Notes
 *   - Active Space Chats (General, Topic, Private) with seeded messages
 *   - WBS Tasks filed into Spaces as Space Items
 *   - Space Notice Events across Shared and Team bands
 *
 * Usage:
 *   pnpm run seed:showcase
 *   node scripts/seed-more-cheese-collaboration.mjs
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const repoRoot = resolve(__dirname, '..');

function loadEnvIfNeeded() {
    if (process.env.DB_DATABASE) return;
    for (const p of [
        resolve(repoRoot, '.env'),
        resolve(repoRoot, '../.env'),
        resolve(repoRoot, '../MJ/.env'),
        resolve(repoRoot, '../MJ/packages/MJAPI/.env'),
    ]) {
        if (!existsSync(p)) continue;
        for (const raw of readFileSync(p, 'utf8').split(/\r?\n/)) {
            const line = raw.trim();
            if (!line || line.startsWith('#') || !line.includes('=')) continue;
            const eq = line.indexOf('=');
            const k = line.slice(0, eq).trim();
            let v = line.slice(eq + 1).trim();
            if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
                v = v.slice(1, -1);
            }
            if (!(k in process.env)) process.env[k] = v;
        }
        if (process.env.DB_DATABASE) break;
    }
}

loadEnvIfNeeded();

const args = process.argv.slice(2);
const argVal = (flag, fallback = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
};
const PRESENTER_EMAIL = (argVal('--presenter') ?? process.env.MJ_DEV_AUTH_DEFAULT_EMAIL ?? 'claire.dubois@morecheese.org')
    .trim()
    .toLowerCase();
const CORE_SCHEMA = process.env.MJ_CORE_SCHEMA || '__mj';

function resolveFromWorkspace(specifier) {
    for (const base of [
        import.meta.url,
        pathToFileURL(resolve(repoRoot, '../MJ/packages/MJAPI/package.json')).href,
        pathToFileURL(resolve(repoRoot, '../MJ/package.json')).href,
        pathToFileURL(resolve(repoRoot, '../package.json')).href,
    ]) {
        try {
            return createRequire(base).resolve(specifier);
        } catch {
            // continue
        }
    }
    throw new Error(`Unable to resolve ${specifier}`);
}

async function importFromWorkspace(specifier) {
    return import(pathToFileURL(resolveFromWorkspace(specifier)).href);
}

const q = (v) => String(v ?? '').replace(/'/g, "''");

function hoursAgo(h) {
    return new Date(Date.now() - h * 60 * 60 * 1000);
}

function daysFromNow(d) {
    const dt = new Date();
    dt.setUTCDate(dt.getUTCDate() + d);
    dt.setUTCHours(17, 0, 0, 0);
    return dt;
}

const ICF_USERS = [
    { key: 'claire', email: PRESENTER_EMAIL, first: 'Claire', last: 'Dubois', name: 'Claire Dubois', type: 'Owner', roles: ['Developer', 'UI', 'Integration'] },
    { key: 'bianca', email: 'bianca.fonseca@morecheese.org', first: 'Bianca', last: 'Fonseca', name: 'Bianca Fonseca', type: 'User', roles: ['UI'] },
    { key: 'marco', email: 'marco.bellini@morecheese.org', first: 'Marco', last: 'Bellini', name: 'Marco Bellini', type: 'User', roles: ['UI'] },
    { key: 'haruto', email: 'haruto.yamamoto@morecheese.org', first: 'Haruto', last: 'Yamamoto', name: 'Haruto Yamamoto', type: 'User', roles: ['UI'] },
    { key: 'astrid', email: 'astrid.lindqvist@morecheese.org', first: 'Astrid', last: 'Lindqvist', name: 'Astrid Lindqvist', type: 'User', roles: ['UI'] },
    { key: 'lucas', email: 'lucas.moreau@morecheese.org', first: 'Lucas', last: 'Moreau', name: 'Lucas Moreau', type: 'User', roles: ['UI', 'Space Participant'] },
    { key: 'sofia', email: 'sofia.morales@morecheese.org', first: 'Sofia', last: 'Morales', name: 'Sofia Morales', type: 'User', roles: ['UI'] },
];

async function connect() {
    const sqlProviderPath = resolveFromWorkspace('@memberjunction/sqlserver-dataprovider');
    const mssql = createRequire(sqlProviderPath)('mssql');
    const pool = await new mssql.ConnectionPool({
        server: process.env.DB_HOST ?? 'localhost',
        port: Number(process.env.DB_PORT ?? 1433),
        database: process.env.DB_DATABASE,
        user: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        options: { trustServerCertificate: true, encrypt: false },
        pool: { max: 10, min: 1 },
        requestTimeout: 60_000,
    }).connect();
    const { setupSQLServerClient, SQLServerProviderConfigData, UserCache } = await importFromWorkspace('@memberjunction/sqlserver-dataprovider');
    const provider = await setupSQLServerClient(new SQLServerProviderConfigData(pool, CORE_SCHEMA));
    await UserCache.Instance.Refresh(provider);
    return { provider, pool, users: UserCache.Users, close: () => pool.close() };
}

async function main() {
    console.log('\n=== More Cheese (ICF) — BizApps Collaboration Showcase Seeder ===');
    await importFromWorkspace('@mj-biz-apps/common-server').then((m) => m.LoadBizAppsCommonServer?.());
    await importFromWorkspace('@mj-biz-apps/tasks-server').then((m) => m.LoadBizAppsTasksServer?.());
    await importFromWorkspace('@mj-biz-apps/collaboration-server').then((m) => m.LoadBizAppsCollaborationServer?.());

    const runtime = await connect();
    try {
        const { CompositeKey, RunView } = await importFromWorkspace('@memberjunction/core');
        const { UserCache } = await importFromWorkspace('@memberjunction/sqlserver-dataprovider');
        const provider = runtime.provider;
        const systemUser =
            runtime.users.find((u) => u?.Type?.trim().toLowerCase() === 'owner')
            ?? runtime.users.find((u) => u?.Name?.toLowerCase() === 'system')
            ?? runtime.users[0];
        if (!systemUser) throw new Error('No Owner/System user found in UserCache');
        const rv = RunView.FromMetadataProvider(provider);

        async function findRows(entityName, extraFilter, fields) {
            const r = await rv.RunView(
                { EntityName: entityName, ExtraFilter: extraFilter || undefined, Fields: fields, ResultType: 'simple' },
                systemUser,
            );
            if (!r.Success) throw new Error(`RunView(${entityName}) failed: ${r.ErrorMessage}`);
            return r.Results ?? [];
        }

        async function loadById(entity, id) {
            const key = new CompositeKey();
            key.KeyValuePairs.push({ FieldName: 'ID', Value: id });
            return entity.InnerLoad(key);
        }

        async function upsert(entityName, filter, setFields, actor = systemUser) {
            const existing = await findRows(entityName, filter, ['ID']);
            const obj = await provider.GetEntityObject(entityName, actor);
            if (existing.length > 0) {
                await loadById(obj, existing[0].ID);
            } else {
                obj.NewRecord();
            }
            setFields(obj, existing.length > 0);
            const ok = await obj.Save();
            if (!ok) {
                const msg = obj.LatestResult?.CompleteMessage ?? obj.LatestResult?.Message ?? 'Unknown save error';
                throw new Error(`Save(${entityName}) failed: ${msg}`);
            }
            return obj;
        }

        // 1. Reference metadata
        const [rolesRows, spaceTypeRows, roleTypeRows, statusRows, entityRows, artTypeRows, taskTypeRows, peopleRows] = await Promise.all([
            findRows('MJ: Roles', '', ['ID', 'Name']),
            findRows('MJ_BizApps_Collaboration: Space Types', '', ['ID', 'Code', 'Name']),
            findRows('MJ_BizApps_Collaboration: Space Role Types', '', ['ID', 'Code', 'Name']),
            findRows('MJ_BizApps_Collaboration: Space Type Status', '', ['ID', 'SpaceTypeID', 'Code', 'Name', 'IsDefault']),
            findRows('MJ: Entities', "Name IN ('MJ: Artifacts', 'MJ_BizApps_Collaboration: Space Items', 'MJ_BizApps_Tasks: Tasks', 'MJ_BizApps_Common: Organizations')", ['ID', 'Name']),
            findRows('MJ: Artifact Types', '', ['ID', 'Name', 'IsEnabled']),
            findRows('MJ_BizApps_Tasks: Task Types', '', ['ID', 'Code', 'Name']),
            findRows('MJ_BizApps_Common: People', '', ['ID', 'Email']),
        ]);

        const roleByName = new Map(rolesRows.map((r) => [String(r.Name).toLowerCase(), r.ID]));
        const spaceTypeByName = new Map(spaceTypeRows.map((r) => [String(r.Name).toLowerCase(), r.ID]));
        const spaceRoleByName = new Map(roleTypeRows.map((r) => [String(r.Name).toLowerCase(), r.ID]));
        const activeStatusForType = (stId) =>
            statusRows.find((s) => s.SpaceTypeID?.toLowerCase() === stId?.toLowerCase() && (s.Name === 'Active' || s.IsDefault))?.ID ?? null;
        const entityIdByName = new Map(entityRows.map((e) => [e.Name, e.ID]));
        const personByEmail = new Map(peopleRows.filter((p) => p.Email).map((p) => [String(p.Email).toLowerCase(), p.ID]));

        const artifactEntityId = entityIdByName.get('MJ: Artifacts');
        const spaceItemEntityId = entityIdByName.get('MJ_BizApps_Collaboration: Space Items');
        const taskEntityId = entityIdByName.get('MJ_BizApps_Tasks: Tasks');
        const mdArtTypeId =
            artTypeRows.find((t) => t.IsEnabled && /markdown/i.test(t.Name))?.ID
            ?? artTypeRows.find((t) => t.IsEnabled)?.ID;
        const deliverableTaskTypeId =
            taskTypeRows.find((t) => t.Name === 'Deliverable' || t.Code === 'DELIVERABLE')?.ID
            ?? taskTypeRows[0]?.ID;

        // 2. Ensure ICF Users & Roles
        const userByKey = new Map();
        for (const u of ICF_USERS) {
            const obj = await upsert('MJ: Users', `LOWER(Email) = '${q(u.email)}'`, (e, exists) => {
                e.Name = u.name;
                e.FirstName = u.first;
                e.LastName = u.last;
                e.Email = u.email;
                e.Type = u.type;
                e.IsActive = true;
                if (!exists) e.LinkedRecordType = 'None';
            });
            userByKey.set(u.key, { id: obj.ID, email: u.email, name: u.name });
            for (const rName of u.roles) {
                const rid = roleByName.get(rName.toLowerCase());
                if (!rid) continue;
                await upsert('MJ: User Roles', `UserID = '${obj.ID}' AND RoleID = '${rid}'`, (e) => {
                    e.UserID = obj.ID;
                    e.RoleID = rid;
                });
            }
        }
        await UserCache.Instance.Refresh(provider);
        const claireUser = UserCache.Users.find((u) => u.Email?.toLowerCase() === PRESENTER_EMAIL) ?? systemUser;
        const claireId = userByKey.get('claire').id;

        // 3. Upsert 6 ICF Spaces (Root + Sealed Sub-space + Inheriting Sub-space + Team + Community + Cohort)
        const SPACES = [
            {
                key: 'standards-hub',
                name: 'ICF Global Standards Hub',
                type: 'Workspace',
                description: 'Primary cross-chapter workspace coordinating raw-milk aging rules, net-weight labeling guidance (ICF-STD-202), accredited lab validation, and outside expert review.',
                inherits: false,
                color: '#2563EB',
                icon: 'fa-solid fa-scale-balanced',
                members: [
                    { user: 'claire', role: 'Owner', band: 'Team' },
                    { user: 'bianca', role: 'Admin', band: 'Team' },
                    { user: 'marco', role: 'Member', band: 'Team' },
                    { user: 'haruto', role: 'Member', band: 'Team' },
                    { user: 'lucas', role: 'Outside member', band: 'Shared' },
                ],
            },
            {
                key: 'raw-milk-wg',
                name: 'Raw-Milk Aging Rule Working Group',
                type: 'Working Group',
                parentKey: 'standards-hub',
                description: 'Sealed internal regulatory drafting room for ICF federal raw-milk comments and microbiological risk modeling. Sealed from external reviewers.',
                inherits: false,
                color: '#7C3AED',
                icon: 'fa-solid fa-shield-halved',
                members: [
                    { user: 'claire', role: 'Owner', band: 'Team' },
                    { user: 'bianca', role: 'Admin', band: 'Team' },
                    { user: 'marco', role: 'Member', band: 'Team' },
                ],
            },
            {
                key: 'std-202-project',
                name: 'ICF-STD-202 Net-Weight Labeling 2026',
                type: 'Project',
                parentKey: 'standards-hub',
                description: 'Active standards revision workstream updating cut-and-wrap wedge tare guidance and moisture-loss disclosure tables across 42 member countries.',
                inherits: true,
                color: '#0891B2',
                icon: 'fa-solid fa-tag',
                members: [
                    { user: 'claire', role: 'Owner', band: 'Team' },
                    { user: 'bianca', role: 'Admin', band: 'Team' },
                    { user: 'lucas', role: 'Outside member', band: 'Shared' },
                ],
            },
            {
                key: 'championship-ops',
                name: '2026 World Cheese Championship Operations',
                type: 'Team',
                description: 'Internal operations hub coordinating 240 blind-tasting judges, temperature-controlled cold-chain customs pre-clearance, and award ceremonies.',
                inherits: false,
                color: '#D97706',
                icon: 'fa-solid fa-trophy',
                members: [
                    { user: 'claire', role: 'Owner', band: 'Team' },
                    { user: 'haruto', role: 'Admin', band: 'Team' },
                    { user: 'astrid', role: 'Member', band: 'Team' },
                ],
            },
            {
                key: 'europe-portal',
                name: 'ICF Europe & Alpine Chapter Portal',
                type: 'Community',
                description: 'Regional member portal connecting Swiss, Italian, French, and Nordic creameries with cave accreditation playbooks and bilateral trade briefs.',
                inherits: false,
                color: '#059669',
                icon: 'fa-solid fa-mountain',
                members: [
                    { user: 'claire', role: 'Owner', band: 'Team' },
                    { user: 'bianca', role: 'Admin', band: 'Team' },
                    { user: 'marco', role: 'Member', band: 'Team' },
                    { user: 'lucas', role: 'Outside member', band: 'Shared' },
                ],
            },
            {
                key: 'affineur-cohort',
                name: '2026 Master Affineur Apprenticeship Cohort',
                type: 'Cohort',
                description: 'Annual 12-month guild cohort pairing early-career cheesemakers with senior cave masters across alpine, washed-rind, and goat-milk disciplines.',
                inherits: false,
                color: '#BE185D',
                icon: 'fa-solid fa-graduation-cap',
                members: [
                    { user: 'claire', role: 'Owner', band: 'Team' },
                    { user: 'bianca', role: 'Admin', band: 'Team' },
                    { user: 'lucas', role: 'Outside member', band: 'Shared' },
                ],
            },
        ];

        const spaceIdByKey = new Map();
        for (const sp of SPACES) {
            const stId = spaceTypeByName.get(sp.type.toLowerCase()) ?? spaceTypeRows[0]?.ID;
            const statusId = activeStatusForType(stId);
            const spObj = await upsert(
                'MJ_BizApps_Collaboration: Spaces',
                `Name = '${q(sp.name)}'`,
                (e) => {
                    e.Name = sp.name;
                    e.Description = sp.description;
                    e.SpaceTypeID = stId;
                    e.ParentID = sp.parentKey ? (spaceIdByKey.get(sp.parentKey) ?? null) : null;
                    e.OwnerID = claireId;
                    e.InheritsMembership = sp.inherits;
                    e.AgentRetrieval = 'Included';
                    e.AllowParentAssignees = true;
                    e.Color = sp.color;
                    e.IconClass = sp.icon;
                    if (statusId) e.StatusID = statusId;
                    e.StartedAt = hoursAgo(240);
                },
                claireUser,
            );
            spaceIdByKey.set(sp.key, spObj.ID);

            for (const m of sp.members) {
                const uInfo = userByKey.get(m.user);
                const roleTypeId = spaceRoleByName.get(m.role.toLowerCase()) ?? roleTypeRows[0]?.ID;
                await upsert(
                    'MJ_BizApps_Collaboration: Space Members',
                    `SpaceID = '${spObj.ID}' AND UserID = '${uInfo.id}'`,
                    (e) => {
                        e.SpaceID = spObj.ID;
                        e.UserID = uInfo.id;
                        e.SpaceRoleTypeID = roleTypeId;
                        e.Band = m.band;
                        e.Status = 'Active';
                        e.PersonID = personByEmail.get(uInfo.email) ?? null;
                    },
                    claireUser,
                );
            }
        }
        console.log(`  ✔ Spaces & Seats: ${SPACES.length} ICF spaces (including sealed Working Group & inheriting Project)`);

        // 4. Dual-Band MJ Docs (Team vs Shared) with DelegateEntityID/DelegateRecordID
        const DOCS = [
            {
                spaceKey: 'standards-hub',
                band: 'Shared',
                folder: 'Published Standards',
                title: 'ICF-STD-202 Net-Weight & Cut-Wedge Labeling Guidance (v2.0)',
                desc: 'Shared committee standard governing net-weight tare calculation and moisture-loss disclosure for artisan retail wedges.',
                body: `# ICF-STD-202: Net-Weight & Cut-Wedge Labeling Guidance (v2.0)

**Status:** Open for Member Review (Shared Band) · **Sponsor:** Standards Committee

## 1. Whole-Wheel Net Weight
Every whole wheel leaving a member creamery shall display its net weight at packing, strictly excluding wax, clothband, spruce bark, or protective overwrap.

## 2. Retail Cut-and-Wrap Wedges
Wedges cut at retail counters are weighed after wrapping less the documented tare of breathable cheese paper. Producers publish style-specific 30-day moisture loss tables so mongers can verify compliance.

## 3. Moisture-Loss Reference Bands
| Cheese Family | Typical 30-Day Moisture Loss | Reweigh Threshold |
|---|---|---|
| Fresh & Soft Chèvre | 3.5% – 5.0% | 14 days |
| Washed-Rind Alpine | 1.8% – 2.6% | 21 days |
| Hard Cave-Aged (18m+) | 0.6% – 1.2% | 45 days |
`,
            },
            {
                spaceKey: 'standards-hub',
                band: 'Shared',
                folder: 'Member Guides',
                title: 'Member Creamery Raw-Milk Submission & Tasting Playbook',
                desc: 'Shared onboarding handbook for external reviewers and participating creameries.',
                body: `# Member Creamery Raw-Milk Submission & Tasting Playbook

Welcome to the **ICF Global Standards Hub**. This shared guide outlines how accredited creameries and outside expert reviewers submit aging logs, environmental swab summaries, and ballot commentary.

- **Batch Traceability**: Attach culture lot, make date, cellar temperature log, and release verification.
- **External Review Cadence**: Outside reviewers post technical comments directly in the Shared band before ballot close.
`,
            },
            {
                spaceKey: 'standards-hub',
                band: 'Team',
                folder: 'Internal Drafts',
                title: 'Internal Risk Assessment — Raw-Milk Regulatory Filing Strategy (Team Draft)',
                desc: 'Team-band internal legal and scientific posture prior to formal board publication.',
                body: `# Internal Risk Assessment — Raw-Milk Regulatory Filing Strategy (TEAM BAND ONLY)

> **Visibility:** Strictly restricted to ICF internal Team-band seats (\`CanSeeTeamBand = true\`). Do not promote to \`Shared\` without Chair approval.

## Key Sensitivities
1. Small seasonal goat and sheep herds (<40 head) require pooled bulk-tank lab testing options to avoid prohibitive compliance costs.
2. Coordinate bilateral position language with the **Dairy Microbiology Reference Institute (DMRI)** prior to the June regulatory comment deadline.
3. Preliminary sensitivity analysis indicates 84% member support once peer-review conflict rules are clarified.
`,
            },
            {
                spaceKey: 'raw-milk-wg',
                band: 'Team',
                folder: 'Regulatory Briefs',
                title: 'Sealed Working Group Brief — 60-Day Raw-Milk Pathogen Validation Matrix',
                desc: 'Confidential working group synthesis inside the sealed Raw-Milk Aging Rule Working Group.',
                body: `# Sealed Working Group Brief — 60-Day Pathogen Validation Matrix

Prepared for the **Raw-Milk Aging Rule Working Group** (sealed sub-space). Summarizes DMRI validation trials across alpine hard, washed-rind, and natural-rind raw-milk batches.
`,
            },
            {
                spaceKey: 'championship-ops',
                band: 'Team',
                folder: 'Budget & Logistics',
                title: 'World Cheese Championship Judge Calibration & Stipend Budget (Team Internal)',
                desc: 'Internal judge travel, customs brokerage, and tasting-hall operating budget.',
                body: `# 2026 World Cheese Championship — Operations & Judge Budget (TEAM)

- **Judging Panels**: 240 certified sensory judges across 48 style categories.
- **Cold-Chain Customs**: Pre-cleared temperature-logged shipments via Nordic Cold-Chain Trading and Vermont Pasture & Cave Affineurs.
- **Target Readiness Date**: 30 days prior to opening gala.
`,
            },
            {
                spaceKey: 'europe-portal',
                band: 'Shared',
                folder: 'Accreditation',
                title: 'Alpine Chapter 2026 Cave Accreditation Checklist',
                desc: 'Shared environmental monitoring and wood-shelf hygiene checklist for European member cellars.',
                body: `# Alpine Chapter 2026 Cave Accreditation Checklist

1. Daily continuous temperature and relative-humidity sensor exports archived for >= 24 months.
2. Monthly Listeria environmental swab logs covering drains, affinage racks, and air handlers.
3. Signed annual veterinary herd-health attestation on file with ICF Europe Secretariat.
`,
            },
        ];

        for (const d of DOCS) {
            const spaceId = spaceIdByKey.get(d.spaceKey);
            const art = await upsert(
                'MJ: Artifacts',
                `Name = '${q(d.title)}'`,
                (e) => {
                    e.Name = d.title;
                    e.Description = d.desc;
                    e.TypeID = mdArtTypeId;
                    e.UserID = claireId;
                    e.Visibility = 'Always';
                },
                claireUser,
            );
            const ver = await upsert(
                'MJ: Artifact Versions',
                `ArtifactID = '${art.ID}' AND VersionNumber = 1`,
                (e) => {
                    e.ArtifactID = art.ID;
                    e.VersionNumber = 1;
                    e.Name = d.title;
                    e.ContentMode = 'Text';
                    e.Content = d.body;
                    e.UserID = claireId;
                },
                claireUser,
            );
            const si = await upsert(
                'MJ_BizApps_Collaboration: Space Items',
                `SpaceID = '${spaceId}' AND EntityID = '${artifactEntityId}' AND RecordID IN ('${art.ID}', 'ID|${art.ID}')`,
                (e) => {
                    e.SpaceID = spaceId;
                    e.EntityID = artifactEntityId;
                    e.RecordID = `ID|${art.ID}`;
                    e.Band = d.band;
                    e.Folder = d.folder;
                    e.ArtifactVersionID = ver.ID;
                    if (d.band === 'Shared') {
                        e.PromotedAt = hoursAgo(18);
                        e.PromotedByUserID = claireId;
                    }
                },
                claireUser,
            );
            // Wire fail-closed Artifact permission delegation to the SpaceItem
            if (spaceItemEntityId) {
                await upsert(
                    'MJ: Artifacts',
                    `ID = '${art.ID}'`,
                    (e) => {
                        e.DelegateEntityID = spaceItemEntityId;
                        e.DelegateRecordID = si.ID;
                    },
                    claireUser,
                );
            }
        }
        console.log(`  ✔ Dual-Band MJ Docs: ${DOCS.length} versioned Markdown Artifacts with fail-closed SpaceItem delegation`);

        // 5. Space Notes (Shared, Team, and author-Private)
        const stdSpaceId = spaceIdByKey.get('standards-hub');
        const NOTES = [
            {
                spaceId: stdSpaceId,
                title: 'Member FAQ — Cold-Chain Sample Shipping for ICF-STD-202 Review',
                body: 'All retail cut-wedge test samples must include tare documentation and 4°C thermal logger strips upon arrival at the Geneva or Bern lab.',
                band: 'Shared',
                visibility: 'Space',
            },
            {
                spaceId: stdSpaceId,
                title: 'Team Coordination — Pre-Ballot Legal Review Sign-Off',
                body: 'Elena Papadopoulos and Bianca Fonseca are completing final wording checks on Section 3 moisture-loss tolerances before promoting the Team draft to Shared.',
                band: 'Team',
                visibility: 'Space',
            },
            {
                spaceId: stdSpaceId,
                title: "Claire's Private Prep — Q3 Executive Board Briefing Notes",
                body: 'Personal executive talking points on Alpine Chapter retention and DMRI lab budget — private to Claire Dubois.',
                band: 'Team',
                visibility: 'Private',
            },
        ];
        for (const n of NOTES) {
            await upsert(
                'MJ_BizApps_Collaboration: Space Notes',
                `SpaceID = '${n.spaceId}' AND Title = '${q(n.title)}'`,
                (e) => {
                    e.SpaceID = n.spaceId;
                    e.Title = n.title;
                    e.Body = n.body;
                    e.Band = n.band;
                    e.Visibility = n.visibility;
                    e.AuthorUserID = claireId;
                },
                claireUser,
            );
        }
        console.log(`  ✔ Space Notes: ${NOTES.length} notes across Shared, Team, and author-Private visibility`);

        // 6. Space Chats (General Shared + Private Team) with seeded Conversation messages
        const CHATS = [
            {
                spaceId: stdSpaceId,
                name: 'ICF-STD-202 Open Review Discussion',
                subject: 'Cut-wedge tare calculations & moisture-loss tables',
                kind: 'General',
                messages: [
                    { user: 'claire', text: 'Welcome everyone — the Shared v2.0 draft of ICF-STD-202 is now live in Published Standards. Please review Section 3 moisture-loss tolerances before Friday.' },
                    { user: 'bianca', text: 'Alpine Heritage Creamery validated the 1.8%–2.6% washed-rind range across 140 wheels this quarter. Ready for member feedback.' },
                    { user: 'lucas', text: 'From the Loire Valley Chèvre Collective side, the 14-day reweigh threshold for fresh goat logs matches our retail mongers accurately. Thanks for incorporating our input!' },
                ],
            },
            {
                spaceId: stdSpaceId,
                name: 'Standards Officers — Internal Team Sync',
                subject: 'Pre-publication regulatory posture & risk review',
                kind: 'Private',
                messages: [
                    { user: 'claire', text: 'Team-only thread: let us finalize the DMRI lab footnote in our Team Risk Assessment before proposing promotion to Shared.' },
                    { user: 'bianca', text: 'Confirmed — Marco and I will attach the Bern lab dataset tonight so we can approve promotion tomorrow.' },
                ],
            },
        ];
        for (const ch of CHATS) {
            const conv = await upsert(
                'MJ: Conversations',
                `Name = '${q(ch.name)}'`,
                (e) => {
                    e.Name = ch.name;
                    e.Description = ch.subject;
                    e.UserID = claireId;
                    e.Status = 'Available';
                    e.IsArchived = false;
                },
                claireUser,
            );
            await upsert(
                'MJ_BizApps_Collaboration: Space Chats',
                `SpaceID = '${ch.spaceId}' AND Name = '${q(ch.name)}'`,
                (e) => {
                    e.SpaceID = ch.spaceId;
                    e.ConversationID = conv.ID;
                    e.Name = ch.name;
                    e.Subject = ch.subject;
                    e.Kind = ch.kind;
                    e.Status = 'Active';
                    e.ArchivedOnSpaceClose = false;
                    e.OwnerUserID = ch.kind === 'Assistant' ? claireId : null;
                },
                claireUser,
            );
            const existingMsgs = await findRows('MJ: Conversation Details', `ConversationID = '${conv.ID}'`, ['ID']);
            if (existingMsgs.length === 0) {
                const convResourceTypes = await findRows('MJ: Resource Types', `Name = 'Conversations'`, ['ID']);
                const convResourceTypeId = convResourceTypes[0]?.ID;
                for (const m of ch.messages) {
                    const u = userByKey.get(m.user);
                    const senderUser = UserCache.Users.find((usr) => usr.Email?.toLowerCase() === u.email.toLowerCase()) ?? claireUser;
                    if (convResourceTypeId && senderUser.ID.toLowerCase() !== claireId.toLowerCase()) {
                        await upsert(
                            'MJ: Resource Permissions',
                            `ResourceTypeID = '${convResourceTypeId}' AND ResourceRecordID = '${conv.ID}' AND UserID = '${senderUser.ID}'`,
                            (rp) => {
                                rp.ResourceTypeID = convResourceTypeId;
                                rp.ResourceRecordID = conv.ID;
                                rp.Type = 'User';
                                rp.UserID = senderUser.ID;
                                rp.PermissionLevel = 'Edit';
                                rp.Status = 'Approved';
                            },
                            claireUser,
                        );
                    }
                    const cd = await provider.GetEntityObject('MJ: Conversation Details', senderUser);
                    cd.NewRecord();
                    cd.ConversationID = conv.ID;
                    cd.Role = 'User';
                    cd.Message = m.text;
                    cd.UserID = senderUser.ID;
                    cd.Status = 'Complete';
                    cd.HiddenToUser = false;
                    cd.IsPinned = false;
                    cd.OriginalMessageChanged = false;
                    const ok = await cd.Save();
                    if (!ok) {
                        throw new Error(`Failed saving ConversationDetail for ${ch.name} (${u.name}): ${cd.LatestResult?.CompleteMessage || 'unknown'}`);
                    }
                }
            }
        }
        console.log(`  ✔ Space Chats: ${CHATS.length} seeded General & Team-Private conversations`);

        // 7. WBS Tasks filed into ICF Global Standards Hub (Work panel!)
        const SPACE_TASKS = [
            { name: 'Finalize ICF-STD-202 Section 3 moisture-loss table', status: 'InProgress', priority: 'High', pct: 75, due: 5, band: 'Shared' },
            { name: 'Collect Loire Valley & Hokkaido external reviewer sign-offs', status: 'InProgress', priority: 'Medium', pct: 60, due: 9, band: 'Shared' },
            { name: 'Review DMRI raw-milk pathogen statistical appendix (Team)', status: 'Open', priority: 'Critical', pct: 25, due: 3, band: 'Team' },
            { name: 'Publish bilingual French/Japanese labeling summary sheet', status: 'Completed', priority: 'Medium', pct: 100, due: -2, band: 'Shared' },
        ];
        for (const t of SPACE_TASKS) {
            const taskObj = await upsert(
                'MJ_BizApps_Tasks: Tasks',
                `Name = '${q(t.name)}'`,
                (e) => {
                    e.Name = t.name;
                    e.Description = `Deliverable tracked inside ICF Global Standards Hub (${t.band} band).`;
                    e.Status = t.status;
                    e.Priority = t.priority;
                    e.PercentComplete = t.pct;
                    e.DueAt = daysFromNow(t.due);
                    e.TypeID = deliverableTaskTypeId;
                    e.UserID = claireId;
                },
                claireUser,
            );
            if (taskEntityId) {
                await upsert(
                    'MJ_BizApps_Collaboration: Space Items',
                    `SpaceID = '${stdSpaceId}' AND EntityID = '${taskEntityId}' AND RecordID IN ('${taskObj.ID}', 'ID|${taskObj.ID}')`,
                    (e) => {
                        e.SpaceID = stdSpaceId;
                        e.EntityID = taskEntityId;
                        e.RecordID = `ID|${taskObj.ID}`;
                        e.Band = t.band;
                        e.Folder = 'Work';
                    },
                    claireUser,
                );
            }
        }
        console.log(`  ✔ Space Work Items: ${SPACE_TASKS.length} WBS tasks filed into ICF Global Standards Hub`);

        // 8. Space Notice Events (Shared + Team feed)
        const NOTICES = [
            {
                spaceId: stdSpaceId,
                kind: 'Share',
                band: 'Shared',
                title: 'Promoted ICF-STD-202 v2.0 Guidance to Shared Band',
                body: 'Claire Dubois promoted the finalized cut-wedge net-weight guidance for full member and outside-reviewer access.',
                hours: 4,
            },
            {
                spaceId: stdSpaceId,
                kind: 'Announcement',
                band: 'Team',
                title: 'Team Draft Ready: Raw-Milk Regulatory Filing Risk Assessment',
                body: 'Internal Team-band draft uploaded by Claire Dubois — awaiting Chair Bianca Fonseca review prior to promotion.',
                hours: 2,
            },
            {
                spaceId: spaceIdByKey.get('europe-portal'),
                kind: 'Announcement',
                band: 'Shared',
                title: '2026 Alpine Cave Accreditation Window Open',
                body: 'European member creameries can now review the updated 2026 cave hygiene checklist in the Shared Library.',
                hours: 10,
            },
        ];
        for (const ev of NOTICES) {
            await upsert(
                'MJ_BizApps_Collaboration: Space Notice Events',
                `SpaceID = '${ev.spaceId}' AND Title = '${q(ev.title)}'`,
                (e) => {
                    e.SpaceID = ev.spaceId;
                    e.ActorUserID = claireId;
                    e.EventKind = ev.kind;
                    e.Band = ev.band;
                    e.Title = ev.title;
                    e.Body = ev.body;
                    e.EventTimestamp = hoursAgo(ev.hours);
                },
                claireUser,
            );
        }
        console.log(`  ✔ Space Notices: ${NOTICES.length} dual-band activity feed notices`);
        console.log('\nPASS — More Cheese (ICF) BizApps Collaboration dataset seeded idempotently.\n');
    } finally {
        await runtime.close();
    }
}

main().catch((err) => {
    console.error('[seed:showcase] FAILED:', err);
    process.exit(1);
});
