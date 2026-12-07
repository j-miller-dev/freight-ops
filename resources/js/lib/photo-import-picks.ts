import { groupShots, sortShots } from '@/lib/photo-grouping';
import type { ImportItem, PlateSuggestion } from '@/types/photos';

// In the quick read, only the photos at the ends of each run are looked at:
// the number photo is shot first or last.
const ENDS_LOOKED_AT = 2;

/** The strongest number read among a group's photos. */
export function bestSuggestion(
    ids: string[],
    suggestions: Record<string, PlateSuggestion>,
): PlateSuggestion | null {
    let best: PlateSuggestion | null = null;

    for (const id of ids) {
        const found = suggestions[id];

        if (found && (best === null || found.score > best.score)) {
            best = found;
        }
    }

    return best;
}

/** The first and last few photos of each time-based run. */
export function endsOfRuns(items: ImportItem[], gap: number): ImportItem[] {
    const byId = new Map(items.map((item) => [item.id, item]));
    const runs = groupShots(
        sortShots(
            items.map((item) => ({
                id: item.id,
                takenAt: item.takenAt,
                name: item.file.name,
            })),
        ),
        gap,
    );
    const picked = new Set<string>();

    for (const run of runs) {
        for (const shot of [
            ...run.slice(0, ENDS_LOOKED_AT),
            ...run.slice(-ENDS_LOOKED_AT),
        ]) {
            picked.add(shot.id);
        }
    }

    return [...picked].map((id) => byId.get(id) as ImportItem);
}
