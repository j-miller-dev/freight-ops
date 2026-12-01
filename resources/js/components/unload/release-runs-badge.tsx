import { PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ReleaseRunBoard } from '@/types/unload';

// Up in the header, because the list itself sits below the scan card and can
// be off screen. Appearing here moves nothing a runner is about to tap.
export default function ReleaseRunsBadge({
    board,
}: {
    board: ReleaseRunBoard | null;
}) {
    if (!board || board.runs.length === 0) {
        return null;
    }

    const waiting = board.runs.reduce((sum, run) => sum + run.remaining, 0);
    const urgent = board.runs.some((run) => run.due?.urgent);

    return (
        <Button
            type="button"
            variant={urgent ? 'destructive' : 'default'}
            onClick={() =>
                document
                    .getElementById('release-runs')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
        >
            <PackageCheck className="size-4" />
            {waiting} to run
        </Button>
    );
}
