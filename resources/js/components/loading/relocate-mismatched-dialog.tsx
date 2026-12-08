import { PackageSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

export type RelocatePrompt = {
    barcode: string;
    destinationCode: string;
    destinationName: string | null;
};

type Props = {
    prompt: RelocatePrompt | null;
    busy: boolean;
    onOpenChange: (open: boolean) => void;
    onBay: () => void;
    onDock: () => void;
};

// Shown after a loader declines to load a pallet onto a trailer that
// doesn't serve its destination: pick where it actually goes now, so it
// never sits recorded somewhere it no longer is.
export default function RelocateMismatchedDialog({
    prompt,
    busy,
    onOpenChange,
    onBay,
    onDock,
}: Props) {
    const destination = prompt
        ? `${prompt.destinationCode}${prompt.destinationName ? ` — ${prompt.destinationName}` : ''}`
        : '';

    return (
        <Dialog open={prompt !== null} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <PackageSearch className="size-6 text-primary" />
                        Where is this pallet going?
                    </DialogTitle>
                    <DialogDescription className="text-base">
                        It's for {destination}, not this trailer. Say where it's
                        headed now so it doesn't get lost.
                    </DialogDescription>
                </DialogHeader>

                <DialogFooter className="flex-col gap-2 sm:flex-col">
                    <Button
                        type="button"
                        size="touch"
                        className="w-full"
                        onClick={onBay}
                        disabled={busy}
                    >
                        {busy
                            ? 'Moving…'
                            : `Taking it to the ${prompt?.destinationCode ?? ''} bay`}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="touch"
                        className="w-full"
                        onClick={onDock}
                        disabled={busy}
                    >
                        {busy ? 'Moving…' : 'Putting it back in the breezeway'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
