import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { formatWeight } from '@/lib/format-weight';
import type { DgWeight } from '@/types/loading';

/**
 * Pops a callout the moment a trailer goes over the placard threshold, while
 * someone is looking at it. Silent on first render (the banner already says
 * so) and when it is already over, so it only speaks at the crossing.
 */
export function useDgOverCallout(dgWeight: DgWeight): void {
    const wasOver = useRef(dgWeight.over);

    useEffect(() => {
        if (dgWeight.over && !wasOver.current) {
            toast.warning(
                `Over ${formatWeight(dgWeight.threshold_kg)} of dangerous goods`,
                {
                    description: `${formatWeight(dgWeight.kg)} declared. The trailer needs its placards added or flipped.`,
                    duration: 10_000,
                },
            );
        }

        wasOver.current = dgWeight.over;
    }, [dgWeight.over, dgWeight.kg, dgWeight.threshold_kg]);
}
