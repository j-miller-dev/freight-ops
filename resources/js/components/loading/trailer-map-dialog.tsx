import { ArrowRight, Check, ShieldCheck, Truck } from 'lucide-react';
import { useState } from 'react';
import DgDiamond from '@/components/loading/dg-diamond';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    levelName,
    positionLabel,
    sideName,
    unitName,
} from '@/lib/trailer-types';
import { cn } from '@/lib/utils';
import type {
    DgItem,
    TrailerPosition,
    TrailerTypeOption,
} from '@/types/loading';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    trailer: TrailerTypeOption;
    items: DgItem[];
    active: DgItem | null;
    onActiveChange: (id: string) => void;
    // Resolves true when the position was saved.
    onPlace: (
        item: DgItem,
        position: TrailerPosition | null,
    ) => Promise<boolean>;
    // The pallet that was just scanned, when the dialog opened because of it.
    justLoaded: DgItem | null;
    autoOpen: boolean;
    onAutoOpenChange: (value: boolean) => void;
    canVerify: boolean;
    // Resolves true once verified.
    onVerify: (item: DgItem) => Promise<boolean>;
};

const SIDES: TrailerPosition['side'][] = ['D', 'P'];
// The top deck first, so the map reads like looking at the trailer from the side.
const DECKS: { level: TrailerPosition['level']; name: string }[] = [
    { level: 2, name: 'Top' },
    { level: 1, name: 'Floor' },
];

function samePosition(a: TrailerPosition | null, b: TrailerPosition): boolean {
    return (
        a !== null &&
        a.unit === b.unit &&
        a.row === b.row &&
        a.side === b.side &&
        a.level === b.level
    );
}

export default function TrailerMapDialog({
    open,
    onOpenChange,
    trailer,
    items,
    active,
    onActiveChange,
    onPlace,
    justLoaded,
    autoOpen,
    onAutoOpenChange,
    canVerify,
    onVerify,
}: Props) {
    const [saving, setSaving] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const unitCount = trailer.rows.length;

    async function save(item: DgItem, position: TrailerPosition | null) {
        setSaving(true);
        const saved = await onPlace(item, position);
        setSaving(false);

        // Placing the pallet that was just scanned finishes the job.
        if (saved && position && justLoaded && item.id === justLoaded.id) {
            onOpenChange(false);
        }
    }

    async function verify(item: DgItem) {
        setVerifying(true);
        await onVerify(item);
        setVerifying(false);
    }

    function tapCell(position: TrailerPosition) {
        const occupant = items.find((item) =>
            samePosition(item.position, position),
        );

        if (occupant) {
            onActiveChange(occupant.id);

            return;
        }

        if (active) {
            void save(active, position);
        }
    }

    const cell = unitCount >= 3 ? 'h-8' : 'h-10';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[98dvh] gap-3 p-4 sm:max-w-6xl sm:p-5">
                <DialogHeader>
                    {justLoaded ? (
                        <div className="flex items-center gap-4 pr-8">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
                                <Check className="size-8" strokeWidth={3} />
                            </span>
                            <div className="min-w-0 text-left">
                                <DialogTitle className="text-xl">
                                    Dangerous goods loaded
                                </DialogTitle>
                                <DialogDescription className="text-base">
                                    {justLoaded.connote_number} · piece{' '}
                                    {justLoaded.piece_number}
                                    {' · '}Tap where it sits on the trailer.
                                </DialogDescription>
                            </div>
                            <DgDiamond cls={justLoaded.dg_class} size={56} />
                        </div>
                    ) : (
                        <>
                            <DialogTitle className="text-xl">
                                Dangerous goods on this trailer
                            </DialogTitle>
                            <DialogDescription>
                                Pick an item on the right, then tap its spot.
                            </DialogDescription>
                        </>
                    )}
                </DialogHeader>

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
                    <div className="min-w-0">
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            <Truck className="size-4" />
                            Front of vehicle
                            <ArrowRight className="size-3.5" />
                        </p>

                        <div className="space-y-2">
                            {trailer.rows.map((rowCount, unitIndex) => {
                                const rows = Array.from(
                                    { length: rowCount },
                                    (_, i) => i + 1,
                                );

                                return (
                                    <div
                                        key={unitIndex}
                                        className="rounded-xl border bg-muted/40 p-2"
                                    >
                                        <p className="mb-1 text-xs font-bold">
                                            {unitName(unitCount, unitIndex)}
                                        </p>

                                        <div className="overflow-x-auto">
                                            <div
                                                className="grid min-w-[26rem] items-stretch gap-x-1 gap-y-0.5"
                                                style={{
                                                    gridTemplateColumns: `2.75rem 1.25rem repeat(${rowCount}, minmax(0, 1fr))`,
                                                }}
                                            >
                                                {DECKS.map((deck) => (
                                                    <Deck
                                                        key={deck.level}
                                                        deck={deck}
                                                        unit={unitIndex + 1}
                                                        rows={rows}
                                                        items={items}
                                                        active={active}
                                                        cell={cell}
                                                        disabled={
                                                            saving || !active
                                                        }
                                                        onTap={tapCell}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {!trailer.confirmed && (
                            <p className="mt-2 text-center text-xs text-muted-foreground">
                                {trailer.label} layout is approximate until
                                confirmed.
                            </p>
                        )}
                    </div>

                    <div className="flex min-w-0 flex-col gap-3">
                        {!active && (
                            <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
                                No item picked yet.
                            </p>
                        )}

                        {active && (
                            <div className="rounded-2xl border-2 border-primary bg-primary/5 p-3">
                                <div className="flex items-center gap-3">
                                    <DgDiamond
                                        cls={active.dg_class}
                                        size={44}
                                    />
                                    <div className="min-w-0">
                                        <p className="font-semibold">
                                            Class {active.dg_class}
                                            {active.un_number &&
                                                ` · ${active.un_number}`}
                                        </p>
                                        <p className="truncate text-sm text-muted-foreground">
                                            {active.proper_shipping_name}
                                        </p>
                                        <p className="font-mono text-xs">
                                            {active.barcode}
                                        </p>
                                    </div>
                                </div>

                                <p
                                    className={cn(
                                        'mt-2 rounded-lg px-2 py-1 text-sm font-semibold',
                                        active.position
                                            ? 'bg-success/15 text-success'
                                            : 'bg-warning/25 text-warning-foreground',
                                    )}
                                >
                                    {active.position
                                        ? positionLabel(
                                              unitCount,
                                              active.position,
                                          )
                                        : 'Not placed yet: tap a spot on the map'}
                                </p>

                                <div className="mt-2 flex flex-wrap gap-2">
                                    {active.verified ? (
                                        <p className="flex items-center gap-1.5 text-sm font-medium text-success">
                                            <ShieldCheck className="size-4 shrink-0" />
                                            Verified by {active.verified_by}
                                        </p>
                                    ) : (
                                        canVerify && (
                                            <Button
                                                variant="success"
                                                className="h-10 rounded-xl"
                                                disabled={verifying}
                                                onClick={() =>
                                                    void verify(active)
                                                }
                                            >
                                                <ShieldCheck />
                                                Verify DG
                                            </Button>
                                        )
                                    )}

                                    {active.position && (
                                        <Button
                                            variant="outline"
                                            className="h-10 rounded-xl"
                                            disabled={saving}
                                            onClick={() =>
                                                void save(active, null)
                                            }
                                        >
                                            Clear position
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}

                        {items.length > 1 && (
                            <ul className="max-h-44 space-y-1.5 overflow-y-auto">
                                {items.map((item) => (
                                    <li key={item.id}>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onActiveChange(item.id)
                                            }
                                            aria-pressed={
                                                item.id === active?.id
                                            }
                                            className={cn(
                                                'flex w-full items-center gap-3 rounded-xl border px-3 py-1.5 text-left',
                                                item.id === active?.id &&
                                                    'border-primary bg-primary/5',
                                            )}
                                        >
                                            <DgDiamond
                                                cls={item.dg_class}
                                                size={28}
                                            />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-mono text-xs">
                                                    {item.barcode}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'block truncate text-xs',
                                                        item.position
                                                            ? 'text-muted-foreground'
                                                            : 'font-semibold text-warning-foreground',
                                                    )}
                                                >
                                                    {item.position
                                                        ? `${unitName(unitCount, item.position.unit - 1)} · row ${item.position.row} · ${sideName(item.position.side)} · ${levelName(item.position.level)}`
                                                        : 'Not placed'}
                                                </span>
                                            </span>
                                            {item.verified && (
                                                <ShieldCheck
                                                    className="size-4 shrink-0 text-success"
                                                    aria-label="DG verified"
                                                />
                                            )}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <div className="mt-auto space-y-3 pt-1">
                            <label className="flex cursor-pointer items-center gap-3 text-sm">
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={autoOpen}
                                    onClick={() => onAutoOpenChange(!autoOpen)}
                                    className={cn(
                                        'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
                                        autoOpen ? 'bg-primary' : 'bg-muted',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'absolute top-0.5 left-0.5 size-4.5 rounded-full bg-background shadow transition-transform',
                                            autoOpen && 'translate-x-5',
                                        )}
                                    />
                                </button>
                                <span className="leading-tight">
                                    Open by itself after scanning DG
                                    <span className="block text-xs text-muted-foreground">
                                        Off: use the DG tile instead.
                                    </span>
                                </span>
                            </label>

                            <Button
                                size="touch"
                                className="w-full"
                                variant={justLoaded ? 'outline' : 'default'}
                                onClick={() => onOpenChange(false)}
                            >
                                {justLoaded ? 'Skip for now' : 'Done'}
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// One deck (top or floor) of one trailer unit: a lane for each side, running
// the full length left to right, with the row number on every spot so a loader
// never has to count along from the front.
function Deck({
    deck,
    unit,
    rows,
    items,
    active,
    cell,
    disabled,
    onTap,
}: {
    deck: { level: TrailerPosition['level']; name: string };
    unit: number;
    rows: number[];
    items: DgItem[];
    active: DgItem | null;
    cell: string;
    disabled: boolean;
    onTap: (position: TrailerPosition) => void;
}) {
    return (
        <>
            <span
                className={cn(
                    'row-span-2 flex items-center justify-center rounded-md text-[11px] font-bold tracking-wide uppercase',
                    deck.level === 2
                        ? 'bg-primary/15 text-primary'
                        : 'bg-foreground/10 text-foreground/70',
                )}
            >
                {deck.name}
            </span>

            {SIDES.map((side) => (
                <Lane
                    key={side}
                    deck={deck}
                    side={side}
                    unit={unit}
                    rows={rows}
                    items={items}
                    active={active}
                    cell={cell}
                    disabled={disabled}
                    onTap={onTap}
                />
            ))}
        </>
    );
}

function Lane({
    deck,
    side,
    unit,
    rows,
    items,
    active,
    cell,
    disabled,
    onTap,
}: {
    deck: { level: TrailerPosition['level']; name: string };
    side: TrailerPosition['side'];
    unit: number;
    rows: number[];
    items: DgItem[];
    active: DgItem | null;
    cell: string;
    disabled: boolean;
    onTap: (position: TrailerPosition) => void;
}) {
    return (
        <>
            <span
                className="flex items-center justify-center text-[11px] font-bold text-muted-foreground"
                title={sideName(side)}
            >
                {side}
            </span>

            {rows.map((row) => {
                const position: TrailerPosition = {
                    unit,
                    row,
                    side,
                    level: deck.level,
                };
                const occupant = items.find((item) =>
                    samePosition(item.position, position),
                );
                const isActive =
                    occupant !== undefined && occupant.id === active?.id;
                // An unplaced pick is waiting for a spot: invite the tap.
                const inviting = !occupant && active !== null && !disabled;

                return (
                    <button
                        key={row}
                        type="button"
                        disabled={disabled && !occupant}
                        onClick={() => onTap(position)}
                        aria-label={`Row ${row}, ${sideName(side)}, ${deck.name.toLowerCase()} deck${occupant ? `, class ${occupant.dg_class}` : ', empty'}`}
                        className={cn(
                            'relative flex items-center justify-center rounded-lg border-2 transition-colors',
                            cell,
                            occupant
                                ? 'border-border bg-card'
                                : 'border-dashed bg-card/50',
                            inviting &&
                                'border-primary/50 bg-primary/5 hover:bg-primary/20',
                            !occupant && disabled && 'opacity-60',
                            isActive &&
                                'border-solid border-primary bg-primary/10 ring-2 ring-primary',
                        )}
                    >
                        <span
                            className={cn(
                                'font-bold tabular-nums',
                                occupant
                                    ? 'absolute top-0.5 left-1 text-[10px] text-muted-foreground'
                                    : 'text-sm text-muted-foreground',
                            )}
                        >
                            {row}
                        </span>
                        {occupant && (
                            <DgDiamond cls={occupant.dg_class} size={24} />
                        )}
                    </button>
                );
            })}
        </>
    );
}
