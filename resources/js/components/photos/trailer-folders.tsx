import { Download, FolderPlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { patchJson, postJson } from '@/lib/http';
import { cn } from '@/lib/utils';
import { zip } from '@/lib/zip';
import type { ZipEntry } from '@/lib/zip';
import type { ImportManifest } from '@/types/photos';

type Folder = { folder: string; files: { name: string; url: string }[] };

type Props = {
    date: string;
    // This hut's trailers for the day.
    manifests: ImportManifest[];
    locked: boolean;
    onNumberSaved: () => void;
};

// One folder per trailer on tonight's manifests, by destination. Type the
// number painted on each trailer so its photos can be recognised, then
// download the folders once the photos are saved.
export default function TrailerFolders({
    date,
    manifests,
    locked,
    onNumberSaved,
}: Props) {
    const [open, setOpen] = useState(false);
    const [destination, setDestination] = useState('');
    const [busy, setBusy] = useState(false);

    const places = [
        ...new Set(manifests.map((m) => m.destination ?? 'unknown')),
    ].sort();
    // A place that the area filter has since removed counts as "all".
    const place = places.includes(destination) ? destination : '';
    const shown = manifests.filter(
        (m) => place === '' || (m.destination ?? 'unknown') === place,
    );

    async function saveNumber(manifest: ImportManifest, value: string) {
        if (value.trim().toUpperCase() === (manifest.number ?? '')) {
            return;
        }

        try {
            await patchJson(`/admin/manifests/${manifest.id}/trailer-number`, {
                number: value,
            });
            onNumberSaved();
        } catch {
            toast.error(
                `Could not save the number for ${manifest.manifest_number}.`,
            );
        }
    }

    async function download() {
        setBusy(true);

        try {
            const { data } = await postJson<{ data: Folder[] }>(
                '/admin/photos/folders',
                { manifests: shown.map((m) => m.id) },
            );
            const root = `trailer-photos_${date}${place ? `_${place}` : ''}`;
            const entries: ZipEntry[] = [];
            const missing: string[] = [];

            for (const { folder, files } of data) {
                entries.push({
                    path: `${root}/${folder}/`,
                    data: new Uint8Array(),
                });

                for (const file of files) {
                    const response = await fetch(file.url, {
                        credentials: 'same-origin',
                    });

                    // One lost file must not cost the whole download.
                    if (response.status === 404) {
                        missing.push(file.name);

                        continue;
                    }

                    if (!response.ok || response.redirected) {
                        throw new Error(file.name);
                    }

                    entries.push({
                        path: `${root}/${folder}/${file.name}`,
                        data: new Uint8Array(await response.arrayBuffer()),
                    });
                }
            }

            const link = document.createElement('a');
            link.href = URL.createObjectURL(zip(entries));
            link.download = `${root}.zip`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 60_000);

            if (missing.length > 0) {
                toast.warning(
                    `Downloaded without ${missing.length} missing ${missing.length === 1 ? 'photo' : 'photos'}: ${missing.join(', ')}`,
                    { duration: 20_000 },
                );
            }
        } catch {
            toast.error('Could not download the folders. Try again.');
        } finally {
            setBusy(false);
        }
    }

    const chip = (on: boolean) =>
        cn(
            'h-10 rounded-full border px-4 text-sm font-semibold',
            on
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card',
        );

    if (!open) {
        return (
            <div className="mb-4">
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(true)}
                    disabled={manifests.length === 0}
                >
                    <FolderPlus /> Generate {manifests.length} trailer{' '}
                    {manifests.length === 1 ? 'folder' : 'folders'}
                </Button>
            </div>
        );
    }

    return (
        <section className="mb-4 space-y-3 rounded-3xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    className={chip(place === '')}
                    aria-pressed={place === ''}
                    onClick={() => setDestination('')}
                >
                    All ({manifests.length})
                </button>
                {places.map((code) => (
                    <button
                        key={code}
                        type="button"
                        className={chip(place === code)}
                        aria-pressed={place === code}
                        onClick={() => setDestination(code)}
                    >
                        {code} (
                        {
                            manifests.filter(
                                (m) => (m.destination ?? 'unknown') === code,
                            ).length
                        }
                        )
                    </button>
                ))}
                <Button
                    type="button"
                    className="ml-auto"
                    onClick={() => void download()}
                    disabled={busy || locked || shown.length === 0}
                >
                    <Download />
                    {busy
                        ? 'Packing…'
                        : `Download ${shown.length} ${shown.length === 1 ? 'folder' : 'folders'}`}
                </Button>
            </div>
            <ul className="divide-y">
                {shown.map((manifest) => (
                    <li
                        key={manifest.id}
                        className="flex flex-wrap items-center gap-3 py-2 text-sm"
                    >
                        <span className="min-w-0 flex-1">
                            <span className="font-semibold">
                                {manifest.destination ?? 'unknown'} ·{' '}
                                {manifest.manifest_number}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {manifest.photo_count}{' '}
                                {manifest.photo_count === 1
                                    ? 'photo'
                                    : 'photos'}{' '}
                                saved
                            </span>
                        </span>
                        <input
                            key={manifest.number ?? ''}
                            defaultValue={manifest.number ?? ''}
                            onBlur={(event) =>
                                void saveNumber(manifest, event.target.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.currentTarget.blur();
                                }
                            }}
                            disabled={locked}
                            maxLength={60}
                            aria-label={`Trailer number for ${manifest.manifest_number}`}
                            placeholder="Linehaul or rego number"
                            autoComplete="off"
                            className="h-10 w-56 rounded-md border bg-background px-3 uppercase"
                        />
                    </li>
                ))}
            </ul>
            <p className="text-xs text-muted-foreground">
                Download includes photos already saved. Your browser puts the
                zip in its downloads folder; unzip it to the desktop.
            </p>
        </section>
    );
}
