import { Head } from '@inertiajs/react';
import { Printer, TriangleAlert } from 'lucide-react';
import DgDiamond from '@/components/loading/dg-diamond';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { formatWeight } from '@/lib/format-weight';
import { cn } from '@/lib/utils';

type MapItem = {
    barcode: string;
    is_dg: boolean;
    dg_class: string | null;
    un_number: string | null;
    name: string | null;
    quantity_kg: number | null;
    is_food: boolean;
    connote: string;
    level: 'floor' | 'top';
};

type Unit = {
    unit: number;
    rows: number;
    cells: Record<string, MapItem[]>;
};

type DgMapData = {
    manifest_number: string;
    service_date: string;
    origin_code: string | null;
    destination_code: string | null;
    trailer_label: string;
    trailer_type: string;
    status: string;
    closed_at: string | null;
    dg_total: number;
    dg_classes: string[];
    units: Unit[];
    unplaced_dg: MapItem[];
};

const LETTERS = 'ABCDEFGH';

// One bay on the trailer: the dangerous goods stand out, other freight is a quiet grey block.
function Cell({ items }: { items: MapItem[] }) {
    if (items.length === 0) {
        return (
            <div className="h-20 min-w-14 flex-1 rounded border border-dashed border-foreground/20" />
        );
    }

    const dg = items.filter((item) => item.is_dg);
    const food = items.some((item) => item.is_food);

    return (
        <div
            className={cn(
                'flex h-20 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded border-2 px-0.5 text-center',
                dg.length > 0
                    ? 'border-red-600 bg-red-50 print:bg-red-50'
                    : 'border-foreground/25 bg-muted/60',
            )}
        >
            {dg.length > 0 ? (
                <>
                    <div className="flex">
                        {dg.slice(0, 2).map((item) => (
                            <DgDiamond
                                key={item.barcode}
                                cls={item.dg_class ?? ''}
                                size={30}
                            />
                        ))}
                    </div>
                    <span className="text-[10px] leading-tight font-bold">
                        {dg
                            .map((item) => item.un_number)
                            .filter(Boolean)
                            .join(' ')}
                    </span>
                    {items.some((item) => item.level === 'top') && (
                        <span className="text-[9px] font-semibold tracking-wide uppercase">
                            top
                        </span>
                    )}
                </>
            ) : (
                <span className="text-[10px] text-muted-foreground">
                    {items.length} {items.length === 1 ? 'pallet' : 'pallets'}
                </span>
            )}
            {food && (
                <span className="rounded bg-green-600 px-1 text-[9px] font-bold text-white">
                    FOOD
                </span>
            )}
        </div>
    );
}

export default function DgMap({ map }: { map: DgMapData }) {
    const dgRows: (MapItem & { where: string })[] = [];

    for (const unit of map.units) {
        for (const [cell, items] of Object.entries(unit.cells)) {
            const [row, side] = cell.split('-');

            for (const item of items.filter((candidate) => candidate.is_dg)) {
                dgRows.push({
                    ...item,
                    where: `Trailer ${LETTERS[unit.unit - 1] ?? unit.unit} · row ${row} · ${side === 'driver' ? 'driver side' : 'passenger side'}${item.level === 'top' ? ' · top' : ''}`,
                });
            }
        }
    }

    return (
        <>
            <Head title={`DG map ${map.manifest_number}`} />
            <div className="print:hidden">
                <PageHeader
                    title="Dangerous goods map"
                    subtitle={map.manifest_number}
                    actions={
                        <Button onClick={() => window.print()}>
                            <Printer /> Print
                        </Button>
                    }
                />
            </div>

            <div className="mx-auto max-w-5xl space-y-4 rounded-3xl border bg-card p-5 print:max-w-none print:rounded-none print:border-0 print:p-0">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-foreground pb-1">
                    <div>
                        <p className="text-xl font-bold tracking-tight">
                            Dangerous goods map
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {map.manifest_number} · {map.trailer_label} ·{' '}
                            {map.trailer_type}
                            {map.origin_code &&
                                map.destination_code &&
                                ` · ${map.origin_code} to ${map.destination_code}`}
                        </p>
                    </div>
                    <p className="text-sm">
                        {map.closed_at
                            ? `Closed ${new Date(map.closed_at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`
                            : 'Not closed yet: positions may still change'}
                    </p>
                </div>

                {map.dg_total === 0 ? (
                    <p className="rounded-2xl bg-success/15 px-4 py-3 font-medium">
                        No dangerous goods on this trailer.
                    </p>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center gap-3">
                            <p className="font-semibold">
                                {map.dg_total} dangerous goods{' '}
                                {map.dg_total === 1 ? 'pallet' : 'pallets'},
                                class {map.dg_classes.join(', ')}
                            </p>
                            <div className="flex">
                                {map.dg_classes.map((cls) => (
                                    <DgDiamond key={cls} cls={cls} size={34} />
                                ))}
                            </div>
                        </div>

                        <div className="space-y-4">
                            {map.units.map((unit) => (
                                <div
                                    key={unit.unit}
                                    className="break-inside-avoid space-y-1"
                                >
                                    <p className="text-sm font-semibold">
                                        Trailer{' '}
                                        {LETTERS[unit.unit - 1] ?? unit.unit}
                                    </p>
                                    <div className="flex items-stretch gap-2">
                                        <div className="flex w-14 shrink-0 flex-col justify-around text-center text-[10px] font-semibold text-muted-foreground uppercase">
                                            <span>Passenger</span>
                                            <span>Driver</span>
                                        </div>
                                        <div className="flex-1 space-y-1 rounded-xl border-2 border-foreground/70 p-1.5">
                                            {(
                                                ['passenger', 'driver'] as const
                                            ).map((side) => (
                                                <div
                                                    key={side}
                                                    className="flex gap-1"
                                                >
                                                    {Array.from(
                                                        { length: unit.rows },
                                                        (_, index) => (
                                                            <Cell
                                                                key={index}
                                                                items={
                                                                    unit.cells[
                                                                        `${index + 1}-${side}`
                                                                    ] ?? []
                                                                }
                                                            />
                                                        ),
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        <div className="flex w-10 shrink-0 items-center justify-center text-[10px] font-semibold text-muted-foreground uppercase [writing-mode:vertical-rl]">
                                            Rear
                                        </div>
                                    </div>
                                    <p className="pl-16 text-[10px] text-muted-foreground uppercase">
                                        Front (cab) to rear, row 1 first
                                    </p>
                                </div>
                            ))}
                        </div>

                        {map.unplaced_dg.length > 0 && (
                            <p className="flex items-center gap-2 rounded-2xl bg-warning/20 px-4 py-3 text-sm font-medium">
                                <TriangleAlert className="size-4" />
                                {map.unplaced_dg.length} dangerous goods{' '}
                                {map.unplaced_dg.length === 1
                                    ? 'pallet has'
                                    : 'pallets have'}{' '}
                                no position on the trailer yet:{' '}
                                {map.unplaced_dg
                                    .map((item) => item.connote)
                                    .join(', ')}
                            </p>
                        )}

                        <table className="w-full border-collapse text-xs">
                            <thead>
                                <tr className="bg-muted/50 text-left">
                                    <th className="border px-1.5 py-1">
                                        Class
                                    </th>
                                    <th className="border px-1.5 py-1">
                                        UN / name
                                    </th>
                                    <th className="border px-1.5 py-1">
                                        Connote
                                    </th>
                                    <th className="border px-1.5 py-1">Qty</th>
                                    <th className="border px-1.5 py-1">
                                        Position
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {dgRows.map((item) => (
                                    <tr key={item.barcode}>
                                        <td className="border px-1.5 py-1">
                                            {item.dg_class}
                                        </td>
                                        <td className="border px-1.5 py-1">
                                            {[item.un_number, item.name]
                                                .filter(Boolean)
                                                .join(' · ') || '-'}
                                        </td>
                                        <td className="border px-1.5 py-1">
                                            {item.connote}
                                        </td>
                                        <td className="border px-1.5 py-1">
                                            {item.quantity_kg === null
                                                ? '-'
                                                : formatWeight(
                                                      item.quantity_kg,
                                                  )}
                                        </td>
                                        <td className="border px-1.5 py-1">
                                            {item.where}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </>
                )}
            </div>
        </>
    );
}
