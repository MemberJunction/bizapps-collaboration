import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    RunView,
    WellKnownUserSource,
    type IMetadataProvider,
    type IRunViewProvider,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import {
    NOTETAKER_NOTES_ENTITY_NAME,
    NOTETAKER_SESSIONS_RESOURCE_TYPE_ID,
    TRANSCRIPTS_ENTITY_NAME,
    TRANSCRIPTS_RESOURCE_TYPE_ID,
    buildCrossSpaceChiefOfStaffContext,
    buildSpaceMeetingsAgentContext,
    collectUserSpaceActivityForHomeThread,
    isPrivateWorkSurfaceEntity,
    loadSpaceMeetings,
    resolveBoundChannelAudience,
    syncTranscriptOrNoteResourcePermissions,
    verifyOwnerCanShareTranscriptOrNote,
} from '../../dist/index.js';
import * as coreEntities from '@memberjunction/core-entities';
import {
    USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME,
    USER_CONNECTED_ACCOUNT_TYPE_ENTITY_NAME,
    WORK_SURFACE_TYPE_ENTITY_NAME,
} from '@memberjunction/core-entities';

const SPACE_A = '11111111-1111-4111-8111-111111111111';
const SPACE_B = '22222222-2222-4222-8222-222222222222';
const ALICE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BOB_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CAROL_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SYS_ID = '99999999-9999-4999-8999-999999999999';
const ROLE_TEAM = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const ROLE_SHARED = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const TRANSCRIPT_ID = '12121212-1212-4121-8121-121212121212';
const UNSHARED_TRANSCRIPT_ID = '13131313-1313-4131-8131-131313131313';
const SESSION_ID = '14141414-1414-4141-8141-141414141414';
const NOTE_ID = '15151515-1515-4151-8151-151515151515';
const MEETING_ID = '16161616-1616-4161-8161-161616161616';
const TRANSCRIPTS_ENTITY_ID = '77777777-7777-4777-8777-777777777777';
const NOTES_ENTITY_ID = '88888888-8888-4888-8888-888888888888';

function makeUser(id: string, name: string, email: string, type = 'User'): UserInfo {
    return { ID: id, Name: name, Email: email, Type: type, IsActive: true } as UserInfo;
}

function ok<T>(rows: T[]): RunViewResult<T> {
    return {
        Success: true,
        Results: rows,
        RowCount: rows.length,
        TotalRowCount: rows.length,
        ExecutionTime: 1,
        ErrorMessage: '',
        UserViewRunID: '',
    };
}

describe('Wave 11 — Collaboration & Chief of Staff Work Surfaces Integration (§8A point 5)', () => {
    it('enforces deliberate owner-only sharing of MJ: Transcripts and MJ: Notetaker Notes and syncs MJ: Resource Permissions with space seats & bands', async () => {
        const alice = makeUser(ALICE_ID, 'Alice', 'alice@company.com');
        const bob = makeUser(BOB_ID, 'Bob', 'bob@company.com');
        const sysUser = makeUser(SYS_ID, 'System', 'system@company.com', 'Owner');

        const savedPermissions: Array<Record<string, unknown>> = [];
        const deletedPermissionIds: string[] = [];
        let transcriptVisibility = 'Private';
        let existingPermissions: Array<{
            ID: string;
            Type?: string;
            UserID?: string | null;
            RoleID?: string | null;
            PermissionLevel: string;
            Status: string;
            StartSharingAt?: string | null;
            EndSharingAt?: string | null;
            SharedByUserID?: string | null;
        }> = [];
        const EXTERNAL_USER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
        const FORMER_PARENT_MEMBER_ID = '33333333-3333-4333-8333-333333333333';
        const ROLE_GRANT_ID = '44444444-4444-4444-8444-444444444444';
        let spaceItems: Array<{ ID: string; SpaceID: string; EntityID: string; RecordID: string; Band: 'Team' | 'Shared' }> = [
            { ID: 'si-1', SpaceID: SPACE_A, EntityID: TRANSCRIPTS_ENTITY_ID, RecordID: TRANSCRIPT_ID, Band: 'Team' },
        ];
        let members = [
            { ID: 'm-1', SpaceID: SPACE_A, UserID: ALICE_ID, SpaceRoleTypeID: ROLE_TEAM, Status: 'Active' },
            { ID: 'm-2', SpaceID: SPACE_A, UserID: BOB_ID, SpaceRoleTypeID: ROLE_TEAM, Status: 'Active' },
            { ID: 'm-3', SpaceID: SPACE_A, UserID: CAROL_ID, SpaceRoleTypeID: ROLE_SHARED, Status: 'Active' },
        ];

        const entityList = [
            { ID: TRANSCRIPTS_ENTITY_ID, Name: TRANSCRIPTS_ENTITY_NAME },
            { ID: NOTES_ENTITY_ID, Name: NOTETAKER_NOTES_ENTITY_NAME },
        ];
        const mockProvider = {
            Entities: entityList,
            EntityByName(name: string) {
                return entityList.find((e) => e.Name === name) ?? null;
            },
            EntityByID(id: string) {
                return entityList.find((e) => e.ID.toLowerCase() === id.toLowerCase()) ?? null;
            },
            async RunView(params: RunViewParams, _ctx?: UserInfo): Promise<RunViewResult<unknown>> {
                switch (params.EntityName) {
                    case TRANSCRIPTS_ENTITY_NAME:
                        return ok([{ ID: TRANSCRIPT_ID, OwnerUserID: ALICE_ID, VisibilityScope: transcriptVisibility }]);
                    case NOTETAKER_NOTES_ENTITY_NAME:
                        return ok([{ ID: NOTE_ID, NotetakerSessionID: SESSION_ID }]);
                    case 'MJ: Notetaker Sessions':
                        return ok([{ ID: SESSION_ID, OwnerUserID: ALICE_ID, VisibilityScope: 'Private' }]);
                    case 'MJ_BizApps_Collaboration: Space Items':
                        return ok(spaceItems);
                    case 'MJ_BizApps_Collaboration: Spaces':
                        return ok([
                            { ID: SPACE_A, ParentID: null, InheritsMembership: false, ClosedAt: null },
                        ]);
                    case 'MJ_BizApps_Collaboration: Space Members':
                        return ok(
                            typeof params.ExtraFilter === 'string' && params.ExtraFilter.includes("Status = 'Active'")
                                ? members.filter((m) => m.Status === 'Active')
                                : members
                        );
                    case 'MJ_BizApps_Collaboration: Space Role Types':
                        return ok([
                            { ID: ROLE_TEAM, Level: 50, CanSeeTeamBand: true, IsOwnerRole: false, CanContribute: true },
                            { ID: ROLE_SHARED, Level: 20, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true },
                        ]);
                    case 'MJ: Resource Permissions':
                        return ok(existingPermissions);
                    default:
                        return ok([]);
                }
            },
            async GetEntityObject(name: string) {
                if (name === TRANSCRIPTS_ENTITY_NAME) {
                    return {
                        VisibilityScope: transcriptVisibility,
                        Load: async () => true,
                        Save: async function () {
                            transcriptVisibility = this.VisibilityScope;
                            return true;
                        },
                    };
                }
                if (name === 'MJ: Resource Permissions') {
                    const obj: Record<string, unknown> = {
                        NewRecord() {},
                        Load: async (id: string) => {
                            obj.ID = id;
                            return true;
                        },
                        Save: async () => {
                            savedPermissions.push({ ...obj });
                            return true;
                        },
                        Delete: async () => {
                            deletedPermissionIds.push(String(obj.ID));
                            return true;
                        },
                    };
                    return obj;
                }
                throw new Error(`Unexpected GetEntityObject(${name})`);
            },
        } as unknown as IMetadataProvider & IRunViewProvider;

        const origGetSys = WellKnownUserSource.Instance.GetSystemUser;
        WellKnownUserSource.Instance.GetSystemUser = async () => sysUser;
        try {
            // 1. Non-owner Bob is refused fail-closed when trying to share Alice's transcript or note
            const bobTry = await verifyOwnerCanShareTranscriptOrNote(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID, bob);
            assert.equal(bobTry.ok, false);
            const bobNoteTry = await verifyOwnerCanShareTranscriptOrNote(mockProvider, NOTETAKER_NOTES_ENTITY_NAME, NOTE_ID, bob);
            assert.equal(bobNoteTry.ok, false);

            // Owner Alice is authorized for both transcript and note
            const aliceTry = await verifyOwnerCanShareTranscriptOrNote(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID, alice);
            assert.equal(aliceTry.ok, true);
            const aliceNoteTry = await verifyOwnerCanShareTranscriptOrNote(mockProvider, NOTETAKER_NOTES_ENTITY_NAME, NOTE_ID, alice);
            assert.equal(aliceNoteTry.ok, true);
            if (aliceNoteTry.ok) {
                assert.equal(aliceNoteTry.resourceTypeId, NOTETAKER_SESSIONS_RESOURCE_TYPE_ID);
                assert.equal(aliceNoteTry.resourceRecordId, SESSION_ID);
            }

            // 2. Team-band share grants View ONLY to Team member Bob (NOT Shared-band member Carol, NOT owner Alice)
            //    and stamps SharedByUserID = SYS_ID to distinguish space-managed grants from direct owner shares.
            const syncTeam = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID);
            assert.equal(syncTeam.ok, true);
            assert.equal(transcriptVisibility, 'Shared');
            assert.equal(syncTeam.granted, 1);
            assert.equal(savedPermissions.length, 1);
            assert.equal(savedPermissions[0].UserID, BOB_ID.toLowerCase());
            assert.equal(savedPermissions[0].ResourceTypeID, TRANSCRIPTS_RESOURCE_TYPE_ID);
            assert.equal(savedPermissions[0].PermissionLevel, 'View');
            assert.equal(savedPermissions[0].Status, 'Approved');
            assert.equal(savedPermissions[0].SharedByUserID, SYS_ID);

            // 3. ADV-2 & ADV-8: Revoking Bob AND a former parent-space member (whose parent link is already gone!)
            //    deletes ONLY space-managed rows (SharedByUserID = SYS_ID), while preserving:
            //    - a direct owner View share to Carol WHO IS ON THE SPACE ROSTER (SharedByUserID = ALICE_ID),
            //    - a legacy direct share to an external user (SharedByUserID = null),
            //    - and a Requested Edit grant (never auto-approved or deleted).
            existingPermissions = [
                { ID: 'perm-bob-space', Type: 'User', UserID: BOB_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: SYS_ID },
                { ID: 'perm-parent-detached', Type: 'User', UserID: FORMER_PARENT_MEMBER_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: SYS_ID },
                { ID: 'perm-carol-direct', Type: 'User', UserID: CAROL_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: ALICE_ID },
                { ID: 'perm-ext-direct', Type: 'User', UserID: EXTERNAL_USER_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: null },
                { ID: 'perm-carol-req-edit', Type: 'User', UserID: CAROL_ID, PermissionLevel: 'Edit', Status: 'Requested', StartSharingAt: null, EndSharingAt: null, SharedByUserID: ALICE_ID },
            ];
            members = members.map((m) => (m.UserID === BOB_ID ? { ...m, Status: 'Removed' } : m));
            const syncRevoke = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID);
            assert.equal(syncRevoke.ok, true);
            assert.equal(syncRevoke.revoked, 2);
            assert.deepEqual(deletedPermissionIds, ['perm-bob-space', 'perm-parent-detached']);

            // 4. ADV-11: Promoting item to Shared band grants a space-managed View row to Carol even if she
            //    only holds an expired/time-boxed direct row, WITHOUT flipping her Requested Edit row.
            savedPermissions.length = 0;
            existingPermissions = [
                { ID: 'perm-carol-expired', Type: 'User', UserID: CAROL_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: '2025-01-01T00:00:00Z', EndSharingAt: '2025-01-02T00:00:00Z', SharedByUserID: ALICE_ID },
                { ID: 'perm-carol-req-edit', Type: 'User', UserID: CAROL_ID, PermissionLevel: 'Edit', Status: 'Requested', StartSharingAt: null, EndSharingAt: null, SharedByUserID: ALICE_ID },
            ];
            spaceItems = [{ ID: 'si-1', SpaceID: SPACE_A, EntityID: TRANSCRIPTS_ENTITY_ID, RecordID: TRANSCRIPT_ID, Band: 'Shared' }];
            const syncShared = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID);
            assert.equal(syncShared.ok, true);
            assert.equal(syncShared.granted, 1);
            assert.equal(savedPermissions[0].UserID, CAROL_ID.toLowerCase());
            assert.equal(savedPermissions[0].PermissionLevel, 'View');
            assert.equal(savedPermissions[0].SharedByUserID, SYS_ID);

            // 5. ADV-9: Removing the last SpaceItem while a Role-type Approved grant remains keeps VisibilityScope = 'Shared'
            spaceItems = [];
            existingPermissions = [
                { ID: 'perm-carol-space', Type: 'User', UserID: CAROL_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: SYS_ID },
                { ID: 'perm-role-approved', Type: 'Role', UserID: null, RoleID: ROLE_GRANT_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: ALICE_ID },
            ];
            deletedPermissionIds.length = 0;
            const syncWithRole = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID);
            assert.equal(syncWithRole.ok, true);
            assert.equal(syncWithRole.revoked, 1);
            assert.deepEqual(deletedPermissionIds, ['perm-carol-space']);
            assert.equal(transcriptVisibility, 'Shared');

            // 6. ADV-4: Removing the last SpaceItem when zero Approved (User or Role) grants remain reverts VisibilityScope to Private
            existingPermissions = [
                { ID: 'perm-carol-space', Type: 'User', UserID: CAROL_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null, SharedByUserID: SYS_ID },
            ];
            deletedPermissionIds.length = 0;
            const syncUnshare = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID);
            assert.equal(syncUnshare.ok, true);
            assert.equal(syncUnshare.revoked, 1);
            assert.equal(transcriptVisibility, 'Private');
        } finally {
            WellKnownUserSource.Instance.GetSystemUser = origGetSys;
        }
    });

    it('reads core MJ: Transcripts on space meetings and isolates unshared transcripts from shared space-chat context', async () => {
        const alice = makeUser(ALICE_ID, 'Alice', 'alice@company.com');
        const entityList = [{ ID: TRANSCRIPTS_ENTITY_ID, Name: TRANSCRIPTS_ENTITY_NAME }];
        const mockProvider = {
            Entities: entityList,
            EntityByName(name: string) {
                return entityList.find((e) => e.Name === name) ?? null;
            },
            EntityByID(id: string) {
                return entityList.find((e) => e.ID.toLowerCase() === id.toLowerCase()) ?? null;
            },
            async RunView(params: RunViewParams): Promise<RunViewResult<unknown>> {
                switch (params.EntityName) {
                    case 'MJ_BizApps_Tasks: Meeting Links':
                        return ok([{ ID: 'ml-1', MeetingID: MEETING_ID, SeriesID: null, RecordID: SPACE_A }]);
                    case 'MJ_BizApps_Tasks: Meetings':
                        return ok([
                            {
                                ID: MEETING_ID,
                                Name: 'Weekly Product Sync',
                                Description: null,
                                SeriesID: null,
                                StartsAt: '2026-12-05T15:00:00Z',
                                EndsAt: '2026-12-05T16:00:00Z',
                                TimeZone: 'UTC',
                                Status: 'Completed',
                                LocationType: 'Virtual',
                                Location: null,
                                VideoJoinURL: null,
                                Visibility: 'Standard',
                            },
                        ]);
                    case 'MJ_BizApps_Collaboration: Space Chats':
                    case 'MJ_BizApps_Tasks: Meeting Agenda Items':
                    case 'MJ_BizApps_Tasks: Meeting Notes':
                        return ok([]);
                    case 'MJ_BizApps_Tasks: Meeting Transcripts':
                        return ok([
                            { ID: 'mt-1', MeetingID: MEETING_ID, TranscriptID: TRANSCRIPT_ID },
                            { ID: 'mt-2', MeetingID: MEETING_ID, TranscriptID: UNSHARED_TRANSCRIPT_ID },
                        ]);
                    case TRANSCRIPTS_ENTITY_NAME:
                        return ok([
                            { ID: TRANSCRIPT_ID, SourceKind: 'ExternalImport', VisibilityScope: 'Shared', SegmentCount: 40, WordCount: 1200 },
                            { ID: UNSHARED_TRANSCRIPT_ID, SourceKind: 'DeviceCapture', VisibilityScope: 'Private', SegmentCount: 12, WordCount: 300 },
                        ]);
                    case 'MJ_BizApps_Collaboration: Space Items':
                        // Only TRANSCRIPT_ID is filed into SPACE_A at Team band; UNSHARED_TRANSCRIPT_ID is NOT filed
                        return ok([{ RecordID: TRANSCRIPT_ID, Band: 'Team' }]);
                    default:
                        return ok([]);
                }
            },
        } as unknown as IMetadataProvider & IRunViewProvider;

        // Direct loadSpaceMeetings as Alice sees both transcripts she can read via core RLS
        const loaded = await loadSpaceMeetings(mockProvider, SPACE_A, alice, { includeDetails: true });
        assert.equal(loaded.meetings.length, 1);
        assert.equal(loaded.meetings[0].Transcripts?.length, 2);

        // Shared space chat with Team-only viewers sees ONLY the deliberately shared TRANSCRIPT_ID (NOT UNSHARED_TRANSCRIPT_ID)
        const teamCtx = await buildSpaceMeetingsAgentContext(
            mockProvider,
            SPACE_A,
            { [ALICE_ID]: 'Team', [BOB_ID]: 'Team' },
            alice
        );
        const teamMeetings = (teamCtx.contextData?.spaceMeetings ?? []) as Array<{ Transcripts?: Array<{ ID: string }> }>;
        assert.deepEqual(
            teamMeetings[0].Transcripts?.map((t) => t.ID),
            [TRANSCRIPT_ID]
        );

        // Mixed Team+Shared chat sees NEITHER transcript (Team-band share is hidden from Shared viewer Carol)
        const mixedCtx = await buildSpaceMeetingsAgentContext(
            mockProvider,
            SPACE_A,
            { [ALICE_ID]: 'Team', [CAROL_ID]: 'Shared' },
            alice
        );
        const mixedMeetings = (mixedCtx.contextData?.spaceMeetings ?? []) as Array<{ Transcripts?: Array<{ ID: string }> }>;
        assert.deepEqual(mixedMeetings[0].Transcripts, []);
    });

    it('suspends Slack/Teams bound channel fail-closed when any non-bot member is unmatched or outside the space (Collaboration D6/U3)', async () => {
        const alice = makeUser(ALICE_ID, 'Alice', 'alice@company.com');
        const mockProvider = {
            async RunView(params: RunViewParams): Promise<RunViewResult<unknown>> {
                switch (params.EntityName) {
                    case 'MJ_BizApps_Collaboration: Spaces':
                        return ok([{ ID: SPACE_A, ParentID: null, InheritsMembership: false, ClosedAt: null }]);
                    case 'MJ: Users':
                        return ok([
                            { ID: ALICE_ID, Email: 'alice@company.com', IsActive: true },
                            { ID: CAROL_ID, Email: 'carol@client.com', IsActive: true },
                        ]);
                    case 'MJ_BizApps_Collaboration: Space Members':
                        return ok([
                            { ID: 'm-1', SpaceID: SPACE_A, UserID: ALICE_ID, SpaceRoleTypeID: ROLE_TEAM },
                            { ID: 'm-2', SpaceID: SPACE_A, UserID: CAROL_ID, SpaceRoleTypeID: ROLE_SHARED },
                        ]);
                    case 'MJ_BizApps_Collaboration: Space Role Types':
                        return ok([
                            { ID: ROLE_TEAM, Level: 50, CanSeeTeamBand: true, IsOwnerRole: false, CanContribute: true },
                            { ID: ROLE_SHARED, Level: 20, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true },
                        ]);
                    default:
                        return ok([]);
                }
            },
        } as unknown as IMetadataProvider & IRunViewProvider;

        // 1. All human members matched (bots ignored) -> Active, effectiveBand = Shared because Carol is Shared
        const active = await resolveBoundChannelAudience(mockProvider, {
            spaceId: SPACE_A,
            providerKind: 'Slack',
            contextUser: alice,
            channelMembers: [
                { PlatformUserID: 'U_ALICE', Email: 'alice@company.com', DisplayName: 'Alice', IsBot: false },
                { PlatformUserID: 'U_CAROL', Email: 'carol@client.com', DisplayName: 'Carol', IsBot: false },
                { PlatformUserID: 'B_BOT', Email: null, DisplayName: 'HelperBot', IsBot: true },
            ],
        });
        assert.equal(active.status, 'Active');
        if (active.status === 'Active') {
            assert.equal(active.effectiveBand, 'Shared');
            assert.deepEqual(active.viewerBands, {
                [ALICE_ID]: 'Team',
                [CAROL_ID]: 'Shared',
            });
        }

        // 2. An unmatched guest joins the channel -> Suspended fail-closed (D6/U3)
        const suspended = await resolveBoundChannelAudience(mockProvider, {
            spaceId: SPACE_A,
            providerKind: 'Teams',
            contextUser: alice,
            channelMembers: [
                { PlatformUserID: 'aad-alice', Email: 'alice@company.com', DisplayName: 'Alice', IsBot: false },
                { PlatformUserID: 'aad-stranger', Email: 'stranger@unknown.org', DisplayName: 'Stranger', IsBot: false },
            ],
        });
        assert.equal(suspended.status, 'Suspended');
        if (suspended.status === 'Suspended') {
            assert.equal(suspended.unmatchedMembers.length, 1);
            assert.equal(suspended.unmatchedMembers[0].Reason, 'NoMatchingMJUser');
        }
    });

    it('feeds space activity into the home thread under caller RLS, builds cross-space Chief of Staff context as caller, and blocks private WorkActivity entities from shared spaces', async () => {
        const alice = makeUser(ALICE_ID, 'Alice', 'alice@company.com');
        const seenContextUsers: Array<string | undefined> = [];

        const mockProvider = {
            async RunView(params: RunViewParams, ctx?: UserInfo): Promise<RunViewResult<unknown>> {
                seenContextUsers.push(ctx?.ID);
                switch (params.EntityName) {
                    case 'MJ_BizApps_Collaboration: Spaces':
                        return ok([
                            { ID: SPACE_A, Name: 'Client Alpha', ClosedAt: null },
                            { ID: SPACE_B, Name: 'Internal Ops', ClosedAt: null },
                        ]);
                    case 'MJ_BizApps_Collaboration: Space Notice Events':
                        return ok([
                            {
                                ID: 'n-1',
                                SpaceID: SPACE_A,
                                ActorUserID: BOB_ID,
                                EventKind: 'Approval',
                                Band: 'Shared',
                                Title: 'Approve Q4 statement of work',
                                TargetEntityID: null,
                                TargetRecordID: null,
                                EventTimestamp: '2026-12-05T11:30:00Z',
                            },
                            {
                                ID: 'n-self',
                                SpaceID: SPACE_A,
                                ActorUserID: ALICE_ID,
                                EventKind: 'Share',
                                Band: 'Team',
                                Title: 'Alice own action (not echoed)',
                                TargetEntityID: null,
                                TargetRecordID: null,
                                EventTimestamp: '2026-12-05T11:35:00Z',
                            },
                        ]);
                    default:
                        return ok([]);
                }
            },
        } as unknown as IMetadataProvider & IRunViewProvider;

        // 1. Space activity feed excludes SPACE_B and Alice's own actions, runs strictly as Alice
        const feed = await collectUserSpaceActivityForHomeThread(mockProvider, alice, {
            since: new Date('2026-12-05T00:00:00Z'),
            excludedSpaceIds: [SPACE_B],
        });
        assert.equal(feed.length, 1);
        assert.equal(feed[0].ExternalItemKey, 'space-notice:n-1');
        assert.equal(feed[0].ActivityKind, 'Approval Request');
        assert.equal(feed[0].SubjectOrTitle, '[Client Alpha] Approve Q4 statement of work');
        assert.equal(feed[0].SnippetForSummary, null);

        // 2. Cross-space Chief of Staff context runs strictly as caller Alice
        const cosCtx = await buildCrossSpaceChiefOfStaffContext(mockProvider, alice, {
            includeUpcomingMeetings: false,
        });
        assert.equal(cosCtx.callerUserId, ALICE_ID);
        assert.equal(cosCtx.spaces.length, 2);
        assert.ok(seenContextUsers.every((id) => id === ALICE_ID));

        // 3. ADV-1: Private followed work-surface entities (including canonical plural 'MJ: Work Activities') are blocked
        assert.equal(isPrivateWorkSurfaceEntity('MJ: Work Activities'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: Work Activity'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: User Work Surface Preferences'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: User Connected Accounts'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: User Connected Account Tokens'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: User Connected Account Bindings'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: User Connected Account Binding'), true);
        assert.equal(isPrivateWorkSurfaceEntity('UserConnectedAccountBinding'), true);
        assert.equal(isPrivateWorkSurfaceEntity('MJ: Transcripts'), false);
    });
});

describe('A parent seat does not reach a sub-space across a change of organization', () => {
    const ORG_A = 'abababab-abab-4bab-8bab-abababababab';

    /**
     * SPACE_A is a root of organization A where Bob holds a Team seat. SPACE_B inherits membership from it and carries
     * `childOrganizationId`. Alice's transcript is filed in SPACE_B's Team band.
     */
    function makeProvider(childOrganizationId: string | null, savedPermissions: Array<Record<string, unknown>>): IMetadataProvider & IRunViewProvider {
        const spaces = [
            { ID: SPACE_A, ParentID: null, OrganizationID: ORG_A, InheritsMembership: false, OwnerID: ALICE_ID, ClosedAt: null },
            { ID: SPACE_B, ParentID: SPACE_A, OrganizationID: childOrganizationId, InheritsMembership: true, OwnerID: ALICE_ID, ClosedAt: null },
        ];
        const entityList = [{ ID: TRANSCRIPTS_ENTITY_ID, Name: TRANSCRIPTS_ENTITY_NAME }];
        return {
            Entities: entityList,
            EntityByName(name: string) {
                return entityList.find((e) => e.Name === name) ?? null;
            },
            EntityByID(id: string) {
                return entityList.find((e) => e.ID.toLowerCase() === id.toLowerCase()) ?? null;
            },
            async RunView(params: RunViewParams): Promise<RunViewResult<unknown>> {
                const filter = typeof params.ExtraFilter === 'string' ? params.ExtraFilter.toLowerCase() : '';
                switch (params.EntityName) {
                    case TRANSCRIPTS_ENTITY_NAME:
                        return ok([{ ID: TRANSCRIPT_ID, OwnerUserID: ALICE_ID, VisibilityScope: 'Private' }]);
                    case 'MJ_BizApps_Collaboration: Space Items':
                        return ok([{ ID: 'si-b', SpaceID: SPACE_B, EntityID: TRANSCRIPTS_ENTITY_ID, RecordID: TRANSCRIPT_ID, Band: 'Team' }]);
                    case 'MJ_BizApps_Collaboration: Spaces':
                        return ok(spaces.filter((space) => filter.includes(space.ID.toLowerCase())));
                    case 'MJ: Users':
                        return ok([{ ID: BOB_ID, Email: 'bob@company.com', IsActive: true }]);
                    case 'MJ_BizApps_Collaboration: Space Members':
                        return ok([{ ID: 'm-bob', SpaceID: SPACE_A, UserID: BOB_ID, SpaceRoleTypeID: ROLE_TEAM, Status: 'Active' }].filter((seat) => filter.includes(seat.SpaceID.toLowerCase())));
                    case 'MJ_BizApps_Collaboration: Space Role Types':
                        return ok([{ ID: ROLE_TEAM, Level: 50, CanSeeTeamBand: true, IsOwnerRole: false, CanContribute: true }]);
                    default:
                        return ok([]);
                }
            },
            async GetEntityObject(name: string) {
                if (name === TRANSCRIPTS_ENTITY_NAME) {
                    return { VisibilityScope: 'Private', Load: async () => true, Save: async () => true };
                }
                if (name === 'MJ: Resource Permissions') {
                    const row: Record<string, unknown> = {
                        NewRecord() {},
                        Load: async () => true,
                        Save: async () => {
                            savedPermissions.push({ ...row });
                            return true;
                        },
                        Delete: async () => true,
                    };
                    return row;
                }
                throw new Error(`Unexpected GetEntityObject(${name})`);
            },
        } as unknown as IMetadataProvider & IRunViewProvider;
    }

    async function withSystemUser<T>(run: () => Promise<T>): Promise<T> {
        const original = WellKnownUserSource.Instance.GetSystemUser;
        WellKnownUserSource.Instance.GetSystemUser = async () => makeUser(SYS_ID, 'System', 'system@company.com', 'Owner');
        try {
            return await run();
        } finally {
            WellKnownUserSource.Instance.GetSystemUser = original;
        }
    }

    const bobOnTheChannel = [{ PlatformUserID: 'U_BOB', Email: 'bob@company.com', DisplayName: 'Bob', IsBot: false }];

    it('a transcript filed in a sub-space of another organization is not granted to the parent seat', async () => {
        const saved: Array<Record<string, unknown>> = [];
        const result = await withSystemUser(() => syncTranscriptOrNoteResourcePermissions(makeProvider(null, saved), TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID));
        assert.equal(result.ok, true, result.message);
        assert.equal(result.granted, 0);
        assert.deepEqual(saved, []);
    });

    it('a transcript filed in a sub-space of the same organization is granted to the parent seat', async () => {
        const saved: Array<Record<string, unknown>> = [];
        const result = await withSystemUser(() => syncTranscriptOrNoteResourcePermissions(makeProvider(ORG_A, saved), TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID));
        assert.equal(result.ok, true, result.message);
        assert.equal(result.granted, 1);
        assert.equal(saved[0]?.UserID, BOB_ID.toLowerCase());
    });

    it('a channel bound to a sub-space of another organization is suspended when its only member holds a parent seat', async () => {
        const audience = await resolveBoundChannelAudience(makeProvider(null, []), {
            spaceId: SPACE_B,
            providerKind: 'Slack',
            contextUser: makeUser(ALICE_ID, 'Alice', 'alice@company.com'),
            channelMembers: bobOnTheChannel,
        });
        assert.equal(audience.status, 'Suspended');
        if (audience.status === 'Suspended') {
            assert.equal(audience.unmatchedMembers.length, 1);
            assert.equal(audience.unmatchedMembers[0].PlatformUserID, 'U_BOB');
        }
    });

    it('a channel bound to a sub-space of the same organization is active for the parent seat', async () => {
        const audience = await resolveBoundChannelAudience(makeProvider(ORG_A, []), {
            spaceId: SPACE_B,
            providerKind: 'Slack',
            contextUser: makeUser(ALICE_ID, 'Alice', 'alice@company.com'),
            channelMembers: bobOnTheChannel,
        });
        assert.equal(audience.status, 'Active');
        if (audience.status === 'Active') {
            assert.deepEqual(audience.viewerBands, { [BOB_ID]: 'Team' });
        }
    });
});

describe('isPrivateWorkSurfaceEntity follows the names MemberJunction ships', () => {
    /** Org-wide catalogs in the same families: shared metadata, not a user's private records. */
    const SHARED_CATALOGS: ReadonlySet<string> = new Set([USER_CONNECTED_ACCOUNT_TYPE_ENTITY_NAME, WORK_SURFACE_TYPE_ENTITY_NAME]);

    it('blocks the binding entity by its canonical name, in any case and with surrounding whitespace', () => {
        assert.equal(isPrivateWorkSurfaceEntity(USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME), true);
        assert.equal(isPrivateWorkSurfaceEntity(USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME.toUpperCase()), true);
        assert.equal(isPrivateWorkSurfaceEntity(`  ${USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME}\n`), true);
    });

    it('does not block the shared catalogs or near-miss names', () => {
        for (const name of [...SHARED_CATALOGS, 'MJ: User Connected Account Binding Logs', 'User Connected Account Bindings', '', null, undefined]) {
            assert.equal(isPrivateWorkSurfaceEntity(name), false, String(name));
        }
    });

    // A new per-user entity in these families must be classified here: MJ#7265 added Bindings and the guard missed it
    it('blocks every per-user connected-account and work-surface entity that @memberjunction/core-entities exports', () => {
        const family = Object.entries(coreEntities)
            .filter(([key, value]) => typeof value === 'string' && /^(USER_CONNECTED_ACCOUNT|USER_WORK_SURFACE|WORK_SURFACE|WORK_ACTIVITY)\w*_ENTITY_NAME$/.test(key))
            .map(([, value]) => value as string)
            .filter((name) => !SHARED_CATALOGS.has(name));
        assert.ok(family.includes(USER_CONNECTED_ACCOUNT_BINDING_ENTITY_NAME), `family scan found: ${family.join(', ')}`);
        assert.deepEqual(family.filter((name) => !isPrivateWorkSurfaceEntity(name)), []);
    });
});
