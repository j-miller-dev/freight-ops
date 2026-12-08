import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getJson } from '@/lib/http';
import { isFinished } from '@/types/must-travel';
import type { MustTravelRow } from '@/types/must-travel';

const POLL_MS = 20_000;

const canPickUp = (row: MustTravelRow) => row.in_bay > 0 && !isFinished(row);

/**
 * The must travels for this trailer's destinations. Tells the loader when there
 * is one in the bay they have not heard about yet.
 */
export function useManifestMustTravels(manifestId: string) {
    const [rows, setRows] = useState<MustTravelRow[]>([]);
    const announced = useRef(new Set<string>());

    const refresh = useCallback(async () => {
        try {
            const { data } = await getJson<{ data: MustTravelRow[] }>(
                `/loading/manifests/${manifestId}/must-travels`,
            );
            setRows(data);

            const inBay = data.filter(canPickUp);

            if (inBay.some((row) => !announced.current.has(row.id))) {
                toast.warning(
                    `${inBay.length} must travel ${inBay.length === 1 ? 'connote is' : 'connotes are'} in the bay`,
                );
            }

            inBay.forEach((row) => announced.current.add(row.id));
        } catch {
            // Offline or signed out: keep what is on screen and try again.
        }
    }, [manifestId]);

    useEffect(() => {
        const first = setTimeout(() => void refresh(), 0);
        const id = setInterval(() => void refresh(), POLL_MS);

        return () => {
            clearTimeout(first);
            clearInterval(id);
        };
    }, [refresh]);

    return {
        rows,
        refresh,
        // The badge: connotes with something a loader can pick up right now.
        inBayCount: rows.filter(canPickUp).length,
    };
}
