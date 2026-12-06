import { describe, expect, it } from 'vitest';
import { bestRegoMatch, normalisePlate, similarity } from './rego-match';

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
