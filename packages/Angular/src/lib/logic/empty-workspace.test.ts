import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { decideEmptyWorkspace, hasBlockingSeat, type EmptyWorkspaceInput } from './empty-workspace.ts';

const ready: EmptyWorkspaceInput = {
    signedIn: true,
    mayAdministerSpaces: true,
    canCreateSpaces: true,
    canCreateSpaceMembers: true,
    canCreateSpaceTypes: false,
    canCreateSpaceRoleTypes: false,
    loadedSpaceTypeCount: 2,
    activeSpaceTypeCount: 1,
    ownerRole: 'ready',
    seats: [],
};

function ids(input: EmptyWorkspaceInput): string[] {
    return decideEmptyWorkspace(input).checks.filter((check) => !check.ready).map((check) => check.id);
}

describe('a workspace with no visible spaces', () => {
    it('offers first-run setup, and the create action, when every server requirement is met', () => {
        const decision = decideEmptyWorkspace(ready);
        assert.equal(decision.kind, 'setup');
        assert.equal(decision.canCreate, true);
        assert.deepEqual(decision.checks.map((check) => check.id), [
            'administer-spaces',
            'create-spaces',
            'create-members',
            'space-types',
            'owner-role',
        ]);
        assert.equal(decision.checks.every((check) => check.ready), true);
    });

    it('keeps the create action off, and names Administer Spaces, when the tables are writable but that authorization is missing', () => {
        const decision = decideEmptyWorkspace({ ...ready, mayAdministerSpaces: false });
        assert.equal(decision.kind, 'setup');
        assert.equal(decision.canCreate, false);
        assert.deepEqual(ids({ ...ready, mayAdministerSpaces: false }), ['administer-spaces']);
        const administer = decision.checks.find((check) => check.id === 'administer-spaces');
        assert.match(administer?.detail ?? '', /Administer Spaces/);
    });

    it('names the Space Members create right, because the owner seat is written in the same save', () => {
        const decision = decideEmptyWorkspace({ ...ready, canCreateSpaceMembers: false });
        assert.equal(decision.kind, 'setup');
        assert.equal(decision.canCreate, false);
        assert.deepEqual(ids({ ...ready, canCreateSpaceMembers: false }), ['create-members']);
        assert.match(decision.checks.find((check) => check.id === 'create-members')?.detail ?? '', /Space Members/);
    });

    it('names a missing active space type, and says when this account may create types', () => {
        const missing = decideEmptyWorkspace({ ...ready, loadedSpaceTypeCount: 0, activeSpaceTypeCount: 0, canCreateSpaceTypes: false });
        assert.equal(missing.canCreate, false);
        assert.match(missing.checks.find((check) => check.id === 'space-types')?.detail ?? '', /not granted/);

        const mayAdd = decideEmptyWorkspace({ ...ready, loadedSpaceTypeCount: 0, activeSpaceTypeCount: 0, canCreateSpaceTypes: true });
        assert.match(mayAdd.checks.find((check) => check.id === 'space-types')?.detail ?? '', /You can create Space Types/);

        const inactive = decideEmptyWorkspace({ ...ready, loadedSpaceTypeCount: 3, activeSpaceTypeCount: 0 });
        assert.match(inactive.checks.find((check) => check.id === 'space-types')?.detail ?? '', /none are active/);
    });

    it('names a missing owner role, and a role coded owner that is not an owner role', () => {
        const missing = decideEmptyWorkspace({ ...ready, ownerRole: 'missing', canCreateSpaceRoleTypes: true });
        assert.equal(missing.canCreate, false);
        assert.match(missing.checks.find((check) => check.id === 'owner-role')?.detail ?? '', /code owner/);

        const notOwner = decideEmptyWorkspace({ ...ready, ownerRole: 'not-owner' });
        assert.match(notOwner.checks.find((check) => check.id === 'owner-role')?.detail ?? '', /not an owner role/);
    });

    it('stays a lockout when this person cannot create the core rows and does not administer spaces', () => {
        const decision = decideEmptyWorkspace({
            ...ready,
            mayAdministerSpaces: false,
            canCreateSpaces: false,
            canCreateSpaceMembers: false,
            canCreateSpaceTypes: true,
        });
        assert.deepEqual(decision, { kind: 'lockout', canCreate: false, checks: [] });
    });

    it('stays a lockout for an Invited or Removed seat even when this person could create a space', () => {
        assert.equal(hasBlockingSeat([{ spaceName: 'Audit', status: ' Invited ' }]), true);
        assert.equal(hasBlockingSeat([{ spaceName: 'Audit', status: 'Active' }]), false);
        const invited = decideEmptyWorkspace({ ...ready, seats: [{ spaceName: 'Audit committee', status: 'Invited' }] });
        const removed = decideEmptyWorkspace({ ...ready, seats: [{ spaceName: 'Discovery', status: 'Removed' }] });
        assert.equal(invited.kind, 'lockout');
        assert.equal(removed.kind, 'lockout');
        assert.equal(decideEmptyWorkspace({ ...ready, seats: [{ spaceName: 'Hidden', status: 'Active' }] }).kind, 'setup');
    });

    it('stays a lockout when nobody is signed in', () => {
        assert.equal(decideEmptyWorkspace({ ...ready, signedIn: false }).kind, 'lockout');
    });
});
