import { Head, router } from '@inertiajs/react';
import {
    Apple,
    CheckCircle2,
    Clock,
    FileText,
    IdCard,
    MessageSquare,
    Printer,
    Send,
    ShieldAlert,
    Truck,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import DepartureBadge from '@/components/loading/departure-badge';
import DgDiamond from '@/components/loading/dg-diamond';
import DgPlacardBanner from '@/components/loading/dg-placard-banner';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useDgOverCallout } from '@/hooks/use-dg-over-callout';
import { usePolling } from '@/hooks/use-polling';
import { formatWeight } from '@/lib/format-weight';
import { HttpError, patchJson, postJson } from '@/lib/http';
import { cn } from '@/lib/utils';
import type { DgWeight } from '@/types/loading';

type Consignment = {
    id: string;
    connote_number: string;
    sender_name: string | null;
    receiver_name: string | null;
    service_code: string | null;
    item_count: number;
    on_trailer: number;
    split: boolean;
    held: number;
    held_back: boolean;
    state: string;
    dg_classes: string[];
    has_food: boolean;
};

type DgPallet = {
    id: string;
    barcode: string;
    connote_number: string;
    dg_class: string;
    un_number: string | null;
    proper_shipping_name: string | null;
    dg_quantity_kg: number | null;
};

type CrewMember = { id: number; name: string; loaded_count: number };

// One tap to fill the box with the messages a scaler sends most; they can still edit it.
const QUICK_MESSAGES = [
    'Stop loading - hold where you are',
    'Driver is here, finish up',
    'ETD is close, prioritise what is ready',
    'Check your DG and food placement before closing',
];

const CREW_POLL_MS = 15_000;

type ImportResult = {
    updated: number;
    quantities: Record<string, number>;
    unmatched: string[];
    ambiguous: string[];
    invalid: string[];
};

type Paperwork = {
    closed: boolean;
    ready: boolean;
    documents: {
        key: string;
        label: string;
        ready: boolean;
        optional: boolean;
        detail: string;
    }[];
    sent: { at: string; by: string | null } | null;
};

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

const STATE: Record<string, { label: string; chip: string }> = {
    complete: { label: 'Complete', chip: 'bg-success/15 text-success' },
    ready: { label: 'Ready', chip: 'bg-primary/15 text-primary' },
    not_ready: {
        label: 'Not ready',
        chip: 'bg-destructive/15 text-destructive',
    },
    held: { label: 'Held', chip: 'bg-warning/15 text-warning-foreground' },
    elsewhere: { label: 'Elsewhere', chip: 'bg-muted text-muted-foreground' },
};

function Section({
    title,
    icon: Icon,
    children,
}: {
    title: string;
    icon: typeof Truck;
    children: React.ReactNode;
}) {
    return (
        <Card className="rounded-3xl shadow-xs">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className="size-5 text-muted-foreground" />
                    {title}
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">{children}</CardContent>
        </Card>
    );
}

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

    const [driverName, setDriverName] = useState(driver.name ?? '');
    const [driverPhone, setDriverPhone] = useState(driver.phone ?? '');
    const [dgLicence, setDgLicence] = useState(driver.dg_licence);
    const [savingDriver, setSavingDriver] = useState(false);
    const [driverError, setDriverError] = useState('');

    // What has been typed for each dangerous goods pallet, keyed by pallet.
    const [quantities, setQuantities] = useState<Record<string, string>>(() =>
        Object.fromEntries(
            dgItems.map((item) => [
                item.id,
                item.dg_quantity_kg?.toString() ?? '',
            ]),
        ),
    );
    const [savingQuantity, setSavingQuantity] = useState<string | null>(null);
    const [quantityError, setQuantityError] = useState('');

    const [importText, setImportText] = useState('');
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);
    const [importError, setImportError] = useState('');

    async function importQuantities() {
        setImporting(true);
        setImportError('');
        setImportResult(null);

        try {
            const response = await postJson<{ data: ImportResult }>(
                `/admin/manifests/${manifest.id}/dg-import`,
                { rows: importText },
            );
            setImportResult(response.data);
            // Show the imported quantities in the rows below straight away.
            setQuantities((current) => ({
                ...current,
                ...Object.fromEntries(
                    Object.entries(response.data.quantities).map(([id, kg]) => [
                        id,
                        String(kg),
                    ]),
                ),
            }));
            router.reload({ only: ['dg_weight', 'dg_items'] });
        } catch (error) {
            setImportError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not import the quantities.',
            );
        } finally {
            setImporting(false);
        }
    }

    function loadFile(file: File | undefined) {
        if (file) {
            void file.text().then(setImportText);
        }
    }

    async function saveQuantity(item: DgPallet) {
        const typed = (quantities[item.id] ?? '').trim();
        const next = typed === '' ? null : Number(typed);

        if (next !== null && (!Number.isInteger(next) || next < 0)) {
            setQuantityError('Enter the quantity in whole kilograms.');

            return;
        }

        if (next === item.dg_quantity_kg) {
            return;
        }

        setSavingQuantity(item.id);
        setQuantityError('');

        try {
            await patchJson(
                `/admin/manifests/${manifest.id}/pallets/${item.id}/dg-quantity`,
                { dg_quantity_kg: next },
            );
            // The banner and totals are computed on the server, so ask again.
            router.reload({ only: ['dg_weight', 'dg_items'] });
        } catch (error) {
            setQuantityError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not save the quantity.',
            );
        } finally {
            setSavingQuantity(null);
        }
    }

    const [sendingPaperwork, setSendingPaperwork] = useState(false);
    const [paperworkError, setPaperworkError] = useState('');

    async function sendPaperwork() {
        setSendingPaperwork(true);
        setPaperworkError('');

        try {
            await postJson(`/admin/manifests/${manifest.id}/paperwork/send`);
            toast.success('Paperwork sent to the office.');
            // Show the pack that went: every sheet, one after the other.
            router.visit(`/admin/manifests/${manifest.id}/paperwork`);
        } catch (error) {
            setPaperworkError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not send the paperwork.',
            );
        } finally {
            setSendingPaperwork(false);
        }
    }

    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [messageResult, setMessageResult] = useState<string | null>(null);
    const [messageError, setMessageError] = useState('');

    const usedEquipment = equipment.filter((item) => item.count > 0);

    async function saveDriver(next: {
        name: string;
        phone: string;
        dg_licence: boolean;
    }) {
        setSavingDriver(true);
        setDriverError('');

        try {
            await patchJson(`/admin/manifests/${manifest.id}/driver`, {
                driver_name: next.name.trim() || null,
                driver_phone: next.phone.trim() || null,
                driver_dg_licence: next.dg_licence,
            });
        } catch (error) {
            setDriverError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not save the driver.',
            );
        } finally {
            setSavingDriver(false);
        }
    }

    async function sendMessage() {
        const text = message.trim();

        if (!text) {
            return;
        }

        setSending(true);
        setMessageError('');
        setMessageResult(null);

        try {
            const json = await postJson<{ data: { sent_to: number } }>(
                `/admin/manifests/${manifest.id}/broadcast`,
                { message: text },
            );
            const count = json.data.sent_to;

            setMessageResult(
                count === 0
                    ? 'No loaders are on this trailer right now.'
                    : `Sent to ${count} ${count === 1 ? 'loader' : 'loaders'} on this trailer.`,
            );

            if (count > 0) {
                setMessage('');
            }
        } catch (error) {
            setMessageError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not send the message.',
            );
        } finally {
            setSending(false);
        }
    }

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

                <Section title="Driver" icon={IdCard}>
                    <div className="space-y-2">
                        <Input
                            value={driverName}
                            onChange={(event) =>
                                setDriverName(event.target.value)
                            }
                            onBlur={() =>
                                void saveDriver({
                                    name: driverName,
                                    phone: driverPhone,
                                    dg_licence: dgLicence,
                                })
                            }
                            placeholder="Driver name"
                            maxLength={120}
                            disabled={savingDriver}
                            className="h-10 rounded-xl"
                        />
                        <Input
                            value={driverPhone}
                            onChange={(event) =>
                                setDriverPhone(event.target.value)
                            }
                            onBlur={() =>
                                void saveDriver({
                                    name: driverName,
                                    phone: driverPhone,
                                    dg_licence: dgLicence,
                                })
                            }
                            placeholder="Phone"
                            maxLength={30}
                            disabled={savingDriver}
                            className="h-10 rounded-xl"
                        />
                    </div>

                    <button
                        type="button"
                        aria-pressed={dgLicence}
                        disabled={savingDriver}
                        onClick={() => {
                            const next = !dgLicence;

                            setDgLicence(next);
                            void saveDriver({
                                name: driverName,
                                phone: driverPhone,
                                dg_licence: next,
                            });
                        }}
                        className={cn(
                            'flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left font-semibold transition-colors',
                            dgLicence
                                ? 'border-success bg-success/15 text-success'
                                : 'border-warning bg-warning/15 text-warning-foreground',
                        )}
                    >
                        <span className="flex items-center gap-2">
                            {dgLicence ? (
                                <IdCard className="size-4" />
                            ) : (
                                <ShieldAlert className="size-4" />
                            )}
                            {dgLicence ? 'DG licensed driver' : 'No DG licence'}
                        </span>
                        <span className="text-xs font-normal opacity-80">
                            Tap to change
                        </span>
                    </button>
                    <p className="text-xs text-muted-foreground">
                        Shown to loaders on the trailer screen, so they know
                        whether bulk dangerous goods can go on this trailer.
                    </p>
                    {driverError && <AlertError errors={[driverError]} />}
                </Section>

                <Section title="Paperwork for the office" icon={FileText}>
                    <ul className="space-y-2">
                        {paperwork.documents.map((document) => (
                            <li
                                key={document.key}
                                className="flex items-start gap-2"
                            >
                                <CheckCircle2
                                    className={cn(
                                        'mt-0.5 size-4 shrink-0',
                                        document.ready
                                            ? 'text-success'
                                            : document.optional
                                              ? 'text-muted-foreground'
                                              : 'text-warning',
                                    )}
                                />
                                <span>
                                    <span className="block font-medium">
                                        {document.label}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {document.detail}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                    {paperwork.sent && (
                        <p className="rounded-xl bg-success/10 px-3 py-2 text-success">
                            Sent{' '}
                            {new Date(paperwork.sent.at).toLocaleTimeString(
                                [],
                                { hour: 'numeric', minute: '2-digit' },
                            )}
                            {paperwork.sent.by
                                ? ` by ${paperwork.sent.by}`
                                : ''}
                        </p>
                    )}
                    {!paperwork.closed && (
                        <p className="text-xs text-muted-foreground">
                            Close the manifest on the loading screen, then send
                            the paperwork.
                        </p>
                    )}
                    {paperworkError && <AlertError errors={[paperworkError]} />}
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <a
                                href={`/admin/manifests/${manifest.id}/paperwork`}
                                target="_blank"
                                rel="noreferrer"
                            >
                                <Printer /> Preview packet
                            </a>
                        </Button>
                        <Button
                            disabled={!paperwork.closed || sendingPaperwork}
                            onClick={() => void sendPaperwork()}
                        >
                            <Send />
                            {sendingPaperwork
                                ? 'Sending…'
                                : paperwork.sent
                                  ? 'Send again'
                                  : 'Send to office'}
                        </Button>
                    </div>
                </Section>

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
                <Card className="rounded-3xl shadow-xs">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <ShieldAlert className="size-5 text-muted-foreground" />
                            Dangerous goods quantity
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">
                            Enter how much dangerous goods each pallet carries,
                            from the DG paperwork. This is not the pallet's
                            weight. The over{' '}
                            {formatWeight(dgWeight.threshold_kg)} prompt only
                            counts what has been entered here.
                        </p>
                        <ul className="divide-y">
                            {dgItems.map((item) => (
                                <li
                                    key={item.id}
                                    className="flex flex-wrap items-center gap-3 py-2 text-sm"
                                >
                                    <DgDiamond cls={item.dg_class} size={26} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block font-semibold">
                                            {item.connote_number}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {[
                                                item.un_number,
                                                item.proper_shipping_name,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') ||
                                                `Class ${item.dg_class}`}
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-2">
                                        <Input
                                            inputMode="numeric"
                                            value={quantities[item.id] ?? ''}
                                            onChange={(event) =>
                                                setQuantities((current) => ({
                                                    ...current,
                                                    [item.id]:
                                                        event.target.value,
                                                }))
                                            }
                                            onBlur={() =>
                                                void saveQuantity(item)
                                            }
                                            placeholder="Not entered"
                                            disabled={
                                                savingQuantity === item.id
                                            }
                                            aria-label={`DG quantity in kg for ${item.connote_number}`}
                                            className="h-9 w-32 rounded-xl text-right"
                                        />
                                        <span className="text-muted-foreground">
                                            kg
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                        {quantityError && (
                            <AlertError errors={[quantityError]} />
                        )}

                        <div className="space-y-2 border-t pt-4">
                            <p className="text-sm font-medium">
                                Import from the paperwork
                            </p>
                            <p className="text-xs text-muted-foreground">
                                One line per pallet: the pallet barcode (or the
                                connote, if it has a single DG pallet here),
                                then the quantity in kg. Paste it or choose a
                                CSV or text file.
                            </p>
                            <Textarea
                                value={importText}
                                onChange={(event) =>
                                    setImportText(event.target.value)
                                }
                                rows={4}
                                placeholder={'PAL0001234, 250\nCN123456, 40 kg'}
                                aria-label="DG paperwork lines"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    onClick={() => void importQuantities()}
                                    disabled={
                                        importing || importText.trim() === ''
                                    }
                                >
                                    {importing
                                        ? 'Importing…'
                                        : 'Import quantities'}
                                </Button>
                                <input
                                    type="file"
                                    accept=".csv,.txt,text/csv,text/plain"
                                    onChange={(event) =>
                                        loadFile(event.target.files?.[0])
                                    }
                                    aria-label="Choose a paperwork file"
                                    className="text-sm"
                                />
                            </div>
                            {importError && (
                                <AlertError errors={[importError]} />
                            )}
                            {importResult && (
                                <div className="space-y-1 rounded-xl bg-muted px-3 py-2 text-sm">
                                    <p className="font-medium">
                                        {importResult.updated}{' '}
                                        {importResult.updated === 1
                                            ? 'pallet'
                                            : 'pallets'}{' '}
                                        updated
                                    </p>
                                    {importResult.ambiguous.length > 0 && (
                                        <p className="text-warning-foreground">
                                            More than one DG pallet for:{' '}
                                            {importResult.ambiguous.join(', ')}.
                                            Use the pallet barcodes for these.
                                        </p>
                                    )}
                                    {importResult.unmatched.length > 0 && (
                                        <p className="text-warning-foreground">
                                            Not a DG pallet on this trailer:{' '}
                                            {importResult.unmatched.join(', ')}
                                        </p>
                                    )}
                                    {importResult.invalid.length > 0 && (
                                        <p className="text-warning-foreground">
                                            Could not read a quantity in:{' '}
                                            {importResult.invalid.join(' | ')}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            <Card className="rounded-3xl shadow-xs">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <MessageSquare className="size-5 text-muted-foreground" />
                        Message the loaders on this trailer
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <div className="text-sm">
                        {crew.length === 0 ? (
                            <p className="text-muted-foreground">
                                Nobody has this trailer open right now.
                            </p>
                        ) : (
                            <ul className="flex flex-wrap gap-2">
                                {crew.map((member) => (
                                    <li
                                        key={member.id}
                                        className="rounded-full bg-muted px-3 py-1 font-medium"
                                    >
                                        {member.name}
                                        <span className="font-normal text-muted-foreground">
                                            {' '}
                                            · {member.loaded_count} loaded
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {QUICK_MESSAGES.map((text) => (
                            <Button
                                key={text}
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-auto max-w-full py-1.5 text-left whitespace-normal"
                                disabled={sending}
                                onClick={() => setMessage(text)}
                            >
                                {text}
                            </Button>
                        ))}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Textarea
                            value={message}
                            onChange={(event) => setMessage(event.target.value)}
                            placeholder="e.g. Hold the last 3 pallets until the driver is here"
                            maxLength={200}
                            rows={2}
                            disabled={sending}
                            className="flex-1"
                        />
                        <Button
                            type="button"
                            size="touch"
                            onClick={() => void sendMessage()}
                            disabled={sending || message.trim() === ''}
                        >
                            <Send />
                            {sending ? 'Sending…' : 'Send'}
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {message.length}/200 · It appears as a callout on the
                        screen of every loader currently on this trailer, and in
                        their notifications.
                    </p>
                    {messageResult && (
                        <p className="text-sm font-medium">{messageResult}</p>
                    )}
                    {messageError && <AlertError errors={[messageError]} />}
                </CardContent>
            </Card>

            <Card className="rounded-3xl shadow-xs">
                <CardHeader>
                    <CardTitle className="text-base">
                        Connotes on this manifest
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {consignments.length === 0 ? (
                        <p className="py-6 text-center text-muted-foreground">
                            No freight is assigned to this manifest yet.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th className="py-2 font-medium">
                                            Connote
                                        </th>
                                        <th className="py-2 font-medium">
                                            Sender → receiver
                                        </th>
                                        <th className="py-2 font-medium">
                                            Service
                                        </th>
                                        <th className="py-2 text-right font-medium">
                                            Pieces
                                        </th>
                                        <th className="py-2 font-medium">
                                            Flags
                                        </th>
                                        <th className="py-2 font-medium">
                                            Status
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {consignments.map((row) => {
                                        const state =
                                            STATE[row.state] ?? STATE.elsewhere;

                                        return (
                                            <tr
                                                key={row.id}
                                                className="border-b last:border-0"
                                            >
                                                <td className="py-2 font-semibold">
                                                    {row.connote_number}
                                                </td>
                                                <td className="py-2">
                                                    {[
                                                        row.sender_name,
                                                        row.receiver_name,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' → ') || '—'}
                                                </td>
                                                <td className="py-2 text-muted-foreground">
                                                    {row.service_code ?? '—'}
                                                </td>
                                                <td className="py-2 text-right font-semibold tabular-nums">
                                                    {row.on_trailer}/
                                                    {row.item_count}
                                                </td>
                                                <td className="py-2">
                                                    <span className="flex items-center gap-1">
                                                        {row.dg_classes.map(
                                                            (cls) => (
                                                                <DgDiamond
                                                                    key={cls}
                                                                    cls={cls}
                                                                    size={22}
                                                                />
                                                            ),
                                                        )}
                                                        {row.has_food && (
                                                            <Apple className="size-4 text-success" />
                                                        )}
                                                        {row.split && (
                                                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">
                                                                Split
                                                            </span>
                                                        )}
                                                        {row.held_back && (
                                                            <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning-foreground">
                                                                Held back
                                                            </span>
                                                        )}
                                                    </span>
                                                </td>
                                                <td className="py-2">
                                                    <span
                                                        className={cn(
                                                            'rounded-full px-2.5 py-1 text-xs font-bold',
                                                            state.chip,
                                                        )}
                                                    >
                                                        {state.label}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </>
    );
}
