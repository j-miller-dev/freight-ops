import { Head } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import MustTravelCard from '@/components/must-travel/must-travel-card';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { deleteJson, getJson, postJson } from '@/lib/http';
import type {
    MustTravelRow,
    MustTravelStatus,
    MustTravelSuggestion,
} from '@/types/must-travel';

const POLL_MS = 30_000;

// Most in need of a person first.
const SECTIONS: { status: MustTravelStatus; title: string }[] = [
    { status: 'missing', title: 'Missing: go and look' },
    { status: 'not_found', title: 'Not in the system' },
    { status: 'elsewhere', title: 'In the depot, not in a bay' },
    { status: 'ready', title: 'Ready in the bay' },
    { status: 'loaded', title: 'Loaded' },
];

export default function MustTravelPage() {
    const [rows, setRows] = useState<MustTravelRow[] | null>(null);
    const [suggestions, setSuggestions] = useState<MustTravelSuggestion[]>([]);
    const [connotes, setConnotes] = useState('');
    const [note, setNote] = useState('');
    const [destination, setDestination] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notFound, setNotFound] = useState<string[]>([]);

    const refresh = useCallback(async () => {
        try {
            const [list, suggested] = await Promise.all([
                getJson<{ data: MustTravelRow[] }>('/admin/must-travels/data'),
                getJson<{ data: MustTravelSuggestion[] }>(
                    '/admin/must-travels/suggestions',
                ),
            ]);
            setRows(list.data);
            setSuggestions(suggested.data);
        } catch (loadError) {
            setError((loadError as Error).message);
        }
    }, []);

    useEffect(() => {
        const first = setTimeout(() => void refresh(), 0);
        const id = setInterval(() => void refresh(), POLL_MS);

        return () => {
            clearTimeout(first);
            clearInterval(id);
        };
    }, [refresh]);

    async function add(value: string, withNote: string): Promise<boolean> {
        setBusy(true);
        setError('');

        try {
            const { data } = await postJson<{
                data: { added: number; not_found: string[] };
            }>('/admin/must-travels', {
                connotes: value,
                note: withNote.trim() || null,
            });
            setNotFound(data.not_found);
            toast.success(
                `${data.added} ${data.added === 1 ? 'connote' : 'connotes'} on the must travel list.`,
            );
            await refresh();

            return true;
        } catch (addError) {
            setError((addError as Error).message);

            return false;
        } finally {
            setBusy(false);
        }
    }

    async function submit(event: FormEvent) {
        event.preventDefault();

        if (await add(connotes, note)) {
            setConnotes('');
            setNote('');
        }
    }

    async function remove(ids: string[]) {
        setBusy(true);
        setError('');

        try {
            await Promise.all(
                ids.map((id) => deleteJson(`/admin/must-travels/${id}`)),
            );
        } catch (removeError) {
            setError((removeError as Error).message);
        } finally {
            await refresh();
            setBusy(false);
        }
    }

    const destinations = [
        ...new Set((rows ?? []).flatMap((row) => row.destination_code ?? [])),
    ].sort();
    // A filter whose last row has gone must not leave the page looking empty.
    const selected =
        destination && destinations.includes(destination) ? destination : null;
    const shown = (rows ?? []).filter(
        (row) => !selected || row.destination_code === selected,
    );

    return (
        <>
            <Head title="Must travel" />

            <PageHeader
                title="Must travel"
                subtitle="Paste connotes to see where every piece is"
                backHref="/dashboard"
            />

            <form
                onSubmit={(event) => void submit(event)}
                className="mb-6 space-y-3 rounded-3xl border bg-card p-4 shadow-xs"
            >
                <label htmlFor="connotes" className="block text-sm font-medium">
                    Connote numbers
                </label>
                <textarea
                    id="connotes"
                    value={connotes}
                    onChange={(event) => setConnotes(event.target.value)}
                    rows={5}
                    placeholder="Paste a column straight from the spreadsheet"
                    className="w-full rounded-xl border bg-background p-3 font-mono text-base"
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                        aria-label="Note"
                        value={note}
                        maxLength={255}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Note (optional), e.g. customer complaint"
                        className="h-12 flex-1 rounded-xl"
                    />
                    <Button
                        type="submit"
                        size="touch"
                        disabled={busy || !connotes.trim()}
                    >
                        Add to must travel
                    </Button>
                </div>
                {error && <AlertError errors={[error]} />}
                {notFound.length > 0 && (
                    <p role="status" className="text-sm text-destructive">
                        Not in the system: {notFound.join(', ')}
                    </p>
                )}
            </form>

            {destinations.length > 1 && (
                <div
                    role="group"
                    aria-label="Destination"
                    className="mb-4 flex flex-wrap gap-2"
                >
                    {[null, ...destinations].map((code) => (
                        <Button
                            key={code ?? 'all'}
                            type="button"
                            variant={selected === code ? 'default' : 'outline'}
                            aria-pressed={selected === code}
                            onClick={() => setDestination(code)}
                        >
                            {code ?? 'All'}
                        </Button>
                    ))}
                </div>
            )}

            {rows?.length === 0 && (
                <p className="py-6 text-center text-muted-foreground">
                    Nothing on the list.
                </p>
            )}

            {SECTIONS.map(({ status, title }) => {
                const section = shown.filter((row) => row.status === status);

                if (section.length === 0) {
                    return null;
                }

                return (
                    <section key={status} className="mb-6 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-lg font-bold">
                                {title} ({section.length})
                            </h2>
                            {status === 'loaded' && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() =>
                                        void remove(
                                            section.map((row) => row.id),
                                        )
                                    }
                                >
                                    Clear loaded
                                </Button>
                            )}
                        </div>
                        <ul className="space-y-3">
                            {section.map((row) => (
                                <MustTravelCard
                                    key={row.id}
                                    row={row}
                                    action={
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`Remove ${row.connote_number}`}
                                            disabled={busy}
                                            onClick={() =>
                                                void remove([row.id])
                                            }
                                        >
                                            <Trash2 />
                                        </Button>
                                    }
                                />
                            ))}
                        </ul>
                    </section>
                );
            })}

            {suggestions.length > 0 && (
                <section className="space-y-3 border-t pt-6">
                    <div>
                        <h2 className="text-lg font-bold">
                            Gone quiet ({suggestions.length})
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Express with no scan for 2 days, other freight for
                            7. Add the ones that need chasing.
                        </p>
                    </div>
                    <ul className="space-y-2">
                        {suggestions.map((suggestion) => (
                            <li
                                key={suggestion.connote_number}
                                className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-2"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold">
                                        {suggestion.connote_number}
                                    </p>
                                    <p className="truncate text-sm text-muted-foreground">
                                        {[
                                            suggestion.destination_code,
                                            suggestion.service_code,
                                            suggestion.sender_name,
                                            `quiet ${suggestion.quiet_days} days`,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() =>
                                        void add(
                                            suggestion.connote_number,
                                            `No scan for ${suggestion.quiet_days} days`,
                                        )
                                    }
                                >
                                    Add
                                </Button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}
