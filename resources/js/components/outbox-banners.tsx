import { WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { OutboxState } from '@/hooks/use-outbox';

type Props = {
    outbox: Pick<
        OutboxState,
        'isOnline' | 'pendingCount' | 'failed' | 'dismissFailed'
    >;
    // What is waiting in the queue, e.g. "scan" or "drop".
    noun: string;
};

// What the device's queue is doing, for any screen that saves work offline.
export default function OutboxBanners({ outbox, noun }: Props) {
    return (
        <>
            {!outbox.isOnline && (
                <p className="flex items-center gap-2 rounded-xl bg-warning px-4 py-3 font-medium text-warning-foreground">
                    <WifiOff className="size-5" /> Offline — {noun}s are saving
                    on this device.
                </p>
            )}
            {outbox.pendingCount > 0 && (
                <p className="rounded-xl bg-warning/30 px-4 py-3 font-medium">
                    {outbox.pendingCount}{' '}
                    {outbox.pendingCount === 1 ? noun : `${noun}s`} waiting to
                    sync.
                </p>
            )}
            {outbox.failed.length > 0 && (
                <div
                    role="alert"
                    className="space-y-1 rounded-xl bg-destructive px-4 py-3 text-white"
                >
                    <p className="font-medium">
                        Some {noun}s could not be delivered. Tell a supervisor.
                    </p>
                    <p className="text-sm">{outbox.failed.join(', ')}</p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-1 text-foreground"
                        onClick={() => void outbox.dismissFailed()}
                    >
                        Dismiss
                    </Button>
                </div>
            )}
        </>
    );
}
