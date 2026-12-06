import { useState } from 'react';

const KEY = 'freight.unitLabels';

/**
 * Whether the A/B/C trailer labelling strip shows on the loading screen. It is
 * an add-on, off by default: it takes room that a tablet needs for scanning, and
 * most trailers never need it. The choice is remembered on this device.
 */
export function useUnitLabels(): [boolean, (value: boolean) => void] {
    const [on, setOnState] = useState(() => {
        try {
            return window.localStorage.getItem(KEY) === '1';
        } catch {
            return false;
        }
    });

    function setOn(value: boolean) {
        setOnState(value);

        try {
            window.localStorage.setItem(KEY, value ? '1' : '0');
        } catch {
            // Private mode: the choice just won't stick between visits.
        }
    }

    return [on, setOn];
}
