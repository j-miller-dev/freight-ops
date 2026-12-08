import { Container } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import type { useFlagIbc } from '@/hooks/use-flag-ibc';
import type { ScanResult } from '@/hooks/use-manifest-scanner';
import { postJson } from '@/lib/http';

// Keys match App\Enums\LoaderMessage.
const MESSAGES = [
    { value: 'ibcs_loaded', label: 'IBCs loaded' },
    { value: 'need_scaler', label: 'Need a scaler here' },
    { value: 'wont_fit', label: "Freight won't all fit" },
    { value: 'check_placards', label: 'DG loaded, check placards' },
    { value: 'label_reprint', label: 'Dropped off for label reprint' },
];

type Props = {
    manifestId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    lastScan: ScanResult | null;
    ibcFlag: ReturnType<typeof useFlagIbc>;
};

// One press tells the scaler; the sheet closes so the loader gets back to it.
export default function MessageSheet({
    manifestId,
    open,
    onOpenChange,
    lastScan,
    ibcFlag,
}: Props) {
    const [busy, setBusy] = useState(false);
    const palletId = lastScan?.handlingUnitId;

    async function send(message: string) {
        setBusy(true);

        try {
            const { data } = await postJson<{ data: { notified: number } }>(
                `/loading/manifests/${manifestId}/message`,
                { message },
            );

            if (data.notified === 0) {
                toast.error('Nobody to send it to. Tell your supervisor.');

                return;
            }

            toast.success('Sent to the scaler.');
            onOpenChange(false);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    }

    function flagPallet(id: string) {
        void (ibcFlag.flagged.has(id) ? ibcFlag.unflag(id) : ibcFlag.flag(id));
        onOpenChange(false);
    }

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="bottom"
                className="max-h-[80vh] overflow-y-auto"
            >
                <SheetHeader>
                    <SheetTitle>Tell the scaler</SheetTitle>
                    <SheetDescription>
                        One press sends it with this trailer and your name.
                    </SheetDescription>
                </SheetHeader>

                <div className="mx-auto grid w-full max-w-2xl gap-3 px-4 pb-6 sm:grid-cols-2">
                    {MESSAGES.map((message) => (
                        <Button
                            key={message.value}
                            type="button"
                            variant="outline"
                            className="h-16 rounded-2xl text-base"
                            disabled={busy}
                            onClick={() => void send(message.value)}
                        >
                            {message.label}
                        </Button>
                    ))}

                    {palletId && (
                        <Button
                            type="button"
                            variant="secondary"
                            className="h-16 rounded-2xl text-base whitespace-normal sm:col-span-2"
                            disabled={ibcFlag.busyId === palletId}
                            onClick={() => flagPallet(palletId)}
                        >
                            <Container />
                            {ibcFlag.flagged.has(palletId)
                                ? 'Undo: last pallet is not an IBC'
                                : `Last pallet is an IBC (${lastScan.connoteNumber ?? lastScan.barcode})`}
                        </Button>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
}
