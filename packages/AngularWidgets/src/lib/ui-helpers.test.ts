import { describe, expect, it } from 'vitest';
import { AvatarTintOf, FileBadgeOf, InitialsOf, TileTintOf } from './ui-helpers';

describe('ui-helpers', () => {
    it('should take initials from the first and last word', () => {
        expect(InitialsOf('Ada Lovell')).toBe('AL');
        expect(InitialsOf('  casey  ')).toBe('C');
        expect(InitialsOf('Jean Paul Sartre')).toBe('JS');
        expect(InitialsOf(null)).toBe('?');
    });

    it('should give the same key the same avatar tint, whatever its case', () => {
        expect(AvatarTintOf('ABC-123')).toBe(AvatarTintOf('abc-123'));
        expect(AvatarTintOf('abc-123')).toMatch(/^c[1-8]$/);
    });

    it('should keep the named space types on their own tile tint and spread the rest', () => {
        expect(TileTintOf('Engagement')).toBe('eng');
        expect(TileTintOf('Committee')).toBe('com');
        expect(TileTintOf(null)).toBe('rel');
        expect(['rel', 'eng', 'wks', 'com', 'coh']).toContain(TileTintOf('Working Group'));
        expect(TileTintOf('Working Group')).toBe(TileTintOf('working group'));
    });

    it('should badge a file by its extension', () => {
        expect(FileBadgeOf('Board pack.PDF')).toEqual({ Label: 'PDF', Class: 'ft-pdf' });
        expect(FileBadgeOf('budget.xlsx')).toEqual({ Label: 'XLS', Class: 'ft-xls' });
        expect(FileBadgeOf('extract.zip')).toEqual({ Label: 'ZIP', Class: 'ft-img' });
        expect(FileBadgeOf('notes')).toEqual({ Label: 'DOC', Class: 'ft-doc' });
    });
});
