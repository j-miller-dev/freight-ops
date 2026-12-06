import { Camera, CameraOff } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { useBarcodeCamera } from '@/hooks/use-barcode-camera';
import { HttpError, postJson } from '@/lib/http';
import { cn } from '@/lib/utils';

const UNSCANNABLE_REASONS: { value: string; label: string }[] = [
    { value: 'label_damaged', label: 'Label damaged or unreadable' },
    { value: 'label_missing', label: 'No label' },
    { value: 'wont_scan', label: 'Label is fine but will not scan' },
    { value: 'other', label: 'Something else' },
];

const REASONS: { value: string; label: string }[] = [
    { value: 'found_in_bay', label: 'Found damaged in bay' },
    { value: 'caused_by_loader', label: 'I damaged it' },
    { value: 'unknown', label: 'Unknown cause' },
    { value: 'other', label: 'Other' },
];

type Props = {
    manifestId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export default function ReportDamageDialog({
    manifestId,
    open,
    onOpenChange,
}: Props) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [barcode, setBarcode] = useState('');
    const [step, setStep] = useState<
        'scan' | 'reason' | 'photos' | 'unscannable' | 'unscannable-done'
    >('scan');
    const [description, setDescription] = useState('');
    const [instruction, setInstruction] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const camera = useBarcodeCamera(videoRef, (value) => {
        setBarcode(value);
        setStep('reason');
    });

    function reset() {
        setBarcode('');
        setDescription('');
        setInstruction('');
        setStep('scan');
        setError('');
        camera.stop();
    }

    // Freight with no readable label cannot be tracked, so tell the scalers and say where it goes.
    async function reportUnscannable(reason: string) {
        setSubmitting(true);
        setError('');

        try {
            const json = await postJson<{ data: { instruction: string } }>(
                `/loading/manifests/${manifestId}/unscannable-freight`,
                { reason, description: description.trim() || null },
            );

            setInstruction(json.data.instruction);
            setStep('unscannable-done');
        } catch (submitError) {
            setError(
                submitError instanceof HttpError
                    ? submitError.message
                    : 'Could not send the report. Try again.',
            );
        } finally {
            setSubmitting(false);
        }
    }

    async function submit(reason: string) {
        setSubmitting(true);
        setError('');

        try {
            await postJson(`/loading/manifests/${manifestId}/exceptions`, {
                barcode,
                category: 'damage',
                reason,
            });

            toast.success('Reported. Place it behind the scaler hut.');
            // Offer to photograph it before closing, while the barcode is still known.
            setStep('photos');
        } catch (submitError) {
            if (
                submitError instanceof HttpError &&
                submitError.status === 404
            ) {
                setError('Pallet not found. Check the barcode.');
            } else if (submitError instanceof HttpError) {
                setError(submitError.message);
            } else {
                setError('Could not report the damage. Try again.');
            }

            setStep('scan');
        } finally {
            setSubmitting(false);
        }
    }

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
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Report damaged freight
                    </DialogTitle>
                    <DialogDescription>
                        {step === 'unscannable'
                            ? 'Say what is wrong with the label and the scaler is told.'
                            : step === 'unscannable-done'
                              ? 'The scalers and supervisors have been told.'
                              : step === 'scan'
                                ? 'Scan the damaged pallet to flag it for the scaler.'
                                : step === 'photos'
                                  ? `${barcode} is reported. A photo of the damage helps the scaler.`
                                  : `${barcode} — what happened?`}
                    </DialogDescription>
                </DialogHeader>

                {error && <AlertError errors={[error]} />}

                {step === 'scan' ? (
                    <div className="space-y-3">
                        <div className="flex gap-2">
                            <Input
                                value={barcode}
                                onChange={(event) =>
                                    setBarcode(event.target.value)
                                }
                                onKeyDown={(event) => {
                                    if (
                                        event.key === 'Enter' &&
                                        barcode.trim()
                                    ) {
                                        event.preventDefault();
                                        setStep('reason');
                                    }
                                }}
                                placeholder="Barcode"
                                autoComplete="off"
                                autoCapitalize="characters"
                                className="h-14 rounded-xl text-center text-xl"
                            />

                            {camera.supported && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="size-14 shrink-0 rounded-xl"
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

                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={() => setStep('reason')}
                                disabled={!barcode.trim()}
                            >
                                Next
                            </Button>
                        </DialogFooter>

                        <Button
                            type="button"
                            variant="outline"
                            size="touch"
                            className="w-full"
                            onClick={() => setStep('unscannable')}
                        >
                            I can't scan this item
                        </Button>
                    </div>
                ) : step === 'unscannable' ? (
                    <div className="space-y-2">
                        <Input
                            value={description}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                            placeholder="What is it? Connote, sender, anything useful (optional)"
                            maxLength={255}
                            className="h-12 rounded-xl"
                        />
                        {UNSCANNABLE_REASONS.map((reason) => (
                            <Button
                                key={reason.value}
                                type="button"
                                variant="outline"
                                size="touch"
                                className="w-full justify-start"
                                disabled={submitting}
                                onClick={() =>
                                    void reportUnscannable(reason.value)
                                }
                            >
                                {reason.label}
                            </Button>
                        ))}
                        <Button
                            type="button"
                            variant="ghost"
                            className="w-full"
                            onClick={() => setStep('scan')}
                            disabled={submitting}
                        >
                            Back
                        </Button>
                    </div>
                ) : step === 'unscannable-done' ? (
                    <div className="space-y-3">
                        <p className="rounded-2xl bg-warning/20 px-4 py-4 text-lg font-semibold">
                            {instruction}
                        </p>
                        <DialogFooter>
                            <Button
                                onClick={() => {
                                    reset();
                                    onOpenChange(false);
                                }}
                            >
                                Done
                            </Button>
                        </DialogFooter>
                    </div>
                ) : step === 'photos' ? (
                    <div className="space-y-3">
                        <PhotoLinkPanel
                            target={{ kind: 'handling_unit', barcode }}
                        />
                        <DialogFooter>
                            <Button
                                onClick={() => {
                                    reset();
                                    onOpenChange(false);
                                }}
                            >
                                Done
                            </Button>
                        </DialogFooter>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {REASONS.map((reason) => (
                            <Button
                                key={reason.value}
                                type="button"
                                variant="outline"
                                size="touch"
                                className="w-full justify-start"
                                disabled={submitting}
                                onClick={() => void submit(reason.value)}
                            >
                                {reason.label}
                            </Button>
                        ))}

                        <Button
                            type="button"
                            variant="ghost"
                            className="w-full"
                            onClick={() => setStep('scan')}
                            disabled={submitting}
                        >
                            Back
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
