import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

// A landscape tablet is about 1024 x 768 CSS pixels. The app runs inside an
// iframe of that size so its layout, breakpoints and touch-sized controls
// behave as they do on the real device.
const TABLET = { width: 1024, height: 768 };
// Need room for the tablet plus its bezel before a frame makes sense.
const MIN_VIEWPORT = { width: 1180, height: 860 };

function wideScreenWithMouse(): boolean {
    return (
        window.innerWidth >= MIN_VIEWPORT.width &&
        window.innerHeight >= MIN_VIEWPORT.height &&
        window.matchMedia('(pointer: fine)').matches
    );
}

type Props = { enabled: boolean; children: ReactNode };

// Demo only: an operator signed in on a desktop sees the app on a tablet.
// Anyone on a real tablet or phone, and every other role, sees it plain.
export default function DemoTabletFrame({ enabled, children }: Props) {
    const inside = window.self !== window.top;
    const [framed, setFramed] = useState(
        () => enabled && !inside && wideScreenWithMouse(),
    );

    useEffect(() => {
        if (!enabled || inside) {
            return;
        }

        const check = () => setFramed(wideScreenWithMouse());

        window.addEventListener('resize', check);

        return () => window.removeEventListener('resize', check);
    }, [enabled, inside]);

    // A different role signed in inside the frame: take over the whole window.
    useEffect(() => {
        if (inside && !enabled) {
            window.top!.location.href = window.location.href;
        }
    }, [inside, enabled]);

    if (!framed) {
        return <>{children}</>;
    }

    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-muted p-6">
            <div className="rounded-[2.5rem] bg-zinc-900 p-4 shadow-2xl ring-1 ring-black/40">
                <iframe
                    title="Operator tablet demo"
                    src={window.location.href}
                    style={TABLET}
                    className="block rounded-2xl border-0 bg-background"
                />
            </div>
            <p className="text-sm text-muted-foreground">
                Operator demo, shown the way it looks on a landscape tablet.
            </p>
        </div>
    );
}
