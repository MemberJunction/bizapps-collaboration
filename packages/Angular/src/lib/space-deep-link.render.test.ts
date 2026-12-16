// @vitest-environment jsdom
import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { CollaborationSectionResource } from './collaboration-section.component.ts';
import { LatestOnly } from './logic/latest-only.ts';

/** A space row as the section's list holds it, enough for a link to name it. */
interface SpaceRow {
    ID: string;
    ParentID: string | null;
    Name: string;
}

/** What `applyQueryParams` reads and writes on the section when a link names a space. */
interface DeepLinkHost {
    activeView: string;
    workViewMode: string;
    activeTab: string;
    spaceConversations: never[];
    rawSpaces: SpaceRow[];
    spaces: SpaceRow[];
    _loadedSpaceId: string | null;
    selectSpaceRequestId: number;
    deepLinkReads: LatestOnly;
    spaceTabModel: null;
    isDrawerOpen: boolean;
    selectedItemId: string | null;
    previewRecentUses: never[];
    showsSettings: boolean;
    selected: string[];
    readSpaceById(id: string): Promise<SpaceRow | null>;
    buildSpaceRailNodes(rows: SpaceRow[]): SpaceRow[];
    selectSpaceInternal(id: string): Promise<void>;
    UpdateQueryParams(params: Record<string, string>): void;
    syncStateWithAgent(): void;
    RefreshView(): void;
}

const LOADED = '11111111-1111-4111-8111-111111111111';
const LINKED = '22222222-2222-4222-8222-222222222222';
const OTHER_LINKED = '33333333-3333-4333-8333-333333333333';

/** A read that finishes when the test says. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((r) => { resolve = r; });
    return { promise, resolve };
}

function makeHost(reads: Map<string, Promise<SpaceRow | null>>): DeepLinkHost {
    const host: DeepLinkHost = {
        activeView: 'space',
        workViewMode: 'list',
        activeTab: 'Overview',
        spaceConversations: [],
        rawSpaces: [{ ID: LOADED, ParentID: null, Name: 'Loaded' }],
        spaces: [],
        _loadedSpaceId: LOADED,
        selectSpaceRequestId: 0,
        deepLinkReads: new LatestOnly(),
        spaceTabModel: null,
        isDrawerOpen: false,
        selectedItemId: null,
        previewRecentUses: [],
        showsSettings: true,
        selected: [],
        readSpaceById: (id: string) => reads.get(id) ?? Promise.resolve(null),
        buildSpaceRailNodes: (rows: SpaceRow[]) => rows,
        // What the real one does first: a new selection request, then the space is loaded
        selectSpaceInternal: async (id: string) => {
            host.selectSpaceRequestId += 1;
            host.selected.push(id);
            host._loadedSpaceId = id;
        },
        UpdateQueryParams: () => undefined,
        syncStateWithAgent: () => undefined,
        RefreshView: () => undefined,
    };
    return host;
}

const applyQueryParams = Reflect.get(CollaborationSectionResource.prototype, 'applyQueryParams') as (
    this: DeepLinkHost,
    params: Record<string, string>,
) => Promise<void>;

describe('a deep link to a space past the loaded page', () => {
    it('opens the space once its read returns, when nothing else happened meanwhile', async () => {
        const read = deferred<SpaceRow | null>();
        const host = makeHost(new Map([[LINKED, read.promise]]));
        const applying = applyQueryParams.call(host, { view: 'space', space: LINKED });
        read.resolve({ ID: LINKED, ParentID: null, Name: 'Linked' });
        await applying;
        expect(host.selected).toEqual([LINKED]);
    });

    it('does not take the person back to it when they chose another space while it was read', async () => {
        const read = deferred<SpaceRow | null>();
        const host = makeHost(new Map([[LINKED, read.promise]]));
        const applying = applyQueryParams.call(host, { view: 'space', space: LINKED });
        // The person picks a space on the rail before the link's read returns
        await host.selectSpaceInternal(LOADED);
        read.resolve({ ID: LINKED, ParentID: null, Name: 'Linked' });
        await applying;
        expect(host.selected).toEqual([LOADED]);
        expect(host._loadedSpaceId).toBe(LOADED);
    });

    it('loses to a newer link that finished first', async () => {
        const slow = deferred<SpaceRow | null>();
        const fast = deferred<SpaceRow | null>();
        const host = makeHost(new Map([[LINKED, slow.promise], [OTHER_LINKED, fast.promise]]));
        const first = applyQueryParams.call(host, { view: 'space', space: LINKED });
        const second = applyQueryParams.call(host, { view: 'space', space: OTHER_LINKED });
        fast.resolve({ ID: OTHER_LINKED, ParentID: null, Name: 'Other' });
        await second;
        slow.resolve({ ID: LINKED, ParentID: null, Name: 'Linked' });
        await first;
        expect(host.selected).toEqual([OTHER_LINKED]);
    });
});
