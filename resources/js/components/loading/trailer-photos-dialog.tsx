import { Camera, Trash2 } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import PhotoLinkPanel from '@/components/photos/photo-link-panel';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { deleteJson, getJson } from '@/lib/http';
import { xsrfToken } from '@/lib/session';
import { shrinkPhoto } from '@/lib/shrink-photo';

type Photo = {
    id: string;
    section: string | null;
    section_label: string | null;
    uploaded_by: string | null;
    created_at: string | null;
    url: string;
};

// One tap, one photo, no typing - a loader on a phone doesn't want to type a
// caption. "Other" is the one escape hatch for anything these don't cover.
const SECTIONS: { value: string; label: string }[] = [
    { value: 'rego', label: 'Rego plate' },
    { value: 'front', label: 'Front' },
    { value: 'driver_side', label: 'Driver side' },
    { value: 'passenger_side', label: 'Passenger side' },
    { value: 'rear_doors', label: 'Rear doors' },
    { value: 'load_secured', label: 'Load secured' },
    { value: 'other', label: 'Other' },
];

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    manifestId: string;
    manifestNumber: string;
    onPhotosChanged?: () => void;
};

export default function TrailerPhotosDialog({
    open,
    onOpenChange,
    manifestId,
    manifestNumber,
    onPhotosChanged,
}: Props) {
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [loading, setLoading] = useState(false);
    const [uploadingSection, setUploadingSection] = useState<string | null>(
        null,
    );
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const pendingSection = useRef<string | null>(null);
    const listUrl = `/loading/manifests/${manifestId}/photos`;

    useEffect(() => {
        if (!open) {
            return;
        }

        const controller = new AbortController();

        async function load() {
            setLoading(true);

            try {
                const json = await getJson<{ data: Photo[] }>(
                    listUrl,
                    controller.signal,
                );
                setPhotos(json.data);
            } catch (loadError) {
                if ((loadError as Error).name !== 'AbortError') {
                    toast.error('Could not load photos.');
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => controller.abort();
    }, [open, listUrl, reloadKey]);

    function takePhoto(section: string) {
        pendingSection.current = section;
        inputRef.current?.click();
    }

    async function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        const section = pendingSection.current;
        event.target.value = '';

        if (!file || !section) {
            return;
        }

        setUploadingSection(section);

        try {
            const body = new FormData();
            body.append('photo', await shrinkPhoto(file));
            body.append('section', section);

            const token = xsrfToken();
            const response = await fetch(listUrl, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    ...(token ? { 'X-XSRF-TOKEN': token } : {}),
                },
                body,
            });

            if (!response.ok) {
                throw new Error('Upload failed');
            }

            const json = (await response.json()) as { data: Photo };
            setPhotos((current) => [...current, json.data]);
            onPhotosChanged?.();
        } catch {
            toast.error('Could not upload the photo. Try again.');
        } finally {
            setUploadingSection(null);
        }
    }

    async function remove(photo: Photo) {
        try {
            await deleteJson(`${listUrl}/${photo.id}`);
            setPhotos((current) => current.filter((p) => p.id !== photo.id));
            onPhotosChanged?.();
        } catch {
            toast.error('Could not remove the photo. Try again.');
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Trailer photos - {manifestNumber}
                    </DialogTitle>
                    <DialogDescription>
                        Tap a section to take its photo. Saved straight to this
                        trailer's folder - no camera roll, no uploading later.
                    </DialogDescription>
                </DialogHeader>

                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(event) => void onFileSelected(event)}
                />

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {SECTIONS.map((section) => (
                        <button
                            key={section.value}
                            type="button"
                            onClick={() => takePhoto(section.value)}
                            disabled={uploadingSection !== null}
                            className="flex flex-col items-center justify-center gap-1 rounded-2xl border bg-card px-2 py-4 text-sm font-medium transition active:scale-[0.97] disabled:opacity-50"
                        >
                            {uploadingSection === section.value ? (
                                <Spinner className="size-6" />
                            ) : (
                                <Camera className="size-6" />
                            )}
                            <span className="text-center leading-tight">
                                {section.label}
                            </span>
                        </button>
                    ))}
                </div>

                <PhotoLinkPanel
                    target={{ kind: 'trailer', manifestId }}
                    onReceived={() => {
                        setReloadKey((key) => key + 1);
                        onPhotosChanged?.();
                    }}
                />

                <div className="space-y-2">
                    <p className="text-sm font-semibold text-muted-foreground">
                        {photos.length} photo{photos.length === 1 ? '' : 's'}
                    </p>

                    {loading ? (
                        <p className="py-6 text-center text-muted-foreground">
                            Loading…
                        </p>
                    ) : photos.length === 0 ? (
                        <p className="py-6 text-center text-muted-foreground">
                            No photos yet.
                        </p>
                    ) : (
                        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {photos.map((photo) => (
                                <li
                                    key={photo.id}
                                    className="group relative overflow-hidden rounded-xl border"
                                >
                                    <a
                                        href={photo.url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <img
                                            src={photo.url}
                                            alt={
                                                photo.section_label ??
                                                'Trailer photo'
                                            }
                                            className="aspect-square w-full object-cover"
                                        />
                                    </a>
                                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-xs text-white">
                                        {photo.section_label ?? 'Photo'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => void remove(photo)}
                                        aria-label="Remove photo"
                                        className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white"
                                    >
                                        <Trash2 className="size-4" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
