import { Head, usePage } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import DestinationPicker from '@/components/destination-picker';
import FollowUpSheet from '@/components/must-travel/follow-up-sheet';
import MustTravelCard from '@/components/must-travel/must-travel-card';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { deleteJson, getJson, postJson } from '@/lib/http';
import { rememberMyArea } from '@/lib/my-area';
import { loadMyDestinations } from '@/lib/my-destinations';
import { isFinished } from '@/types/must-travel';
import type {
    MustTravelReason,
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
];

export default function MustTravelPage({
    depots,
    reasons,
}: {
    depots: { code: string; name: string }[];
    reasons: MustTravelReason[];
}) {
    const { auth } = usePage().props;
    const [rows, setRows] = useState<MustTravelRow[] | null>(null);
    const [suggestions, setSuggestions] = useState<MustTravelSuggestion[]>([]);
    const [connotes, setConnotes] = useState('');
    const [note, setNote] = useState('');
    const [single, setSingle] = useState('');
    const [area, setArea] = useState(
        () => auth.user.area_codes ?? loadMyDestinations(),
    );
    // Looking further afield to help out does not change which area is mine.
    const [everywhere, setEverywhere] = useState(false);
    const [openId, setOpenId] = useState<string | null>(null);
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

    // An area picked on this computer before it was saved to the login.
    useEffect(() => {
        if (!auth.user.area_codes) {
            const stored = loadMyDestinations();

            if (stored.length > 0) {
                void rememberMyArea(stored);
            }
        }
    }, [auth.user.area_codes]);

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

    async function submitSingle(event: FormEvent) {
        event.preventDefault();

        if (single.trim() && (await add(single, ''))) {
            setSingle('');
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

    async function follow(
        id: string,
        kind: string,
        extra: { body?: string; reason?: string } = {},
    ) {
        setBusy(true);
        setError('');

        try {
            await postJson(`/admin/must-travels/${id}/updates`, {
                kind,
                ...extra,
            });
            await refresh();

            return true;
        } catch (followError) {
            toast.error((followError as Error).message);

            return false;
        } finally {
            setBusy(false);
        }
    }

    const mine = area.length > 0 && !everywhere;
    // An unknown number has no destination, so everyone sees it.
    const inView = (code: string | null) =>
        !mine || code === null || area.includes(code);
    const shown = (rows ?? []).filter((row) => inView(row.destination_code));
    const done = shown.filter(isFinished);
    const outstanding = shown.length - done.length;
    const quiet = suggestions.filter((row) => inView(row.destination_code));

    const card = (row: MustTravelRow) => (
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
                    onClick={() => void remove([row.id])}
                >
                    <Trash2 />
                </Button>
            }
            footer={
                <div className="mt-2 flex flex-wrap gap-2">
                    {!isFinished(row) && (
                        <select
                            aria-label={`Why ${row.connote_number} did not go`}
                            value=""
                            disabled={busy}
                            onChange={(event) =>
                                void follow(row.id, 'reason', {
                                    reason: event.target.value,
                                })
                            }
                            className="h-9 rounded-md border bg-background px-3 text-sm font-medium"
                        >
                            <option value="" disabled>
                                Didn&apos;t go…
                            </option>
                            {reasons.map((reason) => (
                                <option key={reason.value} value={reason.value}>
                                    {reason.label}
                                </option>
                            ))}
                        </select>
                    )}
                    {row.status === 'sent_without_scan' && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void follow(row.id, 'reopened')}
                        >
                            Put back on the list
                        </Button>
                    )}
                    {!isFinished(row) && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                                void follow(
                                    row.id,
                                    row.looking?.user_id === auth.user.id
                                        ? 'stopped_looking'
                                        : 'looking',
                                )
                            }
                        >
                            {!row.looking
                                ? "I'm looking"
                                : row.looking.user_id === auth.user.id
                                  ? 'Stop looking'
                                  : 'Take over'}
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setOpenId(row.id)}
                    >
                        Notes and history
                    </Button>
                </div>
            }
        />
    );

    return (
        <>
            <Head title="Must travel" />

            <PageHeader
                title="Must travel"
                subtitle="What still has to go, and where every piece is"
                backHref="/dashboard"
            />

            <div className="mb-4 space-y-3 rounded-3xl border bg-card p-4 shadow-xs">
                <form
                    onSubmit={(event) => void submitSingle(event)}
                    className="flex gap-2"
                >
                    <Input
                        aria-label="Connote or pallet label"
                        value={single}
                        onChange={(event) => setSingle(event.target.value)}
                        placeholder="Scan a label or type a connote"
                        autoComplete="off"
                        className="h-12 flex-1 rounded-xl font-mono"
                    />
                    <Button
                        type="submit"
                        size="touch"
                        disabled={busy || !single.trim()}
                    >
                        Add
                    </Button>
                </form>

                <details>
                    <summary className="cursor-pointer py-1 text-sm font-medium">
                        Paste a list
                    </summary>
                    <form
                        onSubmit={(event) => void submit(event)}
                        className="mt-2 space-y-3"
                    >
                        <textarea
                            aria-label="Connote numbers"
                            value={connotes}
                            onChange={(event) =>
                                setConnotes(event.target.value)
                            }
                            rows={5}
                            placeholder="Paste a column straight from the spreadsheet"
                            className="w-full rounded-xl border bg-background p-3 font-mono text-base"
                        />
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                                aria-label="Note"
                                value={note}
                                maxLength={255}
                                onChange={(event) =>
                                    setNote(event.target.value)
                                }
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
                    </form>
                </details>

                {error && <AlertError errors={[error]} />}
                {notFound.length > 0 && (
                    <p role="status" className="text-sm text-destructive">
                        Not in the system: {notFound.join(', ')}
                    </p>
                )}
            </div>

            <div className="mb-4 space-y-2">
                {area.length > 0 && (
                    <div
                        role="group"
                        aria-label="Which freight to show"
                        className="flex flex-wrap gap-2"
                    >
                        {[false, true].map((all) => (
                            <Button
                                key={String(all)}
                                type="button"
                                variant={
                                    everywhere === all ? 'default' : 'outline'
                                }
                                aria-pressed={everywhere === all}
                                onClick={() => setEverywhere(all)}
                            >
                                {all ? 'All areas' : 'My area'}
                            </Button>
                        ))}
                    </div>
                )}
                <details>
                    <summary className="cursor-pointer py-1 text-sm text-muted-foreground">
                        {area.length > 0
                            ? `My area: ${area.join(', ')} · change`
                            : 'Set your area to only be alerted about your freight'}
                    </summary>
                    <div className="mt-2">
                        <DestinationPicker
                            depots={depots}
                            chosen={area}
                            onChange={(codes) => {
                                setArea(codes);
                                void rememberMyArea(codes);
                            }}
                        />
                    </div>
                </details>
            </div>

            {rows !== null && outstanding === 0 && (
                <p className="py-6 text-center text-muted-foreground">
                    Nothing outstanding{mine ? ' in your area' : ''}.
                </p>
            )}

            {SECTIONS.map(({ status, title }) => {
                const section = shown.filter((row) => row.status === status);

                if (section.length === 0) {
                    return null;
                }

                return (
                    <section key={status} className="mb-6 space-y-3">
                        <h2 className="text-lg font-bold">
                            {title} ({section.length})
                        </h2>
                        <ul className="space-y-3">{section.map(card)}</ul>
                    </section>
                );
            })}

            {done.length > 0 && (
                <details className="mb-6">
                    <summary className="cursor-pointer py-2 font-semibold text-muted-foreground">
                        Gone, nothing to do ({done.length})
                    </summary>
                    <div className="mt-2 space-y-3">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                                void remove(done.map((row) => row.id))
                            }
                        >
                            Clear these
                        </Button>
                        <ul className="space-y-3">{done.map(card)}</ul>
                    </div>
                </details>
            )}

            {quiet.length > 0 && (
                <section className="space-y-3 border-t pt-6">
                    <div>
                        <h2 className="text-lg font-bold">
                            Gone quiet ({quiet.length})
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Express with no scan for 2 days, other freight for
                            7. Add the ones that need chasing.
                        </p>
                    </div>
                    <ul className="space-y-2">
                        {quiet.map((suggestion) => (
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
            <FollowUpSheet
                row={rows?.find((row) => row.id === openId) ?? null}
                busy={busy}
                onClose={() => setOpenId(null)}
                onNote={(id, body) => follow(id, 'note', { body })}
            />
        </>
    );
}
