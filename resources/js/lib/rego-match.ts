// A trailer can be known by more than one number: a plate, and a painted fleet
// number. Any of them in a photo identifies it.
export type RegoCandidate = { id: string; identifiers: (string | null)[] };

export type RegoMatch = { id: string; matched: string; score: number };

// Characters a camera reads for each other on a dirty plate. Both sides are
// folded to the same letter before comparing, so "TR0 1B2" matches "TRO IB2".
const LOOKALIKES: Record<string, string> = {
    O: '0',
    Q: '0',
    D: '0',
    I: '1',
    L: '1',
    Z: '2',
    S: '5',
    B: '8',
};

export function normalisePlate(text: string): string {
    return text
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .replace(/[OQDILZSB]/g, (char) => LOOKALIKES[char] ?? char);
}

function distance(a: string, b: string): number {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);

    for (let i = 1; i <= a.length; i++) {
        let previous = row[0];
        row[0] = i;

        for (let j = 1; j <= b.length; j++) {
            const saved = row[j];
            row[j] = Math.min(
                row[j] + 1,
                row[j - 1] + 1,
                previous + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
            previous = saved;
        }
    }

    return row[b.length];
}

/** 1 for identical, falling as characters differ. */
export function similarity(a: string, b: string): number {
    const longest = Math.max(a.length, b.length);

    return longest === 0 ? 0 : 1 - distance(a, b) / longest;
}

/** The best a plate of this length scores anywhere inside the text read from a photo. */
function scoreWithin(text: string, plate: string): number {
    if (text.includes(plate)) {
        return 1;
    }

    let best = 0;

    for (let length = plate.length - 1; length <= plate.length + 1; length++) {
        for (let start = 0; start + length <= text.length; start++) {
            best = Math.max(
                best,
                similarity(text.slice(start, start + length), plate),
            );
        }
    }

    return best;
}

/**
 * Which known trailer rego the text read off a photo most likely is. Only the
 * regos on today's manifests are candidates, which is what makes a rough read
 * usable. Returns null when nothing is close enough, or when two trailers
 * score too alike to pick between.
 */
export function bestRegoMatch(
    text: string,
    candidates: RegoCandidate[],
    threshold = 0.8,
): RegoMatch | null {
    const haystack = normalisePlate(text);

    if (haystack.length < 3) {
        return null;
    }

    const scored: RegoMatch[] = [];

    for (const candidate of candidates) {
        let best: RegoMatch | null = null;

        for (const identifier of candidate.identifiers) {
            const plate = normalisePlate(identifier ?? '');

            if (plate.length < 3) {
                continue;
            }

            const score = scoreWithin(haystack, plate);

            if (best === null || score > best.score) {
                best = { id: candidate.id, matched: identifier ?? '', score };
            }
        }

        if (best) {
            scored.push(best);
        }
    }

    scored.sort((a, b) => b.score - a.score);

    const [best, runnerUp] = scored;

    if (!best || best.score < threshold) {
        return null;
    }

    if (
        runnerUp &&
        runnerUp.id !== best.id &&
        best.score - runnerUp.score < 0.05
    ) {
        return null;
    }

    return best;
}
