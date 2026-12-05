import { Check, Copy, Loader2, Scissors, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
    ImportItem,
    ImportManifest,
    PhotoSection,
    PlateSuggestion,
} from '@/types/photos';

type Props = {
    index: number;
    items: ImportItem[];
    manifests: ImportManifest[];
    sections: PhotoSection[];
    manifestId: string;
    suggestion: PlateSuggestion | null;
    usedElsewhere: boolean;
    locked: boolean;
    onManifest: (manifestId: string) => void;
    onSection: (itemId: string, section: string) => void;
    onSplitAt: (itemId: string) => void;
    onMergeUp: (() => void) | null;
    onRemove: (itemId: string) => void;
};

function clock(ms: number | null): string {
    return ms === null
        ? '-'
        : new Date(ms).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
          });
}

function StatusIcon({ item }: { item: ImportItem }) {
    if (item.status === 'uploading') {
        return <Loader2 className="size-4 animate-spin" />;
    }

    if (item.status === 'done' || item.status === 'duplicate') {
        return <Check className="size-4 text-success" />;
    }

    if (item.status === 'failed') {
        return <TriangleAlert className="size-4 text-destructive" />;
    }

    return null;
}

// One trailer's run of photos: pick which trailer, label each photo, fix the split.
export default function PhotoGroupCard({
    index,
    items,
    manifests,
    sections,
    manifestId,
    suggestion,
    usedElsewhere,
    locked,
    onManifest,
    onSection,
    onSplitAt,
    onMergeUp,
    onRemove,
}: Props) {
    const first = items[0]?.takenAt ?? null;
    const last = items[items.length - 1]?.takenAt ?? null;
    const suggested = suggestion
        ? manifests.find((m) => m.id === suggestion.manifestId)
        : null;
    const timesFromFile = items.some((item) => !item.timeFromCamera);

    return (
        <section className="space-y-3 rounded-3xl border bg-card p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                        Trailer {index + 1} · {items.length}{' '}
                        {items.length === 1 ? 'photo' : 'photos'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {clock(first)} to {clock(last)}
                        {timesFromFile && ' (some times are file dates)'}
                    </p>
                </div>
                <select
                    value={manifestId}
                    onChange={(event) => onManifest(event.target.value)}
                    disabled={locked}
                    aria-label={`Trailer for group ${index + 1}`}
                    className={cn(
                        'h-10 min-w-56 rounded-md border bg-background px-3 text-sm',
                        manifestId === '' && 'border-warning',
                    )}
                >
                    <option value="">Choose the trailer…</option>
                    {manifests.map((manifest) => (
                        <option key={manifest.id} value={manifest.id}>
                            {manifest.label}
                            {manifest.destination
                                ? ` · ${manifest.destination}`
                                : ''}{' '}
                            · {manifest.manifest_number}
                            {manifest.photo_count > 0
                                ? ` (${manifest.photo_count} already)`
                                : ''}
                        </option>
                    ))}
                </select>
                {onMergeUp && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onMergeUp}
                        disabled={locked}
                    >
                        <Copy /> Same trailer as above
                    </Button>
                )}
            </div>

            {suggested && suggestion && (
                <p className="text-sm text-muted-foreground">
                    Plate read as{' '}
                    <span className="font-semibold text-foreground">
                        {suggestion.registration}
                    </span>
                    {manifestId === suggested.id
                        ? ' and matched to this trailer.'
                        : `, which looks like ${suggested.label}.`}{' '}
                    {manifestId !== suggested.id && (
                        <button
                            type="button"
                            className="font-medium text-primary underline"
                            onClick={() => onManifest(suggested.id)}
                            disabled={locked}
                        >
                            Use it
                        </button>
                    )}
                </p>
            )}

            {usedElsewhere && (
                <p className="text-sm text-warning-foreground">
                    Another group is also set to this trailer. That is fine if
                    it is the same trailer photographed twice.
                </p>
            )}

            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {items.map((item, position) => (
                    <li
                        key={item.id}
                        className={cn(
                            'space-y-1 rounded-2xl border p-1.5',
                            item.status === 'failed' && 'border-destructive',
                        )}
                    >
                        <div className="relative">
                            <img
                                src={item.url}
                                alt={item.file.name}
                                loading="lazy"
                                className="aspect-[4/3] w-full rounded-xl object-cover"
                            />
                            <span className="absolute top-1 left-1 flex items-center gap-1 rounded-full bg-background/90 px-1.5 py-0.5 text-[11px]">
                                <StatusIcon item={item} />
                                {clock(item.takenAt)}
                            </span>
                            {!locked && (
                                <button
                                    type="button"
                                    onClick={() => onRemove(item.id)}
                                    aria-label={`Remove ${item.file.name}`}
                                    className="absolute top-1 right-1 rounded-full bg-background/90 p-1"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}
                        </div>
                        <select
                            value={item.section}
                            onChange={(event) =>
                                onSection(item.id, event.target.value)
                            }
                            disabled={locked}
                            aria-label={`Section for ${item.file.name}`}
                            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="">No section</option>
                            {sections.map((section) => (
                                <option
                                    key={section.value}
                                    value={section.value}
                                >
                                    {section.label}
                                </option>
                            ))}
                        </select>
                        {item.error && (
                            <p className="text-xs text-destructive">
                                {item.error}
                            </p>
                        )}
                        {position > 0 && !locked && (
                            <button
                                type="button"
                                onClick={() => onSplitAt(item.id)}
                                className="flex items-center gap-1 text-xs text-muted-foreground"
                            >
                                <Scissors className="size-3" /> New trailer from
                                here
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
