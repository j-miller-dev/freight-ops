import { useEffect, useRef } from 'react';

/**
 * Runs `callback` every `intervalMs` while the tab is visible, and once more
 * immediately when it becomes visible again after being hidden. A tablet
 * left face-down or backgrounded on a bench stops polling the server for a
 * screen nobody is looking at, instead of quietly refreshing it forever.
 */
export function usePolling(callback: () => void, intervalMs: number) {
    const savedCallback = useRef(callback);

    useEffect(() => {
        savedCallback.current = callback;
    }, [callback]);

    useEffect(() => {
        let id: ReturnType<typeof setInterval> | null = null;

        function start() {
            if (id === null) {
                id = setInterval(() => savedCallback.current(), intervalMs);
            }
        }

        function stop() {
            if (id !== null) {
                clearInterval(id);
                id = null;
            }
        }

        function onVisibilityChange() {
            if (document.hidden) {
                stop();
            } else {
                savedCallback.current();
                start();
            }
        }

        if (!document.hidden) {
            start();
        }

        document.addEventListener('visibilitychange', onVisibilityChange);

        return () => {
            stop();
            document.removeEventListener(
                'visibilitychange',
                onVisibilityChange,
            );
        };
    }, [intervalMs]);
}
