import { Head, Link } from '@inertiajs/react';
import { Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { recentDepots } from '@/lib/last-place';
import { cn } from '@/lib/utils';

type Destination = {
    id: string;
    code: string;
    name: string;
    open_count: number;
    next_departs_at: string | null;
};

type Props = {
    destinations: Destination[];
};

// Past this many places, a row of letters appears so one is a tap or two away.
const LETTERS_FROM = 8;

function clock(value: string | null): string | null {
    return value
        ? new Date(value).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
          })
        : null;
}

function Tile({ destination }: { destination: Destination }) {
    const next = clock(destination.next_departs_at);

    return (
        <Link
            href={`/loading/depots/${destination.id}`}
            className="flex min-h-32 flex-col items-center justify-center rounded-2xl border bg-card p-3 text-center shadow-xs transition hover:border-primary hover:shadow-md active:scale-[0.97]"
        >
            <span className="text-4xl font-bold tracking-wide text-primary">
                {destination.code}
            </span>
            <span className="mt-1 text-sm text-muted-foreground">
                {destination.name}
            </span>
            <span className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                {destination.open_count}{' '}
                {destination.open_count === 1 ? 'trailer' : 'trailers'}
                {next && (
                    <span className="flex items-center gap-1 font-normal text-muted-foreground">
                        <Clock className="size-3.5" /> {next}
                    </span>
                )}
            </span>
        </Link>
    );
}

// Only places with an open trailer. Soonest departure first, this device's
// recent places pinned on top, and a big letter row to jump to one when there
// are many: no pages to flick through with gloves on.
export default function LoadingDestinations({ destinations }: Props) {
    const [letter, setLetter] = useState<string | null>(null);
    const [order, setOrder] = useState<'soonest' | 'az'>('soonest');

    const letters = useMemo(
        () =>
            Array.from(
                new Set(destinations.map((place) => place.code.charAt(0))),
            ).sort(),
        [destinations],
    );

    const recent = useMemo(() => {
        const ids = new Set(destinations.map((place) => place.id));

        return recentDepots()
            .filter((entry) => ids.has(entry.id))
            .map((entry) => destinations.find((place) => place.id === entry.id))
            .filter((place): place is Destination => place !== undefined);
    }, [destinations]);

    const shown = useMemo(() => {
        const list = destinations.filter(
            (place) => letter === null || place.code.startsWith(letter),
        );

        return [...list].sort((a, b) =>
            order === 'az'
                ? a.code.localeCompare(b.code)
                : (a.next_departs_at ?? '9999').localeCompare(
                      b.next_departs_at ?? '9999',
                  ) || a.code.localeCompare(b.code),
        );
    }, [destinations, letter, order]);

    return (
        <>
            <Head title="Load PUD" />

            <PageHeader
                title="Load PUD"
                subtitle="Where is this load going?"
                backHref="/dashboard"
            />

            {destinations.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">
                    No trailers are open to load today.
                </p>
            ) : (
                <div className="space-y-5">
                    {recent.length > 0 && letter === null && (
                        <section className="space-y-2">
                            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                Your places
                            </p>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {recent.map((place) => (
                                    <Tile key={place.id} destination={place} />
                                ))}
                            </div>
                        </section>
                    )}

                    {destinations.length > LETTERS_FROM && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant={
                                    letter === null ? 'default' : 'outline'
                                }
                                className="h-12 min-w-14 rounded-xl text-base"
                                onClick={() => setLetter(null)}
                            >
                                All {destinations.length}
                            </Button>
                            {letters.map((value) => (
                                <Button
                                    key={value}
                                    variant={
                                        letter === value ? 'default' : 'outline'
                                    }
                                    className="h-12 min-w-12 rounded-xl text-lg font-bold"
                                    onClick={() =>
                                        setLetter(
                                            letter === value ? null : value,
                                        )
                                    }
                                >
                                    {value}
                                </Button>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            {letter === null
                                ? 'Open trailers'
                                : `Places starting with ${letter}`}
                        </p>
                        {destinations.length > 3 && (
                            <div className="flex gap-1">
                                {(
                                    [
                                        ['soonest', 'Leaving soonest'],
                                        ['az', 'A to Z'],
                                    ] as const
                                ).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setOrder(value)}
                                        className={cn(
                                            'h-10 rounded-full border px-4 text-sm font-medium',
                                            order === value
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'bg-card',
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                        {shown.map((destination) => (
                            <Tile
                                key={destination.id}
                                destination={destination}
                            />
                        ))}
                    </div>
                </div>
            )}
        </>
    );
}
