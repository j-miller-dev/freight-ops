import { describe, expect, it } from 'vitest';
import type { YardArea } from '@/types/yard';
import { gridSize, moveArea } from './yard-move';

const area = (id: string, row: number | null, col: number | null) =>
    ({ id, row, col }) as YardArea;

const at = (areas: YardArea[]) =>
    areas.map(({ id, row, col }) => [id, row, col]);

describe('moving areas on the yard map', () => {
    const yard = [area('a', 1, 1), area('b', 2, 3), area('c', null, null)];

    it('moves to an empty square', () => {
        expect(at(moveArea(yard, 'a', { row: 4, col: 4 }))[0]).toEqual([
            'a',
            4,
            4,
        ]);
    });

    it('swaps with whatever is on the square', () => {
        expect(at(moveArea(yard, 'a', { row: 2, col: 3 }))).toEqual([
            ['a', 2, 3],
            ['b', 1, 1],
            ['c', null, null],
        ]);
    });

    it('sends the occupant off the map when the mover came from off it', () => {
        expect(at(moveArea(yard, 'c', { row: 1, col: 1 }))).toEqual([
            ['a', null, null],
            ['b', 2, 3],
            ['c', 1, 1],
        ]);
    });

    it('draws a spare edge without passing the limit', () => {
        expect(gridSize(yard, { rows: 12, cols: 12 })).toEqual({
            rows: 4,
            cols: 6,
        });
        expect(gridSize([area('z', 12, 12)], { rows: 12, cols: 12 })).toEqual({
            rows: 12,
            cols: 12,
        });
    });
});
