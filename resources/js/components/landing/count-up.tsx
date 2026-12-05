import { useEffect, useState } from 'react';
import { useInView } from '@/hooks/use-in-view';

// Counts from zero to `value` the first time it is seen.
export default function CountUp({
    value,
    suffix = '',
    prefix = '',
    durationMs = 1400,
}: {
    value: number;
    suffix?: string;
    prefix?: string;
    durationMs?: number;
}) {
    const { ref, inView } = useInView<HTMLSpanElement>(0.5);
    const [shown, setShown] = useState(0);

    useEffect(() => {
        if (!inView) {
            return;
        }

        // With reduced motion asked for there is no count: the first frame lands on the value.
        const duration = window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 0
            : durationMs;

        const start = performance.now();
        let frame = 0;

        const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / Math.max(duration, 1));
            // Ease out so it settles instead of stopping dead.
            setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));

            if (progress < 1) {
                frame = requestAnimationFrame(tick);
            }
        };

        frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [inView, value, durationMs]);

    return (
        <span ref={ref} className="tabular-nums">
            {prefix}
            {shown.toLocaleString()}
            {suffix}
        </span>
    );
}
