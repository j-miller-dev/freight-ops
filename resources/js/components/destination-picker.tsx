import { AREAS, hasArea, toggleArea } from '@/lib/my-destinations';
import { cn } from '@/lib/utils';

type Props = {
    depots: { code: string; name: string }[];
    chosen: string[];
    onChange: (codes: string[]) => void;
    disabled?: boolean;
};

// Tap your hut's area, or open the single places to fine-tune it. Several can
// be on at once; "Anywhere" clears them.
export default function DestinationPicker({
    depots,
    chosen,
    onChange,
    disabled = false,
}: Props) {
    const known = new Set(depots.map((depot) => depot.code));
    // An area only offers the places that exist as depots here.
    const areas = AREAS.map((area) => ({
        label: area.label,
        codes: area.codes.filter((code) => known.has(code)),
    })).filter((area) => area.codes.length > 0);

    function toggle(code: string) {
        onChange(
            chosen.includes(code)
                ? chosen.filter((other) => other !== code)
                : [...chosen, code].sort(),
        );
    }

    const chip = (on: boolean) =>
        cn(
            'h-10 rounded-full border px-4 text-sm font-semibold disabled:opacity-60',
            on
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card',
        );

    return (
        <fieldset className="min-w-0 text-sm">
            <legend className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                My area
            </legend>
            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    className={chip(chosen.length === 0)}
                    aria-pressed={chosen.length === 0}
                    disabled={disabled}
                    onClick={() => onChange([])}
                >
                    Anywhere
                </button>
                {areas.map((area) => (
                    <button
                        key={area.label}
                        type="button"
                        title={area.codes.join(', ')}
                        className={chip(hasArea(area.codes, chosen))}
                        aria-pressed={hasArea(area.codes, chosen)}
                        disabled={disabled}
                        onClick={() => onChange(toggleArea(area.codes, chosen))}
                    >
                        {area.label}
                    </button>
                ))}
            </div>
            <details className="mt-2">
                <summary className="cursor-pointer py-1 text-muted-foreground">
                    Single places
                    {chosen.length > 0 && `: ${chosen.join(', ')}`}
                </summary>
                <div className="mt-2 flex flex-wrap gap-2">
                    {depots.map((depot) => (
                        <button
                            key={depot.code}
                            type="button"
                            title={depot.name}
                            className={chip(chosen.includes(depot.code))}
                            aria-pressed={chosen.includes(depot.code)}
                            disabled={disabled}
                            onClick={() => toggle(depot.code)}
                        >
                            {depot.code}
                        </button>
                    ))}
                </div>
            </details>
        </fieldset>
    );
}
