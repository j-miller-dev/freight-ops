import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ReleaseRunBoard } from '@/types/unload';

type Props = {
    board: ReleaseRunBoard | null;
    busyId: string | null;
    onJoin: (runId: string) => void;
    onLeave: (runId: string) => void;
    onCancel: (runId: string) => void;
};

// The standing reminder that released freight is waiting. It stays until the
// last pallet is scanned into its bay.
export default function ReleaseRunsCard({
    board,
    busyId,
    onJoin,
    onLeave,
    onCancel,
}: Props) {
    // Cancelling takes two taps, so a stray one does nothing.
    const [confirmingId, setConfirmingId] = useState<string | null>(null);

    if (!board || board.runs.length === 0) {
        return null;
    }

    const { places } = board;
    const full = places.taken >= places.max;

    return (
        <section
            id="release-runs"
            className="mx-auto mt-4 w-full max-w-xl space-y-3 rounded-3xl border bg-card p-4 shadow-xs"
        >
            <div>
                <h2 className="text-lg font-bold">Freight due to be run</h2>
                <p className="text-sm text-muted-foreground">
                    This freight has sat and is now due. {places.taken} of{' '}
                    {places.max} places taken
                    {places.names.length > 0
                        ? `: ${places.names.join(', ')}`
                        : ''}
                    .
                </p>
            </div>

            {board.runs.map((run) => (
                <div
                    key={run.id}
                    className={cn(
                        'flex items-center gap-3 rounded-2xl border p-3',
                        run.due?.urgent && 'border-destructive',
                    )}
                >
                    <div className="min-w-0 flex-1">
                        <p className="text-xl font-black">
                            {run.destination_code}
                            <span className="text-base font-semibold text-muted-foreground">
                                {' '}
                                · {run.remaining} of {run.total} to move
                            </span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {run.due && (
                                <span
                                    className={cn(
                                        'font-semibold',
                                        run.due.urgent && 'text-destructive',
                                    )}
                                >
                                    {run.due.label}
                                    {' · '}
                                </span>
                            )}
                            {run.lanes.join(', ')}
                            {run.runners.length > 0 &&
                                ` · ${run.runners.join(', ')}`}
                        </p>
                    </div>

                    {board.can_cancel && (
                        <Button
                            type="button"
                            size="sm"
                            variant={
                                confirmingId === run.id
                                    ? 'destructive'
                                    : 'ghost'
                            }
                            disabled={busyId === run.id}
                            onBlur={() => setConfirmingId(null)}
                            onClick={() => {
                                if (confirmingId === run.id) {
                                    setConfirmingId(null);
                                    onCancel(run.id);
                                } else {
                                    setConfirmingId(run.id);
                                }
                            }}
                        >
                            {confirmingId === run.id
                                ? 'Tap to cancel run'
                                : 'Cancel'}
                        </Button>
                    )}

                    <Button
                        type="button"
                        size="xl"
                        variant={run.joined ? 'outline' : 'default'}
                        disabled={busyId === run.id || (!run.joined && full)}
                        onClick={() =>
                            run.joined ? onLeave(run.id) : onJoin(run.id)
                        }
                    >
                        {run.joined ? 'Leave' : 'Join'}
                    </Button>
                </div>
            ))}
        </section>
    );
}
