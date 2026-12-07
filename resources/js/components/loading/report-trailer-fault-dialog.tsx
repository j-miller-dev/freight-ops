import { Camera, Check } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { xsrfToken } from '@/lib/session';
import { shrinkPhoto } from '@/lib/shrink-photo';

// Nine taps cover almost everything a loader finds wrong with a trailer - a
// photo and a note are there for the rest, but neither is required to get an
// official record in front of the scaler.
const CATEGORIES: { value: string; label: string }[] = [
    { value: 'gate', label: 'Gate damaged' },
    { value: 'reflector_lights', label: 'Reflector lights missing' },
    { value: 'curtain', label: 'Curtain ripped or hard to move' },
    { value: 'mezzanine', label: 'Mezzanine damaged' },
    { value: 'mezzanine_pins', label: 'Mezzanine pins missing or inoperable' },
    { value: 'toolbox', label: 'Toolbox damaged' },
    { value: 'tyres', label: 'Tyres bare or unsafe' },
    {
        value: 'structural',
        label: 'Structural damage (beams, roof, mezzanine support)',
    },
    { value: 'other', label: 'Other' },
];

type Props = {
    manifestId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export default function ReportTrailerFaultDialog({
    manifestId,
    open,
    onOpenChange,
}: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [category, setCategory] = useState<string | null>(null);
    const [note, setNote] = useState('');
    const [photo, setPhoto] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    function reset() {
        setCategory(null);
        setNote('');
        setPhoto(null);
        setError('');
    }

    async function submit() {
        if (!category) {
            return;
        }

        setSubmitting(true);
        setError('');

        try {
            const body = new FormData();
            body.append('category', category);

            if (note.trim()) {
                body.append('note', note.trim());
            }

            if (photo) {
                body.append('photo', await shrinkPhoto(photo));
            }

            const token = xsrfToken();
            const response = await fetch(
                `/loading/manifests/${manifestId}/faults`,
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        ...(token ? { 'X-XSRF-TOKEN': token } : {}),
                    },
                    body,
                },
            );

            if (!response.ok) {
                throw new Error('Report failed');
            }

            toast.success('Fault reported. The scaler has been told.');
            reset();
            onOpenChange(false);
        } catch {
            setError('Could not report the fault. Try again.');
        } finally {
            setSubmitting(false);
        }
    }

    const selected = CATEGORIES.find((item) => item.value === category);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    reset();
                }

                onOpenChange(next);
            }}
        >
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Report trailer fault
                    </DialogTitle>
                    <DialogDescription>
                        {category
                            ? `${selected?.label} — add a photo or note, then report it.`
                            : 'Tap what is wrong. This goes to the scaler as an official record.'}
                    </DialogDescription>
                </DialogHeader>

                {error && <AlertError errors={[error]} />}

                {!category ? (
                    <div className="space-y-2">
                        {CATEGORIES.map((item) => (
                            <Button
                                key={item.value}
                                type="button"
                                variant="outline"
                                size="touch"
                                className="w-full justify-start"
                                onClick={() => setCategory(item.value)}
                            >
                                {item.label}
                            </Button>
                        ))}
                    </div>
                ) : (
                    <div className="space-y-3">
                        <input
                            ref={inputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(event) =>
                                setPhoto(event.target.files?.[0] ?? null)
                            }
                        />

                        <Button
                            type="button"
                            variant="outline"
                            size="touch"
                            className="w-full justify-start"
                            disabled={submitting}
                            onClick={() => inputRef.current?.click()}
                        >
                            {photo ? (
                                <Check className="text-success" />
                            ) : (
                                <Camera />
                            )}
                            {photo ? 'Photo added' : 'Add a photo (optional)'}
                        </Button>

                        <Textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder="Note (optional)"
                            disabled={submitting}
                            rows={3}
                        />

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setCategory(null)}
                                disabled={submitting}
                            >
                                Back
                            </Button>
                            <Button
                                type="button"
                                onClick={() => void submit()}
                                disabled={submitting}
                            >
                                {submitting ? 'Reporting…' : 'Report fault'}
                            </Button>
                        </DialogFooter>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
