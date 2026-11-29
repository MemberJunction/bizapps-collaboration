#!/usr/bin/env node
/**
 * Live End-to-End Integration Suite for BizApps Collaboration (More Cheese ICF Showcase)
 *
 * Exercises 3 real live pillars against a running MJAPI (:4135 default) + seeded More Cheese DB + Live LLMs:
 *   1. Full Space, Sealed Sub-Space, Dual-Band MJ Docs, SpaceNote & SpaceItem CRUD + Guaranteed Teardown.
 *   2. Multi-Persona GraphQL Wire RLS & Band Isolation (Owner Claire Dubois vs Outside Member Lucas Moreau
 *      [Space Participant, Shared-only] vs Unaffiliated Observer Sofia Morales [0 seats]).
 *   3. Live-LLM Chief of Staff Collaboration Spaces Skill Execution (real GraphQL RunAIAgent run verifying
 *      grounded ICF Spaces answers, real token usage, and zero mutations).
 *
 * Usage:
 *   pnpm run test:integration:live
 *   MJAPI_URL=http://localhost:4135 node test-harnesses/integration-live.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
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
const argVal = (flag) => {
    const i = args.indexOf(flag);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};
const summaryDir = argVal('--summary-dir');
const skipLlm = args.includes('--skip-llm');

const MJAPI_URL = (process.env.MJAPI_URL ?? `http://localhost:${process.env.GRAPHQL_PORT ?? 4135}`).replace(/\/$/, '');
const CORE_SCHEMA = process.env.MJ_CORE_SCHEMA || '__mj';
const PRESENTER_EMAIL = (process.env.MJ_DEV_AUTH_DEFAULT_EMAIL ?? 'claire.dubois@morecheese.org').trim().toLowerCase();
const OUTSIDE_EMAIL = 'lucas.moreau@morecheese.org';
const OUTSIDER_EMAIL = 'sofia.morales@morecheese.org';
const CHIEF_OF_STAFF_AGENT_ID = 'C05A8E01-4C11-4E8A-9B01-1A2B3C4D5E00';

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

function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

async function mintDevJwt(email) {
    const res = await fetch(`${MJAPI_URL}/auth/dev-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    const text = await res.text();
    const json = JSON.parse(text);
    const token = json.token ?? json.Token;
    if (!res.ok || !token) throw new Error(`dev-login(${email}) failed (${res.status}): ${json.error ?? text.slice(0, 200)}`);
    return token;
}

async function graphql(token, query, variables = {}) {
    const res = await fetch(`${MJAPI_URL}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (json.errors?.length) throw new Error(`GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`);
    return json.data;
}

async function gqlRunView(token, entityName, extraFilter = '', fields = []) {
    const q = `
      query RunDynamicView($input: RunDynamicViewInput!) {
        RunDynamicView(input: $input) {
          Success
          ErrorMessage
          RowCount
          Results { Data }
        }
      }
    `;
    const input = { EntityName: entityName };
    if (extraFilter) input.ExtraFilter = extraFilter;
    if (fields.length) input.Fields = fields;
    const data = await graphql(token, q, { input });
    const rv = data?.RunDynamicView;
    assert(rv && rv.Success, `RunDynamicView(${entityName}) failed: ${rv?.ErrorMessage ?? 'no response'}`);
    return (rv.Results ?? []).map((r) => JSON.parse(r.Data));
}

async function connectProvider() {
    await importFromWorkspace('@mj-biz-apps/common-server').then((m) => m.LoadBizAppsCommonServer?.());
    await importFromWorkspace('@mj-biz-apps/tasks-server').then((m) => m.LoadBizAppsTasksServer?.());
    await importFromWorkspace('@mj-biz-apps/collaboration-server').then((m) => m.LoadBizAppsCollaborationServer?.());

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

const results = [];
async function runCheck(id, name, fn) {
    const started = Date.now();
    try {
        const detail = await fn();
        const ms = Date.now() - started;
        results.push({ id, name, passed: true, durationMs: ms, detail: detail ?? null });
        console.log(`  ✔ [${id}] ${name} (${ms}ms)${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
        const ms = Date.now() - started;
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ id, name, passed: false, durationMs: ms, error: msg });
        console.error(`  ✖ [${id}] ${name} (${ms}ms)\n      ${msg}`);
    }
}

async function main() {
    console.log(`\n=== BizApps Collaboration Live End-to-End Integration Suite (${MJAPI_URL}) ===\n`);

    const runtime = await connectProvider();
    try {
        const { CompositeKey, RunView } = await importFromWorkspace('@memberjunction/core');
        const provider = runtime.provider;
        const rv = RunView.FromMetadataProvider(provider);

        const presenterUser = runtime.users.find((u) => u.Email?.toLowerCase() === PRESENTER_EMAIL);
        const outsideUser = runtime.users.find((u) => u.Email?.toLowerCase() === OUTSIDE_EMAIL);
        const outsiderUser = runtime.users.find((u) => u.Email?.toLowerCase() === OUTSIDER_EMAIL);
        assert(presenterUser && outsideUser && outsiderUser, 'Seeded More Cheese ICF personas must exist (run pnpm run seed:showcase first)');

        const [presenterToken, outsideToken, outsiderToken] = await Promise.all([
            mintDevJwt(PRESENTER_EMAIL),
            mintDevJwt(OUTSIDE_EMAIL),
            mintDevJwt(OUTSIDER_EMAIL),
        ]);

        const loadById = async (entity, id) => {
            const key = new CompositeKey();
            key.KeyValuePairs.push({ FieldName: 'ID', Value: id });
            return entity.InnerLoad(key);
        };

        // =========================================================================
        // PILLAR 1: Full Space, Sealed Sub-Space, Dual-Band MJ Docs & Note CRUD
        // =========================================================================
        console.log('--- Pillar 1: Full Space Hierarchy, Dual-Band MJ Docs & Note CRUD Lifecycle ---');
        const suffix = Date.now().toString(36).toUpperCase();
        const created = {
            rootSpaceId: null,
            childSpaceId: null,
            memberIds: [],
            noteId: null,
            artifactId: null,
            versionId: null,
            spaceItemId: null,
        };

        try {
            const [stRes, srRes, entRes, artTypeRes] = await rv.RunViews([
                { EntityName: 'MJ_BizApps_Collaboration: Space Types', Fields: ['ID', 'Name'], ResultType: 'simple' },
                { EntityName: 'MJ_BizApps_Collaboration: Space Role Types', Fields: ['ID', 'Name'], ResultType: 'simple' },
                { EntityName: 'MJ: Entities', ExtraFilter: "Name IN ('MJ: Artifacts', 'MJ_BizApps_Collaboration: Space Items')", Fields: ['ID', 'Name'], ResultType: 'simple' },
                { EntityName: 'MJ: Artifact Types', Fields: ['ID', 'Name', 'IsEnabled'], ResultType: 'simple' },
            ], presenterUser);

            const wsTypeId = stRes.Results.find((r) => r.Name === 'Workspace')?.ID ?? stRes.Results[0].ID;
            const wgTypeId = stRes.Results.find((r) => r.Name === 'Working Group')?.ID ?? wsTypeId;
            const ownerRoleId = srRes.Results.find((r) => r.Name === 'Owner')?.ID;
            const outsideRoleId = srRes.Results.find((r) => r.Name === 'Outside member')?.ID;
            const artifactEntityId = entRes.Results.find((e) => e.Name === 'MJ: Artifacts')?.ID;
            const mdTypeId = artTypeRes.Results.find((t) => t.IsEnabled && /markdown/i.test(t.Name))?.ID ?? artTypeRes.Results[0].ID;

            await runCheck('L1', 'Space + Sealed Sub-Space & Dual-Band Seat CRUD', async () => {
                const root = await provider.GetEntityObject('MJ_BizApps_Collaboration: Spaces', presenterUser);
                root.NewRecord();
                root.Name = `ICF Live Test Space ${suffix}`;
                root.SpaceTypeID = wsTypeId;
                root.OwnerID = presenterUser.ID;
                root.InheritsMembership = false;
                root.AgentRetrieval = 'Included';
                assert(await root.Save(), `Root space save failed: ${root.LatestResult?.CompleteMessage}`);
                created.rootSpaceId = root.ID;

                const ownerSeat = await provider.GetEntityObject('MJ_BizApps_Collaboration: Space Members', presenterUser);
                ownerSeat.NewRecord();
                ownerSeat.SpaceID = root.ID;
                ownerSeat.UserID = presenterUser.ID;
                ownerSeat.SpaceRoleTypeID = ownerRoleId;
                ownerSeat.Band = 'Team';
                ownerSeat.Status = 'Active';
                assert(await ownerSeat.Save(), `Owner seat save failed: ${ownerSeat.LatestResult?.CompleteMessage}`);
                created.memberIds.push(ownerSeat.ID);

                const sub = await provider.GetEntityObject('MJ_BizApps_Collaboration: Spaces', presenterUser);
                sub.NewRecord();
                sub.Name = `ICF Live Test Sealed Subspace ${suffix}`;
                sub.SpaceTypeID = wgTypeId;
                sub.ParentID = root.ID;
                sub.OwnerID = presenterUser.ID;
                sub.InheritsMembership = false;
                sub.AgentRetrieval = 'ExcludedFromParentScope';
                assert(await sub.Save(), `Sub-space save failed: ${sub.LatestResult?.CompleteMessage}`);
                created.childSpaceId = sub.ID;

                const sm1 = await provider.GetEntityObject('MJ_BizApps_Collaboration: Space Members', presenterUser);
                sm1.NewRecord();
                sm1.SpaceID = root.ID;
                sm1.UserID = outsideUser.ID;
                sm1.SpaceRoleTypeID = outsideRoleId;
                sm1.Band = 'Shared';
                sm1.Status = 'Active';
                assert(await sm1.Save(), `Outside member save failed: ${sm1.LatestResult?.CompleteMessage}`);
                created.memberIds.push(sm1.ID);

                const rows = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Spaces', `ID = '${sub.ID}'`, ['ID', 'ParentID', 'InheritsMembership']);
                assert(rows.length === 1 && rows[0].ParentID?.toLowerCase() === root.ID.toLowerCase(), 'Sub-space must link to parent over GraphQL');
                return `root=${root.ID.slice(0, 8)}, sealedChild=${sub.ID.slice(0, 8)}, ownerRole=${Boolean(ownerRoleId)}`;
            });

            await runCheck('L2', 'Dual-Band MJ Doc (Artifact + SpaceItem) & Team Note CRUD', async () => {
                const art = await provider.GetEntityObject('MJ: Artifacts', presenterUser);
                art.NewRecord();
                art.Name = `ICF Live Test Team Doc ${suffix}`;
                art.TypeID = mdTypeId;
                art.UserID = presenterUser.ID;
                art.Visibility = 'Always';
                assert(await art.Save(), `Artifact save failed: ${art.LatestResult?.CompleteMessage}`);
                created.artifactId = art.ID;

                const ver = await provider.GetEntityObject('MJ: Artifact Versions', presenterUser);
                ver.NewRecord();
                ver.ArtifactID = art.ID;
                ver.VersionNumber = 1;
                ver.Name = art.Name;
                ver.ContentMode = 'Text';
                ver.Content = '# Live Team Draft\nConfidential test artifact.';
                ver.UserID = presenterUser.ID;
                assert(await ver.Save(), `ArtifactVersion save failed: ${ver.LatestResult?.CompleteMessage}`);
                created.versionId = ver.ID;

                const si = await provider.GetEntityObject('MJ_BizApps_Collaboration: Space Items', presenterUser);
                si.NewRecord();
                si.SpaceID = created.rootSpaceId;
                si.EntityID = artifactEntityId;
                si.RecordID = `ID|${art.ID}`;
                si.Band = 'Team';
                si.Folder = 'Internal Drafts';
                si.ArtifactVersionID = ver.ID;
                assert(await si.Save(), `SpaceItem save failed: ${si.LatestResult?.CompleteMessage}`);
                created.spaceItemId = si.ID;

                const note = await provider.GetEntityObject('MJ_BizApps_Collaboration: Space Notes', presenterUser);
                note.NewRecord();
                note.SpaceID = created.rootSpaceId;
                note.Title = `ICF Live Test Team Note ${suffix}`;
                note.Body = 'Internal team working note.';
                note.Band = 'Team';
                note.Visibility = 'Space';
                note.AuthorUserID = presenterUser.ID;
                assert(await note.Save(), `SpaceNote save failed: ${note.LatestResult?.CompleteMessage}`);
                created.noteId = note.ID;

                // Confirm Outside Member (Lucas) sees 0 Team items/notes in this newly created Space over real GraphQL!
                const lucasItems = await gqlRunView(outsideToken, 'MJ_BizApps_Collaboration: Space Items', `SpaceID = '${created.rootSpaceId}'`, ['ID', 'Band']);
                assert(lucasItems.length === 0, `Outside member must see 0 Team items in temp space, saw ${lucasItems.length}`);
                return `doc=${art.ID.slice(0, 8)}, spaceItem=${si.ID.slice(0, 8)}, lucasTeamLeak=0`;
            });
        } finally {
            await runCheck('L3', 'Guaranteed teardown cleanup of temporary Space records', async () => {
                const del = async (entityName, id) => {
                    if (!id) return;
                    const obj = await provider.GetEntityObject(entityName, presenterUser);
                    if (await loadById(obj, id)) await obj.Delete();
                };
                await del('MJ_BizApps_Collaboration: Space Notes', created.noteId);
                await del('MJ_BizApps_Collaboration: Space Items', created.spaceItemId);
                await del('MJ: Artifact Versions', created.versionId);
                await del('MJ: Artifacts', created.artifactId);
                for (const mid of created.memberIds) await del('MJ_BizApps_Collaboration: Space Members', mid);
                if (created.childSpaceId) {
                    await runtime.pool.request().query(`DELETE FROM [__mj_BizAppsCollaboration].[SpaceMember] WHERE [SpaceID] = '${created.childSpaceId}'`);
                    await del('MJ_BizApps_Collaboration: Spaces', created.childSpaceId);
                }
                if (created.rootSpaceId) {
                    await runtime.pool.request().query(`DELETE FROM [__mj_BizAppsCollaboration].[SpaceMember] WHERE [SpaceID] = '${created.rootSpaceId}'`);
                    await del('MJ_BizApps_Collaboration: Spaces', created.rootSpaceId);
                }
                return 'All temporary Collaboration test records cleanly removed';
            });
        }

        // =========================================================================
        // PILLAR 2: Multi-Persona GraphQL Wire RLS & Band Isolation (:4135)
        // =========================================================================
        console.log('\n--- Pillar 2: Multi-Persona GraphQL Wire RLS & Band Isolation (:4135) ---');

        const allSpaces = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Spaces', '', ['ID', 'Name']);
        const stdSpace = allSpaces.find((s) => s.Name === 'ICF Global Standards Hub');
        const sealedSpace = allSpaces.find((s) => s.Name === 'Raw-Milk Aging Rule Working Group');
        const opsSpace = allSpaces.find((s) => s.Name === '2026 World Cheese Championship Operations');
        assert(stdSpace && sealedSpace && opsSpace, 'Seeded ICF spaces must exist');

        await runCheck('R1', 'Owner (Claire Dubois) sees Team + Shared items/notes and sealed Working Group', async () => {
            const items = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Space Items', `SpaceID = '${stdSpace.ID}'`, ['ID', 'Band']);
            const teamItems = items.filter((i) => i.Band === 'Team');
            const sharedItems = items.filter((i) => i.Band === 'Shared');
            assert(teamItems.length >= 1, `Owner must see >=1 Team item, got ${teamItems.length}`);
            assert(sharedItems.length >= 2, `Owner must see >=2 Shared items, got ${sharedItems.length}`);
            return `spaces=${allSpaces.length}, stdSpaceItems=${teamItems.length} Team + ${sharedItems.length} Shared`;
        });

        await runCheck('R2', 'Outside Member (Lucas Moreau, Space Participant) sees Shared ONLY, 0 Team items/notes, 0 sealed spaces', async () => {
            const lucasSpaces = await gqlRunView(outsideToken, 'MJ_BizApps_Collaboration: Spaces', '', ['ID', 'Name']);
            const lucasSpaceIds = new Set(lucasSpaces.map((s) => s.ID.toLowerCase()));
            assert(lucasSpaceIds.has(stdSpace.ID.toLowerCase()), 'Lucas must see ICF Global Standards Hub');
            assert(!lucasSpaceIds.has(sealedSpace.ID.toLowerCase()), 'Lucas must NOT see sealed Raw-Milk Aging Rule Working Group');
            assert(!lucasSpaceIds.has(opsSpace.ID.toLowerCase()), 'Lucas must NOT see internal 2026 Championship Operations space');

            const lucasItems = await gqlRunView(outsideToken, 'MJ_BizApps_Collaboration: Space Items', `SpaceID = '${stdSpace.ID}'`, ['ID', 'Band']);
            const lucasTeam = lucasItems.filter((i) => i.Band === 'Team');
            const lucasShared = lucasItems.filter((i) => i.Band === 'Shared');
            assert(lucasTeam.length === 0, `Outside member must see 0 Team items, got ${lucasTeam.length}`);
            assert(lucasShared.length >= 2, `Outside member must see >=2 Shared items, got ${lucasShared.length}`);

            const lucasNotes = await gqlRunView(outsideToken, 'MJ_BizApps_Collaboration: Space Notes', `SpaceID = '${stdSpace.ID}'`, ['ID', 'Band', 'Visibility']);
            assert(lucasNotes.every((n) => n.Band === 'Shared' && n.Visibility === 'Space'), 'Outside member must only see Shared Space notes');
            return `visibleSpaces=${lucasSpaces.length}, stdItems=0 Team / ${lucasShared.length} Shared, sealed=hidden`;
        });

        await runCheck('R3', 'Unaffiliated Observer (Sofia Morales, 0 seats) sees 0 private spaces, 0 Team items, 0 notes, 0 chats', async () => {
            const sofiaSpaces = await gqlRunView(outsiderToken, 'MJ_BizApps_Collaboration: Spaces', '', ['ID', 'Name']);
            const sofiaIds = new Set(sofiaSpaces.map((s) => s.ID.toLowerCase()));
            assert(!sofiaIds.has(stdSpace.ID.toLowerCase()), 'Sofia must NOT see ICF Global Standards Hub');
            assert(!sofiaIds.has(sealedSpace.ID.toLowerCase()), 'Sofia must NOT see sealed Working Group');
            assert(!sofiaIds.has(opsSpace.ID.toLowerCase()), 'Sofia must NOT see Championship Operations');

            const [sofiaItems, sofiaNotes, sofiaChats] = await Promise.all([
                gqlRunView(outsiderToken, 'MJ_BizApps_Collaboration: Space Items', '', ['ID']),
                gqlRunView(outsiderToken, 'MJ_BizApps_Collaboration: Space Notes', '', ['ID']),
                gqlRunView(outsiderToken, 'MJ_BizApps_Collaboration: Space Chats', '', ['ID']),
            ]);
            assert(sofiaItems.length === 0, `Outsider saw ${sofiaItems.length} Space Items`);
            assert(sofiaNotes.length === 0, `Outsider saw ${sofiaNotes.length} Space Notes`);
            assert(sofiaChats.length === 0, `Outsider saw ${sofiaChats.length} Space Chats`);
            return '0 private spaces, 0 Space Items, 0 Space Notes, 0 Space Chats';
        });

        // =========================================================================
        // PILLAR 3: Live-LLM Chief of Staff Collaboration Spaces Skill (:4135)
        // =========================================================================
        console.log('\n--- Pillar 3: Live-LLM Chief of Staff Collaboration Spaces Skill (:4135) ---');

        if (skipLlm) {
            console.log('  ⊘ [AI1] Skipped (--skip-llm)');
        } else {
            await runCheck('AI1', 'Live-LLM Chief of Staff executes Collaboration Spaces skill with grounded ICF summary & zero mutations', async () => {
                const beforeSpaces = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Spaces', '', ['ID']);
                const beforeItems = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Space Items', '', ['ID']);

                const promptText =
                    'Using the Collaboration Spaces skill, list my active ICF collaboration spaces and note which sub-space under ICF Global Standards Hub is sealed vs inheriting membership. Return a concise bulleted summary without modifying any records.';

                const runMutation = `
                  mutation RunCoS($agentId: String!, $messages: String!, $sessionId: String!) {
                    RunAIAgent(agentId: $agentId, messages: $messages, sessionId: $sessionId) {
                      success
                      errorMessage
                      result
                    }
                  }
                `;
                let out = null;
                for (let attempt = 1; attempt <= 2; attempt++) {
                    const data = await graphql(presenterToken, runMutation, {
                        agentId: CHIEF_OF_STAFF_AGENT_ID,
                        messages: JSON.stringify([{ role: 'user', content: promptText }]),
                        sessionId: `icf-collab-live-${Date.now()}-${attempt}`,
                    });
                    out = data?.RunAIAgent;
                    if (out && out.success) break;
                }
                assert(out && out.success, `RunAIAgent(Chief of Staff) failed: ${out?.errorMessage ?? JSON.stringify(out)}`);
                const parsed = typeof out.result === 'string' ? JSON.parse(out.result) : out.result;
                const responseText = String(
                    parsed?.payload?.message
                    ?? parsed?.message
                    ?? parsed?.agentRun?.Message
                    ?? parsed?.finalStep?.response
                    ?? out.result
                    ?? '',
                );
                assert(responseText.length > 80, `Expected substantive answer, got ${responseText.length} chars`);
                const hits = {
                    hub: /global standards hub/i.test(responseText),
                    sealed: /raw-milk aging rule/i.test(responseText),
                    project: /icf-std-202|net-weight/i.test(responseText),
                    other: /world cheese championship|europe|affineur/i.test(responseText),
                };
                const hitCount = Object.values(hits).filter(Boolean).length;
                assert(hitCount >= 3, `Expected >=3 grounded ICF space facts (${JSON.stringify(hits)}), got:\n${responseText.slice(0, 600)}`);

                const recentRuns = await gqlRunView(
                    presenterToken,
                    'MJ: AI Agent Runs',
                    `AgentID = '${CHIEF_OF_STAFF_AGENT_ID}'`,
                    ['ID', 'Status', 'TotalTokensUsed'],
                );
                const tokens = Number(recentRuns[recentRuns.length - 1]?.TotalTokensUsed ?? 0);
                assert(tokens > 0, `Expected TotalTokensUsed > 0, got ${tokens}`);

                const afterSpaces = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Spaces', '', ['ID']);
                const afterItems = await gqlRunView(presenterToken, 'MJ_BizApps_Collaboration: Space Items', '', ['ID']);
                assert(beforeSpaces.length === afterSpaces.length && beforeItems.length === afterItems.length, 'Read-only briefing must produce 0 mutations');
                return `tokens=${tokens}, grounded=${hitCount}/4 (${Object.keys(hits).filter((k) => hits[k]).join(',')}), 0 mutations`;
            });
        }
    } finally {
        await new Promise((r) => setTimeout(r, 250));
        await runtime.close();
    }

    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed).length;
    console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'} — ${passed} passed, ${failed} failed\n`);

    if (summaryDir) {
        mkdirSync(summaryDir, { recursive: true });
        writeFileSync(
            join(summaryDir, 'integration-live-summary.json'),
            JSON.stringify({ mjapiUrl: MJAPI_URL, passed, failed, checks: results }, null, 2),
        );
    }
    process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
    console.error('[LiveIntegration] FATAL:', err);
    process.exit(1);
});
