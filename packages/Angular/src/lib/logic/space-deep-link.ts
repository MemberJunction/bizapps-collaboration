import { UUIDsEqual } from '@memberjunction/global';

/** A space as the section's list holds it: enough to find it and walk to its parent. */
export interface LinkableSpace {
    ID: string;
    ParentID?: string | null;
}

/** The space a link opens, and the rows read to open it that the loaded list did not hold (the space, then its ancestors). */
export interface DeepLinkResolution<T extends LinkableSpace> {
    targetId: string | null;
    added: T[];
}

/**
 * How far up a linked space's parents are read. A space tree is a handful of levels; the bound only stops a chain whose rows
 * point at each other through a space read twice under different spellings of its id.
 */
export const MAX_LINKED_ANCESTORS = 32;

/**
 * The space a `?space=<id>` link opens. The section loads one page of the person's spaces, so a space they can see may be
 * missing from it: that space is read by its id (the read runs as the person, so their row filter decides whether they see it),
 * and so are its parents up the tree that the page lacks and they can see, since the space's rules and reach are worked out
 * along that chain. A link to a space they cannot see, or no link, opens what was open, else the first loaded space.
 */
export async function resolveDeepLinkedSpace<T extends LinkableSpace>(
    requestedId: string | null,
    loaded: readonly T[],
    currentId: string | null,
    readById: (id: string) => Promise<T | null>,
): Promise<DeepLinkResolution<T>> {
    const has = (rows: readonly T[], id: string): boolean => rows.some((row) => UUIDsEqual(row.ID, id));

    if (requestedId) {
        if (has(loaded, requestedId)) return { targetId: requestedId, added: [] };
        const requested = await readById(requestedId);
        if (requested && UUIDsEqual(requested.ID, requestedId)) {
            const added: T[] = [requested];
            let parentId = requested.ParentID ?? null;
            while (parentId && added.length <= MAX_LINKED_ANCESTORS && !has(loaded, parentId) && !has(added, parentId)) {
                const parent = await readById(parentId);
                if (!parent || !UUIDsEqual(parent.ID, parentId)) break;
                added.push(parent);
                parentId = parent.ParentID ?? null;
            }
            return { targetId: requested.ID, added };
        }
    }

    const fallback = currentId && has(loaded, currentId) ? currentId : loaded[0]?.ID ?? null;
    return { targetId: fallback, added: [] };
}
