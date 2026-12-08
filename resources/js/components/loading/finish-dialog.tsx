import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import Stepper from '@/components/loading/stepper';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { getJson } from '@/lib/http';
import type {
    ConsignmentRow,
    EquipmentCounts,
    EquipmentItemDef,
} from '@/types/loading';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    trailerName: string;
    items: EquipmentItemDef[];
    counts: EquipmentCounts;
    clash: boolean;
    manifestId: string;
    checklistSubmitted: boolean;
    // Opens the checklist on top of this dialog, which keeps its place.
    onOpenChecklist: () => void;
    // Resolves true when the trailer was marked finished.
    onFinish: (counts: EquipmentCounts) => Promise<boolean>;
};

const SWATCH: Record<string, string> = {
    red_pallets: 'bg-red-500',
    blue_pallets: 'bg-blue-500',
};

type Step = 'equipment' | 'checklist' | 'confirm';

const STEPS: { key: Step; title: string }[] = [
    { key: 'equipment', title: 'Equipment' },
    { key: 'checklist', title: 'Checklist' },
    { key: 'confirm', title: 'Confirm' },
];

function leftBehind(row: ConsignmentRow): string {
    return [
        row.in_bay > 0 && `${row.in_bay} still in ${row.bay_code ?? 'the bay'}`,
        row.not_in_bay > 0 && `${row.not_in_bay} not in the bay`,
        row.on_other_trailers > 0 &&
            `${row.on_other_trailers} on another trailer`,
    ]
        .filter(Boolean)
        .join(' · ');
}

// The orders only partly on the trailer, fetched when the last step opens.
function Outstanding({ manifestId }: { manifestId: string }) {
    const [rows, setRows] = useState<ConsignmentRow[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();

        getJson<{ data: { outstanding: ConsignmentRow[] } }>(
            `/loading/manifests/${manifestId}/finish`,
            controller.signal,
        )
            .then((json) => setRows(json.data.outstanding))
            .catch((error: Error) => {
                if (error.name !== 'AbortError') {
                    setFailed(true);
                }
            });

        return () => controller.abort();
    }, [manifestId]);

    if (failed) {
        return (
            <p className="rounded-xl bg-warning px-3 py-2 text-sm font-semibold text-warning-foreground">
                Could not check for part-loaded orders. Look in Consignments
                first.
            </p>
        );
    }

    if (rows === null) {
        return <Spinner className="mx-auto size-6" />;
    }

    if (rows.length === 0) {
        return (
            <p className="flex items-center gap-2 rounded-xl bg-success/15 px-3 py-3 font-medium">
                <CircleCheck className="size-5 shrink-0 text-success" />
                Every order on this trailer is complete.
            </p>
        );
    }

    return (
        <div className="space-y-2">
            <p className="font-semibold">
                {rows.length} {rows.length === 1 ? 'order is' : 'orders are'}{' '}
                only partly loaded
            </p>
            <ul className="max-h-56 space-y-2 overflow-y-auto">
                {rows.map((row) => (
                    <li
                        key={row.id}
                        className="rounded-xl border border-l-8 border-l-warning bg-card px-3 py-2"
                    >
                        <p className="flex justify-between gap-3 font-bold tabular-nums">
                            <span>{row.connote_number}</span>
                            <span>
                                {row.on_trailer} of {row.item_count} loaded
                            </span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {leftBehind(row)}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function FinishBody({
    trailerName,
    items,
    counts,
    clash,
    manifestId,
    checklistSubmitted,
    onOpenChecklist,
    onFinish,
    onKeepLoading,
}: Omit<Props, 'open' | 'onOpenChange'> & { onKeepLoading: () => void }) {
    // Starts from what has been counted so far and is only sent on Finish.
    const [draft, setDraft] = useState(counts);
    const [busy, setBusy] = useState(false);
    const [showMore, setShowMore] = useState(false);
    const [step, setStep] = useState<Step>('equipment');

    function change(key: string, delta: number) {
        setDraft((current) => ({
            ...current,
            [key]: Math.max(0, (current[key] ?? 0) + delta),
        }));
    }

    async function submit() {
        setBusy(true);
        await onFinish(draft);
        setBusy(false);
    }

    const position = STEPS.findIndex((entry) => entry.key === step);

    return (
        <>
            <DialogHeader>
                <DialogTitle className="text-xl">
                    Finish loading {trailerName}
                </DialogTitle>
                <DialogDescription>
                    Step {position + 1} of {STEPS.length}:{' '}
                    {STEPS[position].title}
                </DialogDescription>
            </DialogHeader>

            {clash && (
                <p className="flex items-center gap-2 rounded-xl bg-destructive px-3 py-2 text-sm font-semibold text-white">
                    <TriangleAlert className="size-5 shrink-0" />
                    Freight that must be kept apart is still on this trailer.
                </p>
            )}

            {step === 'equipment' && (
                <>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {items
                            .filter((item) => item.main || showMore)
                            .map((item) => (
                                <Stepper
                                    key={item.key}
                                    label={item.label}
                                    value={draft[item.key] ?? 0}
                                    swatch={SWATCH[item.key]}
                                    onChange={(delta) =>
                                        change(item.key, delta)
                                    }
                                />
                            ))}
                    </div>
                    {items.some((item) => !item.main) && (
                        <button
                            type="button"
                            onClick={() => setShowMore((current) => !current)}
                            aria-expanded={showMore}
                            className="h-11 w-full rounded-2xl border text-sm font-medium"
                        >
                            {showMore
                                ? 'Hide more equipment'
                                : 'More equipment'}
                        </button>
                    )}
                    <Button
                        size="xl"
                        className="w-full"
                        onClick={() => setStep('checklist')}
                    >
                        Counts are right
                    </Button>
                </>
            )}

            {step === 'checklist' && (
                <>
                    {checklistSubmitted ? (
                        <p className="flex items-center gap-2 rounded-xl bg-success/15 px-3 py-3 font-medium">
                            <CircleCheck className="size-5 shrink-0 text-success" />
                            The load restraint checklist is signed.
                        </p>
                    ) : (
                        <p className="rounded-xl bg-warning px-3 py-3 font-semibold text-warning-foreground">
                            The load restraint checklist is not done. It has to
                            be signed before you can finish.
                        </p>
                    )}
                    <Button
                        size="xl"
                        className="w-full"
                        onClick={
                            checklistSubmitted
                                ? () => setStep('confirm')
                                : onOpenChecklist
                        }
                    >
                        {checklistSubmitted ? 'Next' : 'Do the checklist'}
                    </Button>
                    <Button
                        variant="ghost"
                        className="w-full"
                        onClick={() => setStep('equipment')}
                    >
                        Back
                    </Button>
                </>
            )}

            {step === 'confirm' && (
                <>
                    <Outstanding manifestId={manifestId} />
                    <p className="text-center text-lg font-semibold">
                        Are you sure you want to finish?
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Button
                            size="xl"
                            variant="outline"
                            disabled={busy}
                            onClick={onKeepLoading}
                        >
                            Keep loading
                        </Button>
                        <Button
                            size="xl"
                            variant="success"
                            disabled={busy}
                            onClick={() => void submit()}
                        >
                            {busy && <Spinner />}
                            Yes, finish
                        </Button>
                    </div>
                </>
            )}
        </>
    );
}

export default function FinishDialog({ open, onOpenChange, ...rest }: Props) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
                <FinishBody
                    {...rest}
                    onKeepLoading={() => onOpenChange(false)}
                />
            </DialogContent>
        </Dialog>
    );
}
