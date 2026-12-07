import { cn } from '@/lib/utils';

export type ChecklistGroups = {
    key: string;
    label: string;
    items: { key: string; label: string; na_by_default: boolean }[];
}[];

export type ChecklistSubmission = {
    exceptions: { key: string; note: string | null }[];
    driver_present: boolean;
    strapper_name: string | null;
    loader_name: string | null;
    signature: string | null;
    submitted_at: string;
};

const CELL = 'border px-1.5 py-1';

// The load restraint checklist as it was signed: everything is OK unless it
// was flagged, and the ones that do not apply to a normal trailer say N/A.
export default function ChecklistPaper({
    manifestNumber,
    groups,
    submission,
}: {
    manifestNumber: string;
    groups: ChecklistGroups;
    submission: ChecklistSubmission | null;
}) {
    const flagged = new Map(
        (submission?.exceptions ?? []).map((item) => [item.key, item.note]),
    );

    return (
        <div className="space-y-3 text-sm">
            <div className="flex items-end justify-between border-b-2 border-foreground pb-1">
                <p className="text-xl font-bold tracking-tight">
                    Load restraint checklist
                </p>
                <p className="text-xs text-muted-foreground">
                    {manifestNumber}
                </p>
            </div>

            {submission === null ? (
                <p className="rounded-2xl bg-warning/20 px-4 py-3 font-medium">
                    Not signed off yet.
                </p>
            ) : (
                <>
                    <p className="text-xs text-muted-foreground">
                        {flagged.size === 0
                            ? 'Signed off with nothing flagged.'
                            : `Signed off with ${flagged.size} flagged.`}
                    </p>

                    <table className="w-full border-collapse text-xs">
                        <tbody>
                            {groups.map((group) => (
                                <FragmentRows
                                    key={group.key}
                                    group={group}
                                    flagged={flagged}
                                />
                            ))}
                        </tbody>
                    </table>

                    <div className="grid gap-x-6 gap-y-1 border-t-2 border-foreground/70 pt-2 sm:grid-cols-2 print:grid-cols-2">
                        <p>
                            Driver:{' '}
                            <b>
                                {submission.driver_present
                                    ? 'present'
                                    : 'not present'}
                            </b>
                        </p>
                        <p>
                            Strapper: <b>{submission.strapper_name ?? '-'}</b>
                        </p>
                        <p>
                            Loader: <b>{submission.loader_name ?? '-'}</b>
                        </p>
                        <p>
                            Signed:{' '}
                            <b>
                                {new Date(
                                    submission.submitted_at,
                                ).toLocaleString([], {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                })}
                            </b>
                        </p>
                    </div>

                    {submission.signature && (
                        <img
                            src={submission.signature}
                            alt="Loader signature"
                            className="h-20 rounded border bg-white object-contain p-1"
                        />
                    )}
                </>
            )}
        </div>
    );
}

function FragmentRows({
    group,
    flagged,
}: {
    group: ChecklistGroups[number];
    flagged: Map<string, string | null>;
}) {
    return (
        <>
            <tr className="bg-muted/50 text-left">
                <th className={CELL} colSpan={3}>
                    {group.label}
                </th>
            </tr>
            {group.items.map((item) => {
                const isFlagged = flagged.has(item.key);
                const result = isFlagged
                    ? 'FLAGGED'
                    : item.na_by_default
                      ? 'N/A'
                      : 'OK';

                return (
                    <tr key={item.key} className="break-inside-avoid">
                        <td className={CELL}>{item.label}</td>
                        <td
                            className={cn(
                                CELL,
                                'w-20 text-center font-semibold',
                                isFlagged &&
                                    'bg-destructive/10 text-destructive',
                                result === 'N/A' && 'text-muted-foreground',
                            )}
                        >
                            {result}
                        </td>
                        <td className={cn(CELL, 'w-1/4')}>
                            {flagged.get(item.key) ?? ''}
                        </td>
                    </tr>
                );
            })}
        </>
    );
}
