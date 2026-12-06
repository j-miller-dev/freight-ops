import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '@/hooks/use-polling';
import { getJson } from '@/lib/http';
import type { OperationsFilters, OperationsSummary } from '@/types/admin';

const POLL_MS = 30_000;
const BASE = '/admin/operations/data';

function urlFor(filters: OperationsFilters): string {
    return `${BASE}?${new URLSearchParams({ ...filters }).toString()}`;
}

/** The operations overview, refreshed on an interval so it stays current without being reopened. */
export function useOperationsOverview(
    initial: OperationsSummary,
    filters: OperationsFilters,
) {
    const [summary, setSummary] = useState(initial);
    const active = useRef(true);

    useEffect(() => {
        active.current = true;

        return () => {
            active.current = false;
        };
    }, []);

    const refresh = useCallback(() => {
        getJson<{ data: OperationsSummary }>(urlFor(filters))
            .then((json) => active.current && setSummary(json.data))
            .catch(() => undefined);
    }, [filters]);

    usePolling(refresh, POLL_MS);

    // A different filter shows its manifests straight away, not at the next poll.
    useEffect(() => {
        refresh();
    }, [refresh]);

    return { summary, refresh };
}
