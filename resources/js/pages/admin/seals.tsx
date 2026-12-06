import { Head, router } from '@inertiajs/react';
import { Copy, Lock, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { HttpError, patchJson } from '@/lib/http';

type Seal = { id: string; unit: string; side: string; number: string };
type SealManifest = {
    id: string;
    manifest_number: string;
    label: string;
    destination: string | null;
    trailer_type: string;
    units: number;
    status: string;
    seals: Seal[];
};

type Props = {
    date: string;
    manifests: SealManifest[];
    status: string | null;
};

function SealBox({ seal }: { seal: Seal }) {
    const [value, setValue] = useState(seal.number);

    async function save() {
        const next = value.trim();

        if (next === '' || next === seal.number) {
            setValue(seal.number);

            return;
        }

        try {
            await patchJson(`/admin/seals/${seal.id}`, { number: next });
            router.reload({ only: ['manifests'] });
        } catch (error) {
            setValue(seal.number);
            toast.error(
                error instanceof HttpError
                    ? error.message
                    : 'Could not save that seal.',
            );
        }
    }

    return (
        <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onBlur={() => void save()}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.currentTarget.blur();
                }
            }}
            aria-label={`Seal ${seal.unit} ${seal.side}`}
            className="h-10 w-28 rounded-md border bg-background px-2 font-mono text-sm"
        />
    );
}

// The day's seals. Type the first number from the box once; every open
// trailer without seals gets its run, in departure order. Edit any number.
export default function Seals({ date, manifests, status }: Props) {
    const [start, setStart] = useState('');
    const [perSide, setPerSide] = useState(3);
    const [busy, setBusy] = useState(false);
    const needSeals = manifests.filter(
        (manifest) => manifest.status === 'open' && manifest.seals.length === 0,
    );

    function generate() {
        router.post(
            '/admin/seals',
            { date, start, per_side: perSide },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => setStart(''),
                onError: (errors) =>
                    toast.error(
                        Object.values(errors)[0] ?? 'Could not make seals.',
                    ),
            },
        );
    }

    // One line per trailer, "first to last", ready to paste into the live spreadsheet.
    const pasteLines = manifests
        .filter((manifest) => manifest.seals.length > 0)
        .map((manifest) => {
            const first = manifest.seals[0].number;
            const last = manifest.seals[manifest.seals.length - 1].number;

            return first === last ? first : `${first} to ${last}`;
        });

    async function copyList() {
        try {
            await navigator.clipboard.writeText(pasteLines.join('\n'));
            toast.success('Copied. Paste it into the spreadsheet.');
        } catch {
            toast.error('Could not copy. Select the list and copy it.');
        }
    }

    function clear(manifest: SealManifest) {
        if (
            !window.confirm(
                `Take back the seals for ${manifest.label}? They can then be handed out again.`,
            )
        ) {
            return;
        }

        router.delete(`/admin/seals/manifests/${manifest.id}`, {
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title="Seals" />
            <PageHeader
                title="Seals"
                subtitle="Type the first seal in the box and every trailer gets its run."
                backHref="/dashboard"
            />

            <div className="mb-6 flex flex-wrap items-end gap-3 rounded-3xl border bg-card p-4">
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Day
                    </span>
                    <input
                        type="date"
                        value={date}
                        onChange={(event) =>
                            router.get(
                                '/admin/seals',
                                { date: event.target.value },
                                { preserveScroll: true },
                            )
                        }
                        className="h-10 rounded-md border bg-background px-3"
                    />
                </label>
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        First seal number
                    </span>
                    <input
                        value={start}
                        onChange={(event) => setStart(event.target.value)}
                        placeholder="079985"
                        inputMode="numeric"
                        className="h-10 w-40 rounded-md border bg-background px-3 font-mono"
                    />
                </label>
                <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Seals per side
                    </span>
                    <select
                        value={perSide}
                        onChange={(event) =>
                            setPerSide(Number(event.target.value))
                        }
                        className="h-10 rounded-md border bg-background px-3"
                    >
                        {[1, 2, 3, 4, 5, 6].map((count) => (
                            <option key={count} value={count}>
                                {count}
                            </option>
                        ))}
                    </select>
                </label>
                <Button
                    onClick={generate}
                    disabled={
                        busy || start.trim() === '' || needSeals.length === 0
                    }
                >
                    <Lock />
                    {needSeals.length === 0
                        ? 'Every open trailer has seals'
                        : `Give seals to ${needSeals.length} ${needSeals.length === 1 ? 'trailer' : 'trailers'}`}
                </Button>
                {status && (
                    <p className="basis-full text-sm font-medium text-success">
                        {status}
                    </p>
                )}
                <p className="basis-full text-sm text-muted-foreground">
                    Each trailer unit (A, B, and C on a triple) gets this many
                    on the passenger side, then the same on the driver side.
                    Seals already given out are left alone.
                </p>
            </div>

            {pasteLines.length > 0 && (
                <section className="mb-6 space-y-2 rounded-3xl border bg-card p-4">
                    <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold">
                            For the spreadsheet: first to last, one trailer a
                            line
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void copyList()}
                        >
                            <Copy /> Copy
                        </Button>
                    </div>
                    <textarea
                        readOnly
                        value={pasteLines.join('\n')}
                        rows={Math.min(pasteLines.length, 12)}
                        onFocus={(event) => event.currentTarget.select()}
                        className="w-full rounded-xl border bg-background p-3 font-mono text-sm"
                    />
                </section>
            )}

            {manifests.length === 0 ? (
                <p className="text-muted-foreground">
                    No trailers on this day.
                </p>
            ) : (
                <div className="space-y-4">
                    {manifests.map((manifest) => (
                        <section
                            key={manifest.id}
                            className="space-y-3 rounded-3xl border bg-card p-4"
                        >
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold">
                                        {manifest.label}
                                        {manifest.destination &&
                                            ` → ${manifest.destination}`}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {manifest.manifest_number} ·{' '}
                                        {manifest.trailer_type} ·{' '}
                                        {manifest.units}{' '}
                                        {manifest.units === 1
                                            ? 'unit'
                                            : 'units'}
                                    </p>
                                </div>
                                {manifest.seals.length > 0 && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => clear(manifest)}
                                    >
                                        <Trash2 /> Take back
                                    </Button>
                                )}
                            </div>

                            {manifest.seals.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    {manifest.status === 'open'
                                        ? 'No seals yet.'
                                        : 'No seals were recorded.'}
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {Array.from(
                                        new Set(
                                            manifest.seals.map(
                                                (seal) => seal.unit,
                                            ),
                                        ),
                                    ).map((unit) => (
                                        <div key={unit} className="space-y-1">
                                            <p className="text-sm font-medium">
                                                Trailer {unit}
                                            </p>
                                            {['passenger', 'driver'].map(
                                                (side) => (
                                                    <div
                                                        key={side}
                                                        className="flex flex-wrap items-center gap-2"
                                                    >
                                                        <span className="w-24 text-sm text-muted-foreground capitalize">
                                                            {side}
                                                        </span>
                                                        {manifest.seals
                                                            .filter(
                                                                (seal) =>
                                                                    seal.unit ===
                                                                        unit &&
                                                                    seal.side ===
                                                                        side,
                                                            )
                                                            .map((seal) => (
                                                                <SealBox
                                                                    key={`${seal.id}-${seal.number}`}
                                                                    seal={seal}
                                                                />
                                                            ))}
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    ))}
                </div>
            )}
        </>
    );
}
