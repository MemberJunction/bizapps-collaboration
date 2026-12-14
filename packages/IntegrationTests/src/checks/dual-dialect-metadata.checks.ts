/**
 * Copyright (c) MemberJunction.com
 * SPDX-License-Identifier: BUSL-1.1
 */

/**
 * Live SQL Server Integration Checks for Dual-Dialect Schema Migrations (SQL+PG)
 * and Declarative Notification, Scheduled Job, and Application Metadata.
 *
 * Verifies:
 *   - DD1: 1-to-1 SQL Server <-> split-baked PostgreSQL migration parity,
 *          `-- @mj-pg-provenance: split-bake v1` SHA-256 verification,
 *          per-file view/procedure/trigger parity, `security_invoker` on `vwSpaces`,
 *          and live DB `Space.ImageURL` entity/field metadata.
 *   - DD2: Declarative metadata JSON under `metadata/` (`templates/`,
 *          `user-notification-types/`, `scheduled-jobs/` shipped `Disabled`,
 *          `actions/`, and `applications/` `DefaultNavItems`), zero
 *          `*__Metadata_Sync.sql` scripts, and live DB `MJ: Applications` /
 *          `MJ: Scheduled Jobs` invariants when present.
 *   - DD3: End-to-end `RunScopedSpaceDigestsAction` execution via MJ `ClassFactory`
 *          against seeded world spaces (`DryRun`, fail-closed input validation,
 *          and `Team` vs. `Shared` Band isolation in an isolated check space).
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BaseAction } from '@memberjunction/actions';
import { type ActionParam } from '@memberjunction/actions-base';
import { MJGlobal } from '@memberjunction/global';
import { Assert, IntegrationCheckRegistry, type IntegrationCheckContext, type NamedCheck } from '@memberjunction/testing-integration/registry';
import {
    COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME,
    COLLABORATION_WEEKLY_DIGEST_NOTIFICATION_TYPE_NAME,
    NT1_NOTIFICATION_TYPE_NAMES,
} from '@mj-biz-apps/collaboration-core';
import {
    type mjBizAppsCollaborationSpaceEntity,
    type mjBizAppsCollaborationSpaceMemberEntity,
    type mjBizAppsCollaborationSpaceNoticeEventEntity,
    type mjBizAppsCollaborationSpaceRoleTypeEntity,
    type mjBizAppsCollaborationSpaceTypeEntity,
} from '@mj-biz-apps/collaboration-entities';
import {
    type CollaborationCommsV2Transport,
    type CommsV2TransportDispatchRequest,
    LoadCollaborationDigestOperations,
    LoadRunScopedSpaceDigestsAction,
    LoadSpaceDigestCheckpointEntityServer,
    RegisterCollaborationCommsV2Transport,
    ResetCollaborationCommsV2Transport,
    RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
    RunScopedSpaceDigestsAction,
    runPublishSpaceNoticeEvent,
} from '@mj-biz-apps/collaboration-core-entities-server';
import {
    SPACE_DIGEST_CHECKPOINT_ENTITY,
    SPACE_ENTITY,
    SPACE_MEMBER_ENTITY,
    SPACE_NOTICE_EVENT_ENTITY,
    SPACE_ROLE_TYPE_ENTITY,
    SPACE_TYPE_ENTITY,
} from '../entity-names.js';
import { getPersonaContext } from '../persona-provider.js';
import { FindRows } from '../wire.js';
import { CHECK_SPACE_PREFIX } from '../world/ids.js';
import { cleanupSpace, cleanupStep, deleteWhere, registerChecks } from './cleanup-helpers.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');

function sha256Hex(filePath: string): string {
    return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function collectLowerMatches(content: string, regex: RegExp): Set<string> {
    const out = new Set<string>();
    for (const match of content.matchAll(regex)) {
        if (match[1]) out.add(match[1].toLowerCase());
    }
    return out;
}

const checks: NamedCheck[] = [
    {
        Id: 'dual-dialect-metadata.DD1',
        Name: 'DD1 — Dual-dialect SQL<->PG migration parity, provenance hashes, and live Space.ImageURL metadata',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const sqlDir = resolve(repoRoot, 'migrations');
            const pgDir = resolve(repoRoot, 'migrations-pg');
            Assert(existsSync(sqlDir) && existsSync(pgDir), 'migrations/ and migrations-pg/ directories must exist');

            const sqlFiles = readdirSync(sqlDir).filter((f) => f.endsWith('.sql')).sort();
            const pgFiles = readdirSync(pgDir).filter((f) => f.endsWith('.pg.sql')).sort();
            Assert(sqlFiles.length >= 13, `Expected >= 13 SQL migrations, found ${sqlFiles.length}`);
            Assert(
                JSON.stringify(pgFiles) === JSON.stringify(sqlFiles.map((f) => f.replace(/\.sql$/, '.pg.sql'))),
                'migrations-pg/*.pg.sql must match migrations/*.sql 1-to-1',
            );
            Assert(!sqlFiles.some((f) => f.includes('Metadata_Sync')), 'Feature branch must not ship *__Metadata_Sync.sql');
            Assert(!pgFiles.some((f) => f.includes('Metadata_Sync')), 'Feature branch must not ship *__Metadata_Sync.pg.sql');

            const provenanceRegex =
                /^-- @mj-pg-provenance: split-bake v1 source=([^\s]+?) source-sha256=([0-9a-f]{64}) mode=(baked|needs-hand-rebaked)$/;
            const newProvenanceFiles = new Set([
                'V202611252359__v0.2.x__Space_ImageURL.sql',
                'V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql',
            ]);

            for (const sqlFile of sqlFiles) {
                const pgFile = sqlFile.replace(/\.sql$/, '.pg.sql');
                const sqlText = readFileSync(resolve(sqlDir, sqlFile), 'utf8');
                const pgText = readFileSync(resolve(pgDir, pgFile), 'utf8');
                const firstLine = pgText.split(/\r?\n/, 1)[0] ?? '';
                if (newProvenanceFiles.has(sqlFile) || firstLine.startsWith('-- @mj-pg-provenance:')) {
                    const match = provenanceRegex.exec(firstLine);
                    Assert(match !== null, `${pgFile} missing split-bake v1 provenance header on line 1`);
                    Assert(match![1] === sqlFile, `${pgFile} provenance source mismatch: ${match![1]}`);
                    Assert(match![2] === sha256Hex(resolve(sqlDir, sqlFile)), `${pgFile} provenance SHA-256 mismatch`);
                }

                if (sqlFile.startsWith('V')) {
                    const sqlViews = collectLowerMatches(sqlText, /\bCREATE\s+(?:OR\s+ALTER\s+)?VIEW\s+(?:\S+\.)?\[?(vw\w+)\]?/gi);
                    const pgViews = collectLowerMatches(pgText, /\bCREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+(?:\S+\.)?"?(vw\w+)"?/gi);
                    for (const vw of sqlViews) {
                        Assert(pgViews.has(vw), `${pgFile} missing view ${vw} from ${sqlFile}`);
                    }
                    const sqlProcs = collectLowerMatches(sqlText, /\bCREATE\s+(?:OR\s+ALTER\s+)?(?:PROC|PROCEDURE|FUNCTION)\s+(?:\S+\.)?\[?((?:sp|fn)\w+)\]?/gi);
                    const pgProcs = collectLowerMatches(pgText, /\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:\S+\.)?"?((?:sp|fn)\w+)"?/gi);
                    const pgProcsNormalized = new Set([...pgProcs].map((n) => n.replace(/_/g, '')));
                    for (const sp of sqlProcs) {
                        Assert(
                            pgProcs.has(sp) || pgProcsNormalized.has(sp.replace(/_/g, '')),
                            `${pgFile} missing routine ${sp} from ${sqlFile}`,
                        );
                    }
                }
            }

            const imageUrlPg = readFileSync(resolve(pgDir, 'V202611252359__v0.2.x__Space_ImageURL.pg.sql'), 'utf8');
            Assert(imageUrlPg.includes('WITH (security_invoker = true)'), 'Space_ImageURL.pg.sql vwSpaces must specify WITH (security_invoker = true)');
            Assert(imageUrlPg.includes('"spDeleteSpace"'), 'Space_ImageURL.pg.sql must define spDeleteSpace');
            Assert(imageUrlPg.includes('"trg_update_space"'), 'Space_ImageURL.pg.sql must define trg_update_space');

            // Verify Space.ImageURL and Phase 1 fields across Space, SpaceType, and SpaceMember
            const phase1Pg = readFileSync(
                resolve(pgDir, 'V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.pg.sql'),
                'utf8',
            );
            for (const marker of [
                '"PriorityLevel"',
                '"ObjectiveSummary"',
                '"KpiTargetSummary"',
                '"CalendarSyncProvider"',
                '"CalendarSyncBindingID"',
                '"AssistantIndexingPolicy"',
                '"ContactPrivacyLevel"',
                '"DefaultAssistantIndexingPolicy"',
                '"DefaultContactPrivacyLevel"',
                '"ContactPrivacyMode"',
                '"HideContactEmailFromParticipants"',
                'CK_Space_AssistantIndexingPolicy',
                'CK_SpaceType_DefaultAssistantIndexingPolicy',
                'CK_SpaceMember_ContactPrivacyMode',
                'security_invoker = true',
            ]) {
                Assert(phase1Pg.includes(marker), `Phase 1 PG migration missing ${marker}`);
            }

            const spaceEntity = ctx.Provider.EntityByName(SPACE_ENTITY);
            Assert(!!spaceEntity, 'Space entity must be loaded in metadata');
            for (const fieldName of [
                'ImageURL',
                'PriorityLevel',
                'ObjectiveSummary',
                'KpiTargetSummary',
                'CalendarSyncProvider',
                'CalendarSyncBindingID',
                'AssistantIndexingPolicy',
                'ContactPrivacyLevel',
            ]) {
                Assert(
                    !!spaceEntity!.Fields.find((f) => f.Name === fieldName),
                    `Space.${fieldName} EntityField must be registered on live database`,
                );
            }

            const spaceTypeEntity = ctx.Provider.EntityByName(SPACE_TYPE_ENTITY);
            Assert(!!spaceTypeEntity, 'SpaceType entity must be loaded in metadata');
            for (const fieldName of ['DefaultAssistantIndexingPolicy', 'DefaultContactPrivacyLevel']) {
                Assert(
                    !!spaceTypeEntity!.Fields.find((f) => f.Name === fieldName),
                    `SpaceType.${fieldName} EntityField must be registered on live database`,
                );
            }

            const spaceMemberEntity = ctx.Provider.EntityByName(SPACE_MEMBER_ENTITY);
            Assert(!!spaceMemberEntity, 'SpaceMember entity must be loaded in metadata');
            for (const fieldName of ['ContactPrivacyMode', 'HideContactEmailFromParticipants']) {
                Assert(
                    !!spaceMemberEntity!.Fields.find((f) => f.Name === fieldName),
                    `SpaceMember.${fieldName} EntityField must be registered on live database`,
                );
            }
        },
    },
    {
        Id: 'dual-dialect-metadata.DD2',
        Name: 'DD2 — Declarative email templates, disabled digest jobs, action params, and DefaultNavItems parity',
        RequiresMutation: false,
        Fn: async (ctx: IntegrationCheckContext) => {
            const templateFiles = [
                '.collaboration-instant-alert-email-template.json',
                '.collaboration-daily-digest-email-template.json',
                '.collaboration-weekly-digest-email-template.json',
                '.collaboration-space-invite-email-template.json',
            ];
            for (const file of templateFiles) {
                const raw = JSON.parse(readFileSync(resolve(repoRoot, 'metadata/templates', file), 'utf8')) as Array<{
                    primaryKey?: { ID?: string };
                    fields: { Name: string };
                }>;
                Assert(raw.length === 1 && !!raw[0].primaryKey?.ID, `Template ${file} must have primaryKey.ID`);
            }

            const notifTypes = JSON.parse(
                readFileSync(resolve(repoRoot, 'metadata/user-notification-types/.user-notification-types.json'), 'utf8'),
            ) as Array<{ fields: { Name: string; EmailTemplateID?: string } }>;
            Assert(
                notifTypes.find((n) => n.fields.Name === NT1_NOTIFICATION_TYPE_NAMES.Mention)?.fields.EmailTemplateID ===
                    '@lookup:MJ: Templates.Name=Collaboration Instant Alert - Email',
                'Mention notification type must reference Collaboration Instant Alert - Email',
            );
            Assert(
                notifTypes.find((n) => n.fields.Name === COLLABORATION_DIGEST_NOTIFICATION_TYPE_NAME)?.fields.EmailTemplateID ===
                    '@lookup:MJ: Templates.Name=Collaboration Daily Digest - Email',
                'Digest notification type must reference Collaboration Daily Digest - Email',
            );
            Assert(
                notifTypes.find((n) => n.fields.Name === COLLABORATION_WEEKLY_DIGEST_NOTIFICATION_TYPE_NAME)?.fields.EmailTemplateID ===
                    '@lookup:MJ: Templates.Name=Collaboration Weekly Digest - Email',
                'Weekly Digest notification type must reference Collaboration Weekly Digest - Email',
            );

            const jobs = JSON.parse(
                readFileSync(resolve(repoRoot, 'metadata/scheduled-jobs/.collaboration-digest-jobs.json'), 'utf8'),
            ) as Array<{ primaryKey?: { ID?: string }; fields: { Name: string; Status: string } }>;
            Assert(jobs.length === 2, 'Expected Daily and Weekly Collaboration scheduled digest jobs');
            for (const job of jobs) {
                Assert(!!job.primaryKey?.ID, `Scheduled job ${job.fields.Name} must carry primaryKey.ID`);
                Assert(job.fields.Status === 'Disabled', `Scheduled job ${job.fields.Name} must default to Status=Disabled`);
            }

            // Live DB check when metadata has been synced into MJ: Scheduled Jobs
            if (ctx.Provider.EntityByName('MJ: Scheduled Jobs')) {
                const dbJobs = await FindRows<{ ID: string; Name: string; Status: string }>(
                    ctx,
                    'MJ: Scheduled Jobs',
                    "Name IN ('Collaboration: Daily Space Digest', 'Collaboration: Weekly Space Digest')",
                    ['ID', 'Name', 'Status'],
                );
                for (const dbJob of dbJobs) {
                    Assert(dbJob.Status === 'Disabled', `Synced DB job ${dbJob.Name} must be Disabled, got ${dbJob.Status}`);
                }
            }

            const actions = JSON.parse(
                readFileSync(resolve(repoRoot, 'metadata/actions/.actions.json'), 'utf8'),
            ) as Array<{ fields: { Name: string }; relatedEntities?: { 'MJ: Action Params'?: Array<{ fields: { Name: string } }> } }>;
            const digestActionMeta = actions.find((a) => a.fields.Name === RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME);
            Assert(!!digestActionMeta, 'metadata/actions/.actions.json must declare Collaboration: Run Scoped Space Digests');
            const paramNames = new Set(
                (digestActionMeta!.relatedEntities?.['MJ: Action Params'] ?? []).map((p) => p.fields.Name),
            );
            for (const requiredParam of ['Cadence', 'SpaceID', 'DryRun', 'ForceWindow', 'DeliveredCount', 'SkippedCount', 'CheckpointsAdvancedCount']) {
                Assert(paramNames.has(requiredParam), `Digest action metadata missing param ${requiredParam}`);
            }

            const appsJson = JSON.parse(
                readFileSync(resolve(repoRoot, 'metadata/applications/.applications.json'), 'utf8'),
            ) as Array<{ fields: { Name: string; DefaultNavItems: string } }>;
            const navItems = JSON.parse(appsJson[0].fields.DefaultNavItems) as Array<{
                DriverClass: string;
                isDefault?: boolean;
            }>;
            Assert(navItems.some((item) => item.DriverClass === 'CollaborationSectionResource' && item.isDefault === true), 'DefaultNavItems must register CollaborationSectionResource as default');
        },
    },
    {
        Id: 'dual-dialect-metadata.DD3',
        Name: 'DD3 — RunScopedSpaceDigestsAction executes via ClassFactory on live world data and enforces Band isolation',
        RequiresMutation: true,
        Fn: async (ctx: IntegrationCheckContext) => {
            LoadRunScopedSpaceDigestsAction();
            LoadCollaborationDigestOperations();
            LoadSpaceDigestCheckpointEntityServer();

            const action = MJGlobal.Instance.ClassFactory.CreateInstance<BaseAction>(
                BaseAction,
                RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME,
            );
            if (!(action instanceof RunScopedSpaceDigestsAction)) {
                throw new Error('ClassFactory must resolve RunScopedSpaceDigestsAction');
            }

            type RunParamType = Parameters<BaseAction['Run']>[0];
            const actionMeta = { ID: '9E00C080-95EA-4322-8FE2-C9419A710224', Name: RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME } as RunParamType['Action'];

            // Fail-closed validation on invalid DryRun boolean
            const invalidRes = await action.Run({
                Action: actionMeta,
                ContextUser: ctx.User,
                Filters: [],
                Provider: ctx.Provider,
                Params: [
                    { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
                    { Name: 'DryRun', Type: 'Input', Value: 'not-a-boolean' },
                ],
            });
            Assert(!invalidRes.Success && invalidRes.ResultCode === 'VALIDATION_ERROR', 'Invalid DryRun must fail closed with VALIDATION_ERROR');

            // Create isolated space with Team & Shared events across Ada (Team) and Bea (Shared)
            const [spaceType] = await FindRows<{ ID: string }>(ctx, SPACE_TYPE_ENTITY, "Name = 'Workspace'", ['ID']);
            const roles = await FindRows<mjBizAppsCollaborationSpaceRoleTypeEntity>(
                ctx,
                SPACE_ROLE_TYPE_ENTITY,
                'IsActive = 1',
                ['ID', 'CanSeeTeamBand', 'IsOwnerRole'],
            );
            const teamRole = roles.find((r) => r.CanSeeTeamBand && r.IsOwnerRole) ?? roles.find((r) => r.CanSeeTeamBand);
            const sharedRole = roles.find((r) => !r.CanSeeTeamBand);
            Assert(!!spaceType && !!teamRole && !!sharedRole, 'Seeded Workspace type and Team/Shared roles must exist');

            const ada = await getPersonaContext(ctx, 'ada');
            const sam = await getPersonaContext(ctx, 'sam');
            const bea = await getPersonaContext(ctx, 'bea');

            const space = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceEntity>(SPACE_ENTITY, ada.User);
            space.NewRecord();
            space.Name = `${CHECK_SPACE_PREFIX}DD3 Digest Isolation`;
            space.SpaceTypeID = spaceType!.ID;
            space.OwnerID = ada.User.ID;
            Assert(await space.Save(), `Failed to create check space: ${space.LatestResult?.CompleteMessage ?? ''}`);
            const spaceId = space.ID;

            const dispatched: CommsV2TransportDispatchRequest[] = [];
            const spy: CollaborationCommsV2Transport = {
                Name: 'DD3IntegrationSpyTransport',
                Dispatch: async (req) => {
                    dispatched.push(req);
                    return {
                        Success: true,
                        DeliveredChannels: ['InApp'],
                        InAppNotificationID: 'dd3-spy-inapp',
                        EmailDispatched: false,
                    };
                },
            };

            try {
                const existingAdaSeats = await FindRows<{ ID: string }>(
                    ctx,
                    SPACE_MEMBER_ENTITY,
                    `SpaceID = '${spaceId}' AND UserID = '${ada.User.ID}' AND Status = 'Active'`,
                    ['ID'],
                    ada.User,
                    { BypassCache: true },
                );
                if (existingAdaSeats.length === 0) {
                    const adaSeat = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>(SPACE_MEMBER_ENTITY, ada.User);
                    adaSeat.NewRecord();
                    adaSeat.SpaceID = spaceId;
                    adaSeat.UserID = ada.User.ID;
                    adaSeat.SpaceRoleTypeID = teamRole!.ID;
                    adaSeat.Band = 'Team';
                    adaSeat.Status = 'Active';
                    Assert(await adaSeat.Save(), `Failed to seat Ada: ${adaSeat.LatestResult?.CompleteMessage ?? ''}`);
                }

                const samSeat = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>(SPACE_MEMBER_ENTITY, ada.User);
                samSeat.NewRecord();
                samSeat.SpaceID = spaceId;
                samSeat.UserID = sam.User.ID;
                samSeat.SpaceRoleTypeID = teamRole!.ID;
                samSeat.Band = 'Team';
                samSeat.Status = 'Active';
                Assert(await samSeat.Save(), `Failed to seat Sam: ${samSeat.LatestResult?.CompleteMessage ?? ''}`);

                const beaSeat = await ctx.Provider.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>(SPACE_MEMBER_ENTITY, ada.User);
                beaSeat.NewRecord();
                beaSeat.SpaceID = spaceId;
                beaSeat.UserID = bea.User.ID;
                beaSeat.SpaceRoleTypeID = sharedRole!.ID;
                beaSeat.Band = 'Shared';
                beaSeat.Status = 'Active';
                Assert(await beaSeat.Save(), `Failed to seat Bea: ${beaSeat.LatestResult?.CompleteMessage ?? ''}`);

                const teamNoticeRes = await runPublishSpaceNoticeEvent(ctx.Provider, ada.User, {
                    SpaceID: spaceId,
                    EventKind: 'Mention',
                    Band: 'Team',
                    Title: 'DD3 Confidential Team Notice',
                    Body: 'Internal team digest notice.',
                });
                Assert(teamNoticeRes.Success && !!teamNoticeRes.Event, `Failed to seed Team notice: ${teamNoticeRes.ErrorMessage ?? ''}`);

                const sharedNoticeRes = await runPublishSpaceNoticeEvent(ctx.Provider, ada.User, {
                    SpaceID: spaceId,
                    EventKind: 'Share',
                    Band: 'Shared',
                    Title: 'DD3 Shared Deliverable Notice',
                    Body: 'Client-visible shared digest notice.',
                });
                Assert(sharedNoticeRes.Success && !!sharedNoticeRes.Event, `Failed to seed Shared notice: ${sharedNoticeRes.ErrorMessage ?? ''}`);

                RegisterCollaborationCommsV2Transport(spy);
                const params: ActionParam[] = [
                    { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
                    { Name: 'SpaceID', Type: 'Input', Value: spaceId },
                    { Name: 'DryRun', Type: 'Input', Value: true },
                    { Name: 'ForceWindow', Type: 'Input', Value: true },
                ];
                const dryRes = await action.Run({
                    Action: actionMeta,
                    ContextUser: ctx.User,
                    Filters: [],
                    Provider: ctx.Provider,
                    Params: params,
                });
                Assert(dryRes.Success && dryRes.ResultCode === 'SUCCESS', `DryRun digest action failed: ${dryRes.Message}`);
                Assert(Number(params.find((p) => p.Name === 'CheckpointsAdvancedCount')?.Value) === 0, 'DryRun must advance 0 checkpoints');
                Assert(dispatched.length === 0, 'DryRun must dispatch 0 transport notifications');

                // Live execution in isolated space (with full cleanup below)
                const liveParams: ActionParam[] = [
                    { Name: 'Cadence', Type: 'Input', Value: 'Daily' },
                    { Name: 'SpaceID', Type: 'Input', Value: spaceId },
                    { Name: 'DryRun', Type: 'Input', Value: false },
                    { Name: 'ForceWindow', Type: 'Input', Value: true },
                ];
                const liveRes = await action.Run({
                    Action: actionMeta,
                    ContextUser: ctx.User,
                    Filters: [],
                    Provider: ctx.Provider,
                    Params: liveParams,
                });
                Assert(liveRes.Success && liveRes.ResultCode === 'SUCCESS', `Live digest action failed: ${liveRes.Message}`);

                const samMsg = dispatched.find((d) => d.Payload.RecipientUserID.toLowerCase() === sam.User.ID.toLowerCase());
                const beaMsg = dispatched.find((d) => d.Payload.RecipientUserID.toLowerCase() === bea.User.ID.toLowerCase());
                Assert(!!samMsg && samMsg.Payload.Message.includes('DD3 Confidential Team Notice'), 'Team member Sam receives Team notice in digest');
                Assert(!!beaMsg && beaMsg.Payload.Message.includes('DD3 Shared Deliverable Notice'), 'Shared participant Bea receives Shared notice in digest');
                Assert(!beaMsg!.Payload.Message.includes('DD3 Confidential Team Notice'), 'Shared participant Bea must NEVER receive Team-band notice in digest');
            } finally {
                ResetCollaborationCommsV2Transport();
                await cleanupStep(() => deleteWhere(ctx.Provider, ctx.User, SPACE_DIGEST_CHECKPOINT_ENTITY, `SpaceID = '${spaceId}'`, 'DD3 digest checkpoints'));
                await cleanupStep(() => deleteWhere(ctx.Provider, ctx.User, SPACE_NOTICE_EVENT_ENTITY, `SpaceID = '${spaceId}'`, 'DD3 notice events'));
                await cleanupSpace(ctx.Provider, ctx.User, spaceId);
            }
        },
    },
];

registerChecks(checks);
IntegrationCheckRegistry.Instance.RegisterLifecycle('dual-dialect-metadata', {
    Setup: async () => {},
    Teardown: async () => {},
});
