import { Clapperboard } from 'lucide-react';
import { useSyncExternalStore } from 'react';

export type Media = {
    // A path under /public, e.g. /landing/scan.mp4. Leave it out until the
    // clip exists and a labelled placeholder is shown instead.
    src?: string;
    alt: string;
    // What the clip should show, so the placeholder says what to record.
    shotList: string;
};

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(REDUCED_MOTION);

    query.addEventListener('change', onChange);

    return () => query.removeEventListener('change', onChange);
}

// A short looping clip in a frame. Video plays on its own, silently, which
// is a fraction of the size of a GIF. If the viewer has asked their device
// for less motion, it waits for them to press play.
export default function FeatureMedia({ media }: { media: Media }) {
    const reduceMotion = useSyncExternalStore(
        subscribe,
        () => window.matchMedia(REDUCED_MOTION).matches,
        () => false,
    );
    const isVideo = media.src && /\.(mp4|webm)$/i.test(media.src);

    return (
        <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
            {media.src && isVideo ? (
                <video
                    src={media.src}
                    aria-label={media.alt}
                    autoPlay={!reduceMotion}
                    loop={!reduceMotion}
                    controls={reduceMotion}
                    muted
                    playsInline
                    preload={reduceMotion ? 'metadata' : 'auto'}
                    className="aspect-video w-full object-cover"
                />
            ) : media.src ? (
                <img
                    src={media.src}
                    alt={media.alt}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                />
            ) : (
                <div className="flex aspect-video flex-col items-center justify-center gap-3 bg-muted/60 p-6 text-center">
                    <Clapperboard className="size-10 text-muted-foreground" />
                    <p className="text-sm font-medium">Clip goes here</p>
                    <p className="max-w-sm text-xs text-muted-foreground">
                        {media.shotList}
                    </p>
                </div>
            )}
        </div>
    );
}
