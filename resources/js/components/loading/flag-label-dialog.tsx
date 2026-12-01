import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
    barcode: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: (note: string) => void;
    submitting: boolean;
};

export default function FlagLabelDialog({
    barcode,
    open,
    onOpenChange,
    onConfirm,
    submitting,
}: Props) {
    const [note, setNote] = useState('');

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    setNote('');
                }

                onOpenChange(next);
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Flag unreadable label
                    </DialogTitle>
                    <DialogDescription>
                        {barcode} will be marked as an exception and the scaler
                        told. Place it behind the scaler hut so it can be
                        relabelled.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-2">
                    <Label htmlFor="flag-label-note">Note (optional)</Label>
                    <Input
                        id="flag-label-note"
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="e.g. last few digits still readable: 4821"
                    />
                </div>

                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={submitting}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={() => onConfirm(note)}
                        disabled={submitting}
                    >
                        Flag it
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
