import { Siren } from 'lucide-react';

// Takes the place of the sticker: loud enough to read from arm's length.
export default function MustTravelBanner() {
    return (
        <p
            role="alert"
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-destructive px-4 py-3 text-2xl font-black tracking-wide text-white"
        >
            <Siren className="size-8 shrink-0" />
            MUST TRAVEL
        </p>
    );
}
