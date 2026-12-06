import { useState } from 'react';
import { toast } from 'sonner';
import { deleteJson, postJson } from '@/lib/http';

/**
 * Marks a loaded pallet as a bulk IBC, so a scaler knows an EIP sticker has to
 * be written up, and takes it back if it was tapped by mistake. Remembers
 * which pallets are flagged this visit so the button shows the right state.
 */
export function useFlagIbc(manifestId: string) {
    const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
    const [busyId, setBusyId] = useState<string | null>(null);

    function url(handlingUnitId: string) {
        return `/loading/manifests/${manifestId}/pallets/${handlingUnitId}/ibc`;
    }

    async function flag(handlingUnitId: string) {
        setBusyId(handlingUnitId);

        try {
            await postJson(url(handlingUnitId));
            setFlagged((current) => new Set(current).add(handlingUnitId));
            toast.success('Scaler told - this IBC needs an EIP sticker.', {
                action: {
                    label: 'Undo',
                    onClick: () => void unflag(handlingUnitId),
                },
            });
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusyId(null);
        }
    }

    async function unflag(handlingUnitId: string) {
        setBusyId(handlingUnitId);

        try {
            await deleteJson(url(handlingUnitId));
            setFlagged((current) => {
                const next = new Set(current);
                next.delete(handlingUnitId);

                return next;
            });
            toast.success('IBC flag removed. The scaler was un-told.');
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusyId(null);
        }
    }

    return { flagged, busyId, flag, unflag };
}
