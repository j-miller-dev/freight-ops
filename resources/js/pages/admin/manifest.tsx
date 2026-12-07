import { Head, router } from '@inertiajs/react';
import { Clock, Truck } from 'lucide-react';
import ConsignmentsCard from '@/components/admin/manifest/consignments-card';
import type { Consignment } from '@/components/admin/manifest/consignments-card';
import DgQuantitiesCard from '@/components/admin/manifest/dg-quantities-card';
import type { DgPallet } from '@/components/admin/manifest/dg-quantities-card';
import DriverCard from '@/components/admin/manifest/driver-card';
import MessageCrewCard from '@/components/admin/manifest/message-crew-card';
import type { CrewMember } from '@/components/admin/manifest/message-crew-card';
import PaperworkCard from '@/components/admin/manifest/paperwork-card';
import type { Paperwork } from '@/components/admin/manifest/paperwork-card';
import Section from '@/components/admin/manifest/section';
import DepartureBadge from '@/components/loading/departure-badge';
import DgPlacardBanner from '@/components/loading/dg-placard-banner';
import PageHeader from '@/components/page-header';
import { useDgOverCallout } from '@/hooks/use-dg-over-callout';
import { usePolling } from '@/hooks/use-polling';
import { formatWeight } from '@/lib/format-weight';
import { cn } from '@/lib/utils';
import type { DgWeight } from '@/types/loading';

const CREW_POLL_MS = 15_000;

type Props = {
    manifest: {
        id: string;
        manifest_number: string;
        service_date: string;
        status: string;
        departs_at: string | null;
        origin: string | null;
        destination: string | null;
        destination_name: string | null;
        trailer_type: string;
        pallet_count: number;
        loading_finished: { at: string; by: string | null } | null;
        closed: { at: string; by: string | null } | null;
    };
    trailer: {
        name: string | null;
        registration: string | null;
        is_contractor: boolean;
        operator: string | null;
    };
    driver: {
        name: string | null;
        phone: string | null;
        dg_licence: boolean;
    };
    dg_weight: DgWeight;
    paperwork: Paperwork;
    dg_items: DgPallet[];
    equipment: { key: string; label: string; count: number }[];
    crew: CrewMember[];
    consignments: Consignment[];
};

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-4 border-b pb-2 last:border-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
        </div>
    );
}

export default function AdminManifest({
    manifest,
    trailer,
    driver,
    dg_weight: dgWeight,
    paperwork,
    dg_items: dgItems,
    equipment,
    crew,
    consignments,
}: Props) {
    useDgOverCallout(dgWeight);

    // Only the crew list changes under the page, so only refetch that.
    usePolling(() => router.reload({ only: ['crew'] }), CREW_POLL_MS);

    const usedEquipment = equipment.filter((item) => item.count > 0);

    const complete = consignments.filter(
        (row) => row.on_trailer >= row.item_count,
    ).length;

    return (
        <>
            <Head title={`Manifest ${manifest.manifest_number}`} />

            <PageHeader
                title={manifest.manifest_number}
                subtitle={`${manifest.origin ?? '—'} → ${manifest.destination ?? '—'} · ${new Date(manifest.service_date).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}`}
                backHref="/admin/operations"
                actions={
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <span
                            className={cn(
                                'rounded-full px-3 py-1 text-sm font-semibold uppercase',
                                manifest.status === 'open'
                                    ? 'bg-success/15 text-success'
                                    : 'bg-muted text-muted-foreground',
                            )}
                        >
                            {manifest.status}
                        </span>
                        <DepartureBadge
                            departsAt={manifest.departs_at}
                            compact
                        />
                    </div>
                }
            />

            <DgPlacardBanner dgWeight={dgWeight} showMissing />

            <div className="grid gap-4 md:grid-cols-3">
                <Section title="Trailer" icon={Truck}>
                    <dl className="space-y-2">
                        <Field
                            label="Trailer"
                            value={trailer.name ?? 'Not set'}
                        />
                        <Field
                            label="Registration"
                            value={trailer.registration ?? 'Not set'}
                        />
                        <Field
                            label="Owner"
                            value={
                                trailer.is_contractor
                                    ? `Contractor${trailer.operator ? ` · ${trailer.operator}` : ''}`
                                    : 'Own fleet'
                            }
                        />
                        <Field label="Config" value={manifest.trailer_type} />
                        <Field
                            label="Pallets"
                            value={String(manifest.pallet_count)}
                        />
                    </dl>
                </Section>

                <DriverCard manifestId={manifest.id} driver={driver} />

                <PaperworkCard manifestId={manifest.id} paperwork={paperwork} />

                <Section title="Progress" icon={Clock}>
                    <dl className="space-y-2">
                        <Field
                            label="Dangerous goods weight"
                            value={`${formatWeight(dgWeight.kg)} of ${formatWeight(dgWeight.threshold_kg)}`}
                        />
                        <Field
                            label="Consignments complete"
                            value={`${complete} of ${consignments.length}`}
                        />
                        <Field
                            label="Loading finished"
                            value={
                                manifest.loading_finished
                                    ? `${new Date(manifest.loading_finished.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${manifest.loading_finished.by ? ` · ${manifest.loading_finished.by}` : ''}`
                                    : 'Not yet'
                            }
                        />
                        <Field
                            label="Dispatched"
                            value={
                                manifest.closed
                                    ? `${new Date(manifest.closed.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${manifest.closed.by ? ` · ${manifest.closed.by}` : ''}`
                                    : 'Not yet'
                            }
                        />
                    </dl>
                    {usedEquipment.length > 0 && (
                        <div className="border-t pt-3">
                            <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                Equipment
                            </p>
                            <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
                                {usedEquipment.map((item) => (
                                    <li
                                        key={item.key}
                                        className="flex justify-between"
                                    >
                                        <span>{item.label}</span>
                                        <span className="font-semibold tabular-nums">
                                            {item.count}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </Section>
            </div>

            {dgItems.length > 0 && (
                <DgQuantitiesCard
                    dgWeight={dgWeight}
                    manifestId={manifest.id}
                    dgItems={dgItems}
                />
            )}

            <MessageCrewCard crew={crew} manifestId={manifest.id} />

            <ConsignmentsCard consignments={consignments} />
        </>
    );
}
