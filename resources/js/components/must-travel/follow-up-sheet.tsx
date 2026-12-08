import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { getJson } from '@/lib/http';
import { whenShort } from '@/lib/when';
import type {
    MustTravelHistoryEntry,
    MustTravelRow,
} from '@/types/must-travel';

type Props = {
    row: MustTravelRow | null;
    busy: boolean;
    onClose: () => void;
    onNote: (id: string, body: string) => Promise<boolean>;
};

// Add a note, and see every scan and follow-up on one must travel.
export default function FollowUpSheet({ row, busy, onClose, onNote }: Props) {
    const [entries, setEntries] = useState<MustTravelHistoryEntry[] | null>(
        null,
    );
    const [error, setError] = useState('');
    const [note, setNote] = useState('');
    const [saved, setSaved] = useState(0);
    const id = row?.id;

    useEffect(() => {
        if (!id) {
            return;
        }

        const controller = new AbortController();
        getJson<{ data: MustTravelHistoryEntry[] }>(
            `/admin/must-travels/${id}/history`,
            controller.signal,
        )
            .then(({ data }) => {
                setEntries(data);
                setError('');
            })
            .catch((loadError: Error) => {
                if (!controller.signal.aborted) {
                    setError(loadError.message);
                }
            });

        // Clear on the way out, so another connote never shows this history.
        return () => {
            controller.abort();
            setEntries(null);
            setError('');
        };
    }, [id, saved]);

    async function submit(event: FormEvent) {
        event.preventDefault();

        if (id && (await onNote(id, note.trim()))) {
            setNote('');
            setSaved((count) => count + 1);
        }
    }

    return (
        <Sheet
            open={row !== null}
            onOpenChange={(open) => {
                if (!open) {
                    setNote('');
                    onClose();
                }
            }}
        >
            <SheetContent className="w-full gap-0 sm:max-w-xl">
                <SheetHeader className="border-b pr-12">
                    <SheetTitle className="text-xl">
                        {row?.connote_number}
                    </SheetTitle>
                    <SheetDescription>Notes and history</SheetDescription>
                </SheetHeader>

                <form
                    onSubmit={(event) => void submit(event)}
                    className="flex gap-2 border-b p-4"
                >
                    <Input
                        aria-label="Add a note"
                        value={note}
                        maxLength={255}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="e.g. Checked door 3, not there"
                        className="h-12 flex-1 rounded-xl"
                    />
                    <Button
                        type="submit"
                        size="touch"
                        disabled={busy || !note.trim()}
                    >
                        Save
                    </Button>
                </form>

                <div className="flex-1 overflow-y-auto p-4">
                    {error && <p className="text-destructive">{error}</p>}
                    {entries?.length === 0 && (
                        <p className="text-muted-foreground">
                            No scans or notes yet.
                        </p>
                    )}
                    <ol className="space-y-3">
                        {entries?.map((entry) => (
                            <li key={entry.id} className="border-l-4 pl-3">
                                <p className="font-semibold">{entry.title}</p>
                                {entry.body && <p>{entry.body}</p>}
                                <p className="text-sm text-muted-foreground">
                                    {entry.by} · {whenShort(entry.at)}
                                </p>
                            </li>
                        ))}
                    </ol>
                </div>
            </SheetContent>
        </Sheet>
    );
}
