import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import SignaturePad from '@/components/loading/signature-pad';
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { getJson, postJson } from '@/lib/http';
import { cn } from '@/lib/utils';

type ChecklistItem = { key: string; label: string; na_by_default: boolean };
type ChecklistGroup = { key: string; label: string; items: ChecklistItem[] };

type SubmittedException = { key: string; label: string; note: string | null };

type Submitted = {
    exceptions: SubmittedException[];
    driver_present: boolean | null;
    strapper_name: string | null;
    loader_name: string;
    submitted_at: string;
};

type LoadPayload = {
    data: { groups: ChecklistGroup[]; checklist: Submitted | null };
};

type Props = {
    manifestId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmitted?: () => void;
};

export default function LoadingChecklistDialog({
    manifestId,
    open,
    onOpenChange,
    onSubmitted,
}: Props) {
    const [loading, setLoading] = useState(false);
    const [groups, setGroups] = useState<ChecklistGroup[]>([]);
    const [submitted, setSubmitted] = useState<Submitted | null>(null);
    const [editing, setEditing] = useState(false);
    const [flagged, setFlagged] = useState<Record<string, string>>({});
    // Driver not present is by far the usual case, so it starts selected.
    const [driverPresent, setDriverPresent] = useState<boolean | null>(false);
    // Items that do not apply to an ordinary trailer start as N/A; a loader turns one on when it does.
    const [applies, setApplies] = useState<ReadonlySet<string>>(new Set());
    const [strapperName, setStrapperName] = useState('');
    const [signature, setSignature] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!open) {
            return;
        }

        const controller = new AbortController();

        async function load() {
            setLoading(true);

            try {
                const json = await getJson<LoadPayload>(
                    `/loading/manifests/${manifestId}/checklist`,
                    controller.signal,
                );
                setGroups(json.data.groups);
                setSubmitted(json.data.checklist);
                setEditing(json.data.checklist === null);
            } catch (loadError) {
                if ((loadError as Error).name !== 'AbortError') {
                    toast.error('Could not load the checklist.');
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => controller.abort();
    }, [open, manifestId]);

    function reset() {
        setFlagged({});
        setDriverPresent(false);
        setApplies(new Set());
        setStrapperName('');
        setSignature(null);
        setError('');
    }

    // N/A items go N/A, then OK, then flagged, then back to N/A. The rest are OK or flagged.
    function tap(item: ChecklistItem) {
        if (item.na_by_default && !applies.has(item.key)) {
            setApplies((current) => new Set(current).add(item.key));

            return;
        }

        if (item.na_by_default && item.key in flagged) {
            setApplies((current) => {
                const next = new Set(current);
                next.delete(item.key);

                return next;
            });
            toggleFlag(item.key);

            return;
        }

        toggleFlag(item.key);
    }

    function toggleFlag(key: string) {
        setFlagged((current) => {
            const next = { ...current };

            if (key in next) {
                delete next[key];
            } else {
                next[key] = '';
            }

            return next;
        });
    }

    async function submit() {
        if (driverPresent === null || !signature) {
            setError(
                !signature
                    ? 'A signature is required.'
                    : 'Say whether the driver was present to observe loading.',
            );

            return;
        }

        setSubmitting(true);
        setError('');

        try {
            const json = await postJson<{ data: { exceptions_count: number } }>(
                `/loading/manifests/${manifestId}/checklist`,
                {
                    exceptions: Object.entries(flagged).map(([key, note]) => ({
                        key,
                        note: note.trim() || null,
                    })),
                    driver_present: driverPresent,
                    strapper_name: strapperName.trim() || null,
                    loader_signature: signature,
                },
            );

            toast.success(
                json.data.exceptions_count > 0
                    ? `Checklist submitted - ${json.data.exceptions_count} flagged for the scaler.`
                    : 'Checklist submitted - all clear.',
            );
            onSubmitted?.();
            reset();
            onOpenChange(false);
        } catch {
            setError('Could not submit the checklist. Try again.');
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
            <DialogContent className="h-[96dvh] max-h-[96dvh] w-[98vw] max-w-[98vw] content-start gap-2 overflow-y-auto sm:max-w-[98vw] lg:max-w-6xl">
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Load restraint checklist
                    </DialogTitle>
                    <DialogDescription>
                        Everything below is assumed OK. Only tap what isn't.
                        Items marked N/A don't apply to a normal trailer: tap
                        one only if it does.
                    </DialogDescription>
                </DialogHeader>

                {error && <AlertError errors={[error]} />}

                {loading ? (
                    <p className="py-10 text-center text-muted-foreground">
                        <Spinner className="mx-auto size-6" />
                    </p>
                ) : submitted && !editing ? (
                    <div className="space-y-2">
                        <div className="rounded-2xl border bg-card p-4 text-sm">
                            <p className="font-semibold">
                                Signed by {submitted.loader_name}
                            </p>
                            <p className="text-muted-foreground">
                                {new Date(
                                    submitted.submitted_at,
                                ).toLocaleString([], {
                                    hour: 'numeric',
                                    minute: '2-digit',
                                })}
                                {submitted.strapper_name &&
                                    ` · strapped by ${submitted.strapper_name}`}
                                {submitted.driver_present !== null &&
                                    ` · driver ${submitted.driver_present ? 'present' : 'not present'}`}
                            </p>
                        </div>

                        {submitted.exceptions.length === 0 ? (
                            <p className="rounded-2xl bg-success/15 px-4 py-3 text-sm font-medium">
                                Nothing flagged - full pass.
                            </p>
                        ) : (
                            <ul className="space-y-2">
                                {submitted.exceptions.map((exception) => (
                                    <li
                                        key={exception.key}
                                        className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm"
                                    >
                                        <p className="font-semibold">
                                            {exception.label}
                                        </p>
                                        {exception.note && (
                                            <p className="text-muted-foreground">
                                                {exception.note}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditing(true)}
                            >
                                Resubmit
                            </Button>
                        </DialogFooter>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <div className="lg:columns-3 lg:gap-x-3">
                            {groups.map((group) => (
                                <div
                                    key={group.key}
                                    className="mb-2 space-y-0.5"
                                >
                                    <p className="break-after-avoid text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        {group.label}
                                    </p>
                                    {group.items.map((item) => {
                                        const isFlagged = item.key in flagged;
                                        const notApplicable =
                                            item.na_by_default &&
                                            !applies.has(item.key);

                                        return (
                                            <div
                                                key={item.key}
                                                className="break-inside-avoid rounded-xl border bg-card px-3 py-0.5"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => tap(item)}
                                                    className={cn(
                                                        'flex w-full items-center justify-between gap-3 text-left',
                                                        notApplicable &&
                                                            'text-muted-foreground',
                                                    )}
                                                >
                                                    <span className="min-w-0 flex-1 text-sm">
                                                        {item.label}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold',
                                                            notApplicable
                                                                ? 'bg-muted text-muted-foreground'
                                                                : isFlagged
                                                                  ? 'bg-destructive text-white'
                                                                  : 'bg-success/15 text-success',
                                                        )}
                                                    >
                                                        {notApplicable
                                                            ? 'N/A'
                                                            : isFlagged
                                                              ? 'Flagged'
                                                              : 'OK'}
                                                    </span>
                                                </button>

                                                {isFlagged && (
                                                    <Textarea
                                                        value={
                                                            flagged[item.key]
                                                        }
                                                        onChange={(event) =>
                                                            setFlagged(
                                                                (current) => ({
                                                                    ...current,
                                                                    [item.key]:
                                                                        event
                                                                            .target
                                                                            .value,
                                                                }),
                                                            )
                                                        }
                                                        placeholder="What's wrong (optional)"
                                                        disabled={submitting}
                                                        rows={2}
                                                        className="mt-2"
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>

                        <div className="space-y-1.5">
                            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                Sign-off
                            </p>

                            <div className="grid gap-2 lg:grid-cols-2 lg:items-start lg:gap-4">
                                <div className="space-y-1.5">
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            variant={
                                                driverPresent === true
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            className="flex-1"
                                            disabled={submitting}
                                            onClick={() =>
                                                setDriverPresent(true)
                                            }
                                        >
                                            Driver present
                                        </Button>
                                        <Button
                                            type="button"
                                            variant={
                                                driverPresent === false
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            className="flex-1"
                                            disabled={submitting}
                                            onClick={() =>
                                                setDriverPresent(false)
                                            }
                                        >
                                            Driver not present
                                        </Button>
                                    </div>

                                    <Input
                                        value={strapperName}
                                        onChange={(event) =>
                                            setStrapperName(event.target.value)
                                        }
                                        placeholder="Strapper name (optional)"
                                        disabled={submitting}
                                        className="h-11 rounded-xl"
                                    />

                                    <DialogFooter>
                                        {submitted && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() =>
                                                    setEditing(false)
                                                }
                                                disabled={submitting}
                                            >
                                                Back
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            onClick={() => void submit()}
                                            disabled={submitting}
                                        >
                                            {submitting
                                                ? 'Submitting…'
                                                : 'Submit checklist'}
                                        </Button>
                                    </DialogFooter>
                                </div>

                                <SignaturePad onChange={setSignature} />
                            </div>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
