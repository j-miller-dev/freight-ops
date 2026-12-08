import { Head, usePoll } from '@inertiajs/react';
import { Apple, Ruler, Siren, Star } from 'lucide-react';
import { useState } from 'react';
import DgDiamond from '@/components/loading/dg-diamond';
import PageHeader from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Group = {
    sender_name: string;
    destination_code: string;
    pallets: number;
    weight_kg: number;
    new_last_hour: number;
    must_travel: number;
    oversize: number;
    longest_cm: number | null;
    damaged: number;
    dg_pallets: number;
    dg_classes: string[];
    has_food: boolean;
    priority: boolean;
    locations: { code: string; pallets: number }[];
};

type Props = {
    stock: {
        totals: {
            pallets: number;
            must_travel: number;
            oversize: number;
            dg: number;
            new_last_hour: number;
        };
        groups: Group[];
    };
};

type Filter = 'all' | 'must_travel' | 'oversize' | 'dg';

const POLL_MS = 20_000;

const MATCHES: Record<Filter, (group: Group) => boolean> = {
    all: () => true,
    must_travel: (group) => group.must_travel > 0,
    oversize: (group) => group.oversize > 0,
    dg: (group) => group.dg_pallets > 0,
};

function pallets(count: number): string {
    return `${count} ${count === 1 ? 'pallet' : 'pallets'}`;
}

export default function DepotStockPage({ stock }: Props) {
    const [filter, setFilter] = useState<Filter>('all');
    const [destination, setDestination] = useState<string | null>(null);

    usePoll(POLL_MS, { only: ['stock'] });

    const destinations = Array.from(
        new Set(stock.groups.map((group) => group.destination_code)),
    ).sort();
    const shown = stock.groups.filter(
        (group) =>
            MATCHES[filter](group) &&
            (destination === null || group.destination_code === destination),
    );
    const tiles: { value: Filter; label: string; count: number }[] = [
        { value: 'all', label: 'In depot', count: stock.totals.pallets },
        {
            value: 'must_travel',
            label: 'Must travel',
            count: stock.totals.must_travel,
        },
        { value: 'oversize', label: 'Oversize', count: stock.totals.oversize },
        { value: 'dg', label: 'Dangerous goods', count: stock.totals.dg },
    ];

    return (
        <>
            <Head title="In the depot" />

            <PageHeader
                title="In the depot"
                subtitle={`Waiting to load · ${stock.totals.new_last_hour} new this hour`}
                backHref="/dashboard"
            />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {tiles.map((tile) => (
                    <button
                        key={tile.value}
                        type="button"
                        aria-pressed={filter === tile.value}
                        onClick={() => setFilter(tile.value)}
                        className={cn(
                            'rounded-2xl border p-4 text-left',
                            filter === tile.value
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-card',
                        )}
                    >
                        <span className="block text-4xl font-bold tabular-nums">
                            {tile.count}
                        </span>
                        <span className="block text-sm font-medium">
                            {tile.label}
                        </span>
                    </button>
                ))}
            </div>

            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                {[null, ...destinations].map((code) => (
                    <button
                        key={code ?? 'all'}
                        type="button"
                        aria-pressed={destination === code}
                        onClick={() => setDestination(code)}
                        className={cn(
                            'h-11 min-w-14 shrink-0 rounded-full border px-4 font-semibold',
                            destination === code
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-card',
                        )}
                    >
                        {code ?? 'All places'}
                    </button>
                ))}
            </div>

            {shown.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">
                    Nothing like that is in the depot right now.
                </p>
            ) : (
                <ul className="mt-4 grid gap-3 lg:grid-cols-2">
                    {shown.map((group) => (
                        <li
                            key={`${group.sender_name}-${group.destination_code}`}
                            className="rounded-2xl border bg-card p-4"
                        >
                            <div className="flex items-start gap-4">
                                <p className="w-14 shrink-0 text-center">
                                    <span className="block text-3xl font-bold tabular-nums">
                                        {group.pallets}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {group.pallets === 1
                                            ? 'pallet'
                                            : 'pallets'}
                                    </span>
                                </p>

                                <div className="min-w-0 flex-1">
                                    <p className="text-lg leading-tight font-bold">
                                        {group.sender_name}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        to {group.destination_code} ·{' '}
                                        {group.weight_kg.toLocaleString()} kg
                                        {group.new_last_hour > 0 &&
                                            ` · ${group.new_last_hour} new`}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {group.locations
                                            .map(
                                                (location) =>
                                                    `${location.code}: ${location.pallets}`,
                                            )
                                            .join(' · ')}
                                    </p>

                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                        {group.must_travel > 0 && (
                                            <Badge
                                                variant="destructive"
                                                className="gap-1"
                                            >
                                                <Siren className="size-3.5" />
                                                {group.must_travel} must travel
                                            </Badge>
                                        )}
                                        {group.priority && (
                                            <Badge className="gap-1 bg-amber-500 text-white">
                                                <Star className="size-3.5" />
                                                Priority
                                            </Badge>
                                        )}
                                        {group.oversize > 0 && (
                                            <Badge className="gap-1 bg-warning text-warning-foreground">
                                                <Ruler className="size-3.5" />
                                                {pallets(group.oversize)}{' '}
                                                oversize
                                                {group.longest_cm !== null &&
                                                    `, up to ${(group.longest_cm / 100).toFixed(1)} m`}
                                            </Badge>
                                        )}
                                        {group.damaged > 0 && (
                                            <Badge variant="destructive">
                                                {group.damaged} damaged
                                            </Badge>
                                        )}
                                        {group.dg_classes.map((cls) => (
                                            <DgDiamond
                                                key={cls}
                                                cls={cls}
                                                size={28}
                                            />
                                        ))}
                                        {group.has_food && (
                                            <Apple
                                                className="size-5 text-success"
                                                aria-label="Food"
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}
