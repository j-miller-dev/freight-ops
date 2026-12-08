import type { YardArea } from '@/types/yard';

export type Square = { row: number; col: number };

/**
 * The yard after putting an area on a square (null takes it off the map),
 * worked out the same way as the server so the screen can move at once.
 * Whatever was on the square takes the mover's old place.
 */
export function moveArea(
    areas: YardArea[],
    id: string,
    to: Square | null,
): YardArea[] {
    const mover = areas.find((area) => area.id === id);

    if (!mover) {
        return areas;
    }

    return areas.map((area) => {
        if (area.id === id) {
            return { ...area, row: to?.row ?? null, col: to?.col ?? null };
        }

        if (to && area.row === to.row && area.col === to.col) {
            return { ...area, row: mover.row, col: mover.col };
        }

        return area;
    });
}

/** The squares to draw: what is in use plus a spare edge to drag into. */
export function gridSize(
    areas: YardArea[],
    max: { rows: number; cols: number },
): { rows: number; cols: number } {
    const furthest = (pick: (area: YardArea) => number | null) =>
        Math.max(0, ...areas.map((area) => pick(area) ?? 0));

    return {
        rows: Math.min(max.rows, Math.max(4, furthest((a) => a.row) + 1)),
        cols: Math.min(max.cols, Math.max(6, furthest((a) => a.col) + 1)),
    };
}
