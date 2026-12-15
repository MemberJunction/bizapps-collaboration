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
const CUSTOMER_USER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa4';
const FUTURE_USER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa5';
const LAPSED_USER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa6';
const MEMBER_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb1';
const ENDED_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb2';
const CUSTOMER_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb4';
const FUTURE_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb5';
const LAPSED_PERSON = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbb6';

interface RelationshipRow {
    ID: string;
    FromPersonID: string;
    ToOrganizationID: string;
    Status: string;
    RelationshipType: string;
    StartDate: string | null;
    EndDate: string | null;
}

/** The quoted values of `Column IN ('a', 'b')` in a filter, with `''` read back as `'`; null when the filter has no such clause. */
function inList(filter: string, column: string): string[] | null {
    const clause = new RegExp(`${column} IN \\(((?:'(?:[^']|'')*'(?:, )?)+)\\)`).exec(filter);
    if (!clause) return null;
    return [...clause[1].matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
}

/** The date a `(Column IS NULL OR Column <op> 'yyyy-mm-dd')` clause compares with; null when the filter has no such clause. */
function dateBound(filter: string, column: string, op: '<=' | '>='): string | null {
    return new RegExp(`\\(${column} IS NULL OR ${column} ${op} '(\\d{4}-\\d{2}-\\d{2})'\\)`).exec(filter)?.[1] ?? null;
}

/** Whether a relationship row satisfies the filter the rule sent, clause by clause, the way the database would. */
function relationshipMatches(row: RelationshipRow, filter: string): boolean {
    const lower = filter.toLowerCase();
    if (!lower.includes(`frompersonid = '${row.FromPersonID}'`) || !lower.includes(`toorganizationid = '${row.ToOrganizationID}'`)) return false;
    if (lower.includes("status = 'active'") && row.Status !== 'Active') return false;
    const types = inList(filter, 'RelationshipType');
    if (types && !types.includes(row.RelationshipType)) return false;
    const startBound = dateBound(filter, 'StartDate', '<=');
    if (startBound && row.StartDate !== null && row.StartDate > startBound) return false;
    const endBound = dateBound(filter, 'EndDate', '>=');
    if (endBound && row.EndDate !== null && row.EndDate < endBound) return false;
    return true;
}

interface Read {
    EntityName: string;
    ExtraFilter?: string;
}

/**
 * The rows the rule reads, as the database answers its filters: users bound to people through the deprecated `LinkedUserID`, and
 * relationships. The member's is an Active Member relationship; the others each fail one clause of the rule: status (Ended), type
 * (Customer), start date (next century) and end date (last century). A row is returned only when it satisfies every clause the
 * filter carries, so a clause dropped from the rule lets its row through.
 */
function providerOf(reads: Read[], failRelationships = false): IMetadataProvider {
    const people = [
        { ID: MEMBER_PERSON, LinkedUserID: MEMBER_USER },
        { ID: ENDED_PERSON, LinkedUserID: ENDED_USER },
        { ID: CUSTOMER_PERSON, LinkedUserID: CUSTOMER_USER },
        { ID: FUTURE_PERSON, LinkedUserID: FUTURE_USER },
        { ID: LAPSED_PERSON, LinkedUserID: LAPSED_USER },
    ];
    const relationships: RelationshipRow[] = [
        { ID: 'r1', FromPersonID: MEMBER_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Active', RelationshipType: 'Member', StartDate: '2001-01-01', EndDate: null },
        { ID: 'r2', FromPersonID: ENDED_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Ended', RelationshipType: 'Member', StartDate: null, EndDate: null },
        { ID: 'r4', FromPersonID: CUSTOMER_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Active', RelationshipType: 'Customer', StartDate: null, EndDate: null },
        { ID: 'r5', FromPersonID: FUTURE_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Active', RelationshipType: 'Employee', StartDate: '2199-01-01', EndDate: null },
        { ID: 'r6', FromPersonID: LAPSED_PERSON, ToOrganizationID: ORGANIZATION, Status: 'Active', RelationshipType: 'Volunteer', StartDate: null, EndDate: '1999-12-31' },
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
                return { Success: true, Results: relationships.filter((r) => relationshipMatches(r, params.ExtraFilter ?? '')) };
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

    it('does not count a relationship of another type, one that has not started, or one whose end date has passed', async () => {
        assert.equal(await access.UserBelongsToOrganization(ORGANIZATION, CUSTOMER_USER, providerOf([])), false, 'a Customer relationship');
        assert.equal(await access.UserBelongsToOrganization(ORGANIZATION, FUTURE_USER, providerOf([])), false, 'an Employee relationship that starts later');
        assert.equal(await access.UserBelongsToOrganization(ORGANIZATION, LAPSED_USER, providerOf([])), false, 'a Volunteer relationship that has ended by date');
        assert.equal(await access.MayHoldTeamSeat(ORGANIZATION, CUSTOMER_USER, user(MEMBER_USER), providerOf([])), false, 'a customer takes no Team seat');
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
