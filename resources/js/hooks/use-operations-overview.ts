import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '@/hooks/use-polling';
import { getJson } from '@/lib/http';
import type { OperationsSummary } from '@/types/admin';

const POLL_MS = 30_000;
const URL = '/admin/operations/data';

/** The operations overview, refreshed on an interval so it stays current without being reopened. */
export function useOperationsOverview(initial: OperationsSummary) {
    const [summary, setSummary] = useState(initial);
    const active = useRef(true);

    useEffect(() => {
        active.current = true;

        return () => {
            active.current = false;
        };
    }, []);

    usePolling(() => {
        getJson<{ data: OperationsSummary }>(URL)
            .then((json) => active.current && setSummary(json.data))
            .catch(() => undefined);
    }, POLL_MS);

    const refresh = useCallback(() => {
        getJson<{ data: OperationsSummary }>(URL)
            .then((json) => active.current && setSummary(json.data))
            .catch(() => undefined);
    }, []);

    return { summary, refresh };
}
