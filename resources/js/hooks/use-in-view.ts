import { useEffect, useRef, useState } from 'react';

/**
 * True once the element has scrolled into view (and stays true), so entrance
 * animations play when the reader gets to them. With reduced motion asked
 * for, it is true straight away and nothing animates in.
 */
export function useInView<T extends Element>(threshold = 0.25) {
    const ref = useRef<T>(null);
    const [inView, setInView] = useState(false);

    useEffect(() => {
        const element = ref.current;

        if (
            !element ||
            typeof IntersectionObserver === 'undefined' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            setInView(true);

            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setInView(true);
                    observer.disconnect();
                }
            },
            { threshold },
        );
        observer.observe(element);

        return () => observer.disconnect();
    }, [threshold]);

    return { ref, inView };
}
