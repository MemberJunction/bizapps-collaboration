import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { WellKnownUserSource, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { EnsureSpaceForRecord } from '../dist/ensure-space-for-record.js';
import { CollaborationEngine } from '../dist/CollaborationEngine.js';

const SYSTEM = { ID: '00000000-0000-0000-0000-000000000000', Name: 'System' } as UserInfo;
const ADA = { ID: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee9', Name: 'Ada' } as UserInfo;
const ENTITY_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee0';
const TYPE_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1';
const NEW_SPACE_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2';
const OWNER_ROLE = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee3';
const EXISTING_SPACE_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee4';
const RECORD_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee5';

interface World {
    /** Whether the provider has transactions (the SQL providers do). */
    transactional?: boolean;
    existingAnchor?: boolean;
    seatSaves?: boolean;
    anchorSaves?: boolean;
    /** Another call for the same record anchors its space between this call's first look and its own anchor's save. */
    racedBy?: boolean;
}

/** What was written to the fake row, by field. */
type Row = Record<string, unknown>;

/** A provider that reads the entity, the type and the anchors, hands out a space, a seat and an anchor, and logs each write. */
function worldOf(setup: World) {
    const log: string[] = [];
    let anchorReads = 0;
    const written: { space: Row; seat: Row; anchor: Row } = { space: {}, seat: {}, anchor: {} };

    function row(kind: 'space' | 'seat' | 'anchor', saves: boolean, id: string, refusal: string) {
        const fields = written[kind];
        let saved = false;
        const target: Row = {
            NewRecord: () => undefined,
            Load: async (loadId: string) => { log.push(`${kind} load ${loadId}`); fields.ID = loadId; saved = true; return true; },
            Save: async () => {
                log.push(`${kind} save`);
                if (!saves) return false;
                fields.ID = id;
                saved = true;
                return true;
            },
            Delete: async () => { log.push(`${kind} delete`); return true; },
            LatestResult: { CompleteMessage: refusal },
        };
        return new Proxy(target, {
            get: (obj, prop: string) => (prop in obj ? obj[prop] : prop === 'IsSaved' ? saved : fields[prop]),
            set: (_obj, prop: string, value: unknown) => { fields[prop] = value; return true; },
        });
    }

    const provider: Row = {
        EntityByID: (id: string) => (id === ENTITY_ID ? { ID: ENTITY_ID, Name: 'Credential Applications', PrimaryKeys: [{ Name: 'ID' }] } : undefined),
        GetEntityObject: async (name: string) => {
            if (name.endsWith('Spaces')) return row('space', true, NEW_SPACE_ID, 'space refused');
            if (name.endsWith('Space Members')) return row('seat', setup.seatSaves ?? true, 'seat-1', 'Invite refused: the signer is not an active member of this space.');
            if (name.endsWith('Space Anchors')) return row('anchor', setup.anchorSaves ?? true, 'anchor-1', 'A second primary anchor is refused.');
            throw new Error(`no fake for ${name}`);
        },
        RunView: async (params: { EntityName: string }) => {
            if (params.EntityName === 'MJ: Entities') return { Success: true, Results: [{ ID: ENTITY_ID }] };
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Types') {
                return { Success: true, Results: [{ ID: TYPE_ID, Name: 'Application', Code: 'credential-application', ServerDriverClass: null }] };
            }
            if (params.EntityName === 'MJ_BizApps_Collaboration: Space Anchors') {
                anchorReads += 1;
                const anchored = setup.existingAnchor || (setup.racedBy && anchorReads > 1);
                return { Success: true, Results: anchored ? [{ SpaceID: EXISTING_SPACE_ID }] : [] };
            }
            return { Success: true, Results: [] };
        },
    };
    if (setup.transactional ?? true) {
        provider.BeginTransaction = async () => { log.push('begin'); };
        provider.CommitTransaction = async () => { log.push('commit'); };
        provider.RollbackTransaction = async () => { log.push('rollback'); };
    }
    return { provider: provider as unknown as IMetadataProvider, log, written };
}

function ensure(provider: IMetadataProvider, organizationId?: string) {
    return EnsureSpaceForRecord({
        typeCode: 'credential-application',
        entityName: 'Credential Applications',
        recordId: RECORD_ID,
        spaceName: 'Ada — Program',
        organizationId,
        contextUser: ADA,
        provider,
    });
}

describe('EnsureSpaceForRecord seats the owner it names', () => {
    const engine = CollaborationEngine.Instance;
    let heldSystem: typeof WellKnownUserSource.Instance.GetSystemUser;
    let held: { ensureLoaded: typeof engine.EnsureLoaded; role: typeof engine.SpaceRoleTypeByCode };
    let ownerRole: { ID: string } | undefined;

    before(() => {
        heldSystem = WellKnownUserSource.Instance.GetSystemUser.bind(WellKnownUserSource.Instance);
        WellKnownUserSource.Instance.GetSystemUser = async () => SYSTEM;
        held = { ensureLoaded: engine.EnsureLoaded.bind(engine), role: engine.SpaceRoleTypeByCode.bind(engine) };
        engine.EnsureLoaded = async () => undefined;
        engine.SpaceRoleTypeByCode = ((code: string) => (code === 'owner' ? ownerRole : undefined)) as unknown as typeof engine.SpaceRoleTypeByCode;
    });
    after(() => {
        WellKnownUserSource.Instance.GetSystemUser = heldSystem;
        engine.EnsureLoaded = held.ensureLoaded;
        engine.SpaceRoleTypeByCode = held.role;
    });
    beforeEach(() => {
        ownerRole = { ID: OWNER_ROLE };
    });

    it('writes the space, an Active owner seat for the caller and the primary anchor, in that order, in one transaction', async () => {
        const { provider, log, written } = worldOf({});
        const space = await ensure(provider);

        assert.equal(space.ID, NEW_SPACE_ID);
        assert.deepEqual(log, ['begin', 'space save', 'seat save', 'anchor save', 'commit']);
        assert.equal(written.space.OwnerID, ADA.ID);
        assert.equal(written.seat.SpaceID, NEW_SPACE_ID);
        assert.equal(written.seat.UserID, ADA.ID, 'the seat is the caller\'s, the same user the space names as its owner');
        assert.equal(written.seat.SpaceRoleTypeID, OWNER_ROLE);
        assert.equal(written.seat.Status, 'Active');
        assert.equal(written.seat.Band, 'Team');
        assert.equal(written.anchor.SpaceID, NEW_SPACE_ID);
        assert.equal(written.anchor.IsPrimary, true);
        assert.equal(written.anchor.RecordID, `ID|${RECORD_ID}`);
    });

    it('rolls the space back and writes no anchor when the owner seat is refused', async () => {
        const { provider, log } = worldOf({ seatSaves: false });
        await assert.rejects(ensure(provider), /owner could not be seated: Invite refused/);
        assert.deepEqual(log, ['begin', 'space save', 'seat save', 'rollback']);
    });

    it('rolls the space and its seat back when the anchor is refused', async () => {
        const { provider, log } = worldOf({ anchorSaves: false });
        await assert.rejects(ensure(provider), /second primary anchor/);
        assert.deepEqual(log, ['begin', 'space save', 'seat save', 'anchor save', 'rollback']);
    });

    it('takes back the seat and then the space on a provider with no transactions', async () => {
        const anchorRefused = worldOf({ transactional: false, anchorSaves: false });
        await assert.rejects(ensure(anchorRefused.provider), /second primary anchor/);
        assert.deepEqual(anchorRefused.log, ['space save', 'seat save', 'anchor save', 'seat delete', 'space delete']);

        const seatRefused = worldOf({ transactional: false, seatSaves: false });
        await assert.rejects(ensure(seatRefused.provider), /owner could not be seated/);
        assert.deepEqual(seatRefused.log, ['space save', 'seat save', 'space delete'], 'a seat that was never written is not deleted');
    });

    it('writes nothing when the owner role is not set up', async () => {
        ownerRole = undefined;
        const { provider, log } = worldOf({});
        await assert.rejects(ensure(provider), /owner role isn't set up/);
        assert.deepEqual(log, []);
    });

    it('returns the space a concurrent call anchored when its own anchor loses the race, after taking back what it wrote', async () => {
        const raced = worldOf({ racedBy: true, anchorSaves: false });
        const space = await ensure(raced.provider);
        assert.equal(space.ID, EXISTING_SPACE_ID);
        assert.deepEqual(raced.log, ['begin', 'space save', 'seat save', 'anchor save', 'rollback', `space load ${EXISTING_SPACE_ID}`]);

        const untransacted = worldOf({ racedBy: true, anchorSaves: false, transactional: false });
        assert.equal((await ensure(untransacted.provider)).ID, EXISTING_SPACE_ID);
        assert.deepEqual(untransacted.log, ['space save', 'seat save', 'anchor save', 'seat delete', 'space delete', `space load ${EXISTING_SPACE_ID}`]);
    });

    it('refuses an organization id that is not a UUID before reading or writing anything', async () => {
        const { provider, log } = worldOf({});
        await assert.rejects(ensure(provider, "x' OR 1=1 --"), /organization id is not valid/);
        assert.deepEqual(log, []);
    });

    it('stamps a valid organization on the new top-level space', async () => {
        const { provider, written } = worldOf({});
        await ensure(provider, '5a5a5a5a-1111-4111-8111-5a5a5a5a5a5a');
        assert.equal(written.space.OrganizationID, '5a5a5a5a-1111-4111-8111-5a5a5a5a5a5a');
    });

    it('finds the space already anchored to the record and writes nothing', async () => {
        const { provider, log } = worldOf({ existingAnchor: true });
        const space = await ensure(provider);
        assert.equal(space.ID, EXISTING_SPACE_ID);
        assert.deepEqual(log, [`space load ${EXISTING_SPACE_ID}`]);
    });
});
