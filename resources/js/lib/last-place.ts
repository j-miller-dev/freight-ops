const PLACE_KEY = 'freight.lastPlace';
const RECENT_KEY = 'freight.recentDepots';
// A shift, so a loader back from a break lands where they were; the next day starts fresh.
const MAX_AGE_MS = 16 * 60 * 60 * 1000;

type Place = { username: string; path: string; at: number };
export type RecentDepot = { id: string; code: string };

function read<T>(key: string): T | null {
    try {
        const raw = window.localStorage.getItem(key);

        return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
        return null;
    }
}

function write(key: string, value: unknown): void {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Private mode: the loader just finds their place by hand next time.
    }
}

// Which trailer or place list this device's loader was last on. A habit of the
// device, kept here and never a credential.
export function rememberPlace(username: string, path: string): void {
    if (!/^\/loading\/(manifests|depots)\/[0-9a-f-]{36}$/i.test(path)) {
        return;
    }

    write(PLACE_KEY, { username, path, at: Date.now() } satisfies Place);
}

/** The path to go back to for this person, if they were on a loading page this shift. */
export function lastPlaceFor(username: string): string | null {
    const place = read<Place>(PLACE_KEY);

    if (
        place === null ||
        place.username.toLowerCase() !== username.toLowerCase() ||
        Date.now() - place.at > MAX_AGE_MS
    ) {
        return null;
    }

    return place.path;
}

/** The places this device loaded for most recently, newest first. */
export function recentDepots(): RecentDepot[] {
    return read<RecentDepot[]>(RECENT_KEY) ?? [];
}

export function rememberDepot(depot: RecentDepot): void {
    const others = recentDepots().filter((entry) => entry.id !== depot.id);

    write(RECENT_KEY, [depot, ...others].slice(0, 4));
}
