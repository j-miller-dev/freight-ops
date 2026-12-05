import { useState } from 'react';
import { toast } from 'sonner';
import { postJson } from '@/lib/http';

/**
 * Marks a loaded pallet as a bulk IBC, so a scaler knows an EIP sticker has to
 * be written up. Remembers which pallets were flagged this visit so the button
 * can show it is done and cannot be tapped twice.
 */
export function useFlagIbc(manifestId: string) {
    const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
    const [busyId, setBusyId] = useState<string | null>(null);

    async function flag(handlingUnitId: string) {
        setBusyId(handlingUnitId);

        try {
            await postJson(
                `/loading/manifests/${manifestId}/pallets/${handlingUnitId}/ibc`,
            );
            setFlagged((current) => new Set(current).add(handlingUnitId));
            toast.success('Scaler told - this IBC needs an EIP sticker.');
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusyId(null);
        }
    }

    return { flagged, busyId, flag };
}
