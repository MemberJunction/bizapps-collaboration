/**
 * Small pure helpers behind the Collaboration design's shared marks: the avatar (`<span class="av c3 sm">AL</span>`),
 * the space-type tile (`<span class="tile eng sm">`), and the file-type badge (`<span class="ftype ft-pdf">PDF</span>`).
 * Widgets write that markup themselves; these pick the class and the label.
 */

import type { CollabIconName } from './icon.component';

/** The design's eight calm avatar tints. */
export type AvatarTint = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8';
/** The design's five soft space-tile tints: slate, blue, violet, clay, teal. */
export type TileTint = 'rel' | 'eng' | 'wks' | 'com' | 'coh';
/** The design's file-type badge families. */
export type FileBadgeKind = 'pdf' | 'doc' | 'xls' | 'ppt' | 'img';

const AVATAR_TINTS: readonly AvatarTint[] = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
const TILE_TINTS: readonly TileTint[] = ['rel', 'eng', 'wks', 'com', 'coh'];

/** FNV-1a over the text: the same text always lands on the same tint. */
function hashOf(text: string): number {
    let hash = 2166136261;
    for (const ch of text) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
    return Math.abs(hash);
}

/** Up to two initials for a person's name: first and last word. */
export function InitialsOf(name: string | null | undefined): string {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    const first = words[0][0] ?? '';
    const last = words.length > 1 ? (words[words.length - 1][0] ?? '') : '';
    return (first + last).toUpperCase();
}

/** A stable tint for a person, from their id (or name when there is no id). */
export function AvatarTintOf(key: string | null | undefined): AvatarTint {
    return AVATAR_TINTS[hashOf((key ?? '').toLowerCase()) % AVATAR_TINTS.length];
}

/** The tile tint for a space type: the design's five named types keep their colour, any other type gets a stable one. */
export function TileTintOf(typeName: string | null | undefined): TileTint {
    const name = (typeName ?? '').trim().toLowerCase();
    if (name.includes('relationship') || name.includes('client')) return 'rel';
    if (name.includes('engagement')) return 'eng';
    if (name.includes('workstream')) return 'wks';
    if (name.includes('committee')) return 'com';
    if (name.includes('cohort')) return 'coh';
    return name ? TILE_TINTS[hashOf(name) % TILE_TINTS.length] : 'rel';
}

/** The icon on a space-type tile: the design's named types keep theirs, any other type shows the layers icon. */
export function TileIconOf(typeName: string | null | undefined): CollabIconName {
    const name = (typeName ?? '').trim().toLowerCase();
    if (name.includes('relationship') || name.includes('client')) return 'building';
    if (name.includes('engagement')) return 'brief';
    if (name.includes('committee')) return 'gavel';
    if (name.includes('cohort')) return 'cap';
    return 'layers';
}

/** The badge family for a file, from its name's extension (or a kind already known, such as `xlsx`). */
export function FileBadgeKindOf(fileNameOrKind: string | null | undefined): FileBadgeKind {
    const ext = (fileNameOrKind ?? '').trim().toLowerCase().split('.').pop() ?? '';
    if (ext === 'pdf') return 'pdf';
    if (['xls', 'xlsx', 'csv', 'tsv'].includes(ext)) return 'xls';
    if (['ppt', 'pptx', 'key'].includes(ext)) return 'ppt';
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'img', 'zip'].includes(ext)) return 'img';
    return 'doc';
}

/** The badge's text and class: `PDF` / `ft-pdf`. An archive shows ZIP on the image family, as the design does. */
export function FileBadgeOf(fileNameOrKind: string | null | undefined): { Label: string; Class: string } {
    const kind = FileBadgeKindOf(fileNameOrKind);
    const ext = (fileNameOrKind ?? '').trim().toLowerCase().split('.').pop() ?? '';
    const label = kind === 'img' ? (ext === 'zip' ? 'ZIP' : 'IMG') : kind.toUpperCase();
    return { Label: label, Class: `ft-${kind}` };
}
