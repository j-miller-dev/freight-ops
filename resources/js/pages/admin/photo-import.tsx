import { Head, router } from '@inertiajs/react';
import { ScanText, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DestinationPicker from '@/components/destination-picker';
import PageHeader from '@/components/page-header';
import ImportSettings from '@/components/photos/import-settings';
import PhotoDropZone from '@/components/photos/photo-drop-zone';
import PhotoGroupCard from '@/components/photos/photo-group-card';
import SaveOutcomes from '@/components/photos/save-outcomes';
import type { Outcome } from '@/components/photos/save-outcomes';
import TrailerFolders from '@/components/photos/trailer-folders';
import { Button } from '@/components/ui/button';
import { HttpError, deleteJson, getJson, postForm } from '@/lib/http';
import { rememberMyArea } from '@/lib/my-area';
import { goesTo, loadMyDestinations } from '@/lib/my-destinations';
import {
    groupByNumber,
    longestPause,
    mergeSameTrailer,
    sortShots,
} from '@/lib/photo-grouping';
import { bestSuggestion, endsOfRuns } from '@/lib/photo-import-picks';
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
    depots: { code: string; name: string }[];
    // Photos the depot's photo helper has sent that wait for a trailer.
    inboxCount: number;
};

type InboxEntry = {
    id: string;
    name: string;
    taken_at: string | null;
    url: string;
};

const UPLOADS_AT_ONCE = 3;

// Drop a whole camera card of photos. They sort into trailers by the numbers
// read in them (by pauses when none is read); a person checks the result and
// saves. Nothing is uploaded until Save.
export default function PhotoImport({
    date,
    manifests,
    depots,
    inboxCount,
}: Props) {
    // The area narrows this hut's folder list. Photos are still matched against
    // every trailer of the day, so a borrowed camera's shots of another area's
    // trailer are recognised as that trailer rather than lumped in with ours.
    const [myDestinations, setMyDestinations] = useState(loadMyDestinations);
    const mine = useMemo(
        () =>
            manifests.filter((manifest) =>
                goesTo(manifest.destinations, myDestinations),
            ),
        [manifests, myDestinations],
    );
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
    const [thorough, setThorough] = useState(true);
    const [saving, setSaving] = useState(false);
    const [outcomes, setOutcomes] = useState<Record<string, Outcome> | null>(
        null,
    );
    const urlList = useRef<string[]>([]);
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
        // Numbers decide where one trailer ends and the next begins.
        const numbers = new Map(
            Object.entries(suggestions).map(([id, found]) => [
                id,
                found.manifestId,
            ]),
        );
        const split = groupByNumber(
            sorted,
            numbers,
            numberPosition,
            gap,
            breaks,
            joins,
        );
        // Two runs read as the same trailer are one trailer.
        const keyOf = (group: { id: string }[]) =>
            choice[group[0].id] ??
            bestSuggestion(
                group.map((shot) => shot.id),
                suggestions,
            )?.manifestId ??
            '';

        return mergeSameTrailer(split, keyOf).map((group) =>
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
    const withoutPhotos = mine.filter(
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

        if (announce) {
            setSuggestions({});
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
                only: ['date', 'manifests', 'depots'],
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
                subtitle="Add photos from a camera card or phone. They sort into trailers; check them and save."
                backHref="/dashboard"
            />

            <p className="mb-4 rounded-2xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
                <span className="font-semibold">
                    Planned, not connected yet:
                </span>{' '}
                photos from the shared camera arriving on this PC by themselves
                and being saved to the company drive by day and area. It needs
                permission to link the camera&apos;s Wi-Fi and the drive. Until
                then, add photos from the camera card or a phone.
            </p>

            <div className="mb-4">
                <DestinationPicker
                    depots={depots}
                    chosen={myDestinations}
                    disabled={locked}
                    onChange={(codes) => {
                        void rememberMyArea(codes);
                        setMyDestinations(codes);
                    }}
                />
            </div>

            <ImportSettings
                date={date}
                gap={gap}
                numberPosition={numberPosition}
                thorough={thorough}
                trailerCount={mine.length}
                locked={locked}
                onDate={changeDate}
                onGap={setGap}
                onNumberPosition={setNumberPosition}
                onThorough={setThorough}
            />

            <TrailerFolders
                date={date}
                manifests={mine}
                locked={locked}
                onNumberSaved={() => router.reload({ only: ['manifests'] })}
            />

            <PhotoDropZone
                inboxCount={inboxCount}
                loadingInbox={loadingInbox}
                locked={locked}
                onFiles={(files) => void addFiles(files)}
                onLoadInbox={() => void loadInbox()}
            />

            {outcomes && (
                <SaveOutcomes outcomes={outcomes} manifests={manifests} />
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
                                pauseMinutes={
                                    longestPause(group) > gap
                                        ? Math.round(longestPause(group))
                                        : null
                                }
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
