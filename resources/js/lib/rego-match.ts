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
 * One trailer can carry several numbers in a single field ("LH43061 / LH43062"
 * for the A and B trailers). Splits those apart; a plate written with spaces
 * ("YV 56 RP") is left whole.
 */
export function splitIdentifiers(value: string | null): string[] {
    if (!value) {
        return [];
    }

    return value
        .split(/\s*(?:[/,&+;|]|\band\b)\s*/i)
        .map((part) => part.trim())
        .filter((part) => normalisePlate(part).length >= 3);
}

/**
 * A linehaul number like "LH43062" is often painted without its letters, as
 * just "43062". Returns those digits, or null for anything else (plates such
 * as "YV56RP" or "09148S" have no bare form).
 */
export function bareNumber(identifier: string): string | null {
    const match = identifier.trim().match(/^[A-Za-z]{1,3}[\s-]?(\d{5,6})$/);

    return match ? match[1] : null;
}

/** How well the digits-only form of a number appears as a word of its own in the text. */
function bareScore(text: string, bare: string): number {
    const wanted = normalisePlate(bare);
    let best = 0;

    for (const word of text.split(/[^A-Za-z0-9]+/)) {
        const folded = normalisePlate(word);

        if (
            folded.length >= wanted.length - 1 &&
            folded.length <= wanted.length + 1
        ) {
            // Slightly under a full match: bare digits are less certain than letters and digits.
            best = Math.max(best, similarity(folded, wanted) * 0.95);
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

        for (const raw of candidate.identifiers) {
            for (const identifier of splitIdentifiers(raw)) {
                const plate = normalisePlate(identifier);
                let score = scoreWithin(haystack, plate);
                const bare = bareNumber(identifier);

                if (bare !== null) {
                    score = Math.max(score, bareScore(text, bare));
                }

                if (best === null || score > best.score) {
                    best = { id: candidate.id, matched: identifier, score };
                }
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
