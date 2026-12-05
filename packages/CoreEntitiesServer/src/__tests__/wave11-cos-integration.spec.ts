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
        let existingPermissions: Array<{ ID: string; UserID: string; PermissionLevel: string; Status: string; StartSharingAt?: string | null; EndSharingAt?: string | null }> = [];
        const EXTERNAL_USER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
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
            const syncTeam = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID);
            assert.equal(syncTeam.ok, true);
            assert.equal(transcriptVisibility, 'Shared');
            assert.equal(syncTeam.granted, 1);
            assert.equal(savedPermissions.length, 1);
            assert.equal(savedPermissions[0].UserID, BOB_ID.toLowerCase());
            assert.equal(savedPermissions[0].ResourceTypeID, TRANSCRIPTS_RESOURCE_TYPE_ID);
            assert.equal(savedPermissions[0].PermissionLevel, 'View');
            assert.equal(savedPermissions[0].Status, 'Approved');

            // 3. Removing Bob from the space (Status -> Removed) revokes ONLY his space-managed View grant,
            // while preserving direct external owner shares and never auto-approving a Requested Edit grant (ADV-2)
            existingPermissions = [
                { ID: 'perm-bob', UserID: BOB_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null },
                { ID: 'perm-ext-direct', UserID: EXTERNAL_USER_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null },
                { ID: 'perm-carol-req-edit', UserID: CAROL_ID, PermissionLevel: 'Edit', Status: 'Requested', StartSharingAt: null, EndSharingAt: null },
            ];
            members = members.map((m) => (m.UserID === BOB_ID ? { ...m, Status: 'Removed' } : m));
            const syncRevoke = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID, [SPACE_A]);
            assert.equal(syncRevoke.ok, true);
            assert.equal(syncRevoke.revoked, 1);
            assert.deepEqual(deletedPermissionIds, ['perm-bob']); // External direct share & Requested Edit untouched!

            // 4. Promoting item to Shared band grants View to Shared-band member Carol WITHOUT flipping her Requested Edit row
            savedPermissions.length = 0;
            spaceItems = [{ ID: 'si-1', SpaceID: SPACE_A, EntityID: TRANSCRIPTS_ENTITY_ID, RecordID: TRANSCRIPT_ID, Band: 'Shared' }];
            const syncShared = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID, [SPACE_A]);
            assert.equal(syncShared.ok, true);
            assert.equal(syncShared.granted, 1);
            assert.equal(savedPermissions[0].UserID, CAROL_ID.toLowerCase());
            assert.equal(savedPermissions[0].PermissionLevel, 'View');

            // 5. ADV-4: Removing the last SpaceItem when zero external grants remain reverts VisibilityScope to Private
            spaceItems = [];
            existingPermissions = [{ ID: 'perm-carol', UserID: CAROL_ID, PermissionLevel: 'View', Status: 'Approved', StartSharingAt: null, EndSharingAt: null }];
            deletedPermissionIds.length = 0;
            const syncUnshare = await syncTranscriptOrNoteResourcePermissions(mockProvider, TRANSCRIPTS_ENTITY_NAME, TRANSCRIPT_ID, [SPACE_A]);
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
        assert.equal(isPrivateWorkSurfaceEntity('MJ: Transcripts'), false);
    });
});
