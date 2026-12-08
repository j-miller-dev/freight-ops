import { Head } from '@inertiajs/react';
import { Copy, Printer, Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import DgDiamond from '@/components/loading/dg-diamond';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { postJson } from '@/lib/http';
import {
    getDefaultPrinter,
    isBrowserPrintAvailable,
    printZpl,
} from '@/lib/zebra-browser-print';

type Piece = {
    id: string;
    barcode: string;
    piece_number: number;
    dg_class: string | null;
    un_number: string | null;
};

type SearchResult = {
    connote_number: string;
    sender_name: string | null;
    receiver_name: string | null;
    destination_code: string | null;
    item_count: number;
    pieces: Piece[];
};

export default function PrintLabel() {
    const [connote, setConnote] = useState('');
    const [result, setResult] = useState<SearchResult | null>(null);
    const [searched, setSearched] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [printingId, setPrintingId] = useState<string | null>(null);
    const [fallbackZpl, setFallbackZpl] = useState<string | null>(null);

    async function search() {
        if (!connote.trim()) {
            return;
        }

        setLoading(true);
        setError('');
        setResult(null);

        try {
            const json = await postJson<{ data: SearchResult | null }>(
                '/loading/labels/search',
                { connote },
            );
            setResult(json.data);
            setSearched(true);
        } catch {
            setError('Could not search. Try again.');
        } finally {
            setLoading(false);
        }
    }

    async function print(piece: Piece) {
        setPrintingId(piece.id);

        try {
            const { data } = await postJson<{ data: { zpl: string } }>(
                `/loading/pallets/${piece.id}/label`,
            );

            try {
                if (!(await isBrowserPrintAvailable())) {
                    throw new Error('Browser Print not available');
                }

                const printer = await getDefaultPrinter();
                await printZpl(data.zpl, printer);
                toast.success(
                    `Sent piece ${piece.piece_number} to the printer.`,
                );
            } catch {
                setFallbackZpl(data.zpl);
            }
        } catch {
            toast.error('Could not generate the label. Try again.');
        } finally {
            setPrintingId(null);
        }
    }

    return (
        <>
            <Head title="Reprint a label" />

            <PageHeader
                title="Reprint a label"
                subtitle="For a pallet whose original label is damaged or unreadable"
                backHref="/dashboard"
            />

            <div className="space-y-3">
                <div className="flex gap-2">
                    <Input
                        value={connote}
                        onChange={(event) => setConnote(event.target.value)}
                        onKeyDown={(event) =>
                            event.key === 'Enter' && void search()
                        }
                        placeholder="Connote number"
                        autoCapitalize="characters"
                        autoComplete="off"
                        className="h-14 text-lg"
                    />
                    <Button
                        size="lg"
                        className="h-14 gap-2"
                        onClick={() => void search()}
                        disabled={loading || !connote.trim()}
                    >
                        <Search className="size-5" />
                        {loading ? 'Searching…' : 'Search'}
                    </Button>
                </div>

                {error && <AlertError errors={[error]} />}
            </div>

            {searched && !result && !error && (
                <p className="py-10 text-center text-muted-foreground">
                    No consignment found for that connote.
                </p>
            )}

            {result && (
                <div className="mt-6 space-y-3">
                    <div className="rounded-2xl border bg-card p-4">
                        <p className="font-mono text-lg font-bold">
                            {result.connote_number}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {[result.sender_name, result.destination_code]
                                .filter(Boolean)
                                .join(' → ')}
                        </p>
                    </div>

                    <ul className="space-y-2">
                        {result.pieces.map((piece) => (
                            <li
                                key={piece.id}
                                className="flex items-center gap-3 rounded-2xl border bg-card p-4"
                            >
                                {piece.dg_class && (
                                    <DgDiamond cls={piece.dg_class} />
                                )}

                                <div className="min-w-0 flex-1">
                                    <p className="font-bold">
                                        Piece {piece.piece_number} of{' '}
                                        {result.item_count}
                                    </p>
                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                        {piece.barcode}
                                    </p>
                                </div>

                                <Button
                                    size="lg"
                                    className="gap-2"
                                    onClick={() => void print(piece)}
                                    disabled={printingId === piece.id}
                                >
                                    <Printer className="size-4" />
                                    {printingId === piece.id
                                        ? 'Printing…'
                                        : 'Print'}
                                </Button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <Dialog
                open={fallbackZpl !== null}
                onOpenChange={(open) => !open && setFallbackZpl(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Couldn't reach the printer</DialogTitle>
                        <DialogDescription>
                            Zebra Browser Print isn't running on this device, or
                            couldn't reach the printer. Here's the raw label
                            data to copy or check against the printer
                            connection.
                        </DialogDescription>
                    </DialogHeader>

                    <textarea
                        readOnly
                        value={fallbackZpl ?? ''}
                        className="h-48 w-full rounded-lg border bg-muted p-3 font-mono text-xs"
                    />

                    <DialogFooter>
                        <Button
                            variant="outline"
                            className="gap-2"
                            onClick={() => {
                                void navigator.clipboard.writeText(
                                    fallbackZpl ?? '',
                                );
                                toast.success('Copied.');
                            }}
                        >
                            <Copy className="size-4" />
                            Copy
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
