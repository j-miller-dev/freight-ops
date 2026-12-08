import { Head, Link } from '@inertiajs/react';
import {
    Lock,
    LockOpen,
    OctagonAlert,
    ShieldAlert,
    ShieldCheck,
    Truck,
    Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import DestinationPicker from '@/components/destination-picker';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useOperationsOverview } from '@/hooks/use-operations-overview';
import { formatWeight } from '@/lib/format-weight';
import { postJson } from '@/lib/http';
import { rememberMyArea } from '@/lib/my-area';
import { loadMyDestinations, parseDestinations } from '@/lib/my-destinations';
import { cn } from '@/lib/utils';
import type {
    OperationsFilters,
    OperationsSummary,
    OverviewDepot,
    OverviewException,
    OverviewManifest,
    OverviewTrailerFault,
} from '@/types/admin';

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
        <section className="min-w-0 rounded-3xl border bg-card p-4">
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

function ManifestRow({
    manifest,
    onToggle,
    busy,
}: {
    manifest: OverviewManifest;
    onToggle: (manifest: OverviewManifest) => void;
    busy: boolean;
}) {
    const closed = manifest.status === 'closed';

    return (
        <div
            className={cn(
                'flex items-center gap-2 border-t first:border-t-0',
                closed && 'opacity-60',
            )}
        >
            <Link
                href={`/admin/manifests/${manifest.id}`}
                className="flex min-w-0 flex-1 items-center gap-3 px-1 py-3 text-sm"
            >
                <span
                    className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-full',
                        closed
                            ? 'bg-muted text-muted-foreground'
                            : manifest.ready_to_close
                              ? 'bg-success text-success-foreground'
                              : 'bg-muted text-muted-foreground',
                    )}
                >
                    {closed ? (
                        <Lock className="size-4" />
                    ) : (
                        <Truck className="size-4" />
                    )}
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
                        {closed && (
                            <span className="ml-2 rounded-full bg-foreground px-2 py-0.5 text-xs font-bold text-background">
                                CLOSED
                            </span>
                        )}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                        {manifest.destination_codes.join(', ') ||
                            'No destination'}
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
                            DG {formatWeight(manifest.dg_declared_kg)} ·
                            placards
                        </span>
                    )}
                </span>
            </Link>

            <Button
                type="button"
                variant={closed ? 'outline' : 'ghost'}
                size="sm"
                className="h-9 shrink-0 rounded-xl"
                disabled={busy}
                onClick={() => onToggle(manifest)}
                aria-label={
                    closed
                        ? `Reopen ${manifest.manifest_number}`
                        : `Close ${manifest.manifest_number}`
                }
            >
                {closed ? <LockOpen /> : <Lock />}
                {closed ? 'Reopen' : 'Close'}
            </Button>
        </div>
    );
}

function ExceptionRow({
    exception,
    busy,
    onDamage,
}: {
    exception: OverviewException;
    busy: boolean;
    onDamage: (exception: OverviewException, step: 'attend' | 'clear') => void;
}) {
    return (
        <div className="flex flex-wrap items-center gap-3 border-t px-1 py-3 text-sm first:border-t-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
                <OctagonAlert className="size-4" />
            </span>

            <span className="min-w-0 flex-1 basis-40">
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
                        exception.attended_by &&
                            `${exception.attended_by} is on it`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    {exception.note && ` · "${exception.note}"`}
                </span>
            </span>

            {exception.photo_urls.slice(0, 2).map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                    <img
                        src={url}
                        alt="Damage"
                        loading="lazy"
                        className="size-12 shrink-0 rounded-lg object-cover"
                    />
                </a>
            ))}

            {exception.damaged && !exception.attended_by && (
                <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() => onDamage(exception, 'attend')}
                >
                    I&apos;m on it
                </Button>
            )}
            {exception.damaged && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onDamage(exception, 'clear')}
                >
                    OK to send
                </Button>
            )}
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

            {fault.photo_url && (
                <a href={fault.photo_url} target="_blank" rel="noreferrer">
                    <img
                        src={fault.photo_url}
                        alt="Fault"
                        loading="lazy"
                        className="size-12 shrink-0 rounded-lg object-cover"
                    />
                </a>
            )}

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
    filters: initialFilters,
    depots,
}: {
    summary: OperationsSummary;
    filters: OperationsFilters;
    depots: OverviewDepot[];
}) {
    // A link that names places wins; otherwise this computer's own places.
    const [filters, setFilters] = useState(() => ({
        ...initialFilters,
        destination:
            initialFilters.destination || loadMyDestinations().join(','),
    }));
    const { summary, refresh } = useOperationsOverview(initial, filters);
    const [resolvingId, setResolvingId] = useState<string | null>(null);
    const [damageBusyId, setDamageBusyId] = useState<string | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);

    // Close a trailer for any reason, or put a closed one back, without leaving the overview.
    async function toggleManifest(manifest: OverviewManifest) {
        const closing = manifest.status !== 'closed';

        if (
            closing &&
            !manifest.ready_to_close &&
            !window.confirm(
                `${manifest.manifest_number} is not finished. Close it anyway? What was outstanding is recorded.`,
            )
        ) {
            return;
        }

        setTogglingId(manifest.id);

        try {
            if (closing) {
                await postJson(`/loading/manifests/${manifest.id}/close`, {
                    acknowledged: true,
                });
            } else {
                await postJson(`/admin/manifests/${manifest.id}/reopen`);
            }

            refresh();
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Could not change that manifest.',
            );
        } finally {
            setTogglingId(null);
        }
    }

    async function updateDamage(
        exception: OverviewException,
        step: 'attend' | 'clear',
    ) {
        setDamageBusyId(exception.id);

        try {
            await postJson(`/admin/damaged-freight/${exception.id}/${step}`);
            refresh();
        } catch {
            toast.error('Could not update the damaged pallet. Try again.');
        } finally {
            setDamageBusyId(null);
        }
    }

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

            <div className="mb-4 flex flex-wrap items-end gap-3 rounded-3xl border bg-card p-4">
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        From depot
                    </span>
                    <select
                        value={filters.origin}
                        onChange={(event) =>
                            setFilters({
                                ...filters,
                                origin: event.target.value,
                            })
                        }
                        className="h-10 rounded-md border bg-background px-3"
                    >
                        <option value="">All depots</option>
                        {depots.map((depot) => (
                            <option key={depot.code} value={depot.code}>
                                {depot.code} · {depot.name}
                            </option>
                        ))}
                    </select>
                </label>
                <DestinationPicker
                    depots={depots}
                    chosen={parseDestinations(filters.destination)}
                    onChange={(codes) => {
                        void rememberMyArea(codes);
                        setFilters({
                            ...filters,
                            destination: codes.join(','),
                        });
                    }}
                />
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        From day
                    </span>
                    <input
                        type="date"
                        value={filters.from}
                        onChange={(event) =>
                            setFilters({ ...filters, from: event.target.value })
                        }
                        className="h-10 rounded-md border bg-background px-3"
                    />
                </label>
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        To day
                    </span>
                    <input
                        type="date"
                        value={filters.to}
                        onChange={(event) =>
                            setFilters({ ...filters, to: event.target.value })
                        }
                        className="h-10 rounded-md border bg-background px-3"
                    />
                </label>
                <p className="pb-2 text-sm text-muted-foreground">
                    Starts at yesterday and today. Closed trailers stay on the
                    list, marked.
                </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Manifests" count={summary.manifests.length}>
                    {summary.manifests.length === 0 ? (
                        <Empty>No manifests for these filters.</Empty>
                    ) : (
                        summary.manifests.map((manifest) => (
                            <ManifestRow
                                key={manifest.id}
                                manifest={manifest}
                                busy={togglingId === manifest.id}
                                onToggle={(m) => void toggleManifest(m)}
                            />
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
                                busy={damageBusyId === exception.id}
                                onDamage={(e, step) =>
                                    void updateDamage(e, step)
                                }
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
