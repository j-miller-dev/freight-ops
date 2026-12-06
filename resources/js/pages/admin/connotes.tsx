import { Head } from '@inertiajs/react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useState } from 'react';
import AlertError from '@/components/alert-error';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { postJson } from '@/lib/http';
import { cn } from '@/lib/utils';

type Piece = {
    id: string;
    barcode: string;
    piece_number: number;
    status: string;
    location_code: string | null;
    manifest_number: string | null;
    loaded_at: string | null;
    photos: string[];
};

type FoundRow = {
    connote_number: string;
    found: true;
    sender_name: string | null;
    receiver_name: string | null;
    destination_code: string | null;
    item_count: number;
    overall_status: string;
    pieces: Piece[];
};

type NotFoundRow = {
    connote_number: string;
    found: false;
};

type Row = FoundRow | NotFoundRow;

const STATUS: Record<string, { label: string; chip: string }> = {
    not_arrived: {
        label: 'Not arrived',
        chip: 'bg-muted text-muted-foreground',
    },
    in_progress: {
        label: 'In progress',
        chip: 'bg-warning text-warning-foreground',
    },
    held: { label: 'Held', chip: 'bg-orange-500 text-white' },
    loaded: { label: 'Loaded', chip: 'bg-primary text-primary-foreground' },
    dispatched: {
        label: 'Dispatched',
        chip: 'bg-success text-success-foreground',
    },
    exception: { label: 'Exception', chip: 'bg-destructive text-white' },
};

function PieceRow({ piece }: { piece: Piece }) {
    const status = STATUS[piece.status] ?? {
        label: piece.status,
        chip: 'bg-muted text-muted-foreground',
    };

    return (
        <li className="flex items-center gap-3 border-t px-4 py-2 text-sm first:border-t-0">
            <span className="w-8 shrink-0 font-bold tabular-nums">
                {piece.piece_number}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-xs">
                {piece.barcode}
            </span>
            <span className="text-xs text-muted-foreground">
                {[
                    piece.location_code && `in ${piece.location_code}`,
                    piece.manifest_number && `on ${piece.manifest_number}`,
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </span>
            <span
                className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    status.chip,
                )}
            >
                {status.label}
            </span>
            {piece.photos.length > 0 && (
                <span className="flex shrink-0 gap-1">
                    {piece.photos.map((url) => (
                        <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Photo of ${piece.barcode}`}
                        >
                            <img
                                src={url}
                                alt=""
                                loading="lazy"
                                className="size-9 rounded-md object-cover"
                            />
                        </a>
                    ))}
                </span>
            )}
        </li>
    );
}

function ConnoteRow({ row }: { row: Row }) {
    const [open, setOpen] = useState(false);

    if (!row.found) {
        return (
            <li className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3">
                <span className="font-mono font-bold">
                    {row.connote_number}
                </span>
                <span className="text-sm text-muted-foreground">
                    Not found in the system
                </span>
            </li>
        );
    }

    const status = STATUS[row.overall_status] ?? {
        label: row.overall_status,
        chip: 'bg-muted text-muted-foreground',
    };

    return (
        <li className="rounded-2xl border bg-card">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
                <span className="min-w-0 flex-1">
                    <span className="block font-mono text-lg font-bold">
                        {row.connote_number}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                        {[row.sender_name, row.destination_code]
                            .filter(Boolean)
                            .join(' → ')}
                    </span>
                </span>

                <span className="text-right text-sm text-muted-foreground tabular-nums">
                    {row.pieces.length}/{row.item_count} pieces
                </span>

                <span
                    className={cn(
                        'rounded-full px-3 py-1 text-xs font-semibold',
                        status.chip,
                    )}
                >
                    {status.label}
                </span>

                {open ? (
                    <ChevronUp className="size-5 shrink-0 text-muted-foreground" />
                ) : (
                    <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
                )}
            </button>

            {open && (
                <ul>
                    {row.pieces.map((piece) => (
                        <PieceRow key={piece.id} piece={piece} />
                    ))}
                </ul>
            )}
        </li>
    );
}

export default function AdminConnotes() {
    const [connotes, setConnotes] = useState('');
    const [rows, setRows] = useState<Row[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function search() {
        if (!connotes.trim()) {
            return;
        }

        setLoading(true);
        setError('');

        try {
            const json = await postJson<{ data: Row[] }>(
                '/admin/connotes/search',
                { connotes },
            );
            setRows(json.data);
        } catch {
            setError('Could not search. Try again.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <Head title="Connote lookup" />

            <PageHeader
                title="Connote lookup"
                subtitle="Paste one or more connote numbers to see where each one is right now"
                backHref="/dashboard"
            />

            <div className="space-y-3">
                <Textarea
                    value={connotes}
                    onChange={(event) => setConnotes(event.target.value)}
                    placeholder={
                        'One connote per line, or separated by commas\ne.g. 1234567890'
                    }
                    rows={5}
                    className="font-mono"
                />

                <Button
                    type="button"
                    size="lg"
                    className="gap-2"
                    onClick={() => void search()}
                    disabled={loading || !connotes.trim()}
                >
                    <Search className="size-4" />
                    {loading ? 'Searching…' : 'Search'}
                </Button>

                {error && <AlertError errors={[error]} />}
            </div>

            {rows && (
                <div className="mt-6">
                    {rows.length === 0 ? (
                        <p className="py-10 text-center text-muted-foreground">
                            No connotes to search.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {rows.map((row) => (
                                <ConnoteRow
                                    key={row.connote_number}
                                    row={row}
                                />
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </>
    );
}
