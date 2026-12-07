import { router } from '@inertiajs/react';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import AlertError from '@/components/alert-error';
import DgDiamond from '@/components/loading/dg-diamond';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatWeight } from '@/lib/format-weight';
import { HttpError, patchJson, postJson } from '@/lib/http';
import type { DgWeight } from '@/types/loading';

export type DgPallet = {
    id: string;
    barcode: string;
    connote_number: string;
    dg_class: string;
    un_number: string | null;
    proper_shipping_name: string | null;
    dg_quantity_kg: number | null;
};

type ImportResult = {
    updated: number;
    quantities: Record<string, number>;
    unmatched: string[];
    ambiguous: string[];
    invalid: string[];
};

export default function DgQuantitiesCard({
    manifestId,
    dgItems,
    dgWeight,
}: {
    manifestId: string;
    dgItems: DgPallet[];
    dgWeight: DgWeight;
}) {
    // What has been typed for each dangerous goods pallet, keyed by pallet.
    const [quantities, setQuantities] = useState<Record<string, string>>(() =>
        Object.fromEntries(
            dgItems.map((item) => [
                item.id,
                item.dg_quantity_kg?.toString() ?? '',
            ]),
        ),
    );
    const [savingQuantity, setSavingQuantity] = useState<string | null>(null);
    const [quantityError, setQuantityError] = useState('');

    const [importText, setImportText] = useState('');
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);
    const [importError, setImportError] = useState('');

    async function importQuantities() {
        setImporting(true);
        setImportError('');
        setImportResult(null);

        try {
            const response = await postJson<{ data: ImportResult }>(
                `/admin/manifests/${manifestId}/dg-import`,
                { rows: importText },
            );
            setImportResult(response.data);
            // Show the imported quantities in the rows below straight away.
            setQuantities((current) => ({
                ...current,
                ...Object.fromEntries(
                    Object.entries(response.data.quantities).map(([id, kg]) => [
                        id,
                        String(kg),
                    ]),
                ),
            }));
            router.reload({ only: ['dg_weight', 'dg_items'] });
        } catch (error) {
            setImportError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not import the quantities.',
            );
        } finally {
            setImporting(false);
        }
    }

    function loadFile(file: File | undefined) {
        if (file) {
            void file.text().then(setImportText);
        }
    }

    async function saveQuantity(item: DgPallet) {
        const typed = (quantities[item.id] ?? '').trim();
        const next = typed === '' ? null : Number(typed);

        if (next !== null && (!Number.isInteger(next) || next < 0)) {
            setQuantityError('Enter the quantity in whole kilograms.');

            return;
        }

        if (next === item.dg_quantity_kg) {
            return;
        }

        setSavingQuantity(item.id);
        setQuantityError('');

        try {
            await patchJson(
                `/admin/manifests/${manifestId}/pallets/${item.id}/dg-quantity`,
                { dg_quantity_kg: next },
            );
            // The banner and totals are computed on the server, so ask again.
            router.reload({ only: ['dg_weight', 'dg_items'] });
        } catch (error) {
            setQuantityError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not save the quantity.',
            );
        } finally {
            setSavingQuantity(null);
        }
    }

    return (
        <Card className="rounded-3xl shadow-xs">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldAlert className="size-5 text-muted-foreground" />
                    Dangerous goods quantity
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                    Enter how much dangerous goods each pallet carries, from the
                    DG paperwork. This is not the pallet's weight. The over{' '}
                    {formatWeight(dgWeight.threshold_kg)} prompt only counts
                    what has been entered here.
                </p>
                <ul className="divide-y">
                    {dgItems.map((item) => (
                        <li
                            key={item.id}
                            className="flex flex-wrap items-center gap-3 py-2 text-sm"
                        >
                            <DgDiamond cls={item.dg_class} size={26} />
                            <span className="min-w-0 flex-1">
                                <span className="block font-semibold">
                                    {item.connote_number}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {[item.un_number, item.proper_shipping_name]
                                        .filter(Boolean)
                                        .join(' · ') ||
                                        `Class ${item.dg_class}`}
                                </span>
                            </span>
                            <span className="flex items-center gap-2">
                                <Input
                                    inputMode="numeric"
                                    value={quantities[item.id] ?? ''}
                                    onChange={(event) =>
                                        setQuantities((current) => ({
                                            ...current,
                                            [item.id]: event.target.value,
                                        }))
                                    }
                                    onBlur={() => void saveQuantity(item)}
                                    placeholder="Not entered"
                                    disabled={savingQuantity === item.id}
                                    aria-label={`DG quantity in kg for ${item.connote_number}`}
                                    className="h-9 w-32 rounded-xl text-right"
                                />
                                <span className="text-muted-foreground">
                                    kg
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
                {quantityError && <AlertError errors={[quantityError]} />}

                <div className="space-y-2 border-t pt-4">
                    <p className="text-sm font-medium">
                        Import from the paperwork
                    </p>
                    <p className="text-xs text-muted-foreground">
                        One line per pallet: the pallet barcode (or the connote,
                        if it has a single DG pallet here), then the quantity in
                        kg. Paste it or choose a CSV or text file.
                    </p>
                    <Textarea
                        value={importText}
                        onChange={(event) => setImportText(event.target.value)}
                        rows={4}
                        placeholder={'PAL0001234, 250\nCN123456, 40 kg'}
                        aria-label="DG paperwork lines"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            onClick={() => void importQuantities()}
                            disabled={importing || importText.trim() === ''}
                        >
                            {importing ? 'Importing…' : 'Import quantities'}
                        </Button>
                        <input
                            type="file"
                            accept=".csv,.txt,text/csv,text/plain"
                            onChange={(event) =>
                                loadFile(event.target.files?.[0])
                            }
                            aria-label="Choose a paperwork file"
                            className="text-sm"
                        />
                    </div>
                    {importError && <AlertError errors={[importError]} />}
                    {importResult && (
                        <div className="space-y-1 rounded-xl bg-muted px-3 py-2 text-sm">
                            <p className="font-medium">
                                {importResult.updated}{' '}
                                {importResult.updated === 1
                                    ? 'pallet'
                                    : 'pallets'}{' '}
                                updated
                            </p>
                            {importResult.ambiguous.length > 0 && (
                                <p className="text-warning-foreground">
                                    More than one DG pallet for:{' '}
                                    {importResult.ambiguous.join(', ')}. Use the
                                    pallet barcodes for these.
                                </p>
                            )}
                            {importResult.unmatched.length > 0 && (
                                <p className="text-warning-foreground">
                                    Not a DG pallet on this trailer:{' '}
                                    {importResult.unmatched.join(', ')}
                                </p>
                            )}
                            {importResult.invalid.length > 0 && (
                                <p className="text-warning-foreground">
                                    Could not read a quantity in:{' '}
                                    {importResult.invalid.join(' | ')}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
