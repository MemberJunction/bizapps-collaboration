import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { seedAppSettings } from './app-settings.test-support.ts';
import { defaultConfiguration, stubConfigurationFor } from './configuration.test-support.ts';
import { BaseEntity, ServerOperationScopeManager, WellKnownUserSource, type UserInfo, type UserRoleInfo } from '@memberjunction/core';
import { grantAdministerTo, grantAdministerToDefaultRoles } from './administer.test-support.ts';
import { SpaceEntityServer } from '../dist/SpaceEntityServer.js';
import { CollaborationEngine } from '../dist/CollaborationEngine.js';
import { BaseSpaceTypeServerDriver, type DriverValidationResult, type SpaceChangeContext } from '../dist/base-space-type-server-driver.js';
import { ServerDriverRegistry } from '../dist/server-driver-registry.js';
import { SpaceOrganizationAccess } from '../dist/space-organization-access.js';
import {
    type AssistantIndexingPolicy,
    membershipReaches,
    type SpaceContactPrivacyLevel,
    type SpaceNode,
    type MemberSnapshot,
} from '@mj-biz-apps/collaboration-core';
import type { mjBizAppsCollaborationSpaceTypeEntity } from '@mj-biz-apps/collaboration-entities';

// The one configuration starts from the app's settings row (B16): seeded here, as the shipped metadata seeds it
let restoreAppSettingsRow: () => void;
let restoreConfigurationLoader: () => void;
before(() => { restoreAppSettingsRow = seedAppSettings(); restoreConfigurationLoader = stubConfigurationFor(); });
after(() => { restoreAppSettingsRow(); restoreConfigurationLoader(); });

// Staff stand-ins: the engine answers 'Administer Spaces' the way the shipped grants do, by the roles a test user carries
let restoreAdminister: () => void;
before(() => { restoreAdminister = grantAdministerToDefaultRoles(); });
after(() => { restoreAdminister(); });

describe('SpaceEntityServer staff-only edit gate', () => {
    const participantUser = {
        ID: '11111111-1111-4111-8111-111111111111',
        UserRoles: [{ Role: 'Space Participant' } as Partial<UserRoleInfo> as UserRoleInfo],
    } as Partial<UserInfo> as UserInfo;

    const staffUser = {
        ID: '22222222-2222-4222-8222-222222222222',
        UserRoles: [{ Role: 'UI' } as Partial<UserRoleInfo> as UserRoleInfo],
    } as Partial<UserInfo> as UserInfo;

    function mockSpace(user: UserInfo, isSaved: boolean, dirtyFieldName: string) {
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        Object.defineProperties(space, {
            ContextCurrentUser: { value: user, writable: true },
            IsSaved: { value: isSaved, writable: true },
            ID: { value: '33333333-3333-4333-8333-333333333333', writable: true },
            OwnerID: { value: user.ID, writable: true },
            ParentID: { value: null, writable: true },
            OrganizationID: { value: null, writable: true },
            Fields: {
                value: [
                    { Name: dirtyFieldName, Dirty: true, OldValue: false, Value: true },
                    { Name: 'OwnerID', Dirty: false },
                ],
                writable: true,
            },
        });
        return space;
    }

    it('refuses a participant owner editing AllowParentAssignees', async () => {
        const space = mockSpace(participantUser, true, 'AllowParentAssignees');
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        const err = res.Errors.find((e) => e.Source === 'AllowParentAssignees');
        assert.ok(err, 'Expected error on AllowParentAssignees');
        assert.equal(err?.Message, 'Space change refused: only someone with the Administer Spaces authorization may change the allow-parent-assignees setting.');
    });

    it('refuses a participant owner editing AgentRetrieval', async () => {
        const space = mockSpace(participantUser, true, 'AgentRetrieval');
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        const err = res.Errors.find((e) => e.Source === 'AgentRetrieval');
        assert.ok(err, 'Expected error on AgentRetrieval');
        assert.equal(err?.Message, 'Space change refused: only someone with the Administer Spaces authorization may change the agent retrieval setting.');
    });

    it('allows staff to edit AllowParentAssignees without setting refusal', async () => {
        const space = mockSpace(staffUser, true, 'AllowParentAssignees');
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        const err = res.Errors.find((e) => e.Source === 'AllowParentAssignees');
        assert.equal(err, undefined, 'Staff should not be refused for AllowParentAssignees');
    });

    it('allows staff to edit AgentRetrieval without setting refusal', async () => {
        const space = mockSpace(staffUser, true, 'AgentRetrieval');
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        const err = res.Errors.find((e) => e.Source === 'AgentRetrieval');
        assert.equal(err, undefined, 'Staff should not be refused for AgentRetrieval');
    });

    describe("holds by the authorization, not by a role's name", () => {
        const manager = { ID: '88888888-8888-4888-8888-888888888888', UserRoles: [{ Role: 'Community Manager' } as Partial<UserRoleInfo> as UserRoleInfo] } as Partial<UserInfo> as UserInfo;
        let restore: () => void;
        before(() => { restore = grantAdministerTo(['Community Manager']); });
        after(() => { restore(); });

        for (const field of ['AllowParentAssignees', 'AgentRetrieval', 'AssistantIndexingPolicy', 'ContactPrivacyLevel']) {
            it(`lets a user whose only role is one no code knows, and that holds the grant, edit ${field}`, async () => {
                const res = await SpaceEntityServer.prototype.ValidateAsync.call(mockSpace(manager, true, field));
                assert.equal(res.Errors.find((e) => e.Source === field), undefined);
            });

            it(`refuses a UI user, whose role lost the grant, editing ${field}`, async () => {
                const res = await SpaceEntityServer.prototype.ValidateAsync.call(mockSpace(staffUser, true, field));
                assert.match(res.Errors.find((e) => e.Source === field)?.Message ?? '', /only someone with the Administer Spaces authorization may change/);
            });
        }
    });

    it('refuses a participant owner editing AssistantIndexingPolicy or ContactPrivacyLevel on a saved space, while allowing staff admin', async () => {
        for (const [field, expectedMsg] of [
            ['AssistantIndexingPolicy', 'Space change refused: only someone with the Administer Spaces authorization may change the assistant indexing policy.'],
            ['ContactPrivacyLevel', 'Space change refused: only someone with the Administer Spaces authorization may change the contact privacy level.'],
        ] as const) {
            const refusedRes = await SpaceEntityServer.prototype.ValidateAsync.call(mockSpace(participantUser, true, field));
            assert.equal(refusedRes.Success, false);
            assert.equal(refusedRes.Errors.find((e) => e.Source === field)?.Message, expectedMsg);

            const allowedRes = await SpaceEntityServer.prototype.ValidateAsync.call(mockSpace(staffUser, true, field));
            assert.equal(allowedRes.Errors.find((e) => e.Source === field), undefined);
        }
    });
});

describe('SpaceEntityServer create path validation', () => {
    const participantUser = {
        ID: '11111111-1111-4111-8111-111111111111',
        UserRoles: [{ Role: 'Space Participant' } as Partial<UserRoleInfo> as UserRoleInfo],
    } as Partial<UserInfo> as UserInfo;

    const staffUser = {
        ID: '22222222-2222-4222-8222-222222222222',
        UserRoles: [{ Role: 'UI' } as Partial<UserRoleInfo> as UserRoleInfo],
    } as Partial<UserInfo> as UserInfo;

    const TYPE_ID = '44444444-4444-4444-8444-444444444444';

    let origSpaceTypeById: typeof CollaborationEngine.Instance.SpaceTypeById;
    let currentMockType: mjBizAppsCollaborationSpaceTypeEntity | undefined;

    function mockCreateSpace(options: {
        user: UserInfo;
        allowParentAssignees?: boolean;
        allowDirty?: boolean;
        agentRetrieval?: 'Included' | 'ExcludedFromParentScope' | 'ExcludedEntirely';
        agentDirty?: boolean;
        typeLookupSuccess?: boolean;
        defaultAllow?: boolean;
        defaultAgent?: 'Included' | 'ExcludedFromParentScope' | 'ExcludedEntirely';
        newRecordAllow?: boolean;
        newRecordAgent?: 'Included' | 'ExcludedFromParentScope' | 'ExcludedEntirely';
    }) {
        if (options.typeLookupSuccess === false) {
            currentMockType = undefined;
        } else {
            currentMockType = {
                ID: TYPE_ID,
                Name: 'Standard',
                DefaultAllowParentAssignees: options.defaultAllow ?? true,
                DefaultAgentRetrieval: options.defaultAgent ?? 'Included',
            } as Partial<mjBizAppsCollaborationSpaceTypeEntity> as mjBizAppsCollaborationSpaceTypeEntity;
        }

        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        const fields: Array<{ Name: string; Dirty: boolean; OldValue?: string | number | boolean | null; Value?: string | number | boolean | null }> = [
            { Name: 'OwnerID', Dirty: false },
        ];
        if (options.allowDirty) {
            fields.push({ Name: 'AllowParentAssignees', Dirty: true, Value: options.allowParentAssignees });
        }
        if (options.agentDirty) {
            fields.push({ Name: 'AgentRetrieval', Dirty: true, Value: options.agentRetrieval });
        }

        const rvMock = {
            RunView: async () => {
                if (options.typeLookupSuccess === false) {
                    return { Success: false, ErrorMessage: 'Type not found', Results: [] };
                }
                return {
                    Success: true,
                    Results: [{
                        DefaultAllowParentAssignees: options.defaultAllow ?? true,
                        DefaultAgentRetrieval: options.defaultAgent ?? 'Included',
                    }],
                };
            },
        };

        const mockProvider = {
            GetEntityObject: async () => ({}),
            EntityByID: () => ({}),
            Entities: [],
            CurrentUser: options.user,
        };

        Object.defineProperties(space, {
            ContextCurrentUser: { value: options.user, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: '33333333-3333-4333-8333-333333333333', writable: true },
            OwnerID: { value: options.user.ID, writable: true },
            ParentID: { value: null, writable: true },
            OrganizationID: { value: null, writable: true },
            SpaceTypeID: { value: TYPE_ID, writable: true },
            AllowParentAssignees: { value: options.allowParentAssignees ?? true, writable: true },
            AgentRetrieval: { value: options.agentRetrieval ?? 'Included', writable: true },
            _callerSpecifiedAllowParentAssignees: { value: !!options.allowDirty, writable: true },
            _callerSpecifiedAgentRetrieval: { value: !!options.agentDirty, writable: true },
            _newRecordAllowParentAssignees: { value: options.newRecordAllow ?? true, writable: true },
            _newRecordAgentRetrieval: { value: options.newRecordAgent ?? 'Included', writable: true },
            Fields: { value: fields, writable: true },
            RunViewProviderToUse: { value: rvMock, writable: true },
            ProviderToUse: { value: mockProvider, writable: true },
            init: { value: () => undefined, writable: true },
            notifyEmbeddedNewRecord: { value: () => undefined, writable: true },
            RaiseEvent: { value: () => undefined, writable: true },
            EntityInfo: { value: { PrimaryKeys: [], Fields: [{ Name: 'AllowParentAssignees' }, { Name: 'AgentRetrieval' }] }, writable: true },
        });
        return space;
    }

    let origGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    before(() => {
        const engine = CollaborationEngine.Instance;
        origSpaceTypeById = engine.SpaceTypeById.bind(engine);
        engine.SpaceTypeById = (id: string | null | undefined) => {
            if (id === TYPE_ID) {
                return currentMockType;
            }
            return origSpaceTypeById(id);
        };
        const src = WellKnownUserSource.Instance;
        origGetSystemUser = src.GetSystemUser.bind(src);
        src.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
    });
    after(() => {
        CollaborationEngine.Instance.SpaceTypeById = origSpaceTypeById;
        WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
    });

    it('refuses save when space type cannot be read (fails closed)', async () => {
        const space = mockCreateSpace({ user: participantUser, typeLookupSuccess: false });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        const err = res.Errors.find((e) => e.Source === 'SpaceTypeID');
        assert.ok(err, 'Expected error on SpaceTypeID');
        assert.equal(err?.Message, 'Space change refused: the space type could not be read.');
    });

    it('allows participant to send type default for AllowParentAssignees', async () => {
        const space = mockCreateSpace({
            user: participantUser,
            allowParentAssignees: true,
            allowDirty: true,
            defaultAllow: true,
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        const err = res.Errors.find((e) => e.Source === 'AllowParentAssignees');
        assert.equal(err, undefined, 'Matching type default should not be refused');
    });

    it('refuses participant sending value differing from type default for AllowParentAssignees', async () => {
        const space = mockCreateSpace({
            user: participantUser,
            allowParentAssignees: false,
            allowDirty: true,
            defaultAllow: true,
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        const err = res.Errors.find((e) => e.Source === 'AllowParentAssignees');
        assert.ok(err, 'Expected error on AllowParentAssignees');
        assert.equal(err?.Message, 'Space change refused: only someone with the Administer Spaces authorization may change the allow-parent-assignees setting.');
    });

    it('allows participant to send type default for AgentRetrieval', async () => {
        const space = mockCreateSpace({
            user: participantUser,
            agentRetrieval: 'ExcludedFromParentScope',
            agentDirty: true,
            defaultAgent: 'ExcludedFromParentScope',
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        const err = res.Errors.find((e) => e.Source === 'AgentRetrieval');
        assert.equal(err, undefined, 'Matching type default should not be refused');
    });

    it('refuses participant sending value differing from type default for AgentRetrieval', async () => {
        const space = mockCreateSpace({
            user: participantUser,
            agentRetrieval: 'ExcludedEntirely',
            agentDirty: true,
            defaultAgent: 'Included',
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        const err = res.Errors.find((e) => e.Source === 'AgentRetrieval');
        assert.ok(err, 'Expected error on AgentRetrieval');
        assert.equal(err?.Message, 'Space change refused: only someone with the Administer Spaces authorization may change the agent retrieval setting.');
    });

    it("keeps the loader's explicit value", async () => {
        const space = mockCreateSpace({
            user: staffUser,
            agentRetrieval: 'ExcludedFromParentScope',
            defaultAgent: 'Included',
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, true, `Validation should succeed: ${res.Errors.map((e) => e.Message).join(', ')}`);
        assert.equal(space.AgentRetrieval, 'ExcludedFromParentScope');
    });

    it("gets the type's defaults when SetMany() leaves fields at column defaults", async () => {
        const space = mockCreateSpace({
            user: staffUser,
            allowParentAssignees: true, // column default
            agentRetrieval: 'Included', // column default
            defaultAllow: false,        // type default differs
            defaultAgent: 'ExcludedFromParentScope', // type default differs
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, true, `Validation should succeed: ${res.Errors.map((e) => e.Message).join(', ')}`);
        assert.equal(space.AllowParentAssignees, false);
        assert.equal(space.AgentRetrieval, 'ExcludedFromParentScope');
    });

    it('keeps explicit value passed to NewRecord matching column default when space type default differs', async () => {
        const space = mockCreateSpace({
            user: staffUser,
            allowParentAssignees: true, // caller explicitly chose column default true
            allowDirty: true,           // caller specified it in NewRecord
            agentRetrieval: 'Included', // caller explicitly chose column default Included
            agentDirty: true,           // caller specified it in NewRecord
            defaultAllow: false,        // type default differs
            defaultAgent: 'ExcludedFromParentScope', // type default differs
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, true, `Validation should succeed: ${res.Errors.map((e) => e.Message).join(', ')}`);
        assert.equal(space.AllowParentAssignees, true, 'Explicit AllowParentAssignees=true must be kept');
        assert.equal(space.AgentRetrieval, 'Included', 'Explicit AgentRetrieval=Included must be kept');
    });

    it('keeps an explicit non-default from staff', async () => {
        const space = mockCreateSpace({
            user: staffUser,
            allowParentAssignees: false,
            agentRetrieval: 'ExcludedEntirely',
            defaultAllow: true,
            defaultAgent: 'Included',
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, true, `Validation should succeed: ${res.Errors.map((e) => e.Message).join(', ')}`);
        assert.equal(space.AllowParentAssignees, false);
        assert.equal(space.AgentRetrieval, 'ExcludedEntirely');
    });

    it('refuses an explicit non-default from someone who is not staff', async () => {
        const spaceAllow = mockCreateSpace({
            user: participantUser,
            allowParentAssignees: false,
            defaultAllow: true,
        });
        const resAllow = await SpaceEntityServer.prototype.ValidateAsync.call(spaceAllow);
        assert.equal(resAllow.Success, false);
        const allowErr = resAllow.Errors.find((e) => e.Source === 'AllowParentAssignees');
        assert.ok(allowErr, 'Expected error on AllowParentAssignees');
        assert.equal(allowErr?.Message, 'Space change refused: only someone with the Administer Spaces authorization may change the allow-parent-assignees setting.');

        const spaceAgent = mockCreateSpace({
            user: participantUser,
            agentRetrieval: 'ExcludedEntirely',
            defaultAgent: 'Included',
        });
        const resAgent = await SpaceEntityServer.prototype.ValidateAsync.call(spaceAgent);
        assert.equal(resAgent.Success, false);
        const agentErr = resAgent.Errors.find((e) => e.Source === 'AgentRetrieval');
        assert.ok(agentErr, 'Expected error on AgentRetrieval');
        assert.equal(agentErr?.Message, 'Space change refused: only someone with the Administer Spaces authorization may change the agent retrieval setting.');
    });

    describe("holds by the authorization, not by a role's name", () => {
        const manager = { ID: '88888888-8888-4888-8888-888888888888', UserRoles: [{ Role: 'Community Manager' } as Partial<UserRoleInfo> as UserRoleInfo] } as Partial<UserInfo> as UserInfo;
        let restore: () => void;
        before(() => { restore = grantAdministerTo(['Community Manager']); });
        after(() => { restore(); });

        it('lets a user whose only role is one no code knows, and that holds the grant, create a top-level space, and refuses a UI user without it', async () => {
            const allowed = await SpaceEntityServer.prototype.ValidateAsync.call(mockCreateSpace({ user: manager }));
            assert.equal(allowed.Errors.find((e) => e.Source === 'ParentID'), undefined, `Errors: ${allowed.Errors.map((e) => e.Message).join(', ')}`);
            const refused = await SpaceEntityServer.prototype.ValidateAsync.call(mockCreateSpace({ user: staffUser }));
            assert.match(refused.Errors.find((e) => e.Source === 'ParentID')?.Message ?? '', /Administer Spaces/);
        });

        it('lets that user create a space with a non-default setting, and refuses the UI user without the grant', async () => {
            const options = { allowParentAssignees: false, defaultAllow: true, agentRetrieval: 'ExcludedEntirely' as const, defaultAgent: 'Included' as const };
            const allowed = await SpaceEntityServer.prototype.ValidateAsync.call(mockCreateSpace({ user: manager, ...options }));
            assert.equal(allowed.Errors.find((e) => e.Source === 'AllowParentAssignees' || e.Source === 'AgentRetrieval'), undefined);
            const refused = await SpaceEntityServer.prototype.ValidateAsync.call(mockCreateSpace({ user: staffUser, ...options }));
            assert.ok(refused.Errors.some((e) => e.Source === 'AllowParentAssignees'), 'the setting is refused');
        });
    });

    it("applies the type's defaults after NewRecord() with no sets", async () => {
        const space = mockCreateSpace({
            user: staffUser,
            defaultAllow: false,
            defaultAgent: 'ExcludedFromParentScope',
        });
        space.NewRecord();
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, true, `Validation should succeed: ${res.Errors.map((e) => e.Message).join(', ')}`);
        assert.equal(space.AllowParentAssignees, false);
        assert.equal(space.AgentRetrieval, 'ExcludedFromParentScope');
    });

    describe('a top-level space that names an organization (the organization boundary on create-root)', () => {
        const ORGANIZATION = '5a5a5a5a-1111-4111-8111-5a5a5a5a5a5a';
        const engine = CollaborationEngine.Instance;
        let heldBelongs: typeof SpaceOrganizationAccess.prototype.UserBelongsToOrganization;
        let heldEvery: typeof engine.UserMayAdministerEveryOrganization;
        let members: Set<string>;
        let everyOrganization: Set<string>;
        before(() => {
            heldBelongs = SpaceOrganizationAccess.prototype.UserBelongsToOrganization;
            SpaceOrganizationAccess.prototype.UserBelongsToOrganization = async (organizationId: string, userId: string) =>
                organizationId === ORGANIZATION && members.has(userId.toLowerCase());
            heldEvery = engine.UserMayAdministerEveryOrganization.bind(engine);
            engine.UserMayAdministerEveryOrganization = (user: UserInfo) => everyOrganization.has(user.ID.toLowerCase());
        });
        after(() => {
            SpaceOrganizationAccess.prototype.UserBelongsToOrganization = heldBelongs;
            engine.UserMayAdministerEveryOrganization = heldEvery;
        });

        function rootFor(organizationId: string) {
            const space = mockCreateSpace({ user: staffUser });
            Object.defineProperty(space, 'OrganizationID', { value: organizationId, writable: true });
            return space;
        }

        it("is refused to a user who holds 'Administer Spaces' but does not belong to the organization", async () => {
            members = new Set();
            everyOrganization = new Set();
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(rootFor(ORGANIZATION));
            assert.equal(res.Success, false);
            assert.match(res.Errors.find((e) => e.Source === 'OrganizationID')?.Message ?? '', /only for an organization you belong to/);
        });

        it('is allowed to a user who belongs to the organization', async () => {
            members = new Set([staffUser.ID.toLowerCase()]);
            everyOrganization = new Set();
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(rootFor(ORGANIZATION));
            assert.equal(res.Errors.find((e) => e.Source === 'OrganizationID'), undefined, res.Errors.map((e) => e.Message).join('; '));
        });

        it("is allowed to a holder of 'Administer Spaces of Every Organization' who belongs to none", async () => {
            members = new Set();
            everyOrganization = new Set([staffUser.ID.toLowerCase()]);
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(rootFor(ORGANIZATION));
            assert.equal(res.Errors.find((e) => e.Source === 'OrganizationID'), undefined, res.Errors.map((e) => e.Message).join('; '));
        });

        it('is refused when the organization id is not a UUID', async () => {
            members = new Set([staffUser.ID.toLowerCase()]);
            everyOrganization = new Set([staffUser.ID.toLowerCase()]);
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(rootFor('not-an-id'));
            assert.equal(res.Errors.find((e) => e.Source === 'OrganizationID')?.Message, 'Space change refused: the organization id is not valid.');
        });

        it('names no organization: open to whoever may create a root, as before', async () => {
            members = new Set();
            everyOrganization = new Set();
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(mockCreateSpace({ user: staffUser }));
            assert.equal(res.Errors.find((e) => e.Source === 'OrganizationID'), undefined);
        });
    });
});

describe('SpaceEntityServer closure and reopening validation', () => {
    const staffUser = {
        ID: '22222222-2222-4222-8222-222222222222',
        UserRoles: [{ Role: 'UI' } as Partial<UserRoleInfo> as UserRoleInfo],
    } as Partial<UserInfo> as UserInfo;

    let holdsLifecycle = true;
    let heldLifecycle: typeof CollaborationEngine.Instance.UserHoldsLifecycleAuthorization;
    let heldChange: typeof CollaborationEngine.Instance.UserCanChangeSpaceStatus;
    before(() => {
        heldLifecycle = CollaborationEngine.Instance.UserHoldsLifecycleAuthorization.bind(CollaborationEngine.Instance);
        CollaborationEngine.Instance.UserHoldsLifecycleAuthorization = () => holdsLifecycle;
        // The right a status change (a close, a reopen) asks for: the authorization and an owner seat, found with the filter off
        heldChange = CollaborationEngine.Instance.UserCanChangeSpaceStatus.bind(CollaborationEngine.Instance);
        CollaborationEngine.Instance.UserCanChangeSpaceStatus = async () => holdsLifecycle;
    });
    after(() => {
        CollaborationEngine.Instance.UserHoldsLifecycleAuthorization = heldLifecycle;
        CollaborationEngine.Instance.UserCanChangeSpaceStatus = heldChange;
    });

    function closingSpace(fields: Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>, closedAt: string | null, user: UserInfo) {
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        Object.defineProperties(space, {
            ContextCurrentUser: { value: user, writable: true },
            IsSaved: { value: true, writable: true },
            ID: { value: '33333333-3333-4333-8333-333333333333', writable: true },
            OwnerID: { value: staffUser.ID, writable: true },
            ParentID: { value: null, writable: true },
            OrganizationID: { value: null, writable: true },
            ClosedAt: { value: closedAt, writable: true },
            Fields: { value: [...fields, { Name: 'OwnerID', Dirty: false }], writable: true },
        });
        return space;
    }

    it('refuses a close and a move in one save, so a rule on incoming children cannot be walked around', async () => {
        const past = new Date(Date.now() - 60_000).toISOString();
        const space = closingSpace([
            { Name: 'ClosedAt', Dirty: true, OldValue: null, Value: past },
            { Name: 'ParentID', Dirty: true, OldValue: '55555555-5555-4555-8555-555555555555', Value: '66666666-6666-4666-8666-666666666666' },
        ], past, staffUser);
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        assert.match(res.Errors.find((e) => e.Source === 'ParentID')?.Message ?? '', /change a space's status and move it in separate saves/);
    });

    it("refuses anyone but staff a new date on a space that is already closed", async () => {
        const nobody = { ID: '77777777-7777-4777-8777-777777777777', UserRoles: [{ Role: 'Space Participant' } as Partial<UserRoleInfo> as UserRoleInfo] } as Partial<UserInfo> as UserInfo;
        const earlier = new Date(Date.now() - 86_400_000 * 30).toISOString();
        const later = new Date(Date.now() - 60_000).toISOString();
        const space = closingSpace([{ Name: 'ClosedAt', Dirty: true, OldValue: later, Value: earlier }], earlier, nobody);
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        assert.match(res.Errors.find((e) => e.Source === 'ClosedAt')?.Message ?? '', /^Space change refused: the date a space closed cannot be changed\.$/);
    });

    it('lets staff put a new date on a space that is already closed: the world loader backdates on purpose', async () => {
        const earlier = new Date(Date.now() - 86_400_000 * 30).toISOString();
        const later = new Date(Date.now() - 60_000).toISOString();
        const space = closingSpace([{ Name: 'ClosedAt', Dirty: true, OldValue: later, Value: earlier }], earlier, staffUser);
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Errors.find((e) => e.Source === 'ClosedAt'), undefined);
    });

    describe("a backdated close holds by the authorization, not by a role's name", () => {
        const manager = { ID: '88888888-8888-4888-8888-888888888888', UserRoles: [{ Role: 'Community Manager' } as Partial<UserRoleInfo> as UserRoleInfo] } as Partial<UserInfo> as UserInfo;
        let restore: () => void;
        before(() => { restore = grantAdministerTo(['Community Manager']); });
        after(() => { restore(); });
        const earlier = new Date(Date.now() - 86_400_000 * 30).toISOString();
        const later = new Date(Date.now() - 60_000).toISOString();

        it('lets a user whose only role is one no code knows, and that holds the grant, put a new date on a closed space', async () => {
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(closingSpace([{ Name: 'ClosedAt', Dirty: true, OldValue: later, Value: earlier }], earlier, manager));
            assert.equal(res.Errors.find((e) => e.Source === 'ClosedAt'), undefined);
        });

        it('refuses a UI user whose role lost the grant', async () => {
            const res = await SpaceEntityServer.prototype.ValidateAsync.call(closingSpace([{ Name: 'ClosedAt', Dirty: true, OldValue: later, Value: earlier }], earlier, staffUser));
            assert.match(res.Errors.find((e) => e.Source === 'ClosedAt')?.Message ?? '', /the date a space closed cannot be changed/);
        });
    });

    it("refuses a close, and a reopen, by an owner without the 'Close and Reopen Spaces' authorization", async () => {
        const past = new Date(Date.now() - 60_000).toISOString();
        holdsLifecycle = false;
        try {
            const closing = closingSpace([{ Name: 'ClosedAt', Dirty: true, OldValue: null, Value: past }], past, staffUser);
            const closeRes = await SpaceEntityServer.prototype.ValidateAsync.call(closing);
            assert.equal(closeRes.Success, false);
            assert.match(closeRes.Errors.find((e) => e.Source === 'ClosedAt')?.Message ?? '', /^Space change refused: changing a space's status needs the 'Close and Reopen Spaces' authorization/);
            const reopening = closingSpace([{ Name: 'ClosedAt', Dirty: true, OldValue: past, Value: null }], null, staffUser);
            const reopenRes = await SpaceEntityServer.prototype.ValidateAsync.call(reopening);
            assert.equal(reopenRes.Success, false);
            assert.match(reopenRes.Errors.find((e) => e.Source === 'ClosedAt')?.Message ?? '', /^Space change refused: changing a space's status needs the 'Close and Reopen Spaces' authorization/);
        } finally {
            holdsLifecycle = true;
        }
    });

    it('refuses a space created with a ClosedAt: a space is created open, and closed later', async () => {
        const closed = new Date(Date.now() - 60_000).toISOString();
        const space = closingSpace([{ Name: 'ClosedAt', Dirty: false, OldValue: null, Value: closed }], closed, staffUser);
        Object.defineProperty(space, 'IsSaved', { value: false, writable: true });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        assert.equal(res.Errors.find((e) => e.Source === 'ClosedAt')?.Message, 'Space change refused: a space is created open, and closed later.');
    });

    it('refuses modifying other fields when reopening a space', async () => {
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        Object.defineProperties(space, {
            ContextCurrentUser: { value: staffUser, writable: true },
            IsSaved: { value: true, writable: true },
            ID: { value: '33333333-3333-4333-8333-333333333333', writable: true },
            OwnerID: { value: staffUser.ID, writable: true },
            ClosedAt: { value: null, writable: true },
            Fields: {
                value: [
                    { Name: 'ClosedAt', Dirty: true, OldValue: '2026-01-01T00:00:00Z', Value: null },
                    { Name: 'Name', Dirty: true, OldValue: 'Old Name', Value: 'New Name' },
                    { Name: 'OwnerID', Dirty: false },
                ],
                writable: true,
            },
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        const err = res.Errors.find((e) => e.Source === 'Name');
        assert.ok(err, 'Expected error on Name');
        assert.equal(err?.Message, 'Space change refused: a status change is a save of its own; change the other fields separately.');
    });

    it('allows co-owner to reach a hidden (Archived) space when the status filter is off', () => {
        const spaceId = '55555555-5555-4555-8555-555555555555';
        const coOwnerUserId = '66666666-6666-4666-8666-666666666666';
        const spaces: SpaceNode[] = [
            {
                id: spaceId,
                parentId: null,
                inheritsMembership: false,
                ownerId: '77777777-7777-4777-8777-777777777777',
                agentRetrieval: 'Included',
                closedAt: '2026-01-01T00:00:00Z',
                status: { ReadOnly: true, Visible: false, AgentRetrieval: false },
            },
        ];
        const memberships: MemberSnapshot[] = [
            {
                spaceId,
                userId: coOwnerUserId,
                status: 'Active',
                band: 'Team',
                role: {
                    level: 2,
                    maxGrantableLevel: 2,
                    canInvite: true,
                    canPromoteBand: true,
                    canSeeTeamBand: true,
                    isOwnerRole: true,
                    canContribute: true,
                },
            },
        ];

        // With the filter on, membership reaches returns null because the space's status hides it
        const normalReach = membershipReaches(spaces, memberships, coOwnerUserId, spaceId);
        assert.equal(normalReach, null);

        // With the status filter off (a status change by an owner), the co-owner reaches the hidden space
        const reopenReach = membershipReaches(spaces, memberships, coOwnerUserId, spaceId, new Date(), true);
        assert.ok(reopenReach);
        assert.equal(reopenReach?.role.isOwnerRole, true);
    });
});

interface MockSpaceChatEntity {
    ID: string;
    Status: string;
    ArchivedOnSpaceClose: boolean;
    Load(id: string): Promise<boolean>;
    Save(): Promise<boolean>;
    LatestResult: { CompleteMessage: string };
}

describe('SpaceEntityServer close and reopen chat archiving and restoration', () => {
    const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';
    let origGetSystemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    let origBaseSave: typeof BaseEntity.prototype.Save;

    before(() => {
        const src = WellKnownUserSource.Instance;
        origGetSystemUser = src.GetSystemUser.bind(src);
        src.GetSystemUser = async () => ({ ID: SYSTEM_USER_ID, Name: 'System' } as UserInfo);

        origBaseSave = BaseEntity.prototype.Save;
        BaseEntity.prototype.Save = async function () {
            return true;
        };
    });

    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
        BaseEntity.prototype.Save = origBaseSave;
    });

    it('archives active chats with ArchivedOnSpaceClose flag when space closes', async () => {
        const archivedChats: Array<{ id: string; status: string; archivedOnSpaceClose: boolean }> = [];

        const mockSpaceChat: MockSpaceChatEntity = {
            ID: 'chat-active-1',
            Status: 'Active',
            ArchivedOnSpaceClose: false,
            async Load(id: string) {
                return id === 'chat-active-1';
            },
            async Save() {
                archivedChats.push({
                    id: this.ID,
                    status: this.Status,
                    archivedOnSpaceClose: this.ArchivedOnSpaceClose,
                });
                return true;
            },
            LatestResult: { CompleteMessage: '' },
        };

        const spaceId = 'space-close-test-1';
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        const closedAtDate = new Date();

        const mockProvider = {
            EntityByName() { return { ID: 'mock-id' }; },
            EntityByID() { return { Name: 'mock' }; },
            async GetEntityObject(entityName: string) {
                if (entityName === 'MJ_BizApps_Collaboration: Space Chats') {
                    return mockSpaceChat;
                }
                return mockSpaceChat;
            },
            async RunView(params: { EntityName: string; ExtraFilter: string }) {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Chats') {
                    if (params.ExtraFilter.includes(`SpaceID = '${spaceId}' AND Status = 'Active'`)) {
                        return {
                            Success: true,
                            Results: [{ ID: 'chat-active-1' }],
                        };
                    }
                }
                return { Success: true, Results: [] };
            },
        };

        Object.defineProperties(space, {
            ID: { value: spaceId, writable: true },
            IsSaved: { value: true, writable: true },
            ContextCurrentUser: { value: { ID: 'caller-1', Name: 'Caller' } as UserInfo, writable: true },
            ClosedAt: { value: closedAtDate, writable: true },
            Fields: {
                value: [
                    { Name: 'ClosedAt', Value: closedAtDate, OldValue: null, Dirty: true },
                    { Name: 'ParentID', Value: null, OldValue: null, Dirty: false },
                    { Name: 'InheritsMembership', Value: false, OldValue: false, Dirty: false },
                ],
                writable: true,
            },
            ProviderToUse: { value: mockProvider, writable: true },
            RunViewProviderToUse: { value: mockProvider, writable: true },
        });

        // ACT: Execute the actual SpaceEntityServer.Save() method
        const saveOk = await space.Save();
        assert.equal(saveOk, true);

        // ASSERT: The chat was archived and marked ArchivedOnSpaceClose by SpaceEntityServer.Save()
        assert.equal(archivedChats.length, 1);
        assert.equal(archivedChats[0].status, 'Archived');
        assert.equal(archivedChats[0].archivedOnSpaceClose, true);
    });

    it('restores archived chats where ArchivedOnSpaceClose was 1 when space reopens', async () => {
        const restoredChats: Array<{ id: string; status: string; archivedOnSpaceClose: boolean }> = [];

        const mockSpaceChat: MockSpaceChatEntity = {
            ID: 'chat-archived-1',
            Status: 'Archived',
            ArchivedOnSpaceClose: true,
            async Load(id: string) {
                return id === 'chat-archived-1';
            },
            async Save() {
                restoredChats.push({
                    id: this.ID,
                    status: this.Status,
                    archivedOnSpaceClose: this.ArchivedOnSpaceClose,
                });
                return true;
            },
            LatestResult: { CompleteMessage: '' },
        };

        const spaceId = 'space-reopen-test-1';
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        const prevClosedAt = new Date();

        const mockProvider = {
            EntityByName() { return { ID: 'mock-id' }; },
            EntityByID() { return { Name: 'mock' }; },
            async GetEntityObject(entityName: string) {
                if (entityName === 'MJ_BizApps_Collaboration: Space Chats') {
                    return mockSpaceChat;
                }
                return mockSpaceChat;
            },
            async RunView(params: { EntityName: string; ExtraFilter: string }) {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Chats') {
                    if (params.ExtraFilter.includes('ArchivedOnSpaceClose = 1')) {
                        return {
                            Success: true,
                            Results: [{ ID: 'chat-archived-1' }],
                        };
                    }
                }
                return { Success: true, Results: [] };
            },
        };

        Object.defineProperties(space, {
            ID: { value: spaceId, writable: true },
            ContextCurrentUser: { value: { ID: 'caller-1', Name: 'Caller' } as UserInfo, writable: true },
            ClosedAt: { value: null, writable: true },
            IsSaved: { value: true, writable: true },
            Fields: {
                value: [
                    { Name: 'ClosedAt', Value: null, OldValue: prevClosedAt, Dirty: true },
                    { Name: 'ParentID', Value: null, OldValue: null, Dirty: false },
                    { Name: 'InheritsMembership', Value: false, OldValue: false, Dirty: false },
                ],
                writable: true,
            },
            ProviderToUse: { value: mockProvider, writable: true },
            RunViewProviderToUse: { value: mockProvider, writable: true },
        });

        // ACT: Execute the actual SpaceEntityServer.Save() method
        const saveOk = await space.Save();
        assert.equal(saveOk, true);

        // ASSERT: The chat was restored to Active and ArchivedOnSpaceClose reset to false
        assert.equal(restoredChats.length, 1);
        assert.equal(restoredChats[0].status, 'Active');
        assert.equal(restoredChats[0].archivedOnSpaceClose, false);
    });
});

describe('SpaceEntityServer type change', () => {
    const OWNER_ID = '22222222-2222-4222-8222-222222222222';
    const owner = { ID: OWNER_ID, UserRoles: [{ Role: 'UI' } as Partial<UserRoleInfo> as UserRoleInfo] } as Partial<UserInfo> as UserInfo;
    const OLD_TYPE_ID = '44444444-4444-4444-8444-444444444444';
    const NEW_TYPE_ID = '55555555-5555-4555-8555-555555555555';
    const SPACE_ID = '33333333-3333-4333-8333-333333333333';

    const typeRows = new Map<string, mjBizAppsCollaborationSpaceTypeEntity>();
    const drivers = new Map<string, BaseSpaceTypeServerDriver>();
    let mayConfigure = true;
    let saved: {
        engineLoaded: typeof CollaborationEngine.Instance.EnsureLoaded;
        typeById: typeof CollaborationEngine.Instance.SpaceTypeById;
        mayConfigure: typeof CollaborationEngine.Instance.UserCanConfigureSpaces;
        driverFor: typeof ServerDriverRegistry.Instance.GetDriverForType;
        systemUser: typeof WellKnownUserSource.Instance.GetSystemUser;
    };

    function typeRow(id: string, extensionEntity: string | null): mjBizAppsCollaborationSpaceTypeEntity {
        return { ID: id, Name: id, SpaceExtensionEntity: extensionEntity, DefaultAllowParentAssignees: true, DefaultAgentRetrieval: 'Included' } as Partial<mjBizAppsCollaborationSpaceTypeEntity> as mjBizAppsCollaborationSpaceTypeEntity;
    }

    /** A driver that records what it is asked to judge, and answers as told. */
    class SpyDriver extends BaseSpaceTypeServerDriver {
        public judged: SpaceChangeContext[] = [];
        private readonly answer: DriverValidationResult;
        constructor(answer: DriverValidationResult) {
            super();
            this.answer = answer;
        }
        public override ValidateSpaceChange(ctx: SpaceChangeContext): DriverValidationResult {
            this.judged.push(ctx);
            return this.answer;
        }
    }

    function savedSpaceChangingType() {
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        const provider = { GetEntityObject: async () => ({}), EntityByID: () => ({}), EntityByName: () => ({}), Entities: [], CurrentUser: owner };
        Object.defineProperties(space, {
            ContextCurrentUser: { value: owner, writable: true },
            IsSaved: { value: true, writable: true },
            ID: { value: SPACE_ID, writable: true },
            OwnerID: { value: OWNER_ID, writable: true },
            ParentID: { value: null, writable: true },
            OrganizationID: { value: null, writable: true },
            SpaceTypeID: { value: NEW_TYPE_ID, writable: true },
            Configuration: { value: null, writable: true },
            Fields: {
                value: [
                    { Name: 'SpaceTypeID', Dirty: true, OldValue: OLD_TYPE_ID, Value: NEW_TYPE_ID },
                    { Name: 'OwnerID', Dirty: false },
                ],
                writable: true,
            },
            ProviderToUse: { value: provider, writable: true },
            RunViewProviderToUse: { value: { RunView: async () => ({ Success: true, Results: [] }) }, writable: true },
            EntityInfo: { value: { PrimaryKeys: [], Fields: [{ Name: 'SpaceTypeID' }] }, writable: true },
        });
        return space;
    }

    before(() => {
        const engine = CollaborationEngine.Instance;
        const registry = ServerDriverRegistry.Instance;
        saved = {
            engineLoaded: engine.EnsureLoaded.bind(engine),
            typeById: engine.SpaceTypeById.bind(engine),
            mayConfigure: engine.UserCanConfigureSpaces.bind(engine),
            driverFor: registry.GetDriverForType.bind(registry),
            systemUser: WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance),
        };
        engine.EnsureLoaded = async () => undefined;
        engine.SpaceTypeById = (id: string | null | undefined) => typeRows.get(String(id).toLowerCase());
        engine.UserCanConfigureSpaces = async () => mayConfigure;
        registry.GetDriverForType = (type) => drivers.get(type.ID) ?? new BaseSpaceTypeServerDriver();
        WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo);
    });
    after(() => {
        const engine = CollaborationEngine.Instance;
        engine.EnsureLoaded = saved.engineLoaded;
        engine.SpaceTypeById = saved.typeById;
        engine.UserCanConfigureSpaces = saved.mayConfigure;
        ServerDriverRegistry.Instance.GetDriverForType = saved.driverFor;
        WellKnownUserSource.Instance.GetSystemUser = saved.systemUser;
    });

    function reset(options: { oldExtension?: string | null; newExtension?: string | null; configure?: boolean; oldAnswer?: DriverValidationResult }) {
        typeRows.clear();
        drivers.clear();
        typeRows.set(OLD_TYPE_ID, typeRow(OLD_TYPE_ID, options.oldExtension ?? null));
        typeRows.set(NEW_TYPE_ID, typeRow(NEW_TYPE_ID, options.newExtension ?? null));
        const oldDriver = new SpyDriver(options.oldAnswer ?? { ok: true });
        drivers.set(OLD_TYPE_ID, oldDriver);
        mayConfigure = options.configure ?? true;
        return oldDriver;
    }

    describe("a space's own Configuration keeps to what its type lets a space set", () => {
        async function saveWithConfiguration(typeConfiguration: object, spaceConfiguration: object) {
            reset({});
            typeRows.set(NEW_TYPE_ID, { ...typeRow(NEW_TYPE_ID, null), Code: 'room', Configuration: JSON.stringify(typeConfiguration) } as mjBizAppsCollaborationSpaceTypeEntity);
            const space = savedSpaceChangingType();
            // Same type as before: only the space's own Configuration changes
            (space.Fields as Array<{ Name: string; Dirty: boolean; OldValue?: unknown; Value?: unknown }>)[0] = { Name: 'SpaceTypeID', Dirty: false, OldValue: NEW_TYPE_ID, Value: NEW_TYPE_ID };
            (space.Fields as Array<{ Name: string; Dirty: boolean; Value?: unknown }>).push({ Name: 'Configuration', Dirty: true, Value: JSON.stringify(spaceConfiguration) });
            Object.defineProperty(space, 'Configuration', { value: JSON.stringify(spaceConfiguration), writable: true });
            return SpaceEntityServer.prototype.ValidateAsync.call(space);
        }
        const configurationMessage = (res: Awaited<ReturnType<typeof saveWithConfiguration>>) => res.Errors.find((e) => e.Source === 'Configuration')?.Message ?? '';

        it("refuses a Labels.Tabs when the type doesn't list Labels or Labels.Tabs, and names the rule", async () => {
            const res = await saveWithConfiguration({ SpaceOverridable: ['Chats.WhoCanStart'] }, { Labels: { Tabs: { library: 'Papers' } } });
            assert.equal(res.Success, false);
            assert.match(configurationMessage(res), /^Invalid space configuration: .*Labels\.Tabs cannot be overridden by space/);
        });

        it('refuses a Labels key nothing reads, even when the type lists Labels', async () => {
            const res = await saveWithConfiguration({ SpaceOverridable: ['Labels'] }, { Labels: { Colors: {} } });
            assert.equal(res.Success, false);
            assert.match(configurationMessage(res), /Unknown Labels key: Colors/);
        });

        it('accepts Labels.Tabs when the type lists it', async () => {
            const res = await saveWithConfiguration({ SpaceOverridable: ['Labels.Tabs'] }, { Labels: { Tabs: { library: 'Papers' } } });
            assert.equal(configurationMessage(res), '');
        });
    });

    describe('a retype checks the sub-spaces the space holds', () => {
        const CHILD_TYPE_ID = '66666666-6666-4666-8666-666666666666';

        async function retypeWith(configuration: string, children: Array<{ SpaceTypeID: string; ClosedAt: Date | null }>) {
            reset({});
            typeRows.set(NEW_TYPE_ID, { ...typeRow(NEW_TYPE_ID, null), Code: 'room', Configuration: configuration } as mjBizAppsCollaborationSpaceTypeEntity);
            typeRows.set(CHILD_TYPE_ID, { ...typeRow(CHILD_TYPE_ID, null), Code: 'project' } as mjBizAppsCollaborationSpaceTypeEntity);
            const space = savedSpaceChangingType();
            Object.defineProperty(space, 'Name', { value: 'Cohort 5', writable: true });
            Object.defineProperty(space, 'RunViewProviderToUse', { value: { RunView: async () => ({ Success: true, Results: children }) }, writable: true });
            const registry = ServerDriverRegistry.Instance;
            const held = registry.ResolveType.bind(registry);
            registry.ResolveType = async (id: string | null | undefined) => {
                const row = typeRows.get(String(id).toLowerCase());
                if (!row) throw new Error(`Space type ${id} was not found.`);
                return row;
            };
            try {
                return await SpaceEntityServer.prototype.ValidateAsync.call(space);
            } finally {
                registry.ResolveType = held;
            }
        }
        const messageOf = (res: Awaited<ReturnType<typeof retypeWith>>) => res.Errors.find((e) => e.Source === 'SpaceTypeID')?.Message ?? '';

        it('refuses a type whose allowed list leaves out a held sub-space, naming the space', async () => {
            const res = await retypeWith(JSON.stringify({ Children: { AllowedTypeCodes: ['task'] } }), [{ SpaceTypeID: CHILD_TYPE_ID, ClosedAt: null }]);
            assert.equal(res.Success, false);
            assert.match(messageOf(res), /^Cohort 5 already holds a sub-space its new type does not allow/);
        });

        it('refuses a type that allows fewer open sub-spaces than the space holds, and counts only the open ones', async () => {
            const two = [{ SpaceTypeID: CHILD_TYPE_ID, ClosedAt: null }, { SpaceTypeID: CHILD_TYPE_ID, ClosedAt: null }, { SpaceTypeID: CHILD_TYPE_ID, ClosedAt: new Date() }];
            const refused = await retypeWith(JSON.stringify({ Children: { MaxOpen: 1 } }), two);
            assert.equal(refused.Success, false);
            assert.match(messageOf(refused), /already holds 2 open sub-spaces, more than its new type allows \(1\)/);
            const fits = await retypeWith(JSON.stringify({ Children: { MaxOpen: 1 } }), [two[0], two[2]]);
            assert.equal(fits.Errors.find((e) => e.Source === 'SpaceTypeID'), undefined);
        });

        it('refuses, and names the space, when a held sub-space has a type that cannot be read', async () => {
            const res = await retypeWith(JSON.stringify({ Children: { AllowedTypeCodes: ['project'] } }), [{ SpaceTypeID: '77777777-7777-4777-8777-777777777777', ClosedAt: null }]);
            assert.equal(res.Success, false);
            assert.match(messageOf(res), /^Cohort 5 holds a sub-space whose type could not be read/);
        });
    });

    it('refuses an owner who lacks the Configure Spaces authorization', async () => {
        const oldDriver = reset({ configure: false });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(savedSpaceChangingType());
        assert.equal(res.Success, false);
        assert.match(res.Errors.find((e) => e.Source === 'SpaceTypeID')?.Message ?? '', /needs the 'Configure Spaces' authorization/);
        assert.equal(oldDriver.judged.length, 0, 'no driver judges a change the caller may not make');
    });

    it('refuses a change between types that do not share a subtype table', async () => {
        const oldDriver = reset({ oldExtension: 'MJ_Example: Boards', newExtension: 'MJ_Example: Rooms' });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(savedSpaceChangingType());
        assert.equal(res.Success, false);
        assert.match(res.Errors.find((e) => e.Source === 'SpaceTypeID')?.Message ?? '', /do not share a subtype table/);
        assert.equal(oldDriver.judged.length, 0);
    });

    it("has the previous type's driver judge the change, and stops when it refuses", async () => {
        const oldDriver = reset({ oldAnswer: { ok: false, field: 'SpaceTypeID', message: 'A board cannot become a room.' } });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(savedSpaceChangingType());
        assert.equal(res.Success, false);
        assert.equal(res.Errors.find((e) => e.Source === 'SpaceTypeID')?.Message, 'A board cannot become a room.');
        assert.equal(oldDriver.judged.length, 1);
        assert.equal(oldDriver.judged[0].spaceType.ID, OLD_TYPE_ID);
        assert.equal(oldDriver.judged[0].kind, 'Update');
        assert.deepEqual(oldDriver.judged[0].oldValues, { SpaceTypeID: OLD_TYPE_ID });
    });

    it("passes when both types' drivers accept, and both see the change (the new one with oldValues)", async () => {
        const newDriver = reset({});
        void newDriver;
        const previous = drivers.get(OLD_TYPE_ID) as SpyDriver;
        const next = new SpyDriver({ ok: true });
        drivers.set(NEW_TYPE_ID, next);
        const space = savedSpaceChangingType();
        // A provider that can answer the write graph for an owner of this space
        const OWNER_ROLE = '69090145-C214-4C16-83C5-9D0F1F3B6DE4';
        const answers = (entityName: string, filter = ''): unknown[] => {
            if (entityName.endsWith('Space Members')) {
                return filter.includes('<>') || filter.includes("Status = 'Active'")
                    ? []
                    : [{ SpaceID: SPACE_ID, UserID: OWNER_ID, Status: 'Active', Band: 'Team', SpaceRoleTypeID: OWNER_ROLE }];
            }
            if (entityName.endsWith('Space Role Types')) {
                return [{ ID: OWNER_ROLE, Level: 40, MaxGrantableLevel: 40, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }];
            }
            if (entityName.endsWith('Space Types')) return [{ ID: NEW_TYPE_ID, InviteApproval: 'Approve', MemberCap: null }];
            if (entityName.endsWith('Spaces')) return [{ ID: SPACE_ID, ParentID: null, InheritsMembership: true, OwnerID: OWNER_ID, AgentRetrieval: 'Included', SpaceTypeID: NEW_TYPE_ID }];
            return [];
        };
        const provider = {
            async RunView(params: { EntityName: string; ExtraFilter?: string }) { return { Success: true, Results: answers(params.EntityName, params.ExtraFilter ?? '') }; },
            async RunViews(params: { EntityName: string; ExtraFilter?: string }[]) { return params.map((q) => ({ Success: true, Results: answers(q.EntityName, q.ExtraFilter ?? '') })); },
            GetEntityObject: async () => ({}),
            EntityByID: () => ({}),
            EntityByName: () => ({}),
            Entities: [],
            CurrentUser: owner,
        };
        Object.defineProperties(space, {
            ProviderToUse: { value: provider, writable: true },
            RunViewProviderToUse: { value: provider, writable: true },
            ParentID: { value: null, writable: true },
            OrganizationID: { value: null, writable: true },
            OwnerID: { value: OWNER_ID, writable: true },
            ClosedAt: { value: null, writable: true },
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Errors.length, 0, res.Errors.map((e) => `${e.Source}: ${e.Message}`).join('; '));
        assert.equal(previous.judged.length, 1, "the previous type's driver judged it");
        assert.equal(next.judged.length, 1, "the new type's driver judged it");
        assert.deepEqual(next.judged[0].oldValues, { SpaceTypeID: OLD_TYPE_ID });
        assert.equal(next.judged[0].kind, 'Update');
    });

    it('refuses a saved space whose new type is missing or not a UUID, instead of skipping the type checks', async () => {
        reset({});
        const space = savedSpaceChangingType();
        Object.defineProperties(space, {
            SpaceTypeID: { value: null, writable: true },
            Fields: { value: [{ Name: 'SpaceTypeID', Dirty: true, OldValue: OLD_TYPE_ID, Value: null }, { Name: 'OwnerID', Dirty: false }], writable: true },
        });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, false);
        assert.match(res.Errors.find((e) => e.Source === 'SpaceTypeID')?.Message ?? '', /the space type id is not valid/);
    });

    it('does not treat a save that leaves the type alone as a type change', async () => {
        const oldDriver = reset({ configure: false });
        const space = savedSpaceChangingType();
        Object.defineProperty(space, 'Fields', { value: [{ Name: 'SpaceTypeID', Dirty: false, OldValue: NEW_TYPE_ID, Value: NEW_TYPE_ID }, { Name: 'Name', Dirty: true }], writable: true });
        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Errors.find((e) => e.Source === 'SpaceTypeID' && /needs the 'Configure Spaces'/.test(e.Message)), undefined);
        assert.equal(oldDriver.judged.length, 0);
    });
});

// A staff close and a staff re-stamp, saved through the entity's own validation and its real write rules
{
    const STAFF = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE9';
    const STAFF_SPACE = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2';
    const OWNER_ROLE = '69090145-C214-4C16-83C5-9D0F1F3B6DE4';
    const STAFF_TYPE = 'C76A0ACA-CBF8-43AD-A996-9296CDA681BE';

    // What the write rules read, through the space's own provider: the space, the staff user's owner seat, the role, the type
    function graph(rows: Record<string, unknown[]>) {
        const read = (entityName: string) => ({ Success: true, Results: rows[entityName.split(': ')[1]] ?? [] });
        return {
            async RunView(p: { EntityName: string }) { return read(p.EntityName); },
            async RunViews(ps: { EntityName: string }[]) { return ps.map((p) => read(p.EntityName)); },
            GetEntityObject() { return undefined; }, // with EntityByID, what asMetadata() needs to read the system user
            EntityByID() { return { Name: 'x' }; },
        };
    }
    const seatedRows = {
        'Space Members': [{ SpaceID: STAFF_SPACE, UserID: STAFF, Status: 'Active', Band: 'Team', SpaceRoleTypeID: OWNER_ROLE }],
        'Space Role Types': [{ ID: OWNER_ROLE, Level: 40, MaxGrantableLevel: 40, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }],
        'Space Types': [{ ID: STAFF_TYPE, InviteApproval: 'Approve', MemberCap: null }],
        Spaces: [{ ID: STAFF_SPACE, ParentID: null, InheritsMembership: true, OwnerID: STAFF, SpaceTypeID: STAFF_TYPE }],
    };

    class KindSpy extends BaseSpaceTypeServerDriver {
        public judged: string[] = [];
        public heard: string[] = [];
        public judgedOld: Array<Record<string, unknown> | undefined> = [];
        public heardOld: Array<Record<string, unknown> | undefined> = [];
        public override ValidateSpaceChange(ctx: SpaceChangeContext) { this.judged.push(ctx.kind); this.judgedOld.push(ctx.oldValues); return { ok: true as const }; }
        public override OnSpaceChanged(ctx: SpaceChangeContext) { this.heard.push(ctx.kind); this.heardOld.push(ctx.oldValues); }
    }

    describe('a staff close and a staff re-stamp, through the real validation', () => {
        const spy = new KindSpy();
        const engine = CollaborationEngine.Instance;
        const registry = ServerDriverRegistry.Instance;
        const held = {
            system: WellKnownUserSource.Instance.GetSystemUser, type: engine.SpaceTypeById, lifecycle: engine.UserHoldsLifecycleAuthorization,
            changeStatus: engine.UserCanChangeSpaceStatus, effective: engine.EffectiveStatusForSpace, byId: engine.StatusById, byCode: engine.StatusByCode,
            defaultFor: engine.DefaultStatusForType, terminalFor: engine.FirstTerminalStatusForType, driver: registry.GetDriverForType, space: registry.ResolveSpaceAndType,
            resolveType: registry.ResolveType, save: BaseEntity.prototype.Save,
        };
        before(() => {
            WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: '00000000-0000-0000-0000-000000000000', Name: 'System' }) as UserInfo;
            engine.SpaceTypeById = (() => ({ ID: STAFF_TYPE, Configuration: null, SpaceExtensionEntity: null })) as unknown as typeof engine.SpaceTypeById;
            engine.UserHoldsLifecycleAuthorization = () => true;
            engine.UserCanChangeSpaceStatus = async () => true;
            // A type with no statuses yet: the close and the re-stamp go the old way, by ClosedAt alone
            engine.EffectiveStatusForSpace = () => undefined;
            engine.StatusById = () => undefined;
            engine.StatusByCode = () => undefined;
            engine.DefaultStatusForType = () => undefined;
            engine.FirstTerminalStatusForType = () => undefined;
            registry.GetDriverForType = () => spy;
            registry.ResolveSpaceAndType = (async () => ({ driver: spy, space: {}, spaceType: {} })) as unknown as typeof registry.ResolveSpaceAndType;
            registry.ResolveType = (async () => ({ Code: 'test-type' })) as unknown as typeof registry.ResolveType;
            // MJ's Save runs the entity's validation, the REAL one here, and a successful save leaves nothing dirty
            BaseEntity.prototype.Save = async function (this: BaseEntity): Promise<boolean> {
                if (!(await this.ValidateAsync()).Success) return false;
                for (const f of this.Fields) { (f as unknown as { OldValue: unknown }).OldValue = f.Value; (f as unknown as { Dirty: boolean }).Dirty = false; }
                return true;
            };
        });
        after(() => {
            WellKnownUserSource.Instance.GetSystemUser = held.system;
            Object.assign(engine, {
                SpaceTypeById: held.type, UserHoldsLifecycleAuthorization: held.lifecycle, UserCanChangeSpaceStatus: held.changeStatus, EffectiveStatusForSpace: held.effective,
                StatusById: held.byId, StatusByCode: held.byCode, DefaultStatusForType: held.defaultFor, FirstTerminalStatusForType: held.terminalFor,
            });
            Object.assign(registry, { GetDriverForType: held.driver, ResolveSpaceAndType: held.space, ResolveType: held.resolveType });
            BaseEntity.prototype.Save = held.save;
        });

        function staffSpace(rows: Record<string, unknown[]>, closedAt: string, oldClosedAt: string | null) {
            const values: Record<string, unknown> = { ID: STAFF_SPACE, OwnerID: STAFF, SpaceTypeID: STAFF_TYPE, ParentID: null, OrganizationID: null, ClosedAt: closedAt, StatusID: null };
            const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
            Object.defineProperties(space, {
                ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { value: v, writable: true }])),
                Fields: { value: Object.entries(values).map(([Name, Value]) => ({ Name, Value, OldValue: Name === 'ClosedAt' ? oldClosedAt : Value, Dirty: Name === 'ClosedAt' })), writable: true },
                ContextCurrentUser: { value: { ID: STAFF, Name: 'Staff', UserRoles: [{ Role: 'UI' }] }, writable: true },
                IsSaved: { value: true, writable: true },
                ProviderToUse: { value: graph(rows), writable: true },
                RunViewProviderToUse: { value: graph(rows), writable: true },
            });
            return space;
        }
        const reset = () => { spy.judged.length = 0; spy.heard.length = 0; spy.judgedOld.length = 0; spy.heardOld.length = 0; };

        it('passes, takes the server time, and is judged and heard as one Close', async () => {
            reset();
            const space = staffSpace(seatedRows, new Date(Date.now() + 60_000).toISOString(), null);
            assert.equal(await space.Save(), true);
            assert.ok(new Date(space.ClosedAt as unknown as string).getTime() <= Date.now(), 'the server time, not the sent one');
            assert.deepEqual(spy.judged, ['Close']);
            assert.deepEqual(spy.heard, ['Close']);
        });

        it('is refused when the staff user holds no owner seat: the test does go through the write rules', async () => {
            reset();
            const space = staffSpace({ ...seatedRows, 'Space Members': [] }, new Date(Date.now() + 60_000).toISOString(), null);
            assert.equal(await space.Save(), false);
            assert.deepEqual(spy.heard, []);
        });

        it('judges and hears a staff re-stamp of a closed space as the same kind, with the same old values', async () => {
            reset();
            const later = new Date(Date.now() - 60_000).toISOString();
            const earlier = new Date(Date.now() - 86_400_000 * 30).toISOString();
            const space = staffSpace(seatedRows, earlier, later);
            assert.equal(await space.Save(), true);
            assert.deepEqual(spy.judged, ['Update']);
            assert.deepEqual(spy.heard, ['Update']);
            assert.deepEqual(spy.heardOld, spy.judgedOld);
            assert.deepEqual(Object.keys(spy.heardOld[0] ?? {}), ['ClosedAt']);
        });
    });
}

describe('spaceOrganizationChange', () => {
    const ORG_A = 'aaaaaaaa-0000-4000-8000-00000000000a';
    const ORG_B = 'bbbbbbbb-0000-4000-8000-00000000000b';
    const node = (id: string, organizationId: string | null): SpaceNode => ({ id, parentId: null, inheritsMembership: true, ownerId: 'o', agentRetrieval: 'Included', organizationId });

    it('reads every write kind off the saved space and the destination parent the write already loaded', async () => {
        const { spaceOrganizationChange } = await import('../dist/SpaceEntityServer.js');
        // A root is created in whatever organization it names.
        assert.deepEqual(spaceOrganizationChange('create-root', false, ORG_A, undefined, undefined), { next: ORG_A, previous: null, parent: null });
        // A sub-space is judged against its parent's organization.
        assert.deepEqual(spaceOrganizationChange('create-child', false, ORG_B, undefined, [node('p', ORG_A)]), { next: ORG_B, previous: null, parent: ORG_A });
        // An edit compares what the save writes with what the row holds.
        assert.deepEqual(spaceOrganizationChange('edit', false, ORG_B, [node('s', ORG_A)], undefined), { next: ORG_B, previous: ORG_A, parent: null });
        assert.deepEqual(spaceOrganizationChange('move', false, ORG_A, [node('s', ORG_A)], [node('p', ORG_B)]), { next: ORG_A, previous: ORG_A, parent: ORG_B });
        assert.deepEqual(spaceOrganizationChange('move', true, ORG_A, [node('s', ORG_A)], undefined), { next: ORG_A, previous: ORG_A, parent: null });
        assert.deepEqual(spaceOrganizationChange('move', false, null, [{ ...node('s', null), organizationId: undefined }], [node('p', null)]), { next: null, previous: null, parent: null });
    });

    it('is undefined when a chain the write needs did not load', async () => {
        const { spaceOrganizationChange } = await import('../dist/SpaceEntityServer.js');
        assert.equal(spaceOrganizationChange('create-child', false, ORG_A, undefined, []), undefined);
        assert.equal(spaceOrganizationChange('edit', false, ORG_A, [], undefined), undefined);
        assert.equal(spaceOrganizationChange('move', false, ORG_A, [], [node('p', ORG_A)]), undefined);
        assert.equal(spaceOrganizationChange('move', false, ORG_A, [node('s', ORG_A)], []), undefined);
    });
});

describe('SpaceEntityServer B-P0-1 scoped operations and B-P0-5 SpaceType defaults', () => {
    const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';
    const STAFF_ID = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE9';
    const SPACE_ID = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEE2';
    const TYPE_ID = 'C76A0ACA-CBF8-43AD-A996-9296CDA681BE';
    const OWNER_ROLE_ID = '69090145-C214-4C16-83C5-9D0F1F3B6DE4';

    const engine = CollaborationEngine.Instance;
    const registry = ServerDriverRegistry.Instance;
    const held = {
        system: WellKnownUserSource.Instance.GetSystemUser,
        type: engine.SpaceTypeById,
        lifecycle: engine.UserHoldsLifecycleAuthorization,
        canConfig: engine.UserCanConfigureSpaces,
        driver: registry.GetDriverForType,
        space: registry.ResolveSpaceAndType,
    };

    let mockSpaceType: Partial<mjBizAppsCollaborationSpaceTypeEntity> = {
        ID: TYPE_ID,
        Name: 'Standard',
        Code: 'standard',
        Configuration: JSON.stringify({ SpaceOverridable: ['Labels.Tabs'] }),
        DefaultAllowParentAssignees: true,
        DefaultAgentRetrieval: 'Included',
        DefaultAssistantIndexingPolicy: 'Self Only' as
            | AssistantIndexingPolicy
            | mjBizAppsCollaborationSpaceTypeEntity['DefaultAssistantIndexingPolicy'] as mjBizAppsCollaborationSpaceTypeEntity['DefaultAssistantIndexingPolicy'],
        DefaultContactPrivacyLevel: 'Team Only' as
            | SpaceContactPrivacyLevel
            | mjBizAppsCollaborationSpaceTypeEntity['DefaultContactPrivacyLevel'] as mjBizAppsCollaborationSpaceTypeEntity['DefaultContactPrivacyLevel'],
    };

    before(() => {
        WellKnownUserSource.Instance.GetSystemUser = async () => ({ ID: SYSTEM_USER_ID, Name: 'System' } as UserInfo);
        engine.SpaceTypeById = ((id: string | null | undefined) =>
            id && id.toLowerCase() === TYPE_ID.toLowerCase()
                ? (mockSpaceType as mjBizAppsCollaborationSpaceTypeEntity)
                : undefined) as typeof engine.SpaceTypeById;
        engine.UserHoldsLifecycleAuthorization = () => true;
        engine.UserCanConfigureSpaces = async () => false;
        const baseDriver = new BaseSpaceTypeServerDriver();
        registry.GetDriverForType = () => baseDriver;
        registry.ResolveSpaceAndType = (async () => ({
            driver: baseDriver,
            space: {},
            spaceType: mockSpaceType,
        })) as unknown as typeof registry.ResolveSpaceAndType;
    });

    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = held.system;
        engine.SpaceTypeById = held.type;
        engine.UserHoldsLifecycleAuthorization = held.lifecycle;
        engine.UserCanConfigureSpaces = held.canConfig;
        registry.GetDriverForType = held.driver;
        registry.ResolveSpaceAndType = held.space;
    });

    function makeGraphProvider() {
        const rows: Record<string, unknown[]> = {
            'Space Members': [{ SpaceID: SPACE_ID, UserID: STAFF_ID, Status: 'Active', Band: 'Team', SpaceRoleTypeID: OWNER_ROLE_ID }],
            'Space Role Types': [{ ID: OWNER_ROLE_ID, Level: 40, MaxGrantableLevel: 40, CanInvite: true, CanPromoteBand: true, CanSeeTeamBand: true, IsOwnerRole: true, CanContribute: true }],
            'Space Types': [mockSpaceType],
            Spaces: [{ ID: SPACE_ID, ParentID: null, InheritsMembership: true, OwnerID: STAFF_ID, SpaceTypeID: TYPE_ID }],
        };
        const read = (entityName: string) => ({ Success: true, Results: rows[entityName.split(': ')[1]] ?? [] });
        return {
            async RunView(p: { EntityName: string }) { return read(p.EntityName); },
            async RunViews(ps: { EntityName: string }[]) { return ps.map((p) => read(p.EntityName)); },
            GetEntityObject() { return undefined; },
            EntityByID() { return { Name: 'x' }; },
        };
    }

    it('propagates SpaceType DefaultAssistantIndexingPolicy and DefaultContactPrivacyLevel on new Space creation', async () => {
        const gp = makeGraphProvider();
        const staff = { ID: STAFF_ID, Name: 'Staff', UserRoles: [{ Role: 'UI' }] } as unknown as UserInfo;
        const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
        Object.defineProperties(space, {
            ContextCurrentUser: { value: staff, writable: true },
            IsSaved: { value: false, writable: true },
            ID: { value: '33333333-3333-4333-8333-333333333399', writable: true },
            OwnerID: { value: STAFF_ID, writable: true },
            ParentID: { value: null, writable: true },
            OrganizationID: { value: null, writable: true },
            SpaceTypeID: { value: TYPE_ID, writable: true },
            AllowParentAssignees: { value: true, writable: true },
            AgentRetrieval: { value: 'Included', writable: true },
            AssistantIndexingPolicy: { value: 'Included', writable: true },
            ContactPrivacyLevel: { value: 'Standard', writable: true },
            _newRecordAssistantIndexingPolicy: { value: 'Included', writable: true },
            _newRecordContactPrivacyLevel: { value: 'Standard', writable: true },
            Fields: {
                value: [
                    { Name: 'OwnerID', Dirty: false, Value: STAFF_ID },
                    { Name: 'AssistantIndexingPolicy', Dirty: false, Value: 'Included' },
                    { Name: 'ContactPrivacyLevel', Dirty: false, Value: 'Standard' },
                ],
                writable: true,
            },
            ProviderToUse: { value: gp, writable: true },
            RunViewProviderToUse: { value: gp, writable: true },
        });

        const res = await SpaceEntityServer.prototype.ValidateAsync.call(space);
        assert.equal(res.Success, true, res.Errors.map((e) => e.Message).join('; '));
        assert.equal(space.AssistantIndexingPolicy, 'Self Only');
        assert.equal(space.ContactPrivacyLevel, 'Team Only');
    });

    it('permits UpdateCalendarConnection and SaveSpacePriorityOrKpi inside ServerOperationScopeManager while enforcing ValidateCollaborationSettings', async () => {
        const gp = makeGraphProvider();
        const systemUser = { ID: SYSTEM_USER_ID, Name: 'System', UserRoles: [] } as unknown as UserInfo;

        const makeSavedUpdateSpace = (
            fields: Array<{ Name: string; Dirty: boolean; Value: unknown; OldValue: unknown }>,
        ) => {
            const space = Object.create(SpaceEntityServer.prototype) as SpaceEntityServer;
            const byName = Object.fromEntries(fields.map((f) => [f.Name, f.Value]));
            Object.defineProperties(space, {
                ContextCurrentUser: { value: systemUser, writable: true },
                IsSaved: { value: true, writable: true },
                ID: { value: SPACE_ID, writable: true },
                OwnerID: { value: STAFF_ID, writable: true },
                ParentID: { value: null, writable: true },
                OrganizationID: { value: null, writable: true },
                SpaceTypeID: { value: TYPE_ID, writable: true },
                Configuration: { value: byName['Configuration'] ?? null, writable: true },
                Fields: {
                    value: [
                        { Name: 'OwnerID', Dirty: false, Value: STAFF_ID, OldValue: STAFF_ID },
                        { Name: 'SpaceTypeID', Dirty: false, Value: TYPE_ID, OldValue: TYPE_ID },
                        { Name: 'ParentID', Dirty: false, Value: null, OldValue: null },
                        ...fields,
                    ],
                    writable: true,
                },
                ProviderToUse: { value: gp, writable: true },
                RunViewProviderToUse: { value: gp, writable: true },
            });
            return space;
        };

        // 1. Calendar sync update under System succeeds inside Collaboration.UpdateCalendarConnection scope
        const calSpace = makeSavedUpdateSpace([
            { Name: 'CalendarSyncProvider', Dirty: true, Value: 'Teams', OldValue: 'None' },
            { Name: 'CalendarSyncBindingID', Dirty: true, Value: 'binding-1', OldValue: null },
        ]);
        const calRes = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.UpdateCalendarConnection',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Spaces'],
                userId: STAFF_ID,
            },
            () => SpaceEntityServer.prototype.ValidateAsync.call(calSpace),
        );
        assert.equal(calRes.Success, true, calRes.Errors.map((e) => e.Message).join('; '));

        // 2. Shared prioritiesOkrs update under System succeeds inside Collaboration.SaveSpacePriorityOrKpi scope
        const okConfig = JSON.stringify({
            Labels: { Tabs: { Tasks: 'Action Items' } },
            prioritiesOkrs: {
                metrics: [],
                priorities: [
                    { id: 'okr-1', title: 'Ship launch', group: 'Q1', band: 'Shared', rollupMode: 'metric', current: 80, target: 100, unit: '%', linkedTaskIds: [] },
                ],
            },
        });
        const oldConfig = JSON.stringify({ Labels: { Tabs: { Tasks: 'Action Items' } } });
        const okPrioSpace = makeSavedUpdateSpace([
            { Name: 'PriorityLevel', Dirty: true, Value: 'High', OldValue: 'Normal' },
            { Name: 'ObjectiveSummary', Dirty: true, Value: 'Ship launch', OldValue: null },
            { Name: 'KpiTargetSummary', Dirty: true, Value: null, OldValue: null },
            { Name: 'Configuration', Dirty: true, Value: okConfig, OldValue: oldConfig },
        ]);
        const prioRes = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.SaveSpacePriorityOrKpi',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Spaces'],
                userId: STAFF_ID,
            },
            () => SpaceEntityServer.prototype.ValidateAsync.call(okPrioSpace),
        );
        assert.equal(prioRes.Success, true, prioRes.Errors.map((e) => e.Message).join('; '));

        // 3. Even inside SaveSpacePriorityOrKpi scope, ValidateCollaborationSettings still rejects Team-band entries inside Configuration.prioritiesOkrs
        const badConfig = JSON.stringify({
            Labels: { Tabs: { Tasks: 'Action Items' } },
            prioritiesOkrs: {
                metrics: [],
                priorities: [
                    { id: 'okr-team', title: 'Secret', group: 'Ops', band: 'Team', rollupMode: 'metric', current: 1, target: 2, unit: 'x', linkedTaskIds: [] },
                ],
            },
        });
        const badPrioSpace = makeSavedUpdateSpace([
            { Name: 'Configuration', Dirty: true, Value: badConfig, OldValue: oldConfig },
        ]);
        const badPrioRes = await ServerOperationScopeManager.Instance.RunWithAuthority(
            {
                operationKey: 'Collaboration.SaveSpacePriorityOrKpi',
                source: 'ServerEngine',
                allowedEntities: ['MJ_BizApps_Collaboration: Spaces'],
                userId: STAFF_ID,
            },
            () => SpaceEntityServer.prototype.ValidateAsync.call(badPrioSpace),
        );
        assert.equal(badPrioRes.Success, false);
        assert.match(badPrioRes.Errors.map((e) => e.Message).join('; '), /cannot be Team/);
    });
});
