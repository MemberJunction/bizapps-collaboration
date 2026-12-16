import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { defaultConfiguration } from './configuration.test-support.ts';
import { seedAppSettings } from './app-settings.test-support.ts';
import { BaseEntity, ServerOperationScopeManager, WellKnownUserSource, type UserInfo } from '@memberjunction/core';
import type { mjBizAppsCollaborationSpaceEntity, mjBizAppsCollaborationSpaceTypeEntity } from '@mj-biz-apps/collaboration-entities';
import { BaseSpaceTypeServerDriver, type DriverValidationResult, type MemberChangeContext } from '../dist/base-space-type-server-driver.js';
import { ServerDriverRegistry } from '../dist/server-driver-registry.js';
import { decideMemberKind, SpaceMemberEntityServer } from '../dist/SpaceMemberEntityServer.js';
import { SpaceOrganizationAccess } from '../dist/space-organization-access.js';

// The one configuration starts from the app's settings row (B16): seeded here, as the shipped metadata seeds it
let restoreAppSettingsRow: () => void;
before(() => { restoreAppSettingsRow = seedAppSettings(); });
after(() => restoreAppSettingsRow());

const LEAVER = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE1';
const OWNER = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE9';
const SPACE = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2';
const MEMBER_ROLE = '7F565CD3-5E5C-4073-AD3D-55EFE85B0D40';
const OWNER_ROLE = '69090145-C214-4C16-83C5-9D0F1F3B6DE4';
const TYPE = 'C76A0ACA-CBF8-43AD-A996-9296CDA681BE';
const GUEST_ROLE = '2C1B0F3E-6D4A-4B8E-9F2A-7E5D3C1B0A99';
const NEWCOMER = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE7';
/** The space's organization, as its row holds it; null is a space of no organization. */
let spaceOrganization: string | null = null;

const roles = [
    { ID: OWNER_ROLE, Level: 40, MaxGrantableLevel: 40, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true },
    { ID: MEMBER_ROLE, Level: 20, MaxGrantableLevel: 10, CanInvite: false, CanPromoteBand: false, CanSeeTeamBand: true, IsOwnerRole: false, CanContribute: true },
    { ID: GUEST_ROLE, Level: 10, MaxGrantableLevel: 0, CanInvite: false, CanPromoteBand: false, CanSeeTeamBand: false, IsOwnerRole: false, CanContribute: true },
];
const members = [
    { ID: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEF1', SpaceID: SPACE, UserID: LEAVER, Status: 'Active', Band: 'Team', SpaceRoleTypeID: MEMBER_ROLE },
    { ID: 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEF2', SpaceID: SPACE, UserID: OWNER, Status: 'Active', Band: 'Team', SpaceRoleTypeID: OWNER_ROLE },
];

function select(entityName: string, filter = ''): unknown[] {
    if (entityName.endsWith('Space Members')) {
        if (filter.includes('<>')) return members.filter((row) => row.Status !== 'Removed');
        if (filter.includes("Status = 'Active'")) return members.filter((row) => row.Status === 'Active' && filter.toLowerCase().includes(row.SpaceRoleTypeID.toLowerCase()));
        return members.filter((row) => filter.toLowerCase().includes(row.UserID.toLowerCase()));
    }
    if (entityName.endsWith('Space Role Types')) {
        if (filter.includes('IsOwnerRole')) return roles.filter((row) => row.IsOwnerRole);
        return roles.filter((row) => filter.toLowerCase().includes(row.ID.toLowerCase()));
    }
    if (entityName.endsWith('Space Types')) return [{ ID: TYPE, InviteApproval: 'Approve', MemberCap: null }];
    if (entityName.endsWith('Spaces')) return [{ ID: SPACE, ParentID: null, InheritsMembership: true, OwnerID: OWNER, AgentRetrieval: 'Included', SpaceTypeID: TYPE, OrganizationID: spaceOrganization }];
    return [];
}

const provider = {
    async RunView(params: { EntityName: string; ExtraFilter?: string }) {
        return { Success: true, Results: select(params.EntityName, params.ExtraFilter ?? '') };
    },
    async RunViews(params: { EntityName: string; ExtraFilter?: string }[]) {
        return params.map((item) => ({ Success: true, Results: select(item.EntityName, item.ExtraFilter ?? '') }));
    },
    GetEntityObject() { return undefined; },
    EntityByID() { return { Name: 'x' }; },
};

/** A stand-in for an entity the resolver only passes through. */
function stubOf<T extends object>(partial: Partial<T>): T {
    return partial as T;
}

/** A driver that records the seat changes it is asked to judge, and answers as told. */
class SpyDriver extends BaseSpaceTypeServerDriver {
    public judged: MemberChangeContext[] = [];
    private readonly answer: DriverValidationResult;
    constructor(answer: DriverValidationResult) {
        super();
        this.answer = answer;
    }
    public heard: MemberChangeContext[] = [];
    public override ValidateMemberChange(ctx: MemberChangeContext): DriverValidationResult {
        this.judged.push(ctx);
        return this.answer;
    }
    public override OnMemberChanged(ctx: MemberChangeContext): void {
        this.heard.push(ctx);
    }
}

describe('a member leaving a space', () => {
    let systemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let resolveSpace: typeof ServerDriverRegistry.Instance.ResolveSpaceAndType;
    let driver: SpyDriver = new SpyDriver({ ok: true });

    before(() => {
        systemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
        const registry = ServerDriverRegistry.Instance;
        resolveSpace = registry.ResolveSpaceAndType.bind(registry);
        registry.ResolveSpaceAndType = async () => ({
            driver,
            space: stubOf<mjBizAppsCollaborationSpaceEntity>({}),
            spaceType: stubOf<mjBizAppsCollaborationSpaceTypeEntity>({}),
            configuration: defaultConfiguration(),
        });
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = systemUser;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = resolveSpace;
    });

    /** The leaver's own seat, saved as Removed by the leaver: the one-field self-removal the invite rules let through. */
    function leaving() {
        const seat = Object.create(SpaceMemberEntityServer.prototype) as SpaceMemberEntityServer;
        Object.defineProperties(seat, {
            ContextCurrentUser: { value: { ID: LEAVER, Name: 'Leaver', UserRoles: [] }, writable: true },
            IsSaved: { value: true, writable: true },
            ID: { value: members[0].ID, writable: true },
            UserID: { value: LEAVER, writable: true },
            SpaceID: { value: SPACE, writable: true },
            SpaceRoleTypeID: { value: MEMBER_ROLE, writable: true },
            Status: { value: 'Removed', writable: true },
            Band: { value: 'Team', writable: true },
            Fields: {
                value: [
                    { Name: 'Status', Dirty: true, OldValue: 'Active', Value: 'Removed' },
                    { Name: 'SpaceRoleTypeID', Dirty: false, OldValue: MEMBER_ROLE, Value: MEMBER_ROLE },
                ],
                writable: true,
            },
            RunViewProviderToUse: { value: provider, writable: true },
            ProviderToUse: { value: provider, writable: true },
        });
        return seat;
    }

    it("is judged by the space type's driver, as a Remove", async () => {
        driver = new SpyDriver({ ok: true });
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(leaving());
        assert.equal(res.Errors.length, 0, res.Errors.map((e) => e.Message).join('; '));
        assert.equal(driver.judged.length, 1);
        assert.equal(driver.judged[0].kind, 'Remove');
    });

    it('is refused when the space type refuses it', async () => {
        driver = new SpyDriver({ ok: false, field: 'Status', message: 'A board member may not leave mid-term.' });
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(leaving());
        assert.equal(res.Success, false);
        assert.equal(res.Errors.find((e) => e.Source === 'Status')?.Message, 'A board member may not leave mid-term.');
        assert.equal(driver.judged.length, 1);
    });

    it('is refused, closed, when the space type cannot be resolved', async () => {
        const registry = ServerDriverRegistry.Instance;
        const held = registry.ResolveSpaceAndType;
        registry.ResolveSpaceAndType = async () => {
            throw new Error('The space type has no driver.');
        };
        try {
            const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(leaving());
            assert.equal(res.Success, false);
            assert.equal(res.Errors.find((e) => e.Source === 'SpaceID')?.Message, 'The space type has no driver.');
        } finally {
            registry.ResolveSpaceAndType = held;
        }
    });
});

describe('a seat being deleted', () => {
    let systemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let resolveSpace: typeof ServerDriverRegistry.Instance.ResolveSpaceAndType;
    let driver: SpyDriver = new SpyDriver({ ok: true });

    before(() => {
        systemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
        resolveSpace = ServerDriverRegistry.Instance.ResolveSpaceAndType.bind(ServerDriverRegistry.Instance);
        ServerDriverRegistry.Instance.ResolveSpaceAndType = async () => ({
            driver,
            space: stubOf<mjBizAppsCollaborationSpaceEntity>({}),
            spaceType: stubOf<mjBizAppsCollaborationSpaceTypeEntity>({}),
            configuration: defaultConfiguration(),
        });
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = systemUser;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = resolveSpace;
    });

    function seat() {
        const entity = Object.create(SpaceMemberEntityServer.prototype) as SpaceMemberEntityServer;
        const history: unknown[] = [];
        Object.defineProperties(entity, {
            ContextCurrentUser: { value: { ID: OWNER, Name: 'Owner', UserRoles: [] }, writable: true },
            IsSaved: { value: true, writable: true },
            ID: { value: members[0].ID, writable: true },
            SpaceID: { value: SPACE, writable: true },
            ProviderToUse: { value: provider, writable: true },
            RegisterResultHistoryEntry: { value: (entry: unknown) => history.push(entry), writable: true },
        });
        return { entity, history };
    }

    it("is judged by the space type's driver, as a Remove, and refused when the type says no", async () => {
        driver = new SpyDriver({ ok: false, message: 'A board seat can only be removed by vote.' });
        const { entity, history } = seat();
        const deleted = await SpaceMemberEntityServer.prototype.Delete.call(entity);
        assert.equal(deleted, false);
        assert.equal(driver.judged.length, 1);
        assert.equal(driver.judged[0].kind, 'Remove');
        assert.match(JSON.stringify(history), /removed by vote/);
    });

    it('is refused when the space type cannot be resolved', async () => {
        const registry = ServerDriverRegistry.Instance;
        const held = registry.ResolveSpaceAndType;
        registry.ResolveSpaceAndType = async () => { throw new Error('The space type has no driver.'); };
        try {
            const { entity } = seat();
            assert.equal(await SpaceMemberEntityServer.prototype.Delete.call(entity), false);
        } finally {
            registry.ResolveSpaceAndType = held;
        }
    });
});

describe('the kind of change a seat save is', () => {
    const base = { isNew: false, status: 'Active', statusChanged: false, roleChanged: false, bandChanged: false };

    it('names a removal, a role change and a band change from what changed', () => {
        assert.equal(decideMemberKind({ ...base, status: 'Removed', statusChanged: true }), 'Remove');
        assert.equal(decideMemberKind({ ...base, roleChanged: true }), 'RoleChange');
        assert.equal(decideMemberKind({ ...base, bandChanged: true }), 'BandChange');
    });

    it('calls a new seat, an approval and a reinstatement an Invite: they have no kind of their own', () => {
        assert.equal(decideMemberKind({ ...base, isNew: true }), 'Invite');
        assert.equal(decideMemberKind({ ...base, statusChanged: true }), 'Invite');
        assert.equal(decideMemberKind({ ...base, isNew: true, status: 'Removed' }), 'Remove');
    });

    it('gives a save that touches no status, role or band no kind, so it raises no seat reaction', () => {
        assert.equal(decideMemberKind(base), null);
    });
});

describe('a seat saved through its own validation', () => {
    let systemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let resolveSpace: typeof ServerDriverRegistry.Instance.ResolveSpaceAndType;
    let baseSave: typeof BaseEntity.prototype.Save;
    let driver = new SpyDriver({ ok: true });
    let lastRefusal = '';

    before(() => {
        systemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
        const registry = ServerDriverRegistry.Instance;
        resolveSpace = registry.ResolveSpaceAndType.bind(registry);
        registry.ResolveSpaceAndType = async () => ({
            driver,
            space: stubOf<mjBizAppsCollaborationSpaceEntity>({}),
            spaceType: stubOf<mjBizAppsCollaborationSpaceTypeEntity>({ Code: 'example' }),
            configuration: defaultConfiguration(),
        });
        // MJ's Save runs the class's own validation and, when it passes, writes; here the write is a return
        baseSave = BaseEntity.prototype.Save;
        BaseEntity.prototype.Save = async function (this: BaseEntity) {
            const validation = await this.ValidateAsync();
            lastRefusal = validation.Errors.map((e) => e.Message).join('; ');
            return validation.Success;
        };
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = systemUser;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = resolveSpace;
        BaseEntity.prototype.Save = baseSave;
    });

    /** The leaver's seat, edited by the space's owner. `values` are what the save leaves in the fields; `dirty` says which changed, and from what. */
    function editedSeat(values: { Status: string; Band: string; SpaceRoleTypeID: string }, dirty: Array<{ Name: string; OldValue: string }>, isSaved = true) {
        const seat = Object.create(SpaceMemberEntityServer.prototype) as SpaceMemberEntityServer;
        const fields = ['Status', 'Band', 'SpaceRoleTypeID'].map((Name) => {
            const change = dirty.find((d) => d.Name === Name);
            return { Name, Dirty: !!change, OldValue: change?.OldValue ?? (values as Record<string, string>)[Name], Value: (values as Record<string, string>)[Name] };
        });
        Object.defineProperties(seat, {
            ContextCurrentUser: { value: { ID: OWNER, Name: 'Owner', UserRoles: [] }, writable: true },
            IsSaved: { value: isSaved, writable: true },
            ID: { value: members[0].ID, writable: true },
            UserID: { value: LEAVER, writable: true },
            SpaceID: { value: SPACE, writable: true },
            PersonID: { value: null, writable: true },
            SpaceRoleTypeID: { value: values.SpaceRoleTypeID, writable: true },
            Status: { value: values.Status, writable: true },
            Band: { value: values.Band, writable: true },
            Fields: { value: fields, writable: true },
            RunViewProviderToUse: { value: provider, writable: true },
            ProviderToUse: { value: provider, writable: true },
        });
        return seat;
    }

    it('tells the driver, when it is asked to judge and when it is told, the same kind and the same old values, for a band edit the gate puts back', async () => {
        driver = new SpyDriver({ ok: true });
        // Asked for Shared on a role that sees the Team band: the gate sets Team again, and the kind is still what the save asked for
        const seat = editedSeat({ Status: 'Active', Band: 'Shared', SpaceRoleTypeID: MEMBER_ROLE }, [{ Name: 'Band', OldValue: 'Team' }]);
        assert.equal(await seat.Save(), true, lastRefusal);
        assert.deepEqual(driver.judged.map((c) => c.kind), ['BandChange']);
        assert.deepEqual(driver.heard.map((c) => c.kind), ['BandChange']);
        assert.deepEqual(driver.judged[0].oldValues, { Band: 'Team' });
        assert.deepEqual(driver.heard[0].oldValues, driver.judged[0].oldValues);
    });

    it('tells the driver an Invite, both times, for an approval whose band no longer matches the role', async () => {
        driver = new SpyDriver({ ok: true });
        const seat = editedSeat({ Status: 'Active', Band: 'Shared', SpaceRoleTypeID: MEMBER_ROLE }, [{ Name: 'Status', OldValue: 'Invited' }, { Name: 'Band', OldValue: 'Team' }]);
        assert.equal(await seat.Save(), true, lastRefusal);
        assert.deepEqual(driver.judged.map((c) => c.kind), ['Invite']);
        assert.deepEqual(driver.heard.map((c) => c.kind), ['Invite']);
        assert.deepEqual(driver.heard[0].oldValues, driver.judged[0].oldValues);
    });

    it('tells the driver an Invite, both times, for a new seat whose band differs from its role: the gate derives the band, the kind is what was asked', async () => {
        driver = new SpyDriver({ ok: true });
        // A new seat asked to sit on Shared under a role that sees the Team band; the gate sets Team
        const seat = editedSeat({ Status: 'Active', Band: 'Shared', SpaceRoleTypeID: MEMBER_ROLE }, [], false);
        assert.equal(await seat.Save(), true, lastRefusal);
        assert.deepEqual(driver.judged.map((c) => c.kind), ['Invite']);
        assert.deepEqual(driver.heard.map((c) => c.kind), ['Invite']);
        assert.deepEqual(driver.judged[0].oldValues, {});
        assert.deepEqual(driver.heard[0].oldValues, {});
        assert.equal(driver.judged[0].member.Band, 'Team', 'the driver is asked with the band the gate derived');
    });

    it('tells the driver an Invite for a removed seat made Invited again, since a re-invitation is a seat coming back', async () => {
        driver = new SpyDriver({ ok: true });
        const seat = editedSeat({ Status: 'Invited', Band: 'Team', SpaceRoleTypeID: MEMBER_ROLE }, [{ Name: 'Status', OldValue: 'Removed' }]);
        const saved = await seat.Save();
        assert.deepEqual(driver.judged.map((c) => c.kind), ['Invite'], lastRefusal);
        if (saved) assert.deepEqual(driver.heard.map((c) => c.kind), ['Invite']);
    });

    it('says nothing to the driver, asked or told, when the save touches no status, role or band', async () => {
        driver = new SpyDriver({ ok: true });
        const seat = editedSeat({ Status: 'Active', Band: 'Team', SpaceRoleTypeID: MEMBER_ROLE }, []);
        (seat.Fields as Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>).push({ Name: 'SyncSource', Dirty: true, OldValue: null, Value: 'import' });
        assert.equal(await seat.Save(), true, lastRefusal);
        assert.deepEqual(driver.judged, []);
        assert.deepEqual(driver.heard, []);
    });

    it('starts each save clean: a refused save leaves no reading for the next', async () => {
        driver = new SpyDriver({ ok: false, message: 'No band changes this term.' });
        const refused = editedSeat({ Status: 'Active', Band: 'Shared', SpaceRoleTypeID: MEMBER_ROLE }, [{ Name: 'Band', OldValue: 'Team' }]);
        assert.equal(await refused.Save(), false);
        assert.deepEqual(driver.heard, []);
        driver = new SpyDriver({ ok: true });
        assert.equal(await refused.Save(), true);
        assert.deepEqual(driver.heard.map((c) => c.kind), ['BandChange']);
    });

    it('allows contact-privacy-only updates for self or Collaboration.UpdateContactPrivacy without invoking refuseInvite, and blocks third-party edits (B-P0-1)', async () => {
        driver = new SpyDriver({ ok: true });
        const buildPrivacySeat = (callerId: string) => {
            const seat = editedSeat({ Status: 'Active', Band: 'Team', SpaceRoleTypeID: MEMBER_ROLE }, []);
            Object.defineProperty(seat, 'ContextCurrentUser', {
                value: { ID: callerId, Name: 'Caller', UserRoles: [] },
                writable: true,
            });
            (seat.Fields as Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>).push(
                { Name: 'HideContactEmailFromParticipants', Dirty: true, OldValue: false, Value: true },
                { Name: 'ContactPrivacyMode', Dirty: true, OldValue: 'Inherit', Value: 'TeamOnly' },
            );
            return seat;
        };

        // 1. Self-service update succeeds without driver / refuseInvite
        const selfSeat = buildPrivacySeat(LEAVER);
        assert.equal(await selfSeat.Save(), true, lastRefusal);
        assert.deepEqual(driver.judged, []);

        // 2. System user inside Collaboration.UpdateContactPrivacy scope with userId = LEAVER succeeds
        const scopedSeat = buildPrivacySeat('00000000-0000-0000-0000-000000000000');
        const scopedSaved = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.UpdateContactPrivacy',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Space Members'],
                userId: LEAVER,
            },
            () => scopedSeat.Save(),
        );
        assert.equal(scopedSaved, true, lastRefusal);

        // 3. Another user (even Owner) directly editing someone else's privacy fields is refused
        const otherSeat = buildPrivacySeat(OWNER);
        assert.equal(await otherSeat.Save(), false);
        assert.match(lastRefusal, /only be updated by that member/);

        // 4. Multi-field bypass attempt: Owner dirtying SyncSource or SpaceRoleTypeID alongside privacy field is STILL refused
        const multiFieldSeat = buildPrivacySeat(OWNER);
        (multiFieldSeat.Fields as Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>).push(
            { Name: 'SyncSource', Dirty: true, OldValue: null, Value: 'Teams' },
        );
        assert.equal(await multiFieldSeat.Save(), false);
        assert.match(lastRefusal, /only be updated by that member/);

        const multiRoleSeat = buildPrivacySeat(OWNER);
        (multiRoleSeat.Fields as Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>).push(
            { Name: 'SpaceRoleTypeID', Dirty: true, OldValue: MEMBER_ROLE, Value: OWNER_ROLE },
        );
        assert.equal(await multiRoleSeat.Save(), false);
        assert.match(lastRefusal, /only be updated by that member/);

        // 5. Scope frame without userId fails closed for non-self caller
        const framelessSeat = buildPrivacySeat('00000000-0000-0000-0000-000000000000');
        const framelessSaved = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.UpdateContactPrivacy',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Space Members'],
            },
            () => framelessSeat.Save(),
        );
        assert.equal(framelessSaved, false);
        assert.match(lastRefusal, /only be updated by that member/);

        // 6. Removed seat refuses contact privacy edits even by self
        const removedSeat = editedSeat({ Status: 'Removed', Band: 'Team', SpaceRoleTypeID: MEMBER_ROLE }, []);
        Object.defineProperty(removedSeat, 'ContextCurrentUser', {
            value: { ID: LEAVER, Name: 'Leaver', UserRoles: [] },
            writable: true,
        });
        (removedSeat.Fields as Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>).push(
            { Name: 'HideContactEmailFromParticipants', Dirty: true, OldValue: false, Value: true },
        );
        assert.equal(await removedSeat.Save(), false);
        assert.match(lastRefusal, /removed space seat/i);
    });
});

describe("a seat in an organization's space (the organization boundary on seats)", () => {
    const ORGANIZATION = '5a5a5a5a-1111-4111-8111-5a5a5a5a5a5a';
    const SYSTEM = '00000000-0000-0000-0000-000000000000';
    const REFUSED = /does not belong to the space's organization/;
    let systemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let resolveSpace: typeof ServerDriverRegistry.Instance.ResolveSpaceAndType;
    let heldBelongs: typeof SpaceOrganizationAccess.prototype.UserBelongsToOrganization;
    let belonging: Set<string>;
    let asked: string[];

    before(() => {
        systemUser = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: SYSTEM, Name: 'System' } as UserInfo);
        resolveSpace = ServerDriverRegistry.Instance.ResolveSpaceAndType.bind(ServerDriverRegistry.Instance);
        ServerDriverRegistry.Instance.ResolveSpaceAndType = async () => ({
            driver: new SpyDriver({ ok: true }),
            space: stubOf<mjBizAppsCollaborationSpaceEntity>({}),
            spaceType: stubOf<mjBizAppsCollaborationSpaceTypeEntity>({}),
            configuration: defaultConfiguration(),
        });
        heldBelongs = SpaceOrganizationAccess.prototype.UserBelongsToOrganization;
        SpaceOrganizationAccess.prototype.UserBelongsToOrganization = async (organizationId: string, userId: string) => {
            asked.push(userId.toLowerCase());
            return organizationId.toLowerCase() === ORGANIZATION && belonging.has(userId.toLowerCase());
        };
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = systemUser;
        ServerDriverRegistry.Instance.ResolveSpaceAndType = resolveSpace;
        SpaceOrganizationAccess.prototype.UserBelongsToOrganization = heldBelongs;
        spaceOrganization = null;
    });

    /** A new seat for the newcomer on `roleId`, written by `writer` (the space's owner unless told). */
    function newSeat(roleId: string, writer = OWNER) {
        const seat = Object.create(SpaceMemberEntityServer.prototype) as SpaceMemberEntityServer;
        Object.defineProperties(seat, {
            ContextCurrentUser: { value: { ID: writer, Name: 'Writer', UserRoles: [] }, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: null, writable: true },
            UserID: { value: NEWCOMER, writable: true },
            SpaceID: { value: SPACE, writable: true },
            PersonID: { value: null, writable: true },
            SpaceRoleTypeID: { value: roleId, writable: true },
            Status: { value: 'Active', writable: true },
            Band: { value: 'Team', writable: true },
            Fields: { value: [{ Name: 'SpaceRoleTypeID', Dirty: true, OldValue: null, Value: roleId }], writable: true },
            RunViewProviderToUse: { value: provider, writable: true },
            ProviderToUse: { value: provider, writable: true },
        });
        return seat;
    }

    const refusalOf = (messages: string[]) => messages.find((m) => REFUSED.test(m));

    it('refuses a role that sees the Team band to someone outside the organization', async () => {
        spaceOrganization = ORGANIZATION;
        belonging = new Set();
        asked = [];
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(newSeat(MEMBER_ROLE));
        assert.equal(res.Success, false);
        assert.ok(refusalOf(res.Errors.map((e) => e.Message)), res.Errors.map((e) => e.Message).join('; '));
        assert.deepEqual(asked, [NEWCOMER.toLowerCase()], 'the person seated is the one judged, not the writer');
    });

    it('seats a member of the organization on a Team role', async () => {
        spaceOrganization = ORGANIZATION;
        belonging = new Set([NEWCOMER.toLowerCase()]);
        asked = [];
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(newSeat(MEMBER_ROLE));
        assert.equal(res.Success, true, res.Errors.map((e) => e.Message).join('; '));
    });

    it('seats an outsider on a role that cannot see Team: the Shared band is where outside people sit', async () => {
        spaceOrganization = ORGANIZATION;
        belonging = new Set();
        asked = [];
        const seat = newSeat(GUEST_ROLE);
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(seat);
        assert.equal(res.Success, true, res.Errors.map((e) => e.Message).join('; '));
        assert.equal(seat.Band, 'Shared');
        assert.deepEqual(asked, [], 'a Shared seat asks nothing of the organization');
    });

    it("leaves the system user's seats to the host: its sync decides who belongs", async () => {
        spaceOrganization = ORGANIZATION;
        belonging = new Set();
        asked = [];
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(newSeat(MEMBER_ROLE, SYSTEM));
        assert.equal(refusalOf(res.Errors.map((e) => e.Message)), undefined);
        assert.deepEqual(asked, []);
    });

    it('asks nothing in a space of no organization', async () => {
        spaceOrganization = null;
        belonging = new Set();
        asked = [];
        const res = await SpaceMemberEntityServer.prototype.ValidateAsync.call(newSeat(MEMBER_ROLE));
        assert.equal(res.Success, true, res.Errors.map((e) => e.Message).join('; '));
        assert.deepEqual(asked, []);
    });
});
