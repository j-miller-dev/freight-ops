import { Link } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import type { ImportManifest } from '@/types/photos';

export type Outcome = { added: number; duplicate: number; failed: number };

// What Save did, one line per trailer, with a way into that trailer's pack.
export default function SaveOutcomes({
    outcomes,
    manifests,
}: {
    outcomes: Record<string, Outcome>;
    manifests: ImportManifest[];
}) {
    return (
        <div className="mb-6 space-y-2" role="status">
            {Object.entries(outcomes).map(([id, outcome]) => {
                const manifest = manifests.find((m) => m.id === id);
                const total = outcome.added + outcome.duplicate;

                return (
                    <p
                        key={id}
                        className={
                            'flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3 font-medium ' +
                            (outcome.failed === 0
                                ? 'bg-success/10 text-success'
                                : 'bg-warning/15 text-warning-foreground')
                        }
                    >
                        <CheckCircle2 className="size-5" />
                        {total} {total === 1 ? 'photo' : 'photos'} added to the
                        pack for {manifest?.label ?? 'the trailer'}
                        {outcome.duplicate > 0 &&
                            ` (${outcome.duplicate} already there)`}
                        {outcome.failed > 0 &&
                            `, ${outcome.failed} failed. Press Save again to retry.`}
                        <Link
                            href={`/admin/manifests/${id}/paperwork`}
                            className="ml-auto text-sm underline"
                        >
                            View the pack
                        </Link>
                    </p>
                );
            })}
        </div>
    );
}
