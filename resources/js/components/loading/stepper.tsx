import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Props = {
    label: string;
    value: number;
    onChange: (delta: number) => void;
    disabled?: boolean;
    // A Tailwind background class for a colour dot (e.g. red / blue pallets).
    swatch?: string;
    compact?: boolean;
};

// Quantities on a trailer are rarely counted one at a time - a loader might
// need to add a dozen straps or twenty pallets - so a couple of bigger jumps
// sit alongside the fine +1/-1 adjustment, rather than making every count a
// long run of single taps.
const QUICK_ADD = [5, 10];

export default function Stepper({
    label,
    value,
    onChange,
    disabled = false,
    swatch,
    compact = false,
}: Props) {
    return (
        <div
            className={cn(
                'rounded-2xl border bg-card px-3',
                compact ? 'py-1.5' : 'py-2',
            )}
        >
            <div className="flex items-center gap-2">
                <span className="flex min-w-0 flex-1 items-center gap-2">
                    {swatch && (
                        <span
                            className={cn(
                                'size-4 shrink-0 rounded-full',
                                swatch,
                            )}
                        />
                    )}
                    <span className="truncate text-sm font-medium">
                        {label}
                    </span>
                </span>

                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Fewer ${label}`}
                    className="size-11 rounded-full"
                    disabled={disabled || value === 0}
                    onClick={() => onChange(-1)}
                >
                    <Minus className="size-5" />
                </Button>

                <span
                    aria-live="polite"
                    className="w-9 text-center text-xl font-bold tabular-nums"
                >
                    {value}
                </span>

                <Button
                    type="button"
                    size="icon"
                    aria-label={`More ${label}`}
                    className="size-11 rounded-full"
                    disabled={disabled}
                    onClick={() => onChange(1)}
                >
                    <Plus className="size-5" />
                </Button>
            </div>

            {!compact && (
                <div className="mt-1.5 flex justify-end gap-1.5">
                    {QUICK_ADD.map((amount) => (
                        <Button
                            key={amount}
                            type="button"
                            variant="outline"
                            aria-label={`Add ${amount} ${label}`}
                            className="h-9 rounded-full px-3 text-xs font-bold"
                            disabled={disabled}
                            onClick={() => onChange(amount)}
                        >
                            +{amount}
                        </Button>
                    ))}
                </div>
            )}
        </div>
    );
}
