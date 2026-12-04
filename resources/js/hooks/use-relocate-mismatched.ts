import { useState } from 'react';
import { postJson } from '@/lib/http';

export type RelocateChoice = 'dock' | 'bay';

type RelocateResult = {
    locationCode: string;
    locationName: string | null;
};

type RelocateResponse = {
    data: {
        location: { id: string; code: string; name: string | null };
    };
};

/**
 * Sends a pallet the loader found in the wrong bay back to where it
 * belongs - the dock it came from, or the bay for its real destination -
 * after they decline to load it onto a trailer that doesn't serve that
 * destination. Kept separate from the scan hook: it only ever fires after
 * a destination-mismatch warning is declined, never as part of a scan.
 */
export function useRelocateMismatched(manifestId: string) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function relocate(
        barcode: string,
        choice: RelocateChoice,
    ): Promise<RelocateResult | null> {
        setBusy(true);
        setError('');

        try {
            const json = await postJson<RelocateResponse>(
                `/loading/manifests/${manifestId}/relocate-mismatched`,
                {
                    barcode,
                    choice,
                    client_event_id: crypto.randomUUID(),
                    occurred_at: new Date().toISOString(),
                },
            );

            return {
                locationCode: json.data.location.code,
                locationName: json.data.location.name,
            };
        } catch (relocateError) {
            setError((relocateError as Error).message);

            return null;
        } finally {
            setBusy(false);
        }
    }

    return { relocate, busy, error };
}
