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
 * Where each trailer's run of photos starts, given the photos recognised as a
 * trailer's number photo. Normally the number photo is the first shot of a
 * trailer ("first"); some crews take it last, and then the photo after it
 * starts the next trailer ("last").
 */
export function breaksFromNumberPhotos<T extends Shot>(
    sorted: T[],
    numberPhotoIds: ReadonlySet<string>,
    position: 'first' | 'last',
): Set<string> {
    const breaks = new Set<string>();

    sorted.forEach((shot, index) => {
        if (!numberPhotoIds.has(shot.id)) {
            return;
        }

        if (position === 'first') {
            if (index > 0) {
                breaks.add(shot.id);
            }
        } else if (sorted[index + 1]) {
            breaks.add(sorted[index + 1].id);
        }
    });

    return breaks;
}

/**
 * Joins neighbouring runs that turned out to be one trailer: a trailer set
 * photographed at both its A and B numbers is two number photos but one pack.
 * Runs with no key (not yet matched) are never joined.
 */
export function mergeAdjacentGroups<T>(
    groups: T[][],
    keyOf: (group: T[]) => string,
): T[][] {
    const merged: T[][] = [];
    let lastKey = '';

    for (const group of groups) {
        const key = keyOf(group);

        if (merged.length > 0 && key !== '' && key === lastKey) {
            merged[merged.length - 1] = [
                ...merged[merged.length - 1],
                ...group,
            ];
        } else {
            merged.push(group);
        }

        lastKey = key;
    }

    return merged;
}
