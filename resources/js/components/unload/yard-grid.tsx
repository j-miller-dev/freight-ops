import { cn } from '@/lib/utils';
import type { YardArea } from '@/types/yard';

export const TYPE_STYLE: Record<string, string> = {
    bay: 'border-primary/40 bg-primary/10',
    holding_area: 'border-warning/50 bg-warning/15',
    dg_area: 'border-destructive/40 bg-destructive/10',
    exception_area: 'border-destructive/30 bg-muted',
    dock: 'border-success/40 bg-success/10',
};

type Props = {
    areas: YardArea[];
    highlightId?: string | null;
    onSelect?: (area: YardArea) => void;
};

// The yard on a simple grid. Only draws as many rows and columns as the
// placed areas need, so a small yard is not a sea of empty squares.
export default function YardGrid({ areas, highlightId, onSelect }: Props) {
    const placed = areas.filter(
        (area) => area.row !== null && area.col !== null,
    );

    if (placed.length === 0) {
        return (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                No areas have been placed on the map yet.
            </p>
        );
    }

    const cols = Math.max(...placed.map((area) => area.col ?? 1));
    const rows = Math.max(...placed.map((area) => area.row ?? 1));

    return (
        <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            role="group"
            aria-label="Yard map"
        >
            {placed.map((area) => {
                const selected = highlightId === area.id;
                const dimmed = highlightId != null && !selected;

                return (
                    <button
                        key={area.id}
                        type="button"
                        onClick={() => onSelect?.(area)}
                        aria-pressed={selected}
                        className={cn(
                            'flex min-h-16 flex-col items-center justify-center rounded-xl border-2 p-1 text-center transition',
                            TYPE_STYLE[area.type] ?? 'bg-muted',
                            selected &&
                                'scale-[1.04] border-primary ring-4 ring-primary/40 motion-safe:animate-pulse',
                            dimmed && 'opacity-40',
                            !area.is_active && 'border-dashed opacity-60',
                        )}
                        style={{
                            gridRow: Math.min(area.row ?? 1, rows),
                            gridColumn: area.col ?? 1,
                        }}
                    >
                        <span className="text-sm font-bold">{area.code}</span>
                        <span className="text-[11px] leading-tight text-muted-foreground">
                            {area.destination_code ?? area.type_label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
