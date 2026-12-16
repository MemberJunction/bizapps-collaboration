import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_LINKED_ANCESTORS, resolveDeepLinkedSpace, type LinkableSpace } from './space-deep-link.ts';

const id = (n: number): string => `C1000001-0000-4000-8000-${String(n).padStart(12, '0')}`;

interface Row extends LinkableSpace {
    Name: string;
}

/** The person's first page of spaces: 100 of them, as the section loads. */
const page: Row[] = Array.from({ length: 100 }, (_, i) => ({ ID: id(i + 1), Name: `Space ${i + 1}`, ParentID: null }));

/** Spaces past the page the person can see, read one at a time by id, recording each read. */
function readerOver(rows: Row[]) {
    const reads: string[] = [];
    const readById = async (spaceId: string): Promise<Row | null> => {
        reads.push(spaceId);
        return rows.find((r) => r.ID.toLowerCase() === spaceId.toLowerCase()) ?? null;
    };
    return { reads, readById };
}

describe('the space a ?space= link opens', () => {
    it('is the linked space when the loaded page holds it, with no read', async () => {
        const { reads, readById } = readerOver([]);
        const result = await resolveDeepLinkedSpace(id(57).toLowerCase(), page, id(3), readById);
        assert.equal(result.targetId, id(57).toLowerCase());
        assert.deepEqual(result.added, []);
        assert.deepEqual(reads, []);
    });

    it('is the linked space when it lies past the loaded page: it is read by its id, not swapped for another space', async () => {
        const beyond: Row = { ID: id(250), Name: 'Space 250', ParentID: null };
        const { reads, readById } = readerOver([beyond]);
        const result = await resolveDeepLinkedSpace(id(250), page, id(3), readById);
        assert.equal(result.targetId, id(250));
        assert.deepEqual(result.added, [beyond]);
        assert.deepEqual(reads, [id(250)]);
    });

    it('reads the linked sub-space\'s parents the page lacks, up to one the page holds', async () => {
        const grandparent: Row = { ID: id(300), Name: 'Program', ParentID: id(5) };
        const parent: Row = { ID: id(301), Name: 'Application', ParentID: id(300) };
        const child: Row = { ID: id(302), Name: 'Review panel', ParentID: id(301) };
        const { reads, readById } = readerOver([grandparent, parent, child]);
        const result = await resolveDeepLinkedSpace(id(302), page, null, readById);
        assert.equal(result.targetId, id(302));
        assert.deepEqual(result.added, [child, parent, grandparent]);
        assert.deepEqual(reads, [id(302), id(301), id(300)], 'space 5 is on the page, so the walk stops there');
    });

    it('stops at a parent the person cannot see, and still opens the linked space', async () => {
        const sealedChild: Row = { ID: id(400), Name: 'Panel', ParentID: id(401) };
        const { readById } = readerOver([sealedChild]);
        const result = await resolveDeepLinkedSpace(id(400), page, null, readById);
        assert.equal(result.targetId, id(400));
        assert.deepEqual(result.added, [sealedChild]);
    });

    it('does not loop on parents that point at each other', async () => {
        const a: Row = { ID: id(500), Name: 'A', ParentID: id(501) };
        const b: Row = { ID: id(501), Name: 'B', ParentID: id(500) };
        const { reads, readById } = readerOver([a, b]);
        const result = await resolveDeepLinkedSpace(id(500), page, null, readById);
        assert.deepEqual(result.added, [a, b]);
        assert.equal(reads.length, 2);
    });

    it('reads no further than the ancestor bound', async () => {
        const chain: Row[] = Array.from({ length: MAX_LINKED_ANCESTORS + 10 }, (_, i) => ({ ID: id(600 + i), Name: `L${i}`, ParentID: id(601 + i) }));
        const { readById } = readerOver(chain);
        const result = await resolveDeepLinkedSpace(id(600), page, null, readById);
        assert.equal(result.added.length, MAX_LINKED_ANCESTORS + 1);
    });

    it('falls back to the open space, then the first loaded one, when the link names a space the person cannot see', async () => {
        const { readById } = readerOver([]);
        assert.deepEqual(await resolveDeepLinkedSpace(id(999), page, id(42), readById), { targetId: id(42), added: [] });
        assert.deepEqual(await resolveDeepLinkedSpace(id(999), page, null, readById), { targetId: id(1), added: [] });
        assert.deepEqual(await resolveDeepLinkedSpace(id(999), [], null, readById), { targetId: null, added: [] });
    });

    it('opens the open space, else the first loaded one, when there is no link', async () => {
        const { reads, readById } = readerOver([]);
        assert.deepEqual(await resolveDeepLinkedSpace(null, page, id(42), readById), { targetId: id(42), added: [] });
        assert.deepEqual(await resolveDeepLinkedSpace(null, page, id(999), readById), { targetId: id(1), added: [] }, 'an open space no longer in the list is not kept');
        assert.deepEqual(reads, []);
    });
});
