import { Check } from 'lucide-react';
import FeatureMedia from '@/components/landing/feature-media';
import type { Feature } from '@/lib/landing-content';
import { cn } from '@/lib/utils';

// The secondary features in one box: pick a name, and the clip and words
// change in place, so the page does not grow with every feature.
export default function FeatureShowcase({
    items,
    names,
    selected,
    onSelect,
}: {
    items: Feature[];
    names: { id: string; label: string }[];
    selected: string;
    onSelect: (id: string) => void;
}) {
    return (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <ul className="flex flex-wrap gap-2 lg:col-span-3 lg:flex-col">
                {names.map((name) => (
                    <li key={name.id}>
                        <button
                            type="button"
                            aria-pressed={name.id === selected}
                            aria-controls="showcase-panel"
                            onClick={() => onSelect(name.id)}
                            className={cn(
                                'w-full rounded-2xl border bg-card px-3 py-2 text-left text-sm font-semibold hover:border-primary lg:px-4 lg:py-3 lg:text-base',
                                name.id === selected &&
                                    'border-primary bg-primary text-primary-foreground',
                            )}
                        >
                            {name.label}
                        </button>
                    </li>
                ))}
            </ul>

            {/* Every panel sits in the same grid cell, so the box is always
                as tall as the longest one and the page never jumps. */}
            <div
                id="showcase-panel"
                className="grid rounded-3xl border bg-card p-4 sm:p-6 lg:col-span-9"
            >
                {items.map((feature) => {
                    const active = feature.id === selected;

                    return (
                        <div
                            key={feature.id}
                            className={cn(
                                'min-w-0 [grid-area:1/1]',
                                active
                                    ? 'animate-in duration-500 fade-in motion-reduce:animate-none'
                                    : 'invisible',
                            )}
                        >
                            {/* Only the chosen clip is loaded. */}
                            {active ? (
                                <FeatureMedia media={feature.media} />
                            ) : (
                                <div className="aspect-video border" />
                            )}
                            <h3 className="mt-5 text-2xl font-bold tracking-tight">
                                {feature.title}
                            </h3>
                            <p className="mt-2 text-lg text-muted-foreground">
                                {feature.benefit}
                            </p>
                            <ul className="mt-4 grid gap-2 sm:grid-cols-2 sm:gap-x-6">
                                {feature.points.map((point) => (
                                    <li key={point} className="flex gap-2">
                                        <Check className="mt-1 size-4 shrink-0 text-primary" />
                                        <span>{point}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
