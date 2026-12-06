import { Apple, Check, Clock, Container, ScanBarcode, X } from 'lucide-react';
import DgDiamond from '@/components/loading/dg-diamond';
import MustTravelBanner from '@/components/must-travel/must-travel-banner';
import { Button } from '@/components/ui/button';
import type { ScanResult } from '@/hooks/use-manifest-scanner';
import { cn } from '@/lib/utils';

type Props = {
    result: ScanResult | null;
    error: string;
    scanning: boolean;
    // Tapped when the pallet is a bulk IBC that needs an EIP sticker.
    ibc?: {
        flagged: boolean;
        busy: boolean;
        onFlag: () => void;
        onUnflag: () => void;
    };
};

// One big, unmistakable status circle: loaders glance at this from arm's
// length, so colour and icon carry the message before any text is read.
export default function ScanFeedback({ result, error, scanning, ibc }: Props) {
    const state = error ? 'error' : result ? 'success' : 'idle';

    return (
        <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center gap-3 text-center"
        >
            {state === 'success' && result?.mustTravel && <MustTravelBanner />}

            <div
                className={cn(
                    'flex size-28 items-center justify-center rounded-full transition-colors',
                    state === 'success' && 'bg-success text-success-foreground',
                    state === 'error' && 'bg-destructive text-white',
                    state === 'idle' && 'bg-muted text-muted-foreground',
                    scanning && 'animate-pulse',
                )}
            >
                {state === 'success' && (
                    <Check className="size-16" strokeWidth={3} />
                )}
                {state === 'error' && <X className="size-16" strokeWidth={3} />}
                {state === 'idle' && <ScanBarcode className="size-14" />}
            </div>

            {state === 'idle' && (
                <p className="text-lg text-muted-foreground">
                    {scanning ? 'Loading…' : 'Ready to scan'}
                </p>
            )}

            {state === 'error' && (
                <p className="max-w-sm text-lg font-medium text-destructive">
                    {error}
                </p>
            )}

            {state === 'success' && result && (
                <div className="space-y-1">
                    <p className="text-2xl font-bold text-success">
                        Item loaded
                    </p>
                    <p className="text-lg font-medium">
                        {result.connoteNumber ?? result.barcode}
                        {result.pieceNumber != null && (
                            <span className="font-normal text-muted-foreground">
                                {' '}
                                · piece {result.pieceNumber}
                            </span>
                        )}
                    </p>
                    {(result.senderName || result.receiverName) && (
                        <p className="text-base font-semibold text-muted-foreground">
                            {[result.senderName, result.receiverName]
                                .filter(Boolean)
                                .join(' → ')}
                        </p>
                    )}
                    {result.dgClass && (
                        <p className="flex items-center justify-center gap-2 rounded-xl bg-muted px-3 py-2 text-left">
                            <DgDiamond cls={result.dgClass} size={44} />
                            <span className="text-sm font-semibold">
                                Dangerous goods · class {result.dgClass}
                                {(result.unNumber ||
                                    result.properShippingName) && (
                                    <span className="block font-normal text-muted-foreground">
                                        {result.unNumber}{' '}
                                        {result.properShippingName}
                                    </span>
                                )}
                            </span>
                        </p>
                    )}
                    {result.isFood && (
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-sm font-semibold text-success">
                            <Apple className="size-4" /> Food
                        </p>
                    )}
                    {result.heldBack && (
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-sm font-semibold text-warning">
                            <Clock className="size-4" /> Held back
                            {result.heldBackReason
                                ? ` · ${result.heldBackReason}`
                                : ' · low priority'}
                        </p>
                    )}
                    {ibc && (
                        <Button
                            type="button"
                            // An IBC is usually dangerous goods (class 8, 6, 9, sometimes 3 or
                            // 2.1), so ask plainly on a DG pallet and keep it quiet otherwise.
                            variant={
                                ibc.flagged
                                    ? 'secondary'
                                    : result.dgClass
                                      ? 'default'
                                      : 'ghost'
                            }
                            size="sm"
                            disabled={ibc.busy}
                            onClick={ibc.flagged ? ibc.onUnflag : ibc.onFlag}
                        >
                            <Container />
                            {ibc.busy
                                ? 'Updating…'
                                : ibc.flagged
                                  ? 'IBC - scaler told · tap to undo'
                                  : result.dgClass
                                    ? 'Is this an IBC?'
                                    : 'This is an IBC'}
                        </Button>
                    )}
                    {result.consignmentProgress && (
                        <p className="text-muted-foreground">
                            {result.consignmentProgress.loaded_count} of{' '}
                            {result.consignmentProgress.total_count} for this
                            consignment
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
