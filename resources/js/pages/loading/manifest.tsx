import { Head } from '@inertiajs/react';
import { CircleCheck, PackageMinus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import CloseManifestDialog from '@/components/loading/close-manifest-dialog';
import ConsignmentSheet from '@/components/loading/consignment-sheet';
import DepartureBadge from '@/components/loading/departure-badge';
import DgPlacardBanner from '@/components/loading/dg-placard-banner';
import DriverBadge from '@/components/loading/driver-badge';
import EquipmentDialog from '@/components/loading/equipment-dialog';
import FinishDialog from '@/components/loading/finish-dialog';
import LoadingChecklistDialog from '@/components/loading/loading-checklist-dialog';
import ManifestActionRail from '@/components/loading/manifest-action-rail';
import type { Panel } from '@/components/loading/manifest-action-rail';
import MessageSheet from '@/components/loading/message-sheet';
import MoreActionsSheet from '@/components/loading/more-actions-sheet';
import MustTravelSheet from '@/components/loading/must-travel-sheet';
import NextUpSheet from '@/components/loading/next-up-sheet';
import PresenceChips from '@/components/loading/presence-chips';
import RelocateMismatchedDialog from '@/components/loading/relocate-mismatched-dialog';
import type { RelocatePrompt } from '@/components/loading/relocate-mismatched-dialog';
import ReportDamageDialog from '@/components/loading/report-damage-dialog';
import ReportTrailerFaultDialog from '@/components/loading/report-trailer-fault-dialog';
import ScanCard from '@/components/loading/scan-card';
import TrailerAlerts, {
    ClashBanner,
} from '@/components/loading/trailer-alerts';
import TrailerDialog from '@/components/loading/trailer-dialog';
import TrailerHeadsUpDialog from '@/components/loading/trailer-heads-up-dialog';
import TrailerMapDialog from '@/components/loading/trailer-map-dialog';
import TrailerPhotosDialog from '@/components/loading/trailer-photos-dialog';
import UnitLabelDialog from '@/components/loading/unit-label-dialog';
import UnitStrip from '@/components/loading/unit-strip';
import WarningDialog from '@/components/loading/warning-dialog';
import OutboxBanners from '@/components/outbox-banners';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useBarcodeCamera } from '@/hooks/use-barcode-camera';
import { useDgMapAutoOpen } from '@/hooks/use-dg-map-auto-open';
import { useDgOverCallout } from '@/hooks/use-dg-over-callout';
import { useEquipment } from '@/hooks/use-equipment';
import { useFlagIbc } from '@/hooks/use-flag-ibc';
import { useManifestMustTravels } from '@/hooks/use-manifest-must-travels';
import { useManifestPresence } from '@/hooks/use-manifest-presence';
import { useManifestScanOff } from '@/hooks/use-manifest-scan-off';
import { useManifestScanner } from '@/hooks/use-manifest-scanner';
import type { WarningPrompt } from '@/hooks/use-manifest-scanner';
import { useManifestSummary } from '@/hooks/use-manifest-summary';
import { useRelocateMismatched } from '@/hooks/use-relocate-mismatched';
import { useUnitLabels } from '@/hooks/use-unit-labels';
import { useUnitNoticeToasts } from '@/hooks/use-unit-notice-toasts';
import {
    deleteJson,
    HttpError,
    patchJson,
    postJson,
    putJson,
} from '@/lib/http';
import type {
    ClosedState,
    DgItem,
    EquipmentCounts,
    EquipmentItemDef,
    FinishedState,
    HeadsUpItem,
    LoadCategoryOption,
    ManifestSummary,
    TrailerInfo,
    TrailerPosition,
    TrailerTypeOption,
    TrailerUnitState,
} from '@/types/loading';

type Props = {
    loader: { id: number; name: string };
    manifest: {
        id: string;
        manifest_number: string;
        service_date: string;
        departs_at: string | null;
        status: string;
        manifest_items_count: number;
        trailer_type: string;
    };
    destination: { id: string; code: string; name: string } | null;
    summary: ManifestSummary;
    // Only set on a first visit to a trailer someone else has been loading.
    heads_up: HeadsUpItem[] | null;
    load_categories: LoadCategoryOption[];
    bay_code: string | null;
    trailer_types: TrailerTypeOption[];
    trailer: TrailerInfo | null;
    driver: { name: string | null; dg_licence: boolean };
    finished: FinishedState;
    closed: ClosedState;
    can_close: boolean;
    equipment: EquipmentCounts;
    equipment_items: EquipmentItemDef[];
};

export default function LoadingManifest({
    manifest,
    destination,
    summary: initialSummary,
    heads_up: headsUp,
    load_categories: loadCategories,
    trailer_types: trailerTypes,
    trailer: trailerInfoProp,
    driver,
    finished: initialFinished,
    closed: initialClosed,
    can_close: canClose,
    equipment: initialEquipment,
    equipment_items: equipmentItems,
}: Props) {
    const [unitLabels, setUnitLabels] = useUnitLabels();
    const [moreOpen, setMoreOpen] = useState(false);
    const [messageOpen, setMessageOpen] = useState(false);
    const scanner = useManifestScanner(manifest.id);
    const ibcFlag = useFlagIbc(manifest.id);
    const relocateMismatched = useRelocateMismatched(manifest.id);
    const [relocatePrompt, setRelocatePrompt] = useState<RelocatePrompt | null>(
        null,
    );
    const videoRef = useRef<HTMLVideoElement>(null);
    const removal = useManifestScanOff(manifest.id);
    const { others, incoming, notices } = useManifestPresence(manifest.id);

    // A message from the scaler or admin: a callout that stays until dismissed.
    useEffect(() => {
        incoming?.forEach((message) => {
            toast.info(`Message from ${message.sender}`, {
                description: message.message,
                duration: Infinity,
                closeButton: true,
            });
        });
    }, [incoming]);
    const [scanOffMode, setScanOffMode] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const [trailer, setTrailer] = useState(manifest.trailer_type);
    const [trailerOpen, setTrailerOpen] = useState(false);
    const [consignmentsOpen, setConsignmentsOpen] = useState(false);
    const [nextUpOpen, setNextUpOpen] = useState(false);
    const [mustTravelOpen, setMustTravelOpen] = useState(false);
    const mustTravels = useManifestMustTravels(manifest.id);
    const [labelUnit, setLabelUnit] = useState<TrailerUnitState | null>(null);
    // A placement on the map that would break a rule, waiting for a yes or no.
    const [placementClash, setPlacementClash] = useState<{
        item: DgItem;
        position: TrailerPosition;
        prompt: WarningPrompt;
    } | null>(null);
    const [placing, setPlacing] = useState(false);
    const { summary, refresh } = useManifestSummary(
        manifest.id,
        initialSummary,
        scanner.result,
    );
    useUnitNoticeToasts(notices, summary.segregation);
    useDgOverCallout(summary.dg_weight);
    const trailerInfo =
        trailerTypes.find((type) => type.value === trailer) ?? trailerTypes[0];

    // DG placement: the map opens by itself when a DG pallet is scanned, or on
    // demand from the "On board" tile. It is derived from the scan result, so
    // dismissing it only suppresses that one pallet.
    const [mapOpen, setMapOpen] = useState(false);
    const [mapAutoOpen, setMapAutoOpen] = useDgMapAutoOpen();
    const [dismissedFor, setDismissedFor] = useState<string | null>(null);
    const [activeId, setActiveId] = useState<string | null>(null);
    const scanned = scanner.result?.dgClass ? scanner.result : null;
    const scannedId = scanned?.handlingUnitId ?? null;
    const autoOpen =
        mapAutoOpen &&
        scannedId !== null &&
        dismissedFor !== scannedId &&
        !scanner.warning;
    const mapVisible = mapOpen || autoOpen;

    // With auto-open off, a quiet nudge instead of the map: the loader places
    // the pallet from the DG tile whenever they like.
    useEffect(() => {
        if (mapAutoOpen || !scannedId) {
            return;
        }

        toast.info('Dangerous goods loaded', {
            description: 'Place it on the trailer map when you are ready.',
            action: { label: 'Place', onClick: () => setMapOpen(true) },
        });
    }, [mapAutoOpen, scannedId]);

    // The pallet that was just scanned may not be in the summary yet.
    const justLoaded: DgItem | null =
        scanned && scannedId
            ? (summary.dg_items.find((item) => item.id === scannedId) ?? {
                  id: scannedId,
                  barcode: scanned.barcode,
                  piece_number: scanned.pieceNumber ?? 0,
                  dg_class: scanned.dgClass ?? '',
                  un_number: scanned.unNumber ?? null,
                  proper_shipping_name: scanned.properShippingName ?? null,
                  connote_number: scanned.connoteNumber ?? '',
                  position: null,
                  verified: false,
                  verified_by: null,
                  verified_at: null,
              })
            : null;
    const dgItems =
        justLoaded &&
        !summary.dg_items.some((item) => item.id === justLoaded.id)
            ? [...summary.dg_items, justLoaded]
            : summary.dg_items;
    const defaultActiveId = autoOpen
        ? scannedId
        : (dgItems.find((item) => !item.position)?.id ??
          dgItems[0]?.id ??
          null);
    const activeItem =
        dgItems.find((item) => item.id === (activeId ?? defaultActiveId)) ??
        null;

    const { counts, setCounts, adjust } = useEquipment(
        manifest.id,
        initialEquipment,
    );
    const [finished, setFinished] = useState(initialFinished);
    const [finishOpen, setFinishOpen] = useState(false);
    const [equipmentOpen, setEquipmentOpen] = useState(false);
    const [reportDamageOpen, setReportDamageOpen] = useState(false);
    const [reportFaultOpen, setReportFaultOpen] = useState(false);
    const [photosOpen, setPhotosOpen] = useState(false);
    const [checklistOpen, setChecklistOpen] = useState(false);
    const [status, setStatus] = useState(manifest.status);
    const [closedState, setClosedState] = useState(initialClosed);
    const [closeOpen, setCloseOpen] = useState(false);

    // A manifest the scaler closed, or one the loader has signed off, takes no
    // more scans (reopen to carry on).
    const closed = status !== 'open' || finished !== null;
    const { outbox } = scanner;
    // Scan-off mode ends by itself if the manifest closes under the loader.
    const scanOffActive = scanOffMode && !closed;
    const busy =
        scanner.scanning ||
        scanner.simulating ||
        removal.busy ||
        removal.simulating;
    // After a take-off the counts come from it; a later load replaces them.
    const progress = removal.result?.progress ?? scanner.result?.progress;

    // The camera, a hardware scanner and the typed field all end up here, so
    // one place decides whether a scan loads the pallet or takes it off.
    async function submitBarcode(value: string) {
        if (!scanOffActive) {
            scanner.scan(value);

            return;
        }

        scanner.setBarcode(value.trim());

        if (await removal.scanOff(value)) {
            scanner.setBarcode('');
            scanner.clearResult();
            void refresh();
        }
    }

    const camera = useBarcodeCamera(videoRef, (value) => {
        void submitBarcode(value);
    });

    async function simulateScanOff() {
        const barcode = await removal.pickLoaded();

        if (barcode) {
            await submitBarcode(barcode);
        }
    }

    // What each rail button opens. The rail only names a panel; the page owns
    // the open/closed state so a dialog can still be opened from elsewhere.
    function openPanel(panel: Panel) {
        const open = {
            consignments: () => setConsignmentsOpen(true),
            mustTravel: () => {
                void mustTravels.refresh();
                setMustTravelOpen(true);
            },
            nextUp: () => setNextUpOpen(true),
            damage: () => setReportDamageOpen(true),
            fault: () => setReportFaultOpen(true),
            trailer: () => setTrailerOpen(true),
            map: () => setMapOpen(true),
            equipment: () => setEquipmentOpen(true),
            photos: () => setPhotosOpen(true),
            checklist: () => setChecklistOpen(true),
            message: () => setMessageOpen(true),
            more: () => setMoreOpen(true),
            finish: () => setFinishOpen(true),
            close: () => setCloseOpen(true),
        } satisfies Record<Panel, () => void>;

        open[panel]();
    }

    function toggleScanOff() {
        setScanOffMode((value) => !value);
        scanner.setBarcode('');
        scanner.clearResult();
        removal.clear();
    }

    // A load that comes through afterwards makes the last take-off stale.
    const { clear: clearRemoval } = removal;
    const hasLoadResult = scanner.result !== null;

    useEffect(() => {
        if (hasLoadResult) {
            clearRemoval();
        }
    }, [hasLoadResult, scanner.result, clearRemoval]);

    // Hardware scanners type into whatever is focused, so the field has to be
    // ready again after every scan and after the warning dialog closes.
    useEffect(() => {
        if (!busy && !scanner.warning && !closed) {
            inputRef.current?.focus();
        }
    }, [busy, scanner.warning, closed, scanOffActive]);

    async function chooseTrailer(value: string) {
        const previous = trailer;
        setTrailer(value);

        try {
            const json = await patchJson<{
                data: { positions_cleared: number };
            }>(`/loading/manifests/${manifest.id}/trailer`, {
                trailer_type: value,
            });

            if (json.data.positions_cleared > 0) {
                toast.info(
                    'Trailer positions were cleared for the new layout.',
                );
                void refresh();
            }
        } catch {
            setTrailer(previous);
            toast.error('Could not change the trailer type. Try again.');
        }
    }

    async function saveUnitLabels(
        unit: number,
        categories: string[],
    ): Promise<boolean> {
        try {
            await putJson(
                `/loading/manifests/${manifest.id}/units/${unit}/labels`,
                { categories },
            );
            await refresh();

            return true;
        } catch (error) {
            toast.error((error as Error).message);

            return false;
        }
    }

    async function placeItem(
        item: DgItem,
        position: TrailerPosition | null,
        acknowledged = false,
    ): Promise<boolean> {
        try {
            await patchJson(
                `/loading/manifests/${manifest.id}/pallets/${item.id}/position`,
                {
                    ...(position ?? { unit: null, row: null, side: null }),
                    ...(acknowledged
                        ? { acknowledged_warnings: ['segregation_clash'] }
                        : {}),
                },
            );
            await refresh();

            return true;
        } catch (error) {
            if (
                position &&
                error instanceof HttpError &&
                error.code === 'segregation_clash'
            ) {
                setPlacementClash({
                    item,
                    position,
                    prompt: {
                        barcode: item.barcode,
                        clientEventId: '',
                        occurredAt: '',
                        acknowledgedWarnings: [],
                        code: 'segregation_clash',
                        message: error.message,
                        details: { ...error.details, placement: true },
                    },
                });
            } else {
                toast.error((error as Error).message);
            }

            return false;
        }
    }

    async function verifyDg(item: DgItem): Promise<boolean> {
        try {
            await postJson(
                `/loading/manifests/${manifest.id}/pallets/${item.id}/verify-dg`,
            );
            await refresh();

            return true;
        } catch (error) {
            toast.error((error as Error).message);

            return false;
        }
    }

    async function confirmPlacementClash() {
        if (!placementClash) {
            return;
        }

        setPlacing(true);

        if (
            await placeItem(placementClash.item, placementClash.position, true)
        ) {
            // Same as a clean placement of the pallet that was just scanned.
            if (justLoaded && placementClash.item.id === justLoaded.id) {
                handleMapOpenChange(false);
            }

            setPlacementClash(null);
        }

        setPlacing(false);
    }

    // A destination-mismatch warning, declined: ask where the pallet is
    // actually headed instead of just leaving it recorded where it isn't.
    function declineMismatch() {
        const warning = scanner.warning;

        if (warning?.code === 'destination_mismatch') {
            setRelocatePrompt({
                barcode: warning.barcode,
                destinationCode: String(
                    warning.details?.destination_code ?? '',
                ),
                destinationName: warning.details?.destination_name
                    ? String(warning.details.destination_name)
                    : null,
            });
        }

        scanner.dismissWarning();
    }

    async function relocateMismatchedPallet(choice: 'dock' | 'bay') {
        if (!relocatePrompt) {
            return;
        }

        const result = await relocateMismatched.relocate(
            relocatePrompt.barcode,
            choice,
        );

        if (result) {
            toast.success(
                choice === 'dock'
                    ? `Back in the breezeway (${result.locationCode}).`
                    : `Moved to ${result.locationCode}.`,
            );
            setRelocatePrompt(null);
        } else if (relocateMismatched.error) {
            toast.error(relocateMismatched.error);
        }
    }

    async function finishLoading(equipment: EquipmentCounts): Promise<boolean> {
        try {
            const json = await postJson<{
                data: { finished: FinishedState; equipment: EquipmentCounts };
            }>(`/loading/manifests/${manifest.id}/finish`, { equipment });

            setFinished(json.data.finished);
            setCounts(json.data.equipment);
            setFinishOpen(false);
            toast.success('Trailer finished. The scaler has been told.');

            return true;
        } catch (error) {
            toast.error((error as Error).message);

            return false;
        }
    }

    async function reopenLoading() {
        try {
            await deleteJson(`/loading/manifests/${manifest.id}/finish`);
            setFinished(null);
        } catch (error) {
            toast.error((error as Error).message);
        }
    }

    async function closeManifest(): Promise<boolean> {
        try {
            const json = await postJson<{
                data: {
                    status: string;
                    closed_at: string;
                    closed_by: string | null;
                };
            }>(`/loading/manifests/${manifest.id}/close`, {
                acknowledged: true,
            });

            setStatus(json.data.status);
            setClosedState({
                at: json.data.closed_at,
                by: json.data.closed_by,
            });
            toast.success('Manifest closed.');

            return true;
        } catch (error) {
            toast.error((error as Error).message);

            return false;
        }
    }

    function handleMapOpenChange(open: boolean) {
        setMapOpen(open);

        if (!open) {
            setActiveId(null);

            if (scannedId) {
                setDismissedFor(scannedId);
            }
        }
    }

    return (
        <>
            <Head title={`Manifest ${manifest.manifest_number}`} />

            <PageHeader
                title={`Manifest ${manifest.manifest_number}`}
                subtitle={[
                    trailerInfoProp?.name,
                    destination && `${destination.code} · ${destination.name}`,
                ]
                    .filter(Boolean)
                    .join(' · ')}
                backHref={
                    destination
                        ? `/loading/depots/${destination.id}`
                        : '/loading'
                }
                actions={
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <DriverBadge
                            name={driver.name}
                            dgLicence={driver.dg_licence}
                        />
                        <DepartureBadge
                            departsAt={manifest.departs_at}
                            compact
                        />
                    </div>
                }
            />

            <div className="flex flex-col gap-4 md:flex-row md:items-start phone-land:gap-2">
                <ManifestActionRail
                    summary={summary}
                    closed={closed}
                    status={status}
                    finished={finished !== null}
                    canClose={canClose}
                    mustTravelsInBay={mustTravels.inBayCount}
                    onOpen={openPanel}
                />
                <div className="min-w-0 flex-1">
                    <div className="mb-4 space-y-2 empty:hidden">
                        {status !== 'open' && (
                            <p className="rounded-xl bg-muted px-4 py-3 font-medium">
                                This manifest is closed
                                {closedState?.by ? ` by ${closedState.by}` : ''}
                                {closedState?.at
                                    ? ` at ${new Date(closedState.at).toLocaleString([], { hour: 'numeric', minute: '2-digit' })}`
                                    : ''}
                                . Scanning is disabled.
                            </p>
                        )}

                        <PresenceChips others={others} />

                        {scanOffActive && (
                            <p className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-500/15 px-4 py-3 font-medium text-amber-700 dark:text-amber-300">
                                <PackageMinus className="size-5 shrink-0" />
                                <span className="min-w-0 flex-1">
                                    Scan-off mode: anything you scan now comes
                                    OFF this trailer.
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-11 rounded-xl"
                                    onClick={toggleScanOff}
                                >
                                    Done
                                </Button>
                            </p>
                        )}
                    </div>

                    <DgPlacardBanner dgWeight={summary.dg_weight} />

                    <ClashBanner
                        summary={summary}
                        labelsShown={unitLabels}
                        disabled={closed}
                        onLabel={setLabelUnit}
                    />

                    {unitLabels && (
                        <UnitStrip
                            segregation={summary.segregation}
                            disabled={closed}
                            onSelect={setLabelUnit}
                        />
                    )}

                    <button
                        type="button"
                        onClick={() => setMapOpen(true)}
                        disabled={summary.dg_items.length === 0}
                        aria-label="Show dangerous goods on the trailer map"
                        className="mb-4 block text-left empty:hidden disabled:cursor-default"
                    >
                        <TrailerAlerts summary={summary} strip />
                    </button>

                    {finished && (
                        <section className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-success/15 px-4 py-3">
                            <CircleCheck className="size-6 shrink-0 text-success" />
                            <p className="min-w-0 flex-1 font-medium">
                                Loading finished
                                {finished.by
                                    ? ` by ${finished.by}`
                                    : ''} at{' '}
                                {new Date(finished.at).toLocaleTimeString([], {
                                    hour: 'numeric',
                                    minute: '2-digit',
                                })}
                                . The scaler has been told.
                            </p>
                            {status === 'open' && (
                                <Button
                                    variant="outline"
                                    className="h-11 rounded-xl"
                                    onClick={() => void reopenLoading()}
                                >
                                    Reopen to keep loading
                                </Button>
                            )}
                        </section>
                    )}

                    <ScanCard
                        scanner={scanner}
                        removal={removal}
                        camera={camera}
                        inputRef={inputRef}
                        videoRef={videoRef}
                        scanOffActive={scanOffActive}
                        busy={busy}
                        closed={closed}
                        progress={progress}
                        loadedOnLoad={manifest.manifest_items_count}
                        onSubmit={submitBarcode}
                        onSimulateScanOff={simulateScanOff}
                        onToggleScanOff={toggleScanOff}
                    />
                </div>
            </div>

            {/* Below the scan card, so a banner appearing never moves the
                button the loader is about to tap. */}
            <div className="mt-4 space-y-2 empty:hidden">
                <OutboxBanners outbox={outbox} noun="scan" />
                {scanner.problems.length > 0 && (
                    <div
                        role="alert"
                        className="space-y-1 rounded-xl bg-destructive px-4 py-3 text-white"
                    >
                        <p className="font-medium">
                            These scans were not loaded. Check the pallets:
                        </p>
                        {scanner.problems.map((problem) => (
                            <p key={problem} className="text-sm">
                                {problem}
                            </p>
                        ))}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-1 text-foreground"
                            onClick={scanner.dismissProblems}
                        >
                            Dismiss
                        </Button>
                    </div>
                )}
            </div>

            <EquipmentDialog
                open={equipmentOpen}
                onOpenChange={setEquipmentOpen}
                items={equipmentItems}
                counts={counts}
                onAdjust={(key, delta) => void adjust(key, delta)}
            />

            <ReportDamageDialog
                manifestId={manifest.id}
                open={reportDamageOpen}
                onOpenChange={setReportDamageOpen}
            />

            <ReportTrailerFaultDialog
                manifestId={manifest.id}
                open={reportFaultOpen}
                onOpenChange={setReportFaultOpen}
            />

            <FinishDialog
                open={finishOpen}
                onOpenChange={setFinishOpen}
                trailerName={trailerInfoProp?.name ?? manifest.manifest_number}
                items={equipmentItems}
                counts={counts}
                clash={summary.segregation.issues.length > 0}
                manifestId={manifest.id}
                checklistSubmitted={summary.checklist_submitted}
                onOpenChecklist={() => setChecklistOpen(true)}
                onFinish={finishLoading}
            />

            <TrailerDialog
                options={trailerTypes}
                open={trailerOpen}
                value={trailer}
                onOpenChange={setTrailerOpen}
                onChange={(value) => void chooseTrailer(value)}
            />

            <TrailerHeadsUpDialog items={headsUp ?? []} />

            <TrailerMapDialog
                open={mapVisible}
                onOpenChange={handleMapOpenChange}
                trailer={trailerInfo}
                items={dgItems}
                active={activeItem}
                onActiveChange={setActiveId}
                onPlace={placeItem}
                justLoaded={autoOpen ? justLoaded : null}
                autoOpen={mapAutoOpen}
                onAutoOpenChange={setMapAutoOpen}
                canVerify={canClose}
                onVerify={verifyDg}
            />

            <MustTravelSheet
                rows={mustTravels.rows}
                open={mustTravelOpen}
                onOpenChange={setMustTravelOpen}
            />

            <NextUpSheet
                manifestId={manifest.id}
                manifestNumber={manifest.manifest_number}
                open={nextUpOpen}
                onOpenChange={setNextUpOpen}
            />

            <ConsignmentSheet
                manifestId={manifest.id}
                manifestNumber={manifest.manifest_number}
                open={consignmentsOpen}
                onOpenChange={setConsignmentsOpen}
            />

            <MessageSheet
                manifestId={manifest.id}
                open={messageOpen}
                onOpenChange={setMessageOpen}
                lastScan={scanner.result}
                ibcFlag={ibcFlag}
            />

            <MoreActionsSheet
                open={moreOpen}
                onOpenChange={setMoreOpen}
                trailerLabel={trailerInfo.label}
                nextUpDisabled={closed}
                trailerDisabled={closed}
                onMessage={() => openPanel('message')}
                onNextUp={() => setNextUpOpen(true)}
                onTrailer={() => setTrailerOpen(true)}
                movementSummaryHref={`/loading/manifests/${manifest.id}/movement-summary`}
                damageDisabled={closed}
                mapDisabled={summary.dg_items.length === 0}
                photosBadge={
                    summary.photos_count
                        ? String(summary.photos_count)
                        : undefined
                }
                onDamage={() => openPanel('damage')}
                onFault={() => openPanel('fault')}
                onMap={() => openPanel('map')}
                onPhotos={() => openPanel('photos')}
                unitLabels={unitLabels}
                onUnitLabelsChange={setUnitLabels}
            />

            <UnitLabelDialog
                unit={labelUnit}
                options={loadCategories}
                onOpenChange={(open) => !open && setLabelUnit(null)}
                onSave={saveUnitLabels}
            />

            <WarningDialog
                // Held back while a declined pallet is being relocated.
                warning={relocatePrompt ? null : scanner.warning}
                busy={scanner.scanning}
                onConfirm={scanner.confirmWarning}
                onCancel={declineMismatch}
            />

            <RelocateMismatchedDialog
                prompt={relocatePrompt}
                busy={relocateMismatched.busy}
                onOpenChange={(open) => !open && setRelocatePrompt(null)}
                onBay={() => void relocateMismatchedPallet('bay')}
                onDock={() => void relocateMismatchedPallet('dock')}
            />

            <WarningDialog
                warning={placementClash?.prompt ?? null}
                busy={placing}
                title="Check before placing"
                confirmLabel="Place anyway"
                onConfirm={() => void confirmPlacementClash()}
                onCancel={() => setPlacementClash(null)}
            />

            <CloseManifestDialog
                open={closeOpen}
                onOpenChange={setCloseOpen}
                manifestNumber={manifest.manifest_number}
                consignmentsTotal={summary.consignments_total}
                consignmentsComplete={summary.consignments_complete}
                loadingFinished={finished !== null}
                dgTotal={summary.dg_total}
                dgVerified={summary.dg_verified_count}
                photosCount={summary.photos_count}
                checklistSubmitted={summary.checklist_submitted}
                onClose={closeManifest}
            />

            <TrailerPhotosDialog
                open={photosOpen}
                onOpenChange={setPhotosOpen}
                manifestId={manifest.id}
                manifestNumber={manifest.manifest_number}
                onPhotosChanged={refresh}
            />

            <LoadingChecklistDialog
                manifestId={manifest.id}
                open={checklistOpen}
                onOpenChange={setChecklistOpen}
                onSubmitted={refresh}
            />
        </>
    );
}
