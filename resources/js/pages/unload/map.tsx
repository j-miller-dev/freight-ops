import { Head } from '@inertiajs/react';
import { MapPin, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import PageHeader from '@/components/page-header';
import { Input } from '@/components/ui/input';
import YardGrid from '@/components/unload/yard-grid';
import { cn } from '@/lib/utils';
import type { YardArea, YardDestination } from '@/types/yard';

type Props = { areas: YardArea[]; destinations: YardDestination[] };

// For a new starter or anyone unsure: pick where the freight is going and the
// map shows exactly where to drop it. The admin keeps the map current.
export default function YardMapPage({ areas, destinations }: Props) {
    const [query, setQuery] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const shown = useMemo(() => {
        const needle = query.trim().toLowerCase();

        return destinations.filter(
            (destination) =>
                needle === '' ||
                destination.code.toLowerCase().includes(needle) ||
                destination.name.toLowerCase().includes(needle),
        );
    }, [destinations, query]);

    const selected = areas.find((area) => area.id === selectedId) ?? null;
    const unplaced = areas.filter(
        (area) => area.row === null || area.col === null,
    );

    function pickDestination(destination: YardDestination) {
        const bay = areas.find(
            (area) =>
                area.type === 'bay' && area.destination_id === destination.id,
        );

        setSelectedId(bay?.id ?? null);
    }

    return (
        <>
            <Head title="Yard map" />
            <PageHeader
                title="Where does it go?"
                subtitle="Pick where the freight is going"
                backHref="/unload"
            />

            <div className="relative mb-4">
                <Search className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Type a depot, e.g. SYD"
                    className="h-12 pl-10 text-base"
                    aria-label="Find a destination"
                />
            </div>

            <div className="mb-6 flex flex-wrap gap-2">
                {shown.map((destination) => {
                    const active = selected?.destination_id === destination.id;

                    return (
                        <button
                            key={destination.id}
                            type="button"
                            onClick={() => pickDestination(destination)}
                            className={cn(
                                'rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95',
                                active
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'bg-card',
                            )}
                        >
                            {destination.code}
                        </button>
                    );
                })}
                {shown.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No bay is set up for that. Ask a scaler.
                    </p>
                )}
            </div>

            {selected && (
                <div
                    role="status"
                    className="mb-6 flex items-start gap-3 rounded-2xl bg-primary px-4 py-4 text-primary-foreground"
                >
                    <MapPin className="mt-0.5 size-7 shrink-0" />
                    <div>
                        <p className="text-xl font-bold">
                            {selected.destination_code
                                ? `Freight for ${selected.destination_code} goes to ${selected.code}`
                                : selected.code}
                        </p>
                        <p className="opacity-90">{selected.name}</p>
                        {selected.note && (
                            <p className="mt-1 text-sm opacity-90">
                                {selected.note}
                            </p>
                        )}
                    </div>
                </div>
            )}

            <YardGrid
                areas={areas}
                highlightId={selectedId}
                onSelect={(area) =>
                    setSelectedId(area.id === selectedId ? null : area.id)
                }
            />

            {unplaced.length > 0 && (
                <div className="mt-6">
                    <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Not on the map yet
                    </p>
                    <ul className="flex flex-wrap gap-2 text-sm">
                        {unplaced.map((area) => (
                            <li
                                key={area.id}
                                className="rounded-full border px-3 py-1"
                            >
                                {area.code} ·{' '}
                                {area.destination_code ?? area.type_label}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </>
    );
}
