const GAPS = [5, 10, 15, 30];

type Props = {
    date: string;
    gap: number;
    numberPosition: 'first' | 'last';
    thorough: boolean;
    trailerCount: number;
    locked: boolean;
    onDate: (date: string) => void;
    onGap: (minutes: number) => void;
    onNumberPosition: (position: 'first' | 'last') => void;
    onThorough: (thorough: boolean) => void;
};

// How the photos are to be sorted into trailers.
export default function ImportSettings({
    date,
    gap,
    numberPosition,
    thorough,
    trailerCount,
    locked,
    onDate,
    onGap,
    onNumberPosition,
    onThorough,
}: Props) {
    return (
        <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="text-sm">
                <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Trailers for
                </span>
                <input
                    type="date"
                    value={date}
                    onChange={(event) => onDate(event.target.value)}
                    disabled={locked}
                    className="h-10 rounded-md border bg-background px-3"
                />
            </label>
            <label className="text-sm">
                <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    New trailer after a pause of
                </span>
                <select
                    value={gap}
                    onChange={(event) => onGap(Number(event.target.value))}
                    disabled={locked}
                    className="h-10 rounded-md border bg-background px-3"
                >
                    {GAPS.map((minutes) => (
                        <option key={minutes} value={minutes}>
                            {minutes} minutes
                        </option>
                    ))}
                </select>
            </label>
            <label className="text-sm">
                <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Number photo is taken
                </span>
                <select
                    value={numberPosition}
                    onChange={(event) =>
                        onNumberPosition(
                            event.target.value === 'last' ? 'last' : 'first',
                        )
                    }
                    disabled={locked}
                    className="h-10 rounded-md border bg-background px-3"
                >
                    <option value="first">First on each trailer</option>
                    <option value="last">Last on each trailer</option>
                </select>
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                    type="checkbox"
                    checked={thorough}
                    onChange={(event) => onThorough(event.target.checked)}
                    disabled={locked}
                />
                Look at every photo (slower)
            </label>
            <p className="pb-2 text-sm text-muted-foreground">
                {trailerCount} {trailerCount === 1 ? 'trailer' : 'trailers'} on
                this day
            </p>
        </div>
    );
}
