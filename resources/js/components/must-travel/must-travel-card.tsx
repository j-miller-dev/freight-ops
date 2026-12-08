import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { whenShort } from '@/lib/when';
import { isFinished } from '@/types/must-travel';
import type { MustTravelRow, MustTravelStatus } from '@/types/must-travel';

export const STATUS_TONE: Record<
    MustTravelStatus,
    { border: string; chip: string }
> = {
    missing: {
        border: 'border-l-destructive',
        chip: 'bg-destructive text-white',
    },
    not_found: {
        border: 'border-l-destructive',
        chip: 'bg-muted text-foreground',
    },
    ready: {
        border: 'border-l-success',
        chip: 'bg-success text-success-foreground',
    },
    elsewhere: {
        border: 'border-l-warning',
        chip: 'bg-warning text-warning-foreground',
    },
    loaded: {
        border: 'border-l-border',
        chip: 'bg-muted text-muted-foreground',
    },
    sent_without_scan: {
        border: 'border-l-border',
        chip: 'bg-muted text-muted-foreground',
    },
};

// Every place the pieces are, so a part-ready order still says what to chase.
function whereabouts(row: MustTravelRow): string {
    if (row.status === 'not_found') {
        return 'Check the connote number';
    }

    const others = row.other_location_codes.join(', ');
    const inOldLanes = row.old_lanes.reduce(
        (sum, lane) => sum + lane.pieces,
        0,
    );
    const elsewhere = row.elsewhere - inOldLanes;

    return [
        row.in_bay > 0 && `${row.in_bay} in ${row.bay_codes.join(', ')}`,
        ...row.old_lanes.map(
            (lane) =>
                `${lane.pieces} left in old lane ${lane.code}, go and move it`,
        ),
        elsewhere > 0 &&
            `${elsewhere} ${others ? `in ${others}` : 'arrived, not in bay'}`,
        row.not_scanned > 0 && `${row.not_scanned} not scanned`,
        row.loaded > 0 && `${row.loaded} of ${row.item_count} loaded`,
    ]
        .filter(Boolean)
        .join(' · ');
}

export default function MustTravelCard({
    row,
    action,
    footer,
}: {
    row: MustTravelRow;
    action?: ReactNode;
    footer?: ReactNode;
}) {
    const tone = STATUS_TONE[row.status];

    return (
        <li
            className={cn(
                'flex items-center gap-3 rounded-2xl border border-l-8 bg-card px-4 py-3 shadow-xs',
                tone.border,
            )}
        >
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-bold">
                        {row.connote_number}
                    </span>
                    <span
                        className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-bold',
                            tone.chip,
                        )}
                    >
                        {row.status_label}
                    </span>
                </p>
                <p className="text-sm font-medium">{whereabouts(row)}</p>
                <p className="truncate text-sm text-muted-foreground">
                    {[
                        row.destination_code,
                        row.sender_name,
                        row.note,
                        row.added_by && `added by ${row.added_by}`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
                {row.last_scan && (
                    <p className="text-sm text-muted-foreground">
                        Last scan:{' '}
                        {[
                            `${row.last_scan.action} ${row.last_scan.where ?? ''}`.trim(),
                            row.last_scan.by,
                            whenShort(row.last_scan.at),
                        ].join(' · ')}
                    </p>
                )}
                {row.latest_note && (
                    <p className="text-sm">
                        “{row.latest_note.body}” · {row.latest_note.by}
                    </p>
                )}
                {row.missed_departure_at && (
                    <p className="text-sm font-bold text-destructive">
                        Missed the last trailer,{' '}
                        {whenShort(row.missed_departure_at)}
                        {row.needs_reason && ' · reason needed'}
                    </p>
                )}
                {row.reason && (
                    <p className="text-sm font-medium">
                        {row.reason.label} · {row.reason.by} ·{' '}
                        {whenShort(row.reason.at)}
                    </p>
                )}
                {row.escalated_at && (
                    <p className="text-sm font-medium text-destructive">
                        Supervisor told {whenShort(row.escalated_at)}
                    </p>
                )}
                {row.looking && !isFinished(row) && (
                    <p className="text-sm font-bold text-primary">
                        {row.looking.name} is looking, since{' '}
                        {whenShort(row.looking.since)}
                    </p>
                )}
                {footer}
            </div>
            {action}
        </li>
    );
}
