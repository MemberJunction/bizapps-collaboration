import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applySettingsChanges, buildSettingsModel, changedSettings, SettingsSession, type SettingsSpaceRow, type SettingsTypeInfo } from './settings-model.ts';

const yearType: SettingsTypeInfo = { name: 'Project', icon: 'fa-solid fa-diagram-project', color: '#123456' };

function space(overrides: Partial<SettingsSpaceRow> = {}): SettingsSpaceRow {
    return {
        ID: 'C1000001-0000-4000-8000-000000000002',
        Name: 'Discovery',
        Description: 'Where the work starts',
        SpaceTypeID: '44444444-4444-4444-8444-444444444444',
        IconClass: null,
        Color: null,
        BackgroundImageURL: null,
        InheritsMembership: true,
        AgentRetrieval: 'Included',
        ClosedAt: null,
        ...overrides,
    };
}

describe('the Settings model', () => {
    it("shows the space's status by name when the caller knows it, else Active or Closed from ClosedAt", () => {
        assert.equal(buildSettingsModel(space({ StatusName: 'Paused' }), yearType).status, 'Paused');
        assert.equal(buildSettingsModel(space(), yearType).status, 'Active');
    });

    it('takes the icon and color from the type when the space has none', () => {
        const model = buildSettingsModel(space(), yearType);
        assert.equal(model.iconClass, 'fa-solid fa-diagram-project');
        assert.equal(model.color, '#123456');
    });

    it('marks a closed space', () => {
        assert.equal(buildSettingsModel(space({ ClosedAt: new Date() }), yearType).status, 'Closed');
    });
});

describe('what a Settings save writes', () => {
    it('writes nothing for a screen the person did not change', () => {
        const loaded = space();
        const shown = buildSettingsModel(loaded, yearType);
        assert.deepEqual(changedSettings(shown, { ...shown }), {});
    });

    it('writes only the name when only the name changes', () => {
        const loaded = space();
        const shown = buildSettingsModel(loaded, yearType);
        const changes = changedSettings(shown, { ...shown, name: 'Discovery, renamed' });
        assert.deepEqual(changes, { Name: 'Discovery, renamed' });
    });

    it('clears a background the person emptied', () => {
        const loaded = space({ BackgroundImageURL: 'https://example.test/x.png' });
        const shown = buildSettingsModel(loaded, yearType);
        assert.deepEqual(changedSettings(shown, { ...shown, backgroundImageUrl: '' }), { BackgroundImageURL: null });
    });

    it('round-trips and clears ImageURL', () => {
        const loaded = space({ ImageURL: 'data:image/webp;base64,abc' });
        const shown = buildSettingsModel(loaded, yearType);
        assert.equal(shown.imageUrl, 'data:image/webp;base64,abc');
        assert.deepEqual(changedSettings(shown, { ...shown, imageUrl: null }), { ImageURL: null });
        assert.deepEqual(changedSettings(shown, { ...shown, imageUrl: 'https://example.test/logo.png' }), { ImageURL: 'https://example.test/logo.png' });
    });
});

describe('the Settings session across two saves', () => {
    it("writes only the second edit on the second save, after the form is rebuilt from what the first save wrote", () => {
        const session = new SettingsSession(buildSettingsModel(space(), yearType));

        // First edit: rename, and save
        const firstForm = { ...session.Shown, name: 'Discovery, renamed' };
        const firstCopy = { ...firstForm };
        assert.deepEqual(session.Changes(firstCopy), { Name: 'Discovery, renamed' });
        session.Saved(firstCopy);

        // The tab is left and reopened: the form is rebuilt from what the screen holds, which must be the saved name
        const reopened = { ...session.Shown };
        assert.equal(reopened.name, 'Discovery, renamed');

        // Second edit: only the color. The old name must not be written back.
        const secondForm = { ...reopened, color: '#112233' };
        assert.deepEqual(session.Changes(secondForm), { Color: '#112233' });
    });

    it('does not count an edit made while a save was running as saved', () => {
        const session = new SettingsSession(buildSettingsModel(space(), yearType));
        const copyTakenBeforeTheAwait = { ...session.Shown, name: 'First' };
        const editedDuringTheSave = { ...copyTakenBeforeTheAwait, description: 'typed while saving' };
        session.Saved(copyTakenBeforeTheAwait);
        assert.deepEqual(session.Changes(editedDuringTheSave), { Description: 'typed while saving' });
    });

    it('starts from the new space when another is selected', () => {
        const session = new SettingsSession(buildSettingsModel(space(), yearType));
        session.Saved({ ...session.Shown, name: 'Old space, saved' });
        const other = buildSettingsModel(space({ ID: 'C1000001-0000-4000-8000-000000000003', Name: 'Delivery' }), yearType);
        session.Open(other);
        assert.equal(session.Shown.name, 'Delivery');
        assert.deepEqual(session.Changes({ ...other }), {});
    });
});

describe('writing the changes onto a space', () => {
    it('sets exactly the fields that changed', () => {
        const target = { Name: 'a', Description: 'b', IconClass: 'c', Color: 'd', ImageURL: null, BackgroundImageURL: null, InheritsMembership: true, AgentRetrieval: 'Included' } as Required<Parameters<typeof applySettingsChanges>[0]>;
        applySettingsChanges(target, { Name: 'renamed', ImageURL: 'data:image/webp;base64,xyz', AgentRetrieval: 'ExcludedEntirely' });
        assert.equal(target.Name, 'renamed');
        assert.equal(target.ImageURL, 'data:image/webp;base64,xyz');
        assert.equal(target.AgentRetrieval, 'ExcludedEntirely');
        assert.equal(target.Description, 'b');
        assert.equal(target.Color, 'd');
    });

    it('can set a field to null', () => {
        const target = { Name: 'a', Description: 'b', IconClass: 'c', Color: 'd', ImageURL: 'y', BackgroundImageURL: 'x', InheritsMembership: true, AgentRetrieval: 'Included' } as Required<Parameters<typeof applySettingsChanges>[0]>;
        applySettingsChanges(target, { ImageURL: null, BackgroundImageURL: null, Description: null });
        assert.equal(target.ImageURL, null);
        assert.equal(target.BackgroundImageURL, null);
        assert.equal(target.Description, null);
    });

    it('reads, diffs, merges, and clears EmailDelivery in Space.Configuration without losing other keys', () => {
        const existingConfig = JSON.stringify({
            prioritiesOkrs: { metrics: [], priorities: [] },
            EmailDelivery: { ProviderName: 'SendGrid', FromAddress: 'invites@northwind.example' },
        });
        const shown = buildSettingsModel(space({ Configuration: existingConfig }), yearType);
        assert.equal(shown.emailProviderName, 'SendGrid');
        assert.equal(shown.emailFromAddress, 'invites@northwind.example');
        assert.deepEqual(changedSettings(shown, { ...shown }), {});

        const updatedChanges = changedSettings(shown, {
            ...shown,
            emailProviderName: 'Microsoft Graph',
            emailFromAddress: 'team@northwind.example',
        });
        assert.deepEqual(updatedChanges, {
            EmailDelivery: { ProviderName: 'Microsoft Graph', FromAddress: 'team@northwind.example' },
        });

        const target = {
            Name: 'a',
            Description: 'b',
            IconClass: 'c',
            Color: 'd',
            ImageURL: null,
            BackgroundImageURL: null,
            InheritsMembership: true,
            AgentRetrieval: 'Included' as const,
            Configuration: existingConfig,
        };
        applySettingsChanges(target, updatedChanges);
        const parsedAfterUpdate = JSON.parse(target.Configuration!);
        assert.deepEqual(parsedAfterUpdate.prioritiesOkrs, { metrics: [], priorities: [] });
        assert.deepEqual(parsedAfterUpdate.EmailDelivery, { ProviderName: 'Microsoft Graph', FromAddress: 'team@northwind.example' });

        // Clearing back to host default removes EmailDelivery while keeping prioritiesOkrs
        const clearChanges = changedSettings(
            { ...shown, emailProviderName: 'Microsoft Graph', emailFromAddress: 'team@northwind.example' },
            { ...shown, emailProviderName: '', emailFromAddress: '' },
        );
        assert.deepEqual(clearChanges, { EmailDelivery: null });
        applySettingsChanges(target, clearChanges);
        const parsedAfterClear = JSON.parse(target.Configuration!);
        assert.equal(parsedAfterClear.EmailDelivery, undefined);
        assert.deepEqual(parsedAfterClear.prioritiesOkrs, { metrics: [], priorities: [] });
    });
});
