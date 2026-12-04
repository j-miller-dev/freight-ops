import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { usePolling } from '@/hooks/use-polling';
import { getJson, postJson } from '@/lib/http';
import type { ReleaseRunBoard } from '@/types/unload';

const POLL_MS = 30_000;

/**
 * Released freight waiting to be run. Polled, and reloaded when `changes`
 * does, so a drop ticks off without waiting for the next poll.
 */
export function useReleaseRuns(changes: string) {
    const [board, setBoard] = useState<ReleaseRunBoard | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const active = useRef(true);

    const refresh = useCallback(() => {
        getJson<{ data: ReleaseRunBoard }>('/unload/release-runs')
            .then((json) => active.current && setBoard(json.data))
            .catch(() => undefined);
    }, []);

    useEffect(() => {
        active.current = true;
        refresh();

        return () => {
            active.current = false;
        };
    }, [refresh, changes]);

    usePolling(refresh, POLL_MS);

    async function act(runId: string, action: 'join' | 'leave' | 'cancel') {
        setBusyId(runId);

        try {
            const json = await postJson<{ data: ReleaseRunBoard }>(
                `/unload/release-runs/${runId}/${action}`,
            );
            setBoard(json.data);
        } catch (error) {
            toast.error((error as Error).message);
            refresh();
        } finally {
            setBusyId(null);
        }
    }

    return {
        board,
        busyId,
        refresh,
        join: (runId: string) => act(runId, 'join'),
        leave: (runId: string) => act(runId, 'leave'),
        cancel: (runId: string) => act(runId, 'cancel'),
    };
}
