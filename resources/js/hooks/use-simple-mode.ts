import { useState } from 'react';

// Roles that already need the full toolkit day to day, so they start with
// everything showing rather than needing to discover "More" first.
const OPERATIONS_ROLES = ['scaler', 'supervisor', 'admin'];

function storageKey(role: string): string {
    return `freight.simpleMode.${role}`;
}

/**
 * Whether the loading screen should hide its less-often-needed actions
 * behind a "More" sheet - on by default for loaders, who mostly just need
 * to scan, off by default for scalers/supervisors/admins. Either can flip
 * it; the choice is remembered per device, not forced on anyone.
 */
export function useSimpleMode(
    role: string,
): [boolean, (value: boolean) => void] {
    const [simple, setSimpleState] = useState(() => {
        try {
            const stored = window.localStorage.getItem(storageKey(role));

            if (stored !== null) {
                return stored === '1';
            }
        } catch {
            // Fall through to the role-based default.
        }

        return !OPERATIONS_ROLES.includes(role);
    });

    function setSimple(value: boolean) {
        setSimpleState(value);

        try {
            window.localStorage.setItem(storageKey(role), value ? '1' : '0');
        } catch {
            // Private mode: the choice just won't stick between visits.
        }
    }

    return [simple, setSimple];
}
