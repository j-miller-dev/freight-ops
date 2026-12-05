import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';

export type BarRow = {
    label: string;
    before: number;
    after: number;
    unit: string;
};

// Paired bars per task, each scaled to its own "before" so different units
// (seconds, minutes) can share a chart. Drawn in when scrolled to.
export default function BeforeAfterBars({ rows }: { rows: BarRow[] }) {
    const { ref, inView } = useInView<HTMLDivElement>(0.3);

    return (
        <div ref={ref} className="space-y-6">
            <div className="flex gap-6 text-sm text-muted-foreground">
                <span className="flex items-center gap-2">
                    <span className="size-3 rounded-full bg-muted-foreground/40" />
                    Before
                </span>
                <span className="flex items-center gap-2">
                    <span className="size-3 rounded-full bg-primary" />
                    With freightOps
                </span>
            </div>
            {rows.map((row, index) => (
                <div key={row.label} className="space-y-2">
                    <p className="font-medium">{row.label}</p>
                    {(['before', 'after'] as const).map((kind) => (
                        <div key={kind} className="flex items-center gap-3">
                            <div className="h-4 flex-1 overflow-hidden rounded-full bg-muted">
                                <div
                                    className={cn(
                                        'h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none',
                                        kind === 'before'
                                            ? 'bg-muted-foreground/40'
                                            : 'bg-primary',
                                    )}
                                    style={{
                                        width: inView
                                            ? `${(row[kind] / Math.max(row.before, 1)) * 100}%`
                                            : '0%',
                                        transitionDelay: `${index * 120 + (kind === 'after' ? 250 : 0)}ms`,
                                    }}
                                />
                            </div>
                            <span className="w-20 text-right text-sm font-semibold tabular-nums">
                                {row[kind]} {row.unit}
                            </span>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}
