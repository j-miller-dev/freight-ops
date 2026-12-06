import { useId, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ImportManifest } from '@/types/photos';

/** What a trailer is called in the list: its numbers first, since that is what is read off the photo. */
export function trailerLabel(manifest: ImportManifest): string {
    const numbers =
        manifest.identifiers.length > 0
            ? manifest.identifiers.join(' / ')
            : manifest.label;

    return (
        [numbers, manifest.destination, manifest.manifest_number]
            .filter(Boolean)
            .join(' · ') +
        (manifest.photo_count > 0 ? ` (${manifest.photo_count} already)` : '')
    );
}

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

type Props = {
    manifests: ImportManifest[];
    value: string;
    disabled?: boolean;
    label: string;
    onChange: (manifestId: string) => void;
};

// Type any part of the number, destination or manifest ("3062", "syd") and
// pick the trailer. Faster than scrolling a long list. A unique partial entry
// is taken as soon as the box is left, so "56RP" and Tab is enough.
export default function TrailerPicker({
    manifests,
    value,
    disabled,
    label,
    onChange,
}: Props) {
    const listId = useId();
    const selected = manifests.find((manifest) => manifest.id === value);
    const [typed, setTyped] = useState(selected ? trailerLabel(selected) : '');

    function commit(text: string) {
        const exact = manifests.find(
            (manifest) => trailerLabel(manifest) === text,
        );

        if (exact) {
            onChange(exact.id);

            return;
        }

        const needle = squash(text);

        if (needle === '') {
            onChange('');

            return;
        }

        const hits = manifests.filter((manifest) =>
            squash(trailerLabel(manifest)).includes(needle),
        );

        if (hits.length === 1) {
            onChange(hits[0].id);
        }
    }

    return (
        <>
            <input
                list={listId}
                value={typed}
                disabled={disabled}
                aria-label={label}
                placeholder="Type the number to pick the trailer…"
                autoComplete="off"
                onChange={(event) => {
                    setTyped(event.target.value);

                    const exact = manifests.find(
                        (manifest) =>
                            trailerLabel(manifest) === event.target.value,
                    );

                    if (exact) {
                        onChange(exact.id);
                    } else if (event.target.value === '') {
                        onChange('');
                    }
                }}
                onBlur={() => commit(typed)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        commit(typed);
                    }
                }}
                className={cn(
                    'h-10 min-w-64 flex-1 rounded-md border bg-background px-3 text-sm',
                    value === '' && 'border-warning',
                )}
            />
            <datalist id={listId}>
                {manifests.map((manifest) => (
                    <option key={manifest.id} value={trailerLabel(manifest)} />
                ))}
            </datalist>
        </>
    );
}
