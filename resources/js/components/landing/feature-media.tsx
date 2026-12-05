import { Clapperboard } from 'lucide-react';

export type Media = {
    // A path under /public, e.g. /landing/scan-flow.mp4 or /landing/scan-flow.gif.
    // Leave it out until the clip exists and a labelled placeholder is shown.
    src?: string;
    alt: string;
    // What the clip should show, so the placeholder says what to record.
    shotList: string;
};

// A short looping clip (mp4/webm autoplays silently) or a GIF, in a frame.
export default function FeatureMedia({ media }: { media: Media }) {
    const isVideo = media.src && /\.(mp4|webm)$/i.test(media.src);

    return (
        <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
            {media.src && isVideo ? (
                <video
                    src={media.src}
                    aria-label={media.alt}
                    autoPlay
                    muted
                    loop
                    playsInline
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
