import { Camera, CameraOff, Keyboard } from 'lucide-react';
import { useState } from 'react';
import type { RefObject } from 'react';
import AlertError from '@/components/alert-error';
import ScanFeedback from '@/components/loading/scan-feedback';
import ScanOffFeedback from '@/components/loading/scan-off-feedback';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { useBarcodeCamera } from '@/hooks/use-barcode-camera';
import type { useFlagIbc } from '@/hooks/use-flag-ibc';
import type { useManifestScanOff } from '@/hooks/use-manifest-scan-off';
import type { useManifestScanner } from '@/hooks/use-manifest-scanner';
import { cn } from '@/lib/utils';

type Props = {
    scanner: ReturnType<typeof useManifestScanner>;
    removal: ReturnType<typeof useManifestScanOff>;
    ibcFlag: ReturnType<typeof useFlagIbc>;
    camera: ReturnType<typeof useBarcodeCamera>;
    inputRef: RefObject<HTMLInputElement | null>;
    videoRef: RefObject<HTMLVideoElement | null>;
    scanOffActive: boolean;
    busy: boolean;
    closed: boolean;
    progress: { loaded_count: number; total_count: number } | undefined;
    // Shown until a scan reports a fresh count.
    loadedOnLoad: number;
    onSubmit: (value: string) => Promise<void> | void;
    onSimulateScanOff: () => Promise<void> | void;
};

// The middle of the loader's screen: the barcode field, the Load / Take off
// button, the camera, and what the last scan did. It owns only whether the
// on-screen keyboard is showing; everything else is the page's.
export default function ScanCard({
    scanner,
    removal,
    ibcFlag,
    camera,
    inputRef,
    videoRef,
    scanOffActive,
    busy,
    closed,
    progress,
    loadedOnLoad,
    onSubmit,
    onSimulateScanOff,
}: Props) {
    const [keyboard, setKeyboard] = useState(false);

    return (
        <section className="mx-auto grid max-w-4xl gap-8 rounded-3xl border bg-card p-6 shadow-xs lg:grid-cols-2 lg:items-center phone-land:grid-cols-2 phone-land:items-center phone-land:gap-3 phone-land:rounded-2xl phone-land:p-3">
            <div className="flex flex-col gap-4">
                <div className="w-full space-y-3">
                    <label
                        htmlFor="barcode"
                        className="block text-center text-sm font-medium text-muted-foreground"
                    >
                        {scanOffActive
                            ? 'Scan item to take off'
                            : 'Scan item ID'}
                    </label>

                    <div className="flex gap-2">
                        <Input
                            id="barcode"
                            // A scan field, not a login: keep password managers off it.
                            data-1p-ignore
                            data-lpignore="true"
                            ref={inputRef}
                            value={scanner.barcode}
                            onChange={(event) =>
                                scanner.setBarcode(event.target.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    void onSubmit(scanner.barcode);
                                }
                            }}
                            placeholder="Barcode"
                            inputMode={keyboard ? 'text' : 'none'}
                            autoComplete="off"
                            autoCapitalize="characters"
                            disabled={busy || closed}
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
                            variant={scanOffActive ? 'destructive' : 'default'}
                            className="flex-1"
                            onClick={() => void onSubmit(scanner.barcode)}
                            disabled={!scanner.barcode.trim() || busy || closed}
                        >
                            {scanOffActive
                                ? removal.busy
                                    ? 'Taking off…'
                                    : 'Take off'
                                : scanner.scanning
                                  ? 'Loading…'
                                  : 'Load'}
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
                                disabled={closed}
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
                </div>

                {scanOffActive ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => void onSimulateScanOff()}
                        disabled={busy || closed}
                    >
                        {removal.simulating
                            ? 'Simulating…'
                            : 'Simulate scan off'}
                    </Button>
                ) : (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => void scanner.simulate()}
                        disabled={busy || closed}
                    >
                        {scanner.simulating
                            ? 'Simulating…'
                            : 'Simulate seeded scan'}
                    </Button>
                )}
            </div>

            <div className="flex flex-col items-center gap-6 border-t pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                {scanOffActive ? (
                    <ScanOffFeedback
                        result={removal.result}
                        error={removal.error}
                        busy={removal.busy}
                    />
                ) : (
                    <ScanFeedback
                        result={scanner.result}
                        error={scanner.error}
                        scanning={busy}
                        ibc={
                            scanner.result?.handlingUnitId
                                ? {
                                      flagged: ibcFlag.flagged.has(
                                          scanner.result.handlingUnitId,
                                      ),
                                      busy:
                                          ibcFlag.busyId ===
                                          scanner.result.handlingUnitId,
                                      onFlag: () =>
                                          void ibcFlag.flag(
                                              scanner.result!.handlingUnitId!,
                                          ),
                                      onUnflag: () =>
                                          void ibcFlag.unflag(
                                              scanner.result!.handlingUnitId!,
                                          ),
                                  }
                                : undefined
                        }
                    />
                )}

                <div className="w-full space-y-2">
                    <div className="flex items-baseline justify-between">
                        <span className="text-sm text-muted-foreground">
                            Loaded on this manifest
                        </span>
                        <span className="text-xl font-bold tabular-nums">
                            {progress
                                ? `${progress.loaded_count} / ${progress.total_count}`
                                : loadedOnLoad}
                        </span>
                    </div>

                    {progress && progress.total_count > 0 && (
                        <div
                            className="h-3 overflow-hidden rounded-full bg-muted"
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={progress.total_count}
                            aria-valuenow={progress.loaded_count}
                        >
                            <div
                                className="h-full rounded-full bg-success transition-all"
                                style={{
                                    width: `${(progress.loaded_count / progress.total_count) * 100}%`,
                                }}
                            />
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
