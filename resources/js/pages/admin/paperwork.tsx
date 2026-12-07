import { Head } from '@inertiajs/react';
import { CheckCircle2, ImageOff, Printer } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import PageHeader from '@/components/page-header';
import ChecklistPaper from '@/components/paperwork/checklist-paper';
import type {
    ChecklistGroups,
    ChecklistSubmission,
} from '@/components/paperwork/checklist-paper';
import DgMapPaper from '@/components/paperwork/dg-map-paper';
import type { DgMapData } from '@/components/paperwork/dg-map-paper';
import MovementSheetPaper, {
    readOnlySheet,
} from '@/components/paperwork/movement-sheet-paper';
import type { Sheet } from '@/components/paperwork/movement-sheet-paper';
import { Button } from '@/components/ui/button';
import { formatWeight } from '@/lib/format-weight';
import { cn } from '@/lib/utils';
import type { DgWeight } from '@/types/loading';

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
    equipment: { key: string; label: string; count: number }[];
    pallet_count: number;
    dg_items: {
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
    }[];
    departs_at: string | null;
    loading_finished_at: string | null;
    finished_by: string | null;
    dispatched_at: string | null;
    dispatched_by: string | null;
};

type PackPhoto = {
    id: string;
    section_label: string | null;
    taken_at: string | null;
    uploaded_by: string | null;
    source: string;
    url: string;
};

type Props = {
    summary: Summary;
    sheet: Sheet;
    map: DgMapData;
    checklist: {
        groups: ChecklistGroups;
        submission: ChecklistSubmission | null;
    };
    paperwork: {
        documents: {
            key: string;
            label: string;
            ready: boolean;
            optional: boolean;
            detail: string;
            href?: string;
        }[];
        sent: { at: string; by: string | null } | null;
    };
    dg_weight: DgWeight;
    photos: PackPhoto[];
    damage_photos: {
        id: string;
        label: string;
        taken_at: string | null;
        url: string;
    }[];
    driver: { name: string | null; phone: string | null; dg_licence: boolean };
};

function time(value: string | null): string {
    return value
        ? new Date(value).toLocaleString([], {
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
          })
        : 'Not recorded';
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-4 border-b py-1.5 text-sm last:border-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
        </div>
    );
}

// One sheet of the pack: a card on screen, its own page when printed.
function PackPage({
    title,
    children,
    first = false,
}: {
    title: string;
    children: ReactNode;
    first?: boolean;
}) {
    return (
        <section
            aria-label={title}
            className={cn(
                'mx-auto max-w-4xl overflow-x-auto rounded-3xl border bg-card p-6 print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:p-0',
                !first && 'print:break-before-page',
            )}
        >
            {children}
        </section>
    );
}

// A photo that cannot be loaded says so, instead of showing a broken icon.
function PackPhoto({ src, alt }: { src: string; alt: string }) {
    const [failed, setFailed] = useState(false);

    return failed ? (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground">
            <ImageOff className="size-5" />
            Photo unavailable
        </div>
    ) : (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="aspect-[4/3] w-full rounded-lg object-cover"
        />
    );
}

// The pack the office files for a trailer, every sheet one after the other
// (cover, movement summary, restraint checklist, DG map, photos), so the
// scaler never has to walk it across: print it here, or the office prints it
// when it lands.
export default function ManifestPaperworkPacket({
    summary,
    sheet,
    map,
    checklist,
    paperwork,
    dg_weight: dgWeight,
    photos,
    damage_photos: damagePhotos,
    driver,
}: Props) {
    const usedEquipment = summary.equipment.filter((item) => item.count > 0);
    const packContents = [
        'Cover sheet and what was checked',
        'Linehaul movement summary',
        'Load restraint checklist',
        ...(map.dg_total > 0 ? ['Dangerous goods map and schedule'] : []),
        ...(photos.length > 0 || damagePhotos.length > 0
            ? [`Photos (${photos.length + damagePhotos.length})`]
            : []),
    ];

    return (
        <>
            <Head title={`Paperwork ${summary.manifest_number}`} />

            <div className="print:hidden">
                <PageHeader
                    title="Office paperwork"
                    subtitle={summary.manifest_number}
                    actions={
                        <Button onClick={() => window.print()}>
                            <Printer /> Print
                        </Button>
                    }
                />
            </div>

            <div className="space-y-6">
                <PackPage title="Cover" first>
                    <div className="space-y-6">
                        <div className="border-b pb-4">
                            <p className="text-2xl font-bold tracking-tight">
                                Trailer paperwork · {summary.manifest_number}
                            </p>
                            <p className="text-muted-foreground">
                                {summary.origin_code} →{' '}
                                {summary.destination_code} ·{' '}
                                {new Date(
                                    summary.service_date,
                                ).toLocaleDateString()}
                            </p>
                        </div>

                        <dl className="grid gap-x-8 sm:grid-cols-2">
                            <Row
                                label="Trailer"
                                value={summary.trailer_label}
                            />
                            <Row label="Config" value={summary.trailer_type} />
                            <Row
                                label="Carrier"
                                value={
                                    summary.is_subcontractor
                                        ? (summary.subcontractor_name ??
                                          'Contractor')
                                        : 'Own fleet'
                                }
                            />
                            <Row
                                label="Driver"
                                value={driver.name ?? 'Not recorded'}
                            />
                            <Row
                                label="Driver phone"
                                value={driver.phone ?? '-'}
                            />
                            <Row
                                label="Driver DG licence"
                                value={driver.dg_licence ? 'Yes' : 'No'}
                            />
                            <Row
                                label="Pallets"
                                value={String(summary.pallet_count)}
                            />
                            <Row
                                label="Loading finished"
                                value={`${time(summary.loading_finished_at)}${summary.finished_by ? ` · ${summary.finished_by}` : ''}`}
                            />
                            <Row
                                label="Dispatched"
                                value={`${time(summary.dispatched_at)}${summary.dispatched_by ? ` · ${summary.dispatched_by}` : ''}`}
                            />
                        </dl>

                        <div>
                            <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                Equipment on the trailer
                            </p>
                            {usedEquipment.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    None used.
                                </p>
                            ) : (
                                <p className="text-sm">
                                    {usedEquipment
                                        .map(
                                            (item) =>
                                                `${item.label} × ${item.count}`,
                                        )
                                        .join(' · ')}
                                </p>
                            )}
                        </div>

                        {summary.dg_items.length > 0 && (
                            <div className="break-inside-avoid">
                                <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Dangerous goods ·{' '}
                                    {formatWeight(dgWeight.kg)} declared
                                    {dgWeight.over &&
                                        ' · OVER PLACARD THRESHOLD'}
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
                                                className="border-b last:border-0"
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
                                                        .join(' · ')}
                                                </td>
                                                <td className="py-1.5">
                                                    {item.position
                                                        ? `Unit ${item.position.unit}, row ${item.position.row}, ${item.position.side}, ${item.position.level}`
                                                        : 'Not placed'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="break-inside-avoid">
                            <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                In this pack
                            </p>
                            <ol className="list-decimal space-y-0.5 pl-5 text-sm">
                                {packContents.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ol>
                        </div>
                        <div className="break-inside-avoid">
                            <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                Checked before sending
                            </p>
                            <ul className="space-y-1 text-sm">
                                {paperwork.documents.map((document) => (
                                    <li
                                        key={document.key}
                                        className="flex items-center gap-2"
                                    >
                                        <CheckCircle2
                                            className={cn(
                                                'size-4',
                                                document.ready
                                                    ? 'text-success'
                                                    : document.optional
                                                      ? 'text-muted-foreground'
                                                      : 'text-warning',
                                            )}
                                        />
                                        {document.href ? (
                                            <a
                                                href={document.href}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-medium underline"
                                            >
                                                {document.label}
                                            </a>
                                        ) : (
                                            <span className="font-medium">
                                                {document.label}
                                            </span>
                                        )}
                                        <span className="text-muted-foreground">
                                            {document.detail}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            {paperwork.sent && (
                                <p className="mt-3 text-sm text-muted-foreground">
                                    Sent to the office {time(paperwork.sent.at)}
                                    {paperwork.sent.by
                                        ? ` by ${paperwork.sent.by}`
                                        : ''}
                                </p>
                            )}
                        </div>
                    </div>
                </PackPage>

                <PackPage title="Linehaul movement summary">
                    <MovementSheetPaper
                        summary={summary}
                        sheet={sheet}
                        state={readOnlySheet(sheet)}
                    />
                </PackPage>

                <PackPage title="Load restraint checklist">
                    <ChecklistPaper
                        manifestNumber={summary.manifest_number}
                        groups={checklist.groups}
                        submission={checklist.submission}
                    />
                </PackPage>

                {map.dg_total > 0 && (
                    <PackPage title="Dangerous goods map">
                        <DgMapPaper map={map} />
                    </PackPage>
                )}

                {(photos.length > 0 || damagePhotos.length > 0) && (
                    <PackPage title="Photos">
                        <div className="space-y-6">
                            {photos.length > 0 && (
                                <div>
                                    <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Trailer photos
                                        <span className="flex items-center gap-1 text-success normal-case">
                                            <CheckCircle2 className="size-4" />
                                            {photos.length}{' '}
                                            {photos.length === 1
                                                ? 'photo'
                                                : 'photos'}{' '}
                                            added to the pack
                                        </span>
                                    </p>
                                    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                                        {photos.map((photo) => (
                                            <li
                                                key={photo.id}
                                                className="break-inside-avoid space-y-0.5"
                                            >
                                                <PackPhoto
                                                    src={photo.url}
                                                    alt={
                                                        photo.section_label ??
                                                        'Trailer photo'
                                                    }
                                                />
                                                <p className="text-[11px] leading-tight">
                                                    {photo.section_label ??
                                                        'Photo'}
                                                    {photo.source === 'qr' &&
                                                        ' · phone'}
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {damagePhotos.length > 0 && (
                                <div>
                                    <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Damage and fault photos
                                    </p>
                                    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                                        {damagePhotos.map((photo) => (
                                            <li
                                                key={photo.id}
                                                className="break-inside-avoid space-y-0.5"
                                            >
                                                <PackPhoto
                                                    src={photo.url}
                                                    alt={photo.label}
                                                />
                                                <p className="text-[11px] leading-tight">
                                                    {photo.label}
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </PackPage>
                )}
            </div>
        </>
    );
}
