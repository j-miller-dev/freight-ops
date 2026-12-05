import { describe, expect, it } from 'vitest';
import { groupShots, sortShots } from './photo-grouping';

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
