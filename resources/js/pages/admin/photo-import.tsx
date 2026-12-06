import { Head, Link, router } from '@inertiajs/react';
import {
    CheckCircle2,
    FolderOpen,
    ImagePlus,
    Inbox,
    ScanText,
    Trash2,
    Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { toast } from 'sonner';
import PageHeader from '@/components/page-header';
import PhotoGroupCard from '@/components/photos/photo-group-card';
import { Button } from '@/components/ui/button';
import { HttpError, deleteJson, getJson, postForm } from '@/lib/http';
import {
    breaksFromNumberPhotos,
    groupShots,
    mergeAdjacentGroups,
    sortShots,
} from '@/lib/photo-grouping';
import { readPhotoTime } from '@/lib/read-photo-time';
import { createPlateReader } from '@/lib/read-plate-text';
import { bestRegoMatch } from '@/lib/rego-match';
import type {
    ImportItem,
    ImportManifest,
    PlateSuggestion,
} from '@/types/photos';

type Props = {
    date: string;
    manifests: ImportManifest[];
    // Photos the depot's photo helper has sent that wait for a trailer.
    inboxCount: number;
};

type InboxEntry = {
    id: string;
    name: string;
    taken_at: string | null;
    url: string;
};

/** The strongest number read among a group's photos. */
function bestSuggestion(
    ids: string[],
    suggestions: Record<string, PlateSuggestion>,
): PlateSuggestion | null {
    let best: PlateSuggestion | null = null;

    for (const id of ids) {
        const found = suggestions[id];

        if (found && (best === null || found.score > best.score)) {
            best = found;
        }
    }

    return best;
}

/** The first and last few photos of each time-based run. */
function endsOfRuns(items: ImportItem[], gap: number): ImportItem[] {
    const byId = new Map(items.map((item) => [item.id, item]));
    const runs = groupShots(
        sortShots(
            items.map((item) => ({
                id: item.id,
                takenAt: item.takenAt,
                name: item.file.name,
            })),
        ),
        gap,
    );
    const picked = new Set<string>();

    for (const run of runs) {
        for (const shot of [
            ...run.slice(0, ENDS_LOOKED_AT),
            ...run.slice(-ENDS_LOOKED_AT),
        ]) {
            picked.add(shot.id);
        }
    }

    return [...picked].map((id) => byId.get(id) as ImportItem);
}

type Outcome = { added: number; duplicate: number; failed: number };

const GAPS = [5, 10, 15, 30];
// In the quick read, only the photos at the ends of each run are looked at:
// the number photo is shot first or last.
const ENDS_LOOKED_AT = 2;
const UPLOADS_AT_ONCE = 3;

// Drop a whole camera card of photos. They sort into trailers by when they
// were taken and, if asked, by the plate in the photo; a person checks the
// result and saves. Nothing is uploaded until Save.
export default function PhotoImport({ date, manifests, inboxCount }: Props) {
    const [items, setItems] = useState<ImportItem[]>([]);
    const [gap, setGap] = useState(10);
    const [breaks, setBreaks] = useState<ReadonlySet<string>>(new Set());
    const [joins, setJoins] = useState<ReadonlySet<string>>(new Set());
    const [choice, setChoice] = useState<Record<string, string>>({});
    const [suggestions, setSuggestions] = useState<
        Record<string, PlateSuggestion>
    >({});
    const [reading, setReading] = useState<{
        done: number;
        total: number;
    } | null>(null);
    const [numberPosition, setNumberPosition] = useState<'first' | 'last'>(
        'first',
    );
    const [thorough, setThorough] = useState(false);
    const [saving, setSaving] = useState(false);
    const [outcomes, setOutcomes] = useState<Record<string, Outcome> | null>(
        null,
    );
    const [dragging, setDragging] = useState(false);
    const urlList = useRef<string[]>([]);
    const fileInput = useRef<HTMLInputElement>(null);
    const folderInput = useRef<HTMLInputElement>(null);
    const [loadingInbox, setLoadingInbox] = useState(false);

    useEffect(() => {
        const urls = urlList.current;

        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const groups = useMemo(() => {
        const byId = new Map(items.map((item) => [item.id, item]));
        const sorted = sortShots(
            items.map((item) => ({
                id: item.id,
                takenAt: item.takenAt,
                name: item.file.name,
            })),
        );
        // A photo with a readable number starts (or ends) a trailer, however
        // quickly the photographer moved on.
        const numberBreaks = breaksFromNumberPhotos(
            sorted,
            new Set(Object.keys(suggestions)),
            numberPosition,
        );
        const allBreaks = new Set([...breaks, ...numberBreaks]);
        const split = groupShots(sorted, gap, allBreaks, joins);
        // Two runs read as the same trailer are one trailer.
        const keyOf = (group: { id: string }[]) =>
            choice[group[0].id] ??
            bestSuggestion(
                group.map((shot) => shot.id),
                suggestions,
            )?.manifestId ??
            '';

        return mergeAdjacentGroups(split, keyOf).map((group) =>
            group.map((shot) => byId.get(shot.id) as ImportItem),
        );
    }, [items, gap, breaks, joins, suggestions, choice, numberPosition]);

    /** The trailer chosen by hand, else the one a plate read suggested. */
    function suggestionFor(group: ImportItem[]): PlateSuggestion | null {
        return bestSuggestion(
            group.map((item) => item.id),
            suggestions,
        );
    }

    function manifestFor(group: ImportItem[]): string {
        return choice[group[0].id] ?? suggestionFor(group)?.manifestId ?? '';
    }

    const assigned = groups.filter((group) => manifestFor(group) !== '');
    const unassignedPhotos = groups
        .filter((group) => manifestFor(group) === '')
        .reduce((total, group) => total + group.length, 0);
    const toSave = assigned
        .flat()
        .filter(
            (item) => item.status !== 'done' && item.status !== 'duplicate',
        );
    const locked = saving || reading !== null;
    const trailersUsed = new Set(groups.map(manifestFor).filter(Boolean));
    const withoutPhotos = manifests.filter(
        (manifest) =>
            manifest.photo_count === 0 && !trailersUsed.has(manifest.id),
    );

    async function addFiles(files: File[], inboxIds = new Map<File, string>()) {
        const images = files.filter((file) => file.type.startsWith('image/'));
        const known = new Set(
            items.map(
                (item) =>
                    `${item.file.name}|${item.file.size}|${item.file.lastModified}`,
            ),
        );
        const fresh = images.filter(
            (file) =>
                !known.has(`${file.name}|${file.size}|${file.lastModified}`),
        );

        if (fresh.length < files.length) {
            toast.info(
                `${files.length - fresh.length} skipped (not a photo, or already added).`,
            );
        }

        const added = await Promise.all(
            fresh.map(async (file): Promise<ImportItem> => {
                const time = await readPhotoTime(file);
                const url = URL.createObjectURL(file);
                urlList.current.push(url);

                return {
                    id: crypto.randomUUID(),
                    file,
                    url,
                    takenAt: time.takenAt,
                    timeFromCamera: time.fromCamera,
                    section: '',
                    inboxId: inboxIds.get(file),
                    status: 'ready',
                };
            }),
        );

        setOutcomes(null);
        setItems((current) => [...current, ...added]);

        // Start reading straight away; the person can be checking meanwhile.
        void readPlates(added);
    }

    function onPick(event: ChangeEvent<HTMLInputElement>) {
        void addFiles(Array.from(event.target.files ?? []));
        event.target.value = '';
    }

    // Everything the depot helper has sent: fetched as ordinary files, so they
    // are read and sorted exactly like photos dropped here.
    async function loadInbox() {
        setLoadingInbox(true);

        try {
            const { data } = await getJson<{ data: InboxEntry[] }>(
                '/admin/photos/inbox',
            );
            const inboxIds = new Map<File, string>();
            const files: File[] = [];
            let next = 0;

            const worker = async () => {
                while (next < data.length) {
                    const entry = data[next++];
                    const response = await fetch(entry.url, {
                        credentials: 'same-origin',
                    });
                    const blob = await response.blob();
                    const file = new File([blob], entry.name, {
                        type: blob.type || 'image/jpeg',
                        lastModified: entry.taken_at
                            ? Date.parse(entry.taken_at)
                            : Date.now(),
                    });

                    inboxIds.set(file, entry.id);
                    files.push(file);
                }
            };

            await Promise.all(Array.from({ length: 4 }, () => worker()));
            await addFiles(files, inboxIds);
        } catch {
            toast.error('Could not load the depot photos. Try again.');
        } finally {
            setLoadingInbox(false);
        }
    }

    function clearFromInbox(item: ImportItem) {
        if (item.inboxId) {
            void deleteJson(`/admin/photos/inbox/${item.inboxId}`).catch(
                () => undefined,
            );
        }
    }

    function onDrop(event: DragEvent<HTMLElement>) {
        event.preventDefault();
        setDragging(false);
        void addFiles(Array.from(event.dataTransfer.files));
    }

    function patchItem(id: string, patch: Partial<ImportItem>) {
        setItems((current) =>
            current.map((item) =>
                item.id === id ? { ...item, ...patch } : item,
            ),
        );
    }

    function splitAt(id: string) {
        setBreaks((current) => new Set(current).add(id));
        setJoins((current) => {
            const next = new Set(current);
            next.delete(id);

            return next;
        });
    }

    function mergeUp(group: ImportItem[]) {
        const id = group[0].id;

        setJoins((current) => new Set(current).add(id));
        setBreaks((current) => {
            const next = new Set(current);
            next.delete(id);

            return next;
        });
        // The group above now owns these photos; its choice stands.
        setChoice((current) => {
            const next = { ...current };
            delete next[id];

            return next;
        });
    }

    function removeItem(id: string) {
        const item = items.find((candidate) => candidate.id === id);

        if (item) {
            clearFromInbox(item);
        }

        setItems((current) => current.filter((item) => item.id !== id));
    }

    function clearAll() {
        setItems([]);
        setBreaks(new Set());
        setJoins(new Set());
        setChoice({});
        setSuggestions({});
        setOutcomes(null);
    }

    async function readPlates(targets: ImportItem[], announce = false) {
        const candidates = manifests.map((manifest) => ({
            id: manifest.id,
            identifiers: manifest.identifiers,
        }));

        if (!candidates.some((candidate) => candidate.identifiers.length > 0)) {
            if (announce) {
                toast.error(
                    'None of this day\u2019s trailers have a number recorded to match against.',
                );
            }

            return;
        }

        // Quick read: the ends of each run. Thorough: every photo.
        const looks = thorough ? targets : endsOfRuns(targets, gap);

        if (looks.length === 0) {
            return;
        }

        setReading({ done: 0, total: looks.length });

        try {
            const reader = await createPlateReader();
            let next = 0;
            let done = 0;

            // One photo per reader at a time, each stopping at its first clear match.
            const worker = async () => {
                while (next < looks.length) {
                    const item = looks[next++];

                    for await (const text of reader.tiles(item.file)) {
                        const match = bestRegoMatch(text, candidates);

                        if (match) {
                            setSuggestions((current) => ({
                                ...current,
                                [item.id]: {
                                    manifestId: match.id,
                                    matched: match.matched,
                                    score: match.score,
                                    itemId: item.id,
                                },
                            }));
                            patchItem(item.id, { section: 'rego' });

                            break;
                        }
                    }

                    done += 1;
                    setReading({ done, total: looks.length });
                }
            };

            await Promise.all(
                Array.from({ length: reader.workers }, () => worker()),
            );
            await reader.stop();
        } catch {
            toast.error(
                'Could not read the numbers. It needs a connection the first time. You can still pick each trailer by hand.',
            );
        } finally {
            setReading(null);
        }
    }

    async function uploadOne(
        item: ImportItem,
        manifestId: string,
    ): Promise<keyof Outcome> {
        patchItem(item.id, { status: 'uploading', error: undefined });

        try {
            const body = new FormData();
            body.append('manifest_id', manifestId);
            body.append('photo', item.file);

            if (item.section !== '') {
                body.append('section', item.section);
            }

            if (item.takenAt !== null) {
                body.append('taken_at', new Date(item.takenAt).toISOString());
            }

            const response = await postForm<{ data: { duplicate: boolean } }>(
                '/admin/photos',
                body,
            );
            const duplicate = response.data.duplicate;

            patchItem(item.id, { status: duplicate ? 'duplicate' : 'done' });
            clearFromInbox(item);

            return duplicate ? 'duplicate' : 'added';
        } catch (error) {
            patchItem(item.id, {
                status: 'failed',
                error:
                    error instanceof HttpError
                        ? error.message
                        : 'Upload failed. Try again.',
            });

            return 'failed';
        }
    }

    async function save() {
        const jobs = assigned.flatMap((group) => {
            const manifestId = manifestFor(group);

            return group
                .filter(
                    (item) =>
                        item.status !== 'done' && item.status !== 'duplicate',
                )
                .map((item) => ({ item, manifestId }));
        });

        setSaving(true);
        setOutcomes(null);

        const results: Record<string, Outcome> = {};
        let next = 0;

        async function worker() {
            while (next < jobs.length) {
                const job = jobs[next++];
                const result = await uploadOne(job.item, job.manifestId);
                const tally = (results[job.manifestId] ??= {
                    added: 0,
                    duplicate: 0,
                    failed: 0,
                });
                tally[result] += 1;
            }
        }

        await Promise.all(
            Array.from({ length: UPLOADS_AT_ONCE }, () => worker()),
        );

        setOutcomes(results);
        setSaving(false);
        router.reload({ only: ['manifests', 'inboxCount'] });
    }

    function changeDate(next: string) {
        router.get(
            '/admin/photos',
            { date: next },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['date', 'manifests'],
            },
        );
    }

    const usedCount = (id: string) =>
        groups.filter((group) => manifestFor(group) === id).length;

    return (
        <>
            <Head title="Trailer photos" />
            <PageHeader
                title="Trailer photos"
                subtitle="Drop a camera card's photos. They sort into trailers; check them and save."
                backHref="/dashboard"
            />

            <div className="mb-4 flex flex-wrap items-end gap-3">
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Trailers for
                    </span>
                    <input
                        type="date"
                        value={date}
                        onChange={(event) => changeDate(event.target.value)}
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
                        onChange={(event) => setGap(Number(event.target.value))}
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
                            setNumberPosition(
                                event.target.value === 'last'
                                    ? 'last'
                                    : 'first',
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
                        onChange={(event) => setThorough(event.target.checked)}
                        disabled={locked}
                    />
                    Look at every photo (slower)
                </label>
                <p className="pb-2 text-sm text-muted-foreground">
                    {manifests.length}{' '}
                    {manifests.length === 1 ? 'trailer' : 'trailers'} on this
                    day
                </p>
            </div>

            <div
                onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={
                    'mb-6 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed p-8 text-center transition ' +
                    (dragging ? 'border-primary bg-primary/5' : 'bg-card')
                }
            >
                <ImagePlus className="size-10 text-muted-foreground" />
                <p className="font-medium">Drop photos here</p>
                <p className="max-w-md text-sm text-muted-foreground">
                    Or choose them: open the card's photo folder and select all
                    (Ctrl+A). Nothing is uploaded until you press Save.
                </p>
                <input
                    ref={fileInput}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={onPick}
                />
                <input
                    ref={folderInput}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={onPick}
                    // Not in React's types: lets the whole card or folder be chosen at once.
                    {...{ webkitdirectory: '', directory: '' }}
                />
                <div className="flex flex-wrap justify-center gap-2">
                    <Button
                        type="button"
                        onClick={() => folderInput.current?.click()}
                        disabled={locked}
                    >
                        <FolderOpen /> Choose the card or folder
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInput.current?.click()}
                        disabled={locked}
                    >
                        <ImagePlus /> Choose photos
                    </Button>
                    {inboxCount > 0 && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void loadInbox()}
                            disabled={locked || loadingInbox}
                        >
                            <Inbox />
                            {loadingInbox
                                ? 'Loading…'
                                : `Load ${inboxCount} from the depot folder`}
                        </Button>
                    )}
                </div>
            </div>

            {outcomes && (
                <div className="mb-6 space-y-2" role="status">
                    {Object.entries(outcomes).map(([id, outcome]) => {
                        const manifest = manifests.find((m) => m.id === id);
                        const total = outcome.added + outcome.duplicate;

                        return (
                            <p
                                key={id}
                                className={
                                    'flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3 font-medium ' +
                                    (outcome.failed === 0
                                        ? 'bg-success/10 text-success'
                                        : 'bg-warning/15 text-warning-foreground')
                                }
                            >
                                <CheckCircle2 className="size-5" />
                                {total} {total === 1 ? 'photo' : 'photos'} added
                                to the pack for{' '}
                                {manifest?.label ?? 'the trailer'}
                                {outcome.duplicate > 0 &&
                                    ` (${outcome.duplicate} already there)`}
                                {outcome.failed > 0 &&
                                    `, ${outcome.failed} failed. Press Save again to retry.`}
                                <Link
                                    href={`/admin/manifests/${id}/paperwork`}
                                    className="ml-auto text-sm underline"
                                >
                                    View the pack
                                </Link>
                            </p>
                        );
                    })}
                </div>
            )}

            {items.length > 0 && (
                <>
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                        <Button
                            onClick={() => void save()}
                            disabled={locked || toSave.length === 0}
                        >
                            <Upload />
                            {saving
                                ? 'Saving…'
                                : `Save ${toSave.length} ${toSave.length === 1 ? 'photo' : 'photos'}`}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => void readPlates(items, true)}
                            disabled={locked}
                        >
                            <ScanText />
                            {reading
                                ? `Reading numbers… ${reading.done} of ${reading.total}`
                                : 'Read numbers again'}
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={clearAll}
                            disabled={locked}
                        >
                            <Trash2 /> Clear
                        </Button>
                        {unassignedPhotos > 0 && (
                            <p className="text-sm text-warning-foreground">
                                {unassignedPhotos}{' '}
                                {unassignedPhotos === 1
                                    ? 'photo has'
                                    : 'photos have'}{' '}
                                no trailer chosen and will be skipped.
                            </p>
                        )}
                    </div>

                    <div
                        className="mb-4 rounded-2xl border bg-card p-4 text-sm"
                        role="status"
                    >
                        <p className="font-medium">
                            {groups.length}{' '}
                            {groups.length === 1 ? 'trailer' : 'trailers'} found
                            in {items.length} photos · {assigned.length} matched
                            {reading && ' · still reading'}
                        </p>
                        {withoutPhotos.length > 0 && (
                            <p className="mt-1 text-muted-foreground">
                                No photos yet for:{' '}
                                {withoutPhotos
                                    .map((manifest) =>
                                        manifest.identifiers.length > 0
                                            ? manifest.identifiers[0]
                                            : manifest.label,
                                    )
                                    .join(', ')}
                            </p>
                        )}
                    </div>

                    <div className="space-y-4">
                        {groups.map((group, index) => (
                            <PhotoGroupCard
                                key={group[0].id}
                                index={index}
                                items={group}
                                manifests={manifests}
                                manifestId={manifestFor(group)}
                                suggestion={suggestionFor(group)}
                                usedElsewhere={
                                    manifestFor(group) !== '' &&
                                    usedCount(manifestFor(group)) > 1
                                }
                                locked={locked}
                                onManifest={(manifestId) =>
                                    setChoice((current) => ({
                                        ...current,
                                        [group[0].id]: manifestId,
                                    }))
                                }
                                onSplitAt={splitAt}
                                onMergeUp={
                                    index > 0 ? () => mergeUp(group) : null
                                }
                                onRemove={removeItem}
                            />
                        ))}
                    </div>
                </>
            )}
        </>
    );
}
