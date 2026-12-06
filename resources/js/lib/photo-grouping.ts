export type Shot = { id: string; takenAt: number | null; name: string };

/** Oldest first; photos with no time sort last, then by file name. */
export function sortShots<T extends Shot>(shots: T[]): T[] {
    return [...shots].sort((a, b) => {
        if (
            a.takenAt !== null &&
            b.takenAt !== null &&
            a.takenAt !== b.takenAt
        ) {
            return a.takenAt - b.takenAt;
        }

        if ((a.takenAt === null) !== (b.takenAt === null)) {
            return a.takenAt === null ? 1 : -1;
        }

        return a.name.localeCompare(b.name, undefined, { numeric: true });
    });
}

/**
 * Splits a sorted run of photos into one group per trailer. A long pause
 * between two photos starts a new group (the crew walked to the next
 * trailer), and a person can force a split (`breaks`) or force two photos
 * together (`joins`) when the pause guessed wrong.
 */
export function groupShots<T extends Shot>(
    sorted: T[],
    gapMinutes: number,
    breaks: ReadonlySet<string> = new Set(),
    joins: ReadonlySet<string> = new Set(),
): T[][] {
    const groups: T[][] = [];
    const gapMs = gapMinutes * 60_000;

    sorted.forEach((shot, index) => {
        const previous = sorted[index - 1];
        const pausedLong =
            previous !== undefined &&
            previous.takenAt !== null &&
            shot.takenAt !== null &&
            shot.takenAt - previous.takenAt > gapMs;

        const startsGroup =
            index === 0 ||
            breaks.has(shot.id) ||
            (pausedLong && !joins.has(shot.id));

        if (startsGroup) {
            groups.push([shot]);
        } else {
            groups[groups.length - 1].push(shot);
        }
    });

    return groups;
}
