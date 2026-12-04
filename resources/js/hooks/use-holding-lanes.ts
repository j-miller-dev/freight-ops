import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '@/hooks/use-polling';
import { getJson } from '@/lib/http';
import type { HoldingLane } from '@/types/unload';

const POLL_MS = 30_000;

/** Holding lanes with freight in them, polled so a runner doesn't have to remember to check. */
export function useHoldingLanes() {
    const [lanes, setLanes] = useState<HoldingLane[]>([]);
    const active = useRef(true);

    const refresh = useCallback(() => {
        getJson<{ data: HoldingLane[] }>('/unload/holding-lanes')
            .then((json) => active.current && setLanes(json.data))
            .catch(() => undefined);
    }, []);

    useEffect(() => {
        active.current = true;
        refresh();

        return () => {
            active.current = false;
        };
    }, [refresh]);

    usePolling(refresh, POLL_MS);

    return { lanes, refresh };
}
