import { Head } from '@inertiajs/react';
import { Printer } from 'lucide-react';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';

type EquipmentRow = { key: string; label: string; count: number };

type DgRow = {
    barcode: string;
    dg_class: string;
    un_number: string | null;
    proper_shipping_name: string | null;
    connote_number: string;
    position: {
        unit: number;
        row: number;
        side: string;
        level: string;
    } | null;
};

type Summary = {
    manifest_number: string;
    service_date: string;
    origin_code: string | null;
    origin_name: string | null;
    destination_code: string | null;
    destination_name: string | null;
    trailer_label: string;
    trailer_type: string;
    is_subcontractor: boolean;
    subcontractor_name: string | null;
    equipment: EquipmentRow[];
    pallet_count: number;
    dg_items: DgRow[];
    departs_at: string | null;
    loading_finished_at: string | null;
    finished_by: string | null;
    dispatched_at: string | null;
    dispatched_by: string | null;
    status: string;
};

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="font-medium">{value}</dd>
        </div>
    );
}

function when(value: string | null): string {
    if (!value) {
        return 'Not yet';
    }

    return new Date(value).toLocaleString([], {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
    });
}

export default function MovementSummary({ summary }: { summary: Summary }) {
    const usedEquipment = summary.equipment.filter((item) => item.count > 0);

    return (
        <>
            <Head title={`Movement summary ${summary.manifest_number}`} />

            <div className="print:hidden">
                <PageHeader
                    title="Movement summary"
                    subtitle={summary.manifest_number}
                    actions={
                        <Button onClick={() => window.print()}>
                            <Printer /> Print
                        </Button>
                    }
                />
            </div>

            <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border bg-card p-6 print:border-0 print:p-0 print:shadow-none">
                <div className="flex items-start justify-between gap-4 border-b pb-4">
                    <div>
                        <p className="text-2xl font-bold tracking-tight">
                            Linehaul movement summary
                        </p>
                        <p className="text-muted-foreground">
                            {summary.manifest_number} ·{' '}
                            {new Date(summary.service_date).toLocaleDateString(
                                [],
                                {
                                    weekday: 'long',
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric',
                                },
                            )}
                        </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-sm font-semibold uppercase">
                        {summary.status}
                    </span>
                </div>

                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <Field
                        label="Origin"
                        value={
                            summary.origin_name
                                ? `${summary.origin_code} · ${summary.origin_name}`
                                : (summary.origin_code ?? 'Unknown')
                        }
                    />
                    <Field
                        label="Destination"
                        value={
                            summary.destination_name
                                ? `${summary.destination_code} · ${summary.destination_name}`
                                : (summary.destination_code ?? 'Unknown')
                        }
                    />
                    <Field label="Trailer" value={summary.trailer_label} />
                    <Field label="Config" value={summary.trailer_type} />
                    <Field
                        label="Subcontractor"
                        value={
                            summary.is_subcontractor
                                ? (summary.subcontractor_name ?? 'Yes')
                                : 'No'
                        }
                    />
                    <Field
                        label="Pallet count"
                        value={String(summary.pallet_count)}
                    />
                </dl>

                <div>
                    <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Ancillary equipment
                    </p>
                    {usedEquipment.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            None used.
                        </p>
                    ) : (
                        <table className="w-full text-sm">
                            <tbody>
                                {usedEquipment.map((item) => (
                                    <tr
                                        key={item.key}
                                        className="border-t first:border-t-0"
                                    >
                                        <td className="py-1.5">{item.label}</td>
                                        <td className="py-1.5 text-right font-semibold tabular-nums">
                                            {item.count}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {summary.dg_items.length > 0 && (
                    <div className="break-inside-avoid">
                        <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Dangerous goods on board - where to find them
                        </p>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="py-1.5 font-medium">
                                        Connote
                                    </th>
                                    <th className="py-1.5 font-medium">
                                        Class
                                    </th>
                                    <th className="py-1.5 font-medium">
                                        UN / name
                                    </th>
                                    <th className="py-1.5 font-medium">
                                        Position
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {summary.dg_items.map((item) => (
                                    <tr
                                        key={item.barcode}
                                        className="border-b last:border-b-0"
                                    >
                                        <td className="py-1.5">
                                            {item.connote_number}
                                        </td>
                                        <td className="py-1.5">
                                            {item.dg_class}
                                        </td>
                                        <td className="py-1.5">
                                            {[
                                                item.un_number,
                                                item.proper_shipping_name,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') || '—'}
                                        </td>
                                        <td className="py-1.5">
                                            {item.position
                                                ? `Unit ${item.position.unit} · row ${item.position.row} · ${item.position.side} · ${item.position.level}`
                                                : 'Not placed'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <dl className="grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-3">
                    <Field
                        label="ETD"
                        value={
                            summary.departs_at
                                ? when(summary.departs_at)
                                : 'Not set'
                        }
                    />
                    <Field
                        label="Loading finished"
                        value={[
                            when(summary.loading_finished_at),
                            summary.finished_by,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    />
                    <Field
                        label="Dispatched"
                        value={[
                            when(summary.dispatched_at),
                            summary.dispatched_by,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    />
                </dl>
            </div>
        </>
    );
}
