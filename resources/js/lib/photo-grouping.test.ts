import { describe, expect, it } from 'vitest';
import {
    breaksFromNumberPhotos,
    groupShots,
    mergeAdjacentGroups,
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

describe('breaksFromNumberPhotos', () => {
    // Seconds apart, so photographers' real speed: two trailers back to back, no pause.
    const secs = (id: string, seconds: number) => ({
        id,
        name: `${id}.jpg`,
        takenAt: Date.UTC(2026, 11, 7, 6, 0, seconds),
    });
    const run = sortShots([
        secs('num1', 0),
        secs('a', 12),
        secs('b', 24),
        secs('num2', 36),
        secs('c', 48),
    ]);

    it('starts a new trailer at each number photo when it is shot first', () => {
        const breaks = breaksFromNumberPhotos(
            run,
            new Set(['num1', 'num2']),
            'first',
        );
        const groups = groupShots(run, 10, breaks);

        expect(groups.map((g) => g.map((s) => s.id))).toEqual([
            ['num1', 'a', 'b'],
            ['num2', 'c'],
        ]);
    });

    it('starts the next trailer after the number photo when it is shot last', () => {
        const last = sortShots([
            secs('a', 0),
            secs('num1', 12),
            secs('b', 24),
            secs('num2', 36),
        ]);
        const breaks = breaksFromNumberPhotos(
            last,
            new Set(['num1', 'num2']),
            'last',
        );
        const groups = groupShots(last, 10, breaks);

        expect(groups.map((g) => g.map((s) => s.id))).toEqual([
            ['a', 'num1'],
            ['b', 'num2'],
        ]);
    });

    it('does nothing when no number photo was recognised', () => {
        expect(breaksFromNumberPhotos(run, new Set(), 'first').size).toBe(0);
    });
});

describe('mergeAdjacentGroups', () => {
    const groups = [
        [shot('a', 0)],
        [shot('b', 1)],
        [shot('c', 2)],
        [shot('d', 3)],
    ];
    const keys: Record<string, string> = { a: 'T1', b: 'T1', c: '', d: '' };
    const keyOf = (group: { id: string }[]) => keys[group[0].id];

    it('joins neighbours that are the same trailer', () => {
        const merged = mergeAdjacentGroups(groups, keyOf);

        expect(merged.map((g) => g.map((s) => s.id))).toEqual([
            ['a', 'b'],
            ['c'],
            ['d'],
        ]);
    });

    it('never joins runs that have no trailer yet', () => {
        expect(mergeAdjacentGroups(groups, () => '')).toHaveLength(4);
    });
});
