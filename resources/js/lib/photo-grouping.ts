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

/**
 * One group per trailer, decided by the numbers in the photos rather than the
 * clock: a trailer's photos run from its number until a *different* number
 * appears. `numbers` maps a photo to the trailer its number was read as. Crews
 * that shoot the number last use "last". A person can force a split (`breaks`)
 * or force a photo into the group before it (`joins`).
 *
 * With no number read anywhere, pauses are all there is to go on.
 */
export function groupByNumber<T extends Shot>(
    sorted: T[],
    numbers: ReadonlyMap<string, string>,
    position: 'first' | 'last',
    gapMinutes: number,
    breaks: ReadonlySet<string> = new Set(),
    joins: ReadonlySet<string> = new Set(),
): T[][] {
    if (!sorted.some((shot) => numbers.has(shot.id))) {
        return groupShots(sorted, gapMinutes, breaks, joins);
    }

    // Walking backwards turns "the number comes last" into "it comes first".
    const walk = position === 'first' ? sorted : [...sorted].reverse();
    const startsGroup = new Set<string>();
    let current: string | undefined;

    walk.forEach((shot, index) => {
        const number = numbers.get(shot.id);

        if (number !== undefined && number !== current) {
            current = number;

            if (index > 0) {
                // In reverse, the group starts at the photo *after* this run ends.
                startsGroup.add(
                    position === 'first' ? shot.id : walk[index - 1].id,
                );
            }
        }
    });

    const groups: T[][] = [];

    sorted.forEach((shot, index) => {
        const starts =
            index === 0 ||
            breaks.has(shot.id) ||
            (startsGroup.has(shot.id) && !joins.has(shot.id));

        if (starts) {
            groups.push([shot]);
        } else {
            groups[groups.length - 1].push(shot);
        }
    });

    return groups;
}

/**
 * Brings together every run of the same trailer, however far apart: the camera
 * gets borrowed and a crew comes back to finish. Runs with no key (not yet
 * matched) stay on their own.
 */
export function mergeSameTrailer<T>(
    groups: T[][],
    keyOf: (group: T[]) => string,
): T[][] {
    const merged: T[][] = [];
    const where = new Map<string, number>();

    for (const group of groups) {
        const key = keyOf(group);
        const at = key === '' ? undefined : where.get(key);

        if (at !== undefined) {
            merged[at] = [...merged[at], ...group];

            continue;
        }

        if (key !== '') {
            where.set(key, merged.length);
        }

        merged.push(group);
    }

    return merged;
}

/** The longest pause, in minutes, between neighbouring photos of a group. */
export function longestPause(group: { takenAt: number | null }[]): number {
    const times = group
        .map((shot) => shot.takenAt)
        .filter((time): time is number => time !== null)
        .sort((a, b) => a - b);

    return times.reduce(
        (longest, time, index) =>
            index === 0
                ? 0
                : Math.max(longest, (time - times[index - 1]) / 60_000),
        0,
    );
}
