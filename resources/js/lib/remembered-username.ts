const KEY = 'freight.lastUsername';

// Which account last signed in on this device, so the login screen can jump
// straight to the PIN instead of asking for a username a loader types every
// single shift. It is a habit of the device, not the account - stored here
// rather than on the server, and never treated as a credential.
export function getRememberedUsername(): string {
    try {
        return window.localStorage.getItem(KEY) ?? '';
    } catch {
        return '';
    }
}

export function rememberUsername(username: string): void {
    try {
        window.localStorage.setItem(KEY, username);
    } catch {
        // Private mode: it'll just ask again next time.
    }
}

export function forgetRememberedUsername(): void {
    try {
        window.localStorage.removeItem(KEY);
    } catch {
        // Nothing to forget if it never stuck in the first place.
    }
}
