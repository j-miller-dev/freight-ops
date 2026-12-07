import { describe, expect, it } from 'vitest';
import {
    groupByNumber,
    groupShots,
    longestPause,
    mergeSameTrailer,
    sortShots,
} from './photo-grouping';

const at = (minute: number) => Date.UTC(2026, 11, 7, 6, minute);
const shot = (id: string, minute: number | null) => ({
    id,
    name: `${id}.jpg`,
    takenAt: minute === null ? null : at(minute),
});

describe('sortShots', () => {
    it('orders by time, with untimed photos last', () => {
        const sorted = sortShots([shot('c', null), shot('b', 5), shot('a', 1)]);

        expect(sorted.map((s) => s.id)).toEqual(['a', 'b', 'c']);
    });

    it('orders untimed photos by file name, numbers naturally', () => {
        const sorted = sortShots([
            { id: '10', name: 'IMG_10.jpg', takenAt: null },
            { id: '2', name: 'IMG_2.jpg', takenAt: null },
        ]);

        expect(sorted.map((s) => s.id)).toEqual(['2', '10']);
    });
});

describe('groupShots', () => {
    const run = sortShots([
        shot('a', 0),
        shot('b', 1),
        shot('c', 2),
        shot('d', 30),
        shot('e', 31),
    ]);

    it('starts a new trailer after a long pause', () => {
        const groups = groupShots(run, 10);

        expect(groups.map((g) => g.map((s) => s.id))).toEqual([
            ['a', 'b', 'c'],
            ['d', 'e'],
        ]);
    });

    it('lets a person force a split', () => {
        const groups = groupShots(run, 10, new Set(['b']));

        expect(groups.map((g) => g.map((s) => s.id))).toEqual([
            ['a'],
            ['b', 'c'],
            ['d', 'e'],
        ]);
    });

    it('lets a person force a join across a pause', () => {
        const groups = groupShots(run, 10, new Set(), new Set(['d']));

        expect(groups).toHaveLength(1);
    });

    it('keeps an untimed photo with the group before it', () => {
        const groups = groupShots(
            sortShots([shot('a', 0), shot('x', null)]),
            10,
        );

        expect(groups.map((g) => g.map((s) => s.id))).toEqual([['a', 'x']]);
    });

    it('handles no photos', () => {
        expect(groupShots([], 10)).toEqual([]);
    });
});

const ids = (groups: { id: string }[][]) =>
    groups.map((group) => group.map((s) => s.id));

describe('groupByNumber', () => {
    const run = [0, 1, 40, 41, 42, 43].map((minute, index) =>
        shot('abcdef'[index], minute),
    );
    const numbers = new Map([
        ['a', 'T1'],
        ['d', 'T2'],
        ['f', 'T1'],
    ]);

    it('changes trailer only when a different number appears, not after a pause', () => {
        expect(ids(groupByNumber(run, numbers, 'first', 10))).toEqual([
            ['a', 'b', 'c'],
            ['d', 'e'],
            ['f'],
        ]);
    });

    it('works backwards when the number is shot last', () => {
        const last = new Map([
            ['c', 'T1'],
            ['f', 'T2'],
        ]);

        expect(ids(groupByNumber(run, last, 'last', 10))).toEqual([
            ['a', 'b', 'c'],
            ['d', 'e', 'f'],
        ]);
    });

    it('falls back to pauses when no number was read', () => {
        expect(groupByNumber(run, new Map(), 'first', 10)).toHaveLength(2);
    });

    it('lets a person split and join', () => {
        expect(
            ids(
                groupByNumber(
                    run,
                    numbers,
                    'first',
                    10,
                    new Set(['b']),
                    new Set(['d']),
                ),
            ),
        ).toEqual([['a'], ['b', 'c', 'd', 'e'], ['f']]);
    });
});

describe('mergeSameTrailer', () => {
    const groups = ['a', 'b', 'c', 'd'].map((id, i) => [shot(id, i)]);
    const keys: Record<string, string> = { a: 'T1', b: '', c: 'T1', d: '' };

    it('brings a trailer back together and leaves unmatched runs alone', () => {
        expect(
            ids(mergeSameTrailer(groups, (group) => keys[group[0].id])),
        ).toEqual([['a', 'c'], ['b'], ['d']]);
    });
});

describe('longestPause', () => {
    it('is the biggest gap in minutes', () => {
        expect(longestPause([shot('a', 0), shot('b', 25), shot('c', 26)])).toBe(
            25,
        );
        expect(longestPause([shot('a', 0)])).toBe(0);
    });
});
