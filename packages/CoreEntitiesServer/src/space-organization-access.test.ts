import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type IMetadataProvider, type UserInfo, WellKnownUserSource } from '@memberjunction/core';
import { CollaborationEngine } from '../dist/CollaborationEngine.js';
import { SpaceOrganizationAccess } from '../dist/space-organization-access.js';

const SYSTEM = '00000000-0000-0000-0000-000000000000';
const ORGANIZATION = '5a5a5a5a-1111-4111-8111-5a5a5a5a5a5a';
const OTHER_ORGANIZATION = '6b6b6b6b-2222-4222-8222-6b6b6b6b6b6b';
const MEMBER_USER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa1';
const ENDED_USER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa2';
const STRANGER_USER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa3';
const MEMBER_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb1';
const ENDED_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb2';

interface Read {
    EntityName: string;
    ExtraFilter?: string;
}

/**
 * The rows the rule reads, as the database answers its filters: users bound to people through the deprecated `LinkedUserID`, and
 * relationships, of which the member's is Active and the ended person's is Ended. A relationship matches only on the person and the
 * organization the filter names, and only when the filter asks for Active ones.
 */
function providerOf(reads: Read[], failRelationships = false): IMetadataProvider {
    const people = [
        { ID: MEMBER_PERSON, LinkedUserID: MEMBER_USER },
        { ID: ENDED_PERSON, LinkedUserID: ENDED_USER },
    ];
    const relationships = [
        { ID: 'r1', FromPersonID: MEMBER_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Active' },
        { ID: 'r2', FromPersonID: ENDED_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Ended' },
    ];
    const provider = {
        EntityByID: () => undefined,
        GetEntityObject: async () => undefined,
        async RunView(params: Read) {
            reads.push(params);
            const filter = (params.ExtraFilter ?? '').toLowerCase();
            if (params.EntityName === 'MJ: Users') return { Success: true, Results: [] };
            if (params.EntityName === 'MJ_BizApps_Common: People') {
                return { Success: true, Results: people.filter((p) => filter.includes(p.LinkedUserID)) };
            }
            if (params.EntityName === 'MJ_BizApps_Common: Relationships') {
                if (failRelationships) return { Success: false, ErrorMessage: 'the read failed', Results: [] };
                return {
                    Success: true,
                    Results: relationships.filter((r) => filter.includes(`frompersonid = '${r.FromPersonID}'`)
                        && filter.includes(`toorganizationid = '${r.ToOrganizationID}'`)
                        && filter.includes(`status = '${r.Status.toLowerCase()}'`)),
                };
            }
            return { Success: true, Results: [] };
        },
    };
    return provider as Partial<IMetadataProvider> as IMetadataProvider;
}

const user = (id: string): UserInfo => ({ ID: id, Name: id, UserRoles: [] }) as Partial<UserInfo> as UserInfo;

describe('SpaceOrganizationAccess: who belongs to an organization, and who may act for one', () => {
    const access = new SpaceOrganizationAccess();
    const engine = CollaborationEngine.Instance;
    let heldSystem: typeof WellKnownUserSource.Instance.GetSystemUser;
    let heldEvery: typeof engine.UserMayAdministerEveryOrganization;
    let everyOrganization: Set<string>;

    before(() => {
        heldSystem = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => user(SYSTEM);
        heldEvery = engine.UserMayAdministerEveryOrganization.bind(engine);
        engine.UserMayAdministerEveryOrganization = (u: UserInfo) => everyOrganization.has(u.ID);
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = heldSystem;
        engine.UserMayAdministerEveryOrganization = heldEvery;
    });

    it('counts a person with an Active relationship to the organization, read as the system user', async () => {
        const reads: Read[] = [];
        assert.equal(await access.UserBelongsToOrganization(ORGANIZATION, MEMBER_USER, providerOf(reads)), true);
        const relationshipRead = reads.find((r) => r.EntityName === 'MJ_BizApps_Common: Relationships');
        assert.match(relationshipRead?.ExtraFilter ?? '', /EndDate IS NULL OR EndDate >= '\d{4}-\d{2}-\d{2}'/);
    });

    it('counts only the membership relationship types, and lets a host name its own', async () => {
        const reads: Read[] = [];
        await access.UserBelongsToOrganization(ORGANIZATION, MEMBER_USER, providerOf(reads));
        const filter = reads.find((r) => r.EntityName === 'MJ_BizApps_Common: Relationships')?.ExtraFilter ?? '';
        assert.match(filter, /RelationshipType IN \('Member', 'Employee', 'Board Member', 'Volunteer'\)/);

        class HostAccess extends SpaceOrganizationAccess {
            public override get MembershipRelationshipTypes(): readonly string[] {
                return ["Owner's Delegate"];
            }
        }
        const hostReads: Read[] = [];
        await new HostAccess().UserBelongsToOrganization(ORGANIZATION, MEMBER_USER, providerOf(hostReads));
        const hostFilter = hostReads.find((r) => r.EntityName === 'MJ_BizApps_Common: Relationships')?.ExtraFilter ?? '';
        assert.match(hostFilter, /RelationshipType IN \('Owner''s Delegate'\)/);
    });

    it('does not count an ended relationship, another organization, or a user with no person', async () => {
        assert.equal(await access.UserBelongsToOrganization(ORGANIZATION, ENDED_USER, providerOf([])), false);
        assert.equal(await access.UserBelongsToOrganization(OTHER_ORGANIZATION, MEMBER_USER, providerOf([])), false);
        assert.equal(await access.UserBelongsToOrganization(ORGANIZATION, STRANGER_USER, providerOf([])), false);
    });

    it('refuses on a failed read rather than guessing', async () => {
        await assert.rejects(access.UserBelongsToOrganization(ORGANIZATION, MEMBER_USER, providerOf([], true)), /could not be read/);
    });

    it('lets the system user, a holder of every organization, or a member act for an organization, and no one else', async () => {
        everyOrganization = new Set([STRANGER_USER]);
        assert.equal(await access.MayActForOrganization(ORGANIZATION, user(SYSTEM), providerOf([])), true);
        assert.equal(await access.MayActForOrganization(ORGANIZATION, user(STRANGER_USER), providerOf([])), true);
        everyOrganization = new Set();
        assert.equal(await access.MayActForOrganization(ORGANIZATION, user(MEMBER_USER), providerOf([])), true);
        assert.equal(await access.MayActForOrganization(ORGANIZATION, user(STRANGER_USER), providerOf([])), false);
        assert.equal(await access.MayActForOrganization('not-an-id', user(SYSTEM), providerOf([])), false);
    });

    it('lets a Team seat go to a member, or be written by the system user; not to a stranger written by anyone else', async () => {
        everyOrganization = new Set([MEMBER_USER]);
        assert.equal(await access.MayHoldTeamSeat(ORGANIZATION, MEMBER_USER, user(STRANGER_USER), providerOf([])), true);
        assert.equal(await access.MayHoldTeamSeat(ORGANIZATION, STRANGER_USER, user(SYSTEM), providerOf([])), true);
        assert.equal(await access.MayHoldTeamSeat(ORGANIZATION, STRANGER_USER, user(MEMBER_USER), providerOf([])), false,
            'a writer who may act for every organization still seats an outsider on Shared only');
    });
});
