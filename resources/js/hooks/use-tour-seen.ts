// Bumped when the tour is rewritten, so everyone sees the new one once.
const PREFIX = 'freight.tourSeen.v2.';

// Whether this browser has already been shown the tour for this role. It is
// a habit of the device/browser, not the account, so it lives here rather
// than on the server - the same tablet can be handed to a different loader
// without re-showing it, but a different browser always starts fresh.
export function hasSeenTour(role: string): boolean {
    try {
        return window.localStorage.getItem(PREFIX + role) === '1';
    } catch {
        return false;
    }
}

export function markTourSeen(role: string): void {
    try {
        window.localStorage.setItem(PREFIX + role, '1');
    } catch {
        // Private mode: it'll just show again next visit.
    }
}
