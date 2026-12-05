import { Head, Link } from '@inertiajs/react';
import {
    Clock,
    OctagonAlert,
    PackageSearch,
    ShieldAlert,
    ShieldCheck,
    TriangleAlert,
    Truck,
    Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useOperationsOverview } from '@/hooks/use-operations-overview';
import { formatWeight } from '@/lib/format-weight';
import { postJson } from '@/lib/http';
import { cn } from '@/lib/utils';
import type {
    OperationsSummary,
    OverviewException,
    OverviewManifest,
    OverviewTrailerFault,
} from '@/types/admin';
import type { HoldingLane, HoldingLaneStatus } from '@/types/unload';

const LANE_STYLE: Record<
    HoldingLaneStatus,
    { chip: string; icon: typeof TriangleAlert }
> = {
    overdue: { chip: 'bg-destructive text-white', icon: TriangleAlert },
    opportunity: { chip: 'bg-warning text-warning-foreground', icon: Clock },
    settled: { chip: 'bg-muted text-muted-foreground', icon: PackageSearch },
};

function Panel({
    title,
    count,
    children,
}: {
    title: string;
    count: number;
    children: ReactNode;
}) {
    return (
        <section className="rounded-3xl border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold tracking-tight">{title}</h2>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm font-semibold tabular-nums">
                    {count}
                </span>
            </div>
            {children}
        </section>
    );
}

function Empty({ children }: { children: ReactNode }) {
    return (
        <p className="py-6 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

function ManifestRow({ manifest }: { manifest: OverviewManifest }) {
    return (
        <Link
            href={`/admin/manifests/${manifest.id}`}
            className="flex items-center gap-3 border-t px-1 py-3 text-sm first:border-t-0"
        >
            <span
                className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full',
                    manifest.ready_to_close
                        ? 'bg-success text-success-foreground'
                        : 'bg-muted text-muted-foreground',
                )}
            >
                <Truck className="size-4" />
            </span>

            <span className="min-w-0 flex-1">
                <span className="block font-bold">
                    {manifest.manifest_number}
                    {manifest.trailer_name && (
                        <span className="font-normal text-muted-foreground">
                            {' '}
                            · {manifest.trailer_name}
                        </span>
                    )}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                    {manifest.destination_codes.join(', ') || 'No destination'}
                    {manifest.departs_at &&
                        ` · departs ${new Date(manifest.departs_at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`}
                </span>
            </span>

            <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                <span className="block">
                    {manifest.consignments_complete}/
                    {manifest.consignments_total} consignments
                </span>
                {manifest.dg_total > 0 && (
                    <span className="mt-0.5 flex items-center justify-end gap-1">
                        <ShieldCheck className="size-3" />
                        {manifest.dg_verified}/{manifest.dg_total} DG
                    </span>
                )}
                {manifest.dg_over_threshold && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 font-bold text-white">
                        <ShieldAlert className="size-3" />
                        DG {formatWeight(manifest.dg_declared_kg)} · placards
                    </span>
                )}
            </span>
        </Link>
    );
}

function LaneRow({ lane }: { lane: HoldingLane }) {
    const { chip, icon: Icon } = LANE_STYLE[lane.status];

    return (
        <Link
            href={`/unload/holding-lanes/${lane.id}`}
            className="flex items-center gap-3 border-t px-1 py-3 text-sm first:border-t-0"
        >
            <span
                className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full',
                    chip,
                )}
            >
                <Icon className="size-4" />
            </span>

            <span className="min-w-0 flex-1">
                <span className="block font-bold">{lane.code}</span>
                <span className="block truncate text-xs text-muted-foreground">
                    {lane.reasons[0] ?? 'Settled'}
                </span>
            </span>

            <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {lane.pallet_count}/{lane.capacity} pallets
            </span>
        </Link>
    );
}

function ExceptionRow({ exception }: { exception: OverviewException }) {
    return (
        <div className="flex items-center gap-3 border-t px-1 py-3 text-sm first:border-t-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
                <OctagonAlert className="size-4" />
            </span>

            <span className="min-w-0 flex-1">
                <span className="block font-bold">
                    {exception.connote_number ?? exception.barcode}
                    {exception.category_label && (
                        <span className="font-normal text-muted-foreground">
                            {' '}
                            · {exception.category_label}
                        </span>
                    )}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                    {[
                        exception.location_code &&
                            `in ${exception.location_code}`,
                        exception.reported_by &&
                            `reported by ${exception.reported_by}`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    {exception.note && ` · "${exception.note}"`}
                </span>
            </span>
        </div>
    );
}

function FaultRow({
    fault,
    onResolve,
    resolving,
}: {
    fault: OverviewTrailerFault;
    onResolve: (fault: OverviewTrailerFault) => void;
    resolving: boolean;
}) {
    return (
        <div className="flex items-center gap-3 border-t px-1 py-3 text-sm first:border-t-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
                <Wrench className="size-4" />
            </span>

            <span className="min-w-0 flex-1">
                <span className="block font-bold">
                    {fault.trailer_label}
                    <span className="font-normal text-muted-foreground">
                        {' '}
                        · {fault.category_label}
                    </span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                    {[
                        fault.manifest_number &&
                            `manifest ${fault.manifest_number}`,
                        fault.reported_by && `reported by ${fault.reported_by}`,
                        fault.has_photo && 'photo attached',
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    {fault.note && ` · "${fault.note}"`}
                </span>
            </span>

            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 rounded-xl"
                disabled={resolving}
                onClick={() => onResolve(fault)}
            >
                Resolved
            </Button>
        </div>
    );
}

export default function AdminOperations({
    summary: initial,
}: {
    summary: OperationsSummary;
}) {
    const { summary, refresh } = useOperationsOverview(initial);
    const [resolvingId, setResolvingId] = useState<string | null>(null);
    const openLanes = summary.holding_lanes.filter(
        (lane) => lane.status !== 'settled',
    );

    async function resolveFault(fault: OverviewTrailerFault) {
        setResolvingId(fault.id);

        try {
            await postJson(`/admin/trailer-faults/${fault.id}/resolve`);
            refresh();
        } catch {
            toast.error('Could not mark the fault resolved. Try again.');
        } finally {
            setResolvingId(null);
        }
    }

    return (
        <>
            <Head title="Operations overview" />

            <PageHeader
                title="Operations overview"
                subtitle="Everything that needs a scaler's attention, in one place"
                backHref="/dashboard"
            />

            <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Open manifests" count={summary.manifests.length}>
                    {summary.manifests.length === 0 ? (
                        <Empty>No open manifests.</Empty>
                    ) : (
                        summary.manifests.map((manifest) => (
                            <ManifestRow
                                key={manifest.id}
                                manifest={manifest}
                            />
                        ))
                    )}
                </Panel>

                <Panel
                    title="Holding lanes needing attention"
                    count={openLanes.length}
                >
                    {openLanes.length === 0 ? (
                        <Empty>Every holding lane is settled.</Empty>
                    ) : (
                        openLanes.map((lane) => (
                            <LaneRow key={lane.id} lane={lane} />
                        ))
                    )}
                </Panel>

                <Panel
                    title="Unresolved exceptions"
                    count={summary.exceptions.length}
                >
                    {summary.exceptions.length === 0 ? (
                        <Empty>No exceptions right now.</Empty>
                    ) : (
                        summary.exceptions.map((exception) => (
                            <ExceptionRow
                                key={exception.id}
                                exception={exception}
                            />
                        ))
                    )}
                </Panel>

                <Panel
                    title="Trailer faults"
                    count={summary.trailer_faults.length}
                >
                    {summary.trailer_faults.length === 0 ? (
                        <Empty>No open trailer faults.</Empty>
                    ) : (
                        summary.trailer_faults.map((fault) => (
                            <FaultRow
                                key={fault.id}
                                fault={fault}
                                onResolve={(f) => void resolveFault(f)}
                                resolving={resolvingId === fault.id}
                            />
                        ))
                    )}
                </Panel>
            </div>
        </>
    );
}
