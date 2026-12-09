import { Assert, IntegrationCheckRegistry, type IntegrationCheckContext, type NamedCheck } from '@memberjunction/testing-integration/registry';
import { MJConversationEntity, MJFileEntity } from '@memberjunction/core-entities';
import { releaseStoredFile, vouchStoredFile } from '@mj-biz-apps/collaboration-core-entities-server';
import { mjBizAppsCollaborationSpaceItemEntity } from '@mj-biz-apps/collaboration-entities';
import { SPACE_CHAT_ENTITY, SPACE_ENTITY, SPACE_ITEM_ENTITY } from '../entity-names.js';
import { FindRows, GetPersonaUser, View } from '../wire.js';
import sql from 'mssql';
import { deleteRowAndConfirm, registerChecks } from './cleanup-helpers.js';
import { COLLABORATION_STORAGE_PROVIDER_ID } from '../world/local-storage-account.js';

const DISCOVERY_SPACE_ID = 'C1000001-0000-4000-8000-000000000002';
const HARBOR_SPACE_ID = 'C1000001-0000-4000-8000-000000000006';
const COMMITTEE_SPACE_ID = 'C1000001-0000-4000-8000-000000000004';
const CONVERSATION_BRANCH_ENTITY = 'MJ: Conversation Branches';

const checks: NamedCheck[] = [
    {
        Id: 'row-filters.RF1',
        Name: 'RF1 — Bea (Client on Discovery) sees Discovery and Field notes, but nothing from Harbor',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');
            const view = View(ctx);

            const spaces = await view.RunView<{ ID: string; Name: string }>({
                EntityName: SPACE_ENTITY,
                Fields: ['ID', 'Name'],
                ResultType: 'simple',
            }, bea);

            Assert(spaces.Success, `Bea RunView Spaces failed: ${spaces.ErrorMessage ?? 'unknown'}`);
            const visibleIds = new Set((spaces.Results ?? []).map((s) => s.ID.toLowerCase()));

            Assert(visibleIds.has(DISCOVERY_SPACE_ID.toLowerCase()), 'Bea can see Discovery space');
            Assert(!visibleIds.has(HARBOR_SPACE_ID.toLowerCase()), 'Bea MUST NOT see Harbor space');
        },
    },
    {
        Id: 'row-filters.RF2',
        Name: 'RF2 — Bea sees only Shared band items; Team items (discovery-brief) are hidden',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');
            const view = View(ctx);

            const items = await view.RunView<{ ID: string; SpaceID: string; Band: string }>({
                EntityName: SPACE_ITEM_ENTITY,
                Fields: ['ID', 'SpaceID', 'Band'],
                ResultType: 'simple',
            }, bea);

            Assert(items.Success, `Bea RunView Space Items failed: ${items.ErrorMessage ?? 'unknown'}`);
            Assert(Array.isArray(items.Results) && items.Results.length > 0, 'Bea must see at least one Shared item in Discovery');
            for (const item of items.Results ?? []) {
                Assert(item.Band === 'Shared', `Bea saw non-Shared item with band '${item.Band}'`);
            }

            // Find Team items in Discovery space and assert Bea cannot see any of them by ID
            const teamItems = await FindRows<{ ID: string }>(
                ctx,
                SPACE_ITEM_ENTITY,
                `SpaceID = '${DISCOVERY_SPACE_ID}' AND Band = 'Team'`,
                ['ID'],
            );
            Assert(teamItems.length > 0, 'At least one Team item exists in Discovery space');
            const beaVisibleItemIds = new Set((items.Results ?? []).map((i) => i.ID.toLowerCase()));
            for (const teamItem of teamItems) {
                Assert(!beaVisibleItemIds.has(teamItem.ID.toLowerCase()), `Team item ${teamItem.ID} MUST NOT be visible to Bea`);
            }
        },
    },
    {
        Id: 'row-filters.RF3',
        Name: 'RF3 — Harper (Client on Harbor) sees Harbor, but nothing from Discovery or Committee',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const harper = await GetPersonaUser(ctx, 'harper');
            const view = View(ctx);

            const spaces = await view.RunView<{ ID: string }>({
                EntityName: SPACE_ENTITY,
                Fields: ['ID'],
                ResultType: 'simple',
            }, harper);

            Assert(spaces.Success, `Harper RunView Spaces failed: ${spaces.ErrorMessage ?? 'unknown'}`);
            const visibleIds = new Set((spaces.Results ?? []).map((s) => s.ID.toLowerCase()));

            Assert(visibleIds.has(HARBOR_SPACE_ID.toLowerCase()), 'Harper can see Harbor space');
            Assert(!visibleIds.has(DISCOVERY_SPACE_ID.toLowerCase()), 'Harper MUST NOT see Discovery space');
            Assert(!visibleIds.has(COMMITTEE_SPACE_ID.toLowerCase()), 'Harper MUST NOT see Committee space');
        },
    },
    {
        Id: 'row-filters.RF4',
        Name: 'RF4 — Dana (Director on Committee) sees Committee, but not Discovery or Harbor',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const dana = await GetPersonaUser(ctx, 'dana');
            const view = View(ctx);

            const spaces = await view.RunView<{ ID: string }>({
                EntityName: SPACE_ENTITY,
                Fields: ['ID'],
                ResultType: 'simple',
            }, dana);

            Assert(spaces.Success, `Dana RunView Spaces failed: ${spaces.ErrorMessage ?? 'unknown'}`);
            const visibleIds = new Set((spaces.Results ?? []).map((s) => s.ID.toLowerCase()));

            Assert(visibleIds.has(COMMITTEE_SPACE_ID.toLowerCase()), 'Dana can see Committee space');
            Assert(!visibleIds.has(DISCOVERY_SPACE_ID.toLowerCase()), 'Dana MUST NOT see Discovery space');
            Assert(!visibleIds.has(HARBOR_SPACE_ID.toLowerCase()), 'Dana MUST NOT see Harbor space');
        },
    },
    {
        Id: 'row-filters.RF6',
        Name: "RF6 — under native Core RecordAccess, staff (UI) and Space Participant read the files, indexed documents, and chats of spaces they reach, never another space's",
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const harbor = await GetPersonaUser(ctx, 'harbor');
            const harper = await GetPersonaUser(ctx, 'harper');
            const ada = await GetPersonaUser(ctx, 'ada');
            const view = View(ctx);
            const readable = async (user: typeof ada, entity: string, filter: string): Promise<number> => {
                const res = await view.RunView<{ ID: string }>({ EntityName: entity, ExtraFilter: filter, Fields: ['ID'], ResultType: 'simple', IgnoreMaxRows: true }, user);
                Assert(res.Success, `${user.Name} RunView ${entity} failed: ${res.ErrorMessage ?? 'unknown'}`);
                return (res.Results ?? []).length;
            };

            // Discovery's world files: Ada (UI, reaches Discovery) reads every one; Harper (Space Participant, Harbor only) reads none,
            // nor any indexed ContentItem or ContentItemChunk derived from them.
            const filesEntity = ctx.Provider.EntityByName('MJ: Files');
            const items = await FindRows<{ RecordID: string }>(ctx, SPACE_ITEM_ENTITY, `SpaceID = '${DISCOVERY_SPACE_ID}' AND EntityID = '${filesEntity?.ID}'`, ['RecordID']);
            const fileIds = items.map((item) => item.RecordID.replace(/^ID\|/i, ''));
            Assert(fileIds.length > 0, 'Discovery holds world files');
            const inFiles = fileIds.map((id) => `'${id}'`).join(', ');
            Assert(await readable(ada, 'MJ: Files', `ID IN (${inFiles})`) === fileIds.length, "Ada reads every one of Discovery's files");
            Assert(await readable(harper, 'MJ: Files', `ID IN (${inFiles})`) === 0, "Harper (Space Participant, Harbor only) reads none of Discovery's files");

            const docs = `FileID IN (${inFiles})`;
            const chunks = `ContentItemID IN (SELECT ID FROM [__mj].[ContentItem] WHERE ${docs})`;
            Assert(await readable(harper, 'MJ: Content Items', docs) === 0, "Harper reads no document indexed from Discovery");
            Assert(await readable(harper, 'MJ: Content Item Chunks', chunks) === 0, "Harper reads no text indexed from Discovery");
            Assert(await readable(ada, 'MJ: Content Items', docs) === await readable(ctx.User, 'MJ: Content Items', docs), "Ada reads every document indexed from Discovery");

            // Discovery's chats: Harbor's owner (UI, Harbor only) and Harper (Space Participant, Harbor only) read none of Discovery's conversations or messages; Ada reads every one
            const chats = await FindRows<{ ConversationID: string }>(ctx, SPACE_CHAT_ENTITY, `SpaceID = '${DISCOVERY_SPACE_ID}' AND ConversationID IS NOT NULL`, ['ConversationID']);
            Assert(chats.length > 0, 'Discovery holds space chats');
            const inChats = chats.map((chat) => `'${chat.ConversationID}'`).join(', ');
            const messages = `ConversationID IN (${inChats})`;
            Assert(await readable(harbor, 'MJ: Conversations', `ID IN (${inChats})`) === 0, "Harbor's owner reads none of Discovery's chats");
            Assert(await readable(harbor, 'MJ: Conversation Details', messages) === 0, "Harbor's owner reads no message in Discovery's chats");
            Assert(await readable(harper, 'MJ: Conversations', `ID IN (${inChats})`) === 0, "Harper reads none of Discovery's chats");
            Assert(await readable(harper, 'MJ: Conversation Details', messages) === 0, "Harper reads no message in Discovery's chats");
            Assert(await readable(ada, 'MJ: Conversations', `ID IN (${inChats})`) === chats.length, "Ada reads every one of Discovery's chats");
            Assert(await readable(ada, 'MJ: Conversation Details', messages) === await readable(ctx.User, 'MJ: Conversation Details', messages), "Ada reads every message in Discovery's chats");

            // Non-catalog space-scoped file isolation for UI users (Harbor vs Ada), plus native Core UI ownership outside Collaboration
            const spaceItemsEntity = ctx.Provider.EntityByName(SPACE_ITEM_ENTITY);
            const outside = `EntityID <> '${spaceItemsEntity?.ID}'`;
            Assert((await readable(harbor, 'MJ: Entity Record Documents', outside)) === (await readable(ctx.User, 'MJ: Entity Record Documents', outside)), "Harbor's owner reads every record link outside Collaboration");

            let spaceFileId: string | null = null;
            let spaceFileItemId: string | null = null;
            let conversationId: string | null = null;
            try {
                const spaceFile = await ctx.Provider.GetEntityObject<MJFileEntity>('MJ: Files', ctx.User);
                spaceFile.NewRecord();
                spaceFile.Name = 'RF6 Discovery space-scoped file';
                spaceFile.ProviderID = COLLABORATION_STORAGE_PROVIDER_ID;
                Assert(await spaceFile.Save(), `Saving the space-scoped file failed: ${spaceFile.LatestResult?.CompleteMessage ?? 'unknown'}`);
                spaceFileId = spaceFile.ID;

                const spaceItem = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(SPACE_ITEM_ENTITY, ctx.User);
                spaceItem.NewRecord();
                spaceItem.SpaceID = DISCOVERY_SPACE_ID;
                spaceItem.EntityID = filesEntity!.ID;
                spaceItem.RecordID = `ID|${spaceFileId}`;
                spaceItem.Band = 'Team';
                vouchStoredFile(spaceItem);
                try {
                    Assert(await spaceItem.Save(), `Filing the RF6 space-scoped file failed: ${spaceItem.LatestResult?.CompleteMessage ?? 'unknown'}`);
                } finally {
                    releaseStoredFile(spaceItem);
                }
                spaceFileItemId = spaceItem.ID;

                Assert(await readable(ada, 'MJ: Files', `ID = '${spaceFileId}'`) === 1, "Ada reads Discovery's non-catalog space-scoped file");
                Assert(await readable(harbor, 'MJ: Files', `ID = '${spaceFileId}'`) === 0, "Harbor's owner (UI) MUST NOT read Discovery's non-catalog space-scoped file");

                const conversation = await ctx.Provider.GetEntityObject<MJConversationEntity>('MJ: Conversations', ctx.User);
                conversation.NewRecord();
                conversation.Name = 'RF6 Harbor personal conversation outside Collaboration';
                conversation.UserID = harbor.ID;
                Assert(await conversation.Save(), `Saving the outside conversation failed: ${conversation.LatestResult?.CompleteMessage ?? 'unknown'}`);
                conversationId = conversation.ID;

                Assert(await readable(harbor, 'MJ: Conversations', `ID = '${conversationId}'`) === 1, "Harbor's owner reads their own conversation outside Collaboration");
                Assert(await readable(ada, 'MJ: Conversations', `ID = '${conversationId}'`) === 0, "Ada MUST NOT read Harbor's private conversation outside Collaboration");
            } finally {
                if (conversationId) await deleteRowAndConfirm(ctx.Provider, ctx.User, 'MJ: Conversations', conversationId, 'RF6 outside conversation');
                if (spaceFileItemId) await deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_ITEM_ENTITY, spaceFileItemId, 'RF6 space-scoped file item');
                if (spaceFileId) await deleteRowAndConfirm(ctx.Provider, ctx.User, 'MJ: Files', spaceFileId, 'RF6 space-scoped file');
            }
        },
    },
    {
        Id: 'row-filters.RF8',
        Name: "RF8 — Bea reads the forks of Discovery's conversations and none of the Committee's (MJ: Conversation Branches In Reach)",
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');
            const chatOf = async (spaceId: string): Promise<string | undefined> =>
                (await FindRows<{ ConversationID: string }>(ctx, SPACE_CHAT_ENTITY, `SpaceID = '${spaceId}' AND Kind IN ('General', 'Topic')`, ['ConversationID']))[0]?.ConversationID;
            const discoveryConversation = await chatOf(DISCOVERY_SPACE_ID);
            const committeeConversation = await chatOf(COMMITTEE_SPACE_ID);
            Assert(!!discoveryConversation && !!committeeConversation, 'Discovery and the Committee each hold a shared chat');
            // The fork rows are fixtures, written to the table: MJ's entity lets only a holder of `Conversations: Fork` create one, and
            // the check is about who may READ a fork, not who may start one
            const { DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD, MJ_CORE_SCHEMA } = process.env;
            const pool = await new sql.ConnectionPool({
                server: DB_HOST ?? 'localhost', port: Number(DB_PORT ?? 1433), database: DB_DATABASE, user: DB_USERNAME, password: DB_PASSWORD,
                options: { trustServerCertificate: true, encrypt: false },
            }).connect();
            const table = `[${MJ_CORE_SCHEMA || '__mj'}].[ConversationBranch]`;
            const made: string[] = [];
            const fork = async (conversationId: string, name: string): Promise<string> => {
                const res = await pool.request()
                    .input('conversationId', sql.UniqueIdentifier, conversationId)
                    .input('name', sql.NVarChar(255), name)
                    .input('userId', sql.UniqueIdentifier, ctx.User.ID)
                    .query(`DECLARE @out TABLE (ID UNIQUEIDENTIFIER); INSERT INTO ${table} (ConversationID, Kind, Name, UserID) OUTPUT inserted.ID INTO @out VALUES (@conversationId, N'Fork', @name, @userId); SELECT ID FROM @out;`);
                const id = String(res.recordset[0].ID);
                made.push(id);
                return id;
            };
            try {
                const discoveryFork = await fork(discoveryConversation!, 'RF8 Discovery fork');
                const committeeFork = await fork(committeeConversation!, 'RF8 Committee fork');
                const seen = new Set((await FindRows<{ ID: string }>(ctx, CONVERSATION_BRANCH_ENTITY, `ID IN ('${discoveryFork}', '${committeeFork}')`, ['ID'], bea, { BypassCache: true })).map((r) => r.ID.toLowerCase()));
                Assert(seen.has(discoveryFork.toLowerCase()), "Bea reads a fork of Discovery's chat");
                Assert(!seen.has(committeeFork.toLowerCase()), "Bea reads no fork of the Committee's chat");
            } finally {
                for (const id of made) await pool.request().input('id', sql.UniqueIdentifier, id).query(`DELETE FROM ${table} WHERE ID = @id`);
                await pool.close();
            }
        },
    },
    {
        Id: 'row-filters.RF9',
        Name: 'RF9 — Space Participant (Bea) reads enabled MJ: Artifact Types, Shared artifacts & versions in Discovery, and 0 Team or Harbor artifacts',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            const bea = await GetPersonaUser(ctx, 'bea');
            const ada = await GetPersonaUser(ctx, 'ada');
            const harborOwner = await GetPersonaUser(ctx, 'harbor');
            const view = View(ctx);

            // 1. Enabled MJ: Artifact Types catalog is readable so <mj-artifact-viewer-panel> resolves plugins
            const typesRes = await view.RunView<{ ID: string; Name: string }>({
                EntityName: 'MJ: Artifact Types',
                Fields: ['ID', 'Name'],
                ResultType: 'simple',
            }, bea);
            Assert(typesRes.Success && (typesRes.Results?.length ?? 0) > 0, `Bea reads enabled MJ: Artifact Types catalog (got ${typesRes.Results?.length ?? 0}, err=${typesRes.ErrorMessage ?? ''})`);

            const mdType = (typesRes.Results ?? []).find((t) => t.Name === 'Markdown Document') ?? typesRes.Results![0];
            const artifactsEntity = ctx.Provider.EntityByName('MJ: Artifacts');
            const spaceItemsEntity = ctx.Provider.EntityByName(SPACE_ITEM_ENTITY);
            Assert(!!artifactsEntity?.ID, 'MJ: Artifacts entity metadata exists');
            Assert(!!spaceItemsEntity?.ID, 'MJ_BizApps_Collaboration: Space Items entity metadata exists');

            const createdArtifactIds: string[] = [];
            const createdVersionIds: string[] = [];
            const createdItemIds: string[] = [];

            const seedSpaceArtifact = async (
                spaceId: string,
                signer: typeof ada,
                band: 'Shared' | 'Team',
                name: string,
            ): Promise<{ artifactId: string; versionId: string }> => {
                const art = await ctx.Provider.GetEntityObject('MJ: Artifacts', ctx.User);
                art.NewRecord();
                art.Set('Name', name);
                art.Set('TypeID', mdType.ID);
                art.Set('UserID', signer.ID);
                Assert(await art.Save(), `Save fixture artifact ${name}: ${art.LatestResult?.CompleteMessage ?? ''}`);
                const artifactId = String(art.Get('ID'));
                createdArtifactIds.push(artifactId);

                const ver = await ctx.Provider.GetEntityObject('MJ: Artifact Versions', ctx.User);
                ver.NewRecord();
                ver.Set('ArtifactID', artifactId);
                ver.Set('VersionNumber', 1);
                ver.Set('Content', `# ${name}`);
                ver.Set('UserID', signer.ID);
                Assert(await ver.Save(), `Save fixture artifact version ${name}: ${ver.LatestResult?.CompleteMessage ?? ''}`);
                const versionId = String(ver.Get('ID'));
                createdVersionIds.push(versionId);

                const item = await ctx.Provider.GetEntityObject(SPACE_ITEM_ENTITY, signer);
                item.NewRecord();
                item.Set('SpaceID', spaceId);
                item.Set('EntityID', artifactsEntity!.ID);
                item.Set('RecordID', `ID|${artifactId}`);
                item.Set('Band', band);
                item.Set('ArtifactVersionID', versionId);
                Assert(await item.Save(), `Save fixture SpaceItem ${name}: ${item.LatestResult?.CompleteMessage ?? ''}`);
                const itemId = String(item.Get('ID'));
                createdItemIds.push(itemId);

                // Bind artifact delegation to the filed SpaceItem so MJ ArtifactPermissionEngine mirrors band isolation
                art.Set('DelegateEntityID', spaceItemsEntity!.ID);
                art.Set('DelegateRecordID', itemId);
                Assert(await art.Save(), `Bind fixture artifact delegation ${name}: ${art.LatestResult?.CompleteMessage ?? ''}`);

                return { artifactId, versionId };
            };

            try {
                const shared = await seedSpaceArtifact(DISCOVERY_SPACE_ID, ada, 'Shared', 'RF9 Discovery Shared Brief');
                const team = await seedSpaceArtifact(DISCOVERY_SPACE_ID, ada, 'Team', 'RF9 Discovery Team Notes');
                const harbor = await seedSpaceArtifact(HARBOR_SPACE_ID, harborOwner, 'Shared', 'RF9 Harbor Shared Brief');

                const allIds = `'${shared.artifactId}', '${team.artifactId}', '${harbor.artifactId}'`;
                const beaArts = await FindRows<{ ID: string }>(ctx, 'MJ: Artifacts', `ID IN (${allIds})`, ['ID'], bea, { BypassCache: true });
                const artSet = new Set(beaArts.map((r) => r.ID.toLowerCase()));
                Assert(artSet.has(shared.artifactId.toLowerCase()), 'Bea reads Discovery Shared artifact');
                Assert(!artSet.has(team.artifactId.toLowerCase()), 'Bea MUST NOT read Discovery Team artifact');
                Assert(!artSet.has(harbor.artifactId.toLowerCase()), 'Bea MUST NOT read Harbor Shared artifact');

                const allVerIds = `'${shared.versionId}', '${team.versionId}', '${harbor.versionId}'`;
                const beaVers = await FindRows<{ ID: string }>(ctx, 'MJ: Artifact Versions', `ID IN (${allVerIds})`, ['ID'], bea, { BypassCache: true });
                const verSet = new Set(beaVers.map((r) => r.ID.toLowerCase()));
                Assert(verSet.has(shared.versionId.toLowerCase()), 'Bea reads Discovery Shared artifact version');
                Assert(!verSet.has(team.versionId.toLowerCase()), 'Bea MUST NOT read Discovery Team artifact version');
                Assert(!verSet.has(harbor.versionId.toLowerCase()), 'Bea MUST NOT read Harbor artifact version');

                // Auxiliary viewer queries succeed with zero permission errors
                for (const auxEntity of [
                    'MJ: Artifact Version Attributes',
                    'MJ: Artifact Permissions',
                    'MJ: Artifact Uses',
                    'MJ: Collection Artifacts',
                    'MJ: Conversation Detail Artifacts',
                    'MJ: Conversation Artifacts',
                ]) {
                    const auxRes = await view.RunView<{ ID: string }>({ EntityName: auxEntity, Fields: ['ID'], MaxRows: 5, ResultType: 'simple' }, bea);
                    Assert(auxRes.Success, `Bea RunView ${auxEntity} succeeds without permission error: ${auxRes.ErrorMessage ?? ''}`);
                }
            } finally {
                for (const id of createdItemIds.reverse()) await deleteRowAndConfirm(ctx.Provider, ctx.User, SPACE_ITEM_ENTITY, id, 'RF9 space item');
                for (const id of createdVersionIds.reverse()) await deleteRowAndConfirm(ctx.Provider, ctx.User, 'MJ: Artifact Versions', id, 'RF9 artifact version');
                for (const id of createdArtifactIds.reverse()) await deleteRowAndConfirm(ctx.Provider, ctx.User, 'MJ: Artifacts', id, 'RF9 artifact');
            }
        },
    },
];

registerChecks(checks);
IntegrationCheckRegistry.Instance.RegisterLifecycle('row-filters', {
    Setup: async () => {},
    Teardown: async () => {},
});
