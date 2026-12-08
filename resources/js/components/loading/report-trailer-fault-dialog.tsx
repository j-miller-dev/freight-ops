import { Camera, Check, QrCode } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import PhotoLinkPanel from '@/components/photos/photo-link-panel';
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
    // Set once reported, when the photo is to come from a phone.
    const [faultId, setFaultId] = useState<string | null>(null);

    function reset() {
        setFaultId(null);
        setCategory(null);
        setNote('');
        setPhoto(null);
        setError('');
    }

    async function submit(photoFromPhone = false) {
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

            if (photoFromPhone) {
                const json = (await response.json()) as {
                    data: { id: string };
                };
                setFaultId(json.data.id);

                return;
            }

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
            <DialogContent className="max-h-[85vh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Report trailer fault
                    </DialogTitle>
                    <DialogDescription>
                        {faultId
                            ? 'Reported. Scan the code to take the photo on your phone.'
                            : category
                              ? `${selected?.label} — add a photo or note, then report it.`
                              : 'Tap what is wrong. This goes to the scaler as an official record.'}
                    </DialogDescription>
                </DialogHeader>

                {error && <AlertError errors={[error]} />}

                {faultId ? (
                    <div className="space-y-3">
                        <PhotoLinkPanel
                            target={{ kind: 'trailer_fault', faultId }}
                        />
                        <DialogFooter>
                            <Button
                                type="button"
                                onClick={() => {
                                    reset();
                                    onOpenChange(false);
                                }}
                            >
                                Done
                            </Button>
                        </DialogFooter>
                    </div>
                ) : !category ? (
                    <div className="space-y-2">
                        {CATEGORIES.map((item) => (
                            <Button
                                key={item.value}
                                type="button"
                                variant="outline"
                                size="touch"
                                className="h-auto min-h-14 w-full justify-start py-3 text-left whitespace-normal"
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
                            className="h-auto min-h-14 w-full justify-start py-3 text-left whitespace-normal"
                            disabled={submitting}
                            onClick={() => inputRef.current?.click()}
                        >
                            {photo ? (
                                <Check className="text-success" />
                            ) : (
                                <Camera />
                            )}
                            {photo
                                ? 'Photo added'
                                : 'Photo on this tablet (optional)'}
                        </Button>

                        {!photo && (
                            <Button
                                type="button"
                                variant="outline"
                                size="touch"
                                className="h-auto min-h-14 w-full justify-start py-3 text-left whitespace-normal"
                                disabled={submitting}
                                onClick={() => void submit(true)}
                            >
                                <QrCode />
                                Report, then photo on my phone
                            </Button>
                        )}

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
