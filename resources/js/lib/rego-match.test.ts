import { describe, expect, it } from 'vitest';
import {
    bareNumber,
    bestRegoMatch,
    normalisePlate,
    similarity,
    splitIdentifiers,
} from './rego-match';

const trailers = [
    { id: 'a', identifiers: ['XYZ 123'] },
    { id: 'b', identifiers: ['TRK 456', 'LH43062'] },
    { id: 'c', identifiers: [null] },
];

describe('normalisePlate', () => {
    it('ignores case, spaces and punctuation', () => {
        expect(normalisePlate('xyz-123')).toBe(normalisePlate('XYZ 123'));
    });

    it('folds look-alike characters together', () => {
        expect(normalisePlate('TR0')).toBe(normalisePlate('TRO'));
    });
});

describe('similarity', () => {
    it('is 1 for the same text and lower as it differs', () => {
        expect(similarity('ABC123', 'ABC123')).toBe(1);
        expect(similarity('ABC123', 'ABC124')).toBeCloseTo(0.83, 1);
    });
});

describe('bestRegoMatch', () => {
    it('finds a plate inside surrounding text', () => {
        expect(bestRegoMatch('NSW  XYZ 123  VICTORIA', trailers)?.id).toBe('a');
    });

    it('tolerates one misread character', () => {
        expect(bestRegoMatch('XYZ 128', trailers)?.id).toBe('a');
    });

    it('tolerates look-alike letters and digits', () => {
        expect(bestRegoMatch('TRK 4S6', trailers)?.id).toBe('b');
    });

    it('finds a trailer by its painted fleet number as well as its plate', () => {
        // What a real photo's centre tile read: the number amid sign and shadow noise.
        const noise = 'ANY DS v ry 7 bh) NL = | A | LH43062 anor i Avi \\It';

        expect(bestRegoMatch(noise, trailers)).toMatchObject({
            id: 'b',
            matched: 'LH43062',
        });
    });

    it('returns null for nothing close', () => {
        expect(bestRegoMatch('QQQ 999', trailers)).toBeNull();
        expect(bestRegoMatch('', trailers)).toBeNull();
    });

    it('refuses to pick between two near-identical plates', () => {
        const twins = [
            { id: 'a', identifiers: ['ABC 123'] },
            { id: 'b', identifiers: ['ABC 124'] },
        ];

        expect(bestRegoMatch('ABC 12', twins, 0.7)).toBeNull();
    });

    it('ignores trailers with no rego', () => {
        expect(
            bestRegoMatch('XYZ 123', [{ id: 'c', identifiers: [null] }]),
        ).toBeNull();
    });
});

describe('splitIdentifiers', () => {
    it('separates a pair of linehaul numbers', () => {
        expect(splitIdentifiers('LH43061 / LH43062')).toEqual([
            'LH43061',
            'LH43062',
        ]);
        expect(splitIdentifiers('LH43061, LH43062')).toEqual([
            'LH43061',
            'LH43062',
        ]);
    });

    it('keeps a plate with spaces whole and drops empties', () => {
        expect(splitIdentifiers('YV 56 RP')).toEqual(['YV 56 RP']);
        expect(splitIdentifiers(null)).toEqual([]);
        expect(splitIdentifiers('  ')).toEqual([]);
    });
});

describe('bareNumber', () => {
    it('finds the digits of a linehaul number', () => {
        expect(bareNumber('LH43062')).toBe('43062');
        expect(bareNumber('LH 43062')).toBe('43062');
    });

    it('has none for plates', () => {
        expect(bareNumber('YV56RP')).toBeNull();
        expect(bareNumber('09148S')).toBeNull();
        expect(bareNumber('ABC123')).toBeNull();
    });
});

describe('a linehaul number painted without its letters', () => {
    const fleet = [
        { id: 'a', identifiers: ['LH43061 / LH43062'] },
        { id: 'b', identifiers: ['LH43063'] },
    ];

    it('is found as a word of its own', () => {
        expect(bestRegoMatch('some words 43062 more', fleet)).toMatchObject({
            id: 'a',
            matched: 'LH43062',
        });
    });

    it('tells the A and B numbers of one set apart from the next set', () => {
        expect(bestRegoMatch('43063', fleet)?.id).toBe('b');
        expect(bestRegoMatch('LH43061', fleet)?.id).toBe('a');
    });

    it('is not found inside a longer run of digits, such as a barcode', () => {
        expect(bestRegoMatch('9300000430620011', fleet)).toBeNull();
    });
});
