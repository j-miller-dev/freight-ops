import { Head } from '@inertiajs/react';
import {
    Apple,
    Camera,
    CameraOff,
    Check,
    Keyboard,
    PackageCheck,
    ScanBarcode,
} from 'lucide-react';
import { useRef, useState } from 'react';
import AlertError from '@/components/alert-error';
import DgDiamond from '@/components/loading/dg-diamond';
import MustTravelBanner from '@/components/must-travel/must-travel-banner';
import OutboxBanners from '@/components/outbox-banners';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import BayGuide from '@/components/unload/bay-guide';
import ConsignmentProgress from '@/components/unload/consignment-progress';
import WarehouseMapDialog from '@/components/unload/warehouse-map-dialog';
import { useBarcodeCamera } from '@/hooks/use-barcode-camera';
import { useBayBoard } from '@/hooks/use-bay-board';
import { useUnloadRunner } from '@/hooks/use-unload-runner';
import { cn } from '@/lib/utils';

export default function Unload() {
    const runner = useUnloadRunner();
    const videoRef = useRef<HTMLVideoElement>(null);
    const camera = useBarcodeCamera(videoRef, (value) => {
        if (runner.stage === 'idle') {
            void runner.lookup(value);
        }
    });
    const inputRef = useRef<HTMLInputElement>(null);
    const [keyboard, setKeyboard] = useState(false);
    const { direction, stage } = runner;
    const board = useBayBoard(
        direction?.consignment_id ?? null,
        `${stage}-${runner.queued}`,
    );
    // The pill is about the destination bay, even when this pallet is held.
    const destinationBay = board?.bay?.code ?? direction?.bay.code ?? 'the bay';
    const code = direction?.bay.code;

    return (
        <>
            <Head title="Unload" />

            <PageHeader
                title="Unload"
                subtitle="Scan a pallet, then take it to its bay"
                backHref="/dashboard"
                actions={<WarehouseMapDialog />}
            />

            {stage === 'idle' && (
                <section className="mx-auto w-full max-w-xl space-y-3 rounded-3xl border bg-card p-6 shadow-xs">
                    <div className="flex flex-col items-center gap-2 py-2 text-muted-foreground">
                        <ScanBarcode className="size-14" />
                        <p className="text-lg">Ready to scan</p>
                    </div>

                    <label
                        htmlFor="barcode"
                        className="block text-center text-sm font-medium text-muted-foreground"
                    >
                        Scan item ID
                    </label>

                    <div className="flex gap-2">
                        <Input
                            id="barcode"
                            // A scan field, not a login: keep password managers off it.
                            data-1p-ignore
                            data-lpignore="true"
                            ref={inputRef}
                            value={runner.barcode}
                            onChange={(event) =>
                                runner.setBarcode(event.target.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    void runner.lookup(runner.barcode);
                                }
                            }}
                            placeholder="Barcode"
                            inputMode={keyboard ? 'text' : 'none'}
                            autoComplete="off"
                            autoCapitalize="characters"
                            disabled={runner.busy}
                            className="h-16 rounded-xl text-center text-2xl"
                        />

                        <Button
                            type="button"
                            variant={keyboard ? 'default' : 'outline'}
                            size="icon"
                            aria-label="Toggle on-screen keyboard"
                            aria-pressed={keyboard}
                            className="size-16 shrink-0 rounded-xl"
                            onClick={() => {
                                setKeyboard((value) => !value);
                                inputRef.current?.focus();
                            }}
                        >
                            <Keyboard className="size-6" />
                        </Button>
                    </div>

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            size="xl"
                            className="flex-1"
                            onClick={() => void runner.lookup(runner.barcode)}
                            disabled={!runner.barcode.trim() || runner.busy}
                        >
                            {runner.busy ? 'Looking up…' : 'Find bay'}
                        </Button>

                        {camera.supported && (
                            <Button
                                type="button"
                                variant="outline"
                                size="xl"
                                aria-label={
                                    camera.active
                                        ? 'Stop camera'
                                        : 'Scan with camera'
                                }
                                onClick={() =>
                                    camera.active
                                        ? camera.stop()
                                        : void camera.start()
                                }
                            >
                                {camera.active ? <CameraOff /> : <Camera />}
                            </Button>
                        )}
                    </div>

                    <div
                        className={cn(
                            'overflow-hidden rounded-xl bg-black',
                            !camera.active && 'hidden',
                        )}
                    >
                        <video
                            ref={videoRef}
                            className="aspect-video w-full object-cover"
                            muted
                            playsInline
                        />
                    </div>

                    {camera.error && <AlertError errors={[camera.error]} />}
                    {runner.error && <AlertError errors={[runner.error]} />}

                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-muted-foreground"
                        onClick={() => void runner.simulate()}
                        disabled={runner.busy || runner.simulating}
                    >
                        {runner.simulating
                            ? 'Simulating…'
                            : 'Simulate seeded scan'}
                    </Button>
                </section>
            )}

            {stage === 'directed' && direction && (
                <section
                    role="status"
                    aria-live="polite"
                    className="mx-auto w-full max-w-xl space-y-6 rounded-3xl border bg-card p-6 text-center shadow-xs"
                >
                    {direction.must_travel && <MustTravelBanner />}

                    <div>
                        <p className="text-sm font-medium text-muted-foreground">
                            Take it to
                        </p>
                        <p className="text-7xl font-black tracking-wide text-primary">
                            {code}
                        </p>
                        <p className="text-lg text-muted-foreground">
                            {direction.bay.name}
                        </p>
                    </div>

                    <p className="text-lg font-medium">{direction.reason}</p>

                    <div className="space-y-1 border-t pt-4">
                        <p className="text-lg font-medium">
                            {direction.connote_number}
                            <span className="font-normal text-muted-foreground">
                                {' '}
                                · piece {direction.piece_number} of{' '}
                                {direction.item_count}
                            </span>
                        </p>
                        {direction.sender_name && (
                            <p className="text-muted-foreground">
                                {direction.sender_name}
                            </p>
                        )}
                        <div className="flex items-center justify-center gap-2">
                            {direction.dg_class && (
                                <DgDiamond cls={direction.dg_class} />
                            )}
                            {direction.is_food && (
                                <Apple
                                    className="size-6 text-success"
                                    aria-label="Food"
                                />
                            )}
                        </div>
                        {direction.current_location_code && (
                            <p className="text-sm text-muted-foreground">
                                Currently in {direction.current_location_code}
                            </p>
                        )}
                    </div>

                    <ConsignmentProgress
                        itemCount={direction.item_count}
                        inBay={
                            board?.current.in_bay ?? direction.progress.in_bay
                        }
                        loaded={board?.current.loaded}
                        bayCode={destinationBay}
                        placing
                    />

                    {runner.error && <AlertError errors={[runner.error]} />}

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="xl"
                            onClick={runner.reset}
                            disabled={runner.busy}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            size="xl"
                            className="h-24 flex-1 flex-col gap-0"
                            onClick={() => void runner.confirm()}
                            disabled={runner.busy}
                            aria-label={`Tap when dropped off in ${code}`}
                        >
                            <span className="flex items-center gap-2 text-sm font-medium opacity-90">
                                <PackageCheck className="size-4" />
                                {runner.busy
                                    ? 'Saving…'
                                    : 'Tap when dropped in'}
                            </span>
                            <span className="text-4xl font-black tracking-wide">
                                {code}
                            </span>
                        </Button>
                    </div>
                </section>
            )}

            {(stage === 'directed' || stage === 'dropped') && (
                <BayGuide board={board} />
            )}

            {stage === 'dropped' && direction && (
                <section
                    role="status"
                    aria-live="polite"
                    className="mx-auto w-full max-w-xl space-y-6 rounded-3xl border bg-card p-6 text-center shadow-xs"
                >
                    <div className="mx-auto flex size-28 items-center justify-center rounded-full bg-success text-success-foreground">
                        <Check className="size-16" strokeWidth={3} />
                    </div>
                    <div className="space-y-1">
                        <p className="text-2xl font-bold text-success">
                            Dropped in {code}
                        </p>
                        <p className="text-lg text-muted-foreground">
                            {direction.connote_number} · piece{' '}
                            {direction.piece_number} of {direction.item_count}
                        </p>
                        {runner.queued ? (
                            <p className="text-lg font-semibold text-warning-foreground">
                                Saved on this device. It will send when you are
                                back online.
                            </p>
                        ) : null}
                    </div>

                    {!runner.queued && (
                        <ConsignmentProgress
                            itemCount={direction.item_count}
                            // The confirm response already counts this pallet;
                            // the guide may still be a moment behind.
                            inBay={direction.progress.in_bay}
                            loaded={board?.current.loaded}
                            bayCode={destinationBay}
                        />
                    )}

                    <Button
                        type="button"
                        size="xl"
                        className="w-full"
                        onClick={runner.reset}
                    >
                        Scan next pallet
                    </Button>
                </section>
            )}

            {/* Last, so a banner appearing never moves what the runner is
                about to tap. */}
            <div className="mx-auto mt-4 w-full max-w-xl space-y-2 empty:hidden">
                <OutboxBanners outbox={runner.outbox} noun="drop" />
                {runner.problems.length > 0 && (
                    <div
                        role="alert"
                        className="space-y-1 rounded-xl bg-destructive px-4 py-3 text-white"
                    >
                        <p className="font-medium">
                            These drops could not be recorded. Tell a
                            supervisor:
                        </p>
                        {runner.problems.map((problem) => (
                            <p key={problem} className="text-sm">
                                {problem}
                            </p>
                        ))}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-1 text-foreground"
                            onClick={runner.dismissProblems}
                        >
                            Dismiss
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
}
