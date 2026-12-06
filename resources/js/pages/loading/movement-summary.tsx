import { Head, router } from '@inertiajs/react';
import { Check, Pencil, Printer, X } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { HttpError, putJson } from '@/lib/http';
import { cn } from '@/lib/utils';

type EquipmentRow = { key: string; code: string; label: string };
type Line = { key: string; label: string };
type SealRow = { unit: string; side: string; number: string };

type Sheet = {
    manifest_id: string;
    status: string;
    auto: Record<string, string>;
    saved: Record<string, string>;
    pallets_loaded: number;
    equipment: EquipmentRow[];
    compliance: Line[];
    documents: Line[];
    seals: SealRow[];
};

type DgRow = {
    barcode: string;
    dg_class: string;
    un_number: string | null;
    proper_shipping_name: string | null;
    connote_number: string;
    position: {
        unit: number;
        row: number;
        side: string;
        level: string;
    } | null;
};

type Props = {
    summary: { manifest_number: string; dg_items: DgRow[] };
    sheet: Sheet;
    canEdit: boolean;
};

const PART =
    'mb-1 mt-4 border-b-2 border-foreground/70 pb-0.5 text-sm font-bold tracking-tight';
const CELL = 'border px-1.5 py-1';

type SheetState = {
    editing: boolean;
    get: (key: string) => string;
    set: (key: string, value: string) => void;
    changed: (key: string) => boolean;
};

const SheetContext = createContext<SheetState>({
    editing: false,
    get: () => '',
    set: () => undefined,
    changed: () => false,
});

// One box: text on paper, an input while editing.
function Box({
    k,
    className,
    align = 'left',
}: {
    k: string;
    className?: string;
    align?: 'left' | 'center';
}) {
    const { editing, get, set, changed } = useContext(SheetContext);

    return editing ? (
        <input
            value={get(k)}
            onChange={(event) => set(k, event.target.value)}
            aria-label={k}
            className={cn(
                'h-8 w-full rounded border bg-background px-1.5 text-sm',
                changed(k) && 'border-primary',
                align === 'center' && 'text-center',
                className,
            )}
        />
    ) : (
        <span
            className={cn(
                'block min-h-5 font-medium',
                align === 'center' && 'text-center',
                className,
            )}
        >
            {get(k)}
        </span>
    );
}

function Field({ k, label }: { k: string; label: string }) {
    return (
        <div className="grid grid-cols-[8.5rem_1fr] items-center gap-2 border-b py-1">
            <span className="text-xs text-muted-foreground">{label}</span>
            <Box k={k} />
        </div>
    );
}

function YesNo({ k }: { k: string }) {
    const { editing, get, set, changed } = useContext(SheetContext);
    const value = get(k);

    return (
        <>
            {(['Y', 'N', 'NA'] as const).map((option) => (
                <td key={option} className={cn(CELL, 'w-10 text-center')}>
                    <button
                        type="button"
                        disabled={!editing}
                        onClick={() => set(k, value === option ? '' : option)}
                        aria-label={`${k} ${option}`}
                        aria-pressed={value === option}
                        className={cn(
                            'inline-flex size-6 items-center justify-center rounded border text-[10px]',
                            value === option
                                ? 'border-foreground bg-foreground text-background'
                                : 'border-foreground/20 text-muted-foreground',
                            !editing && 'cursor-default',
                            editing && changed(k) && 'ring-1 ring-primary',
                        )}
                    >
                        {value === option ? (
                            <Check className="size-4" />
                        ) : option === 'NA' ? (
                            'N/A'
                        ) : (
                            option
                        )}
                    </button>
                </td>
            ))}
        </>
    );
}

function Table({ children }: { children: ReactNode }) {
    return <table className="w-full border-collapse text-xs">{children}</table>;
}

// The paper Linehaul Movement Summary. Everything the app knows is already
// filled in; a scaler, supervisor or admin can change any box, and put the
// app's own figure back by clearing it to match.
export default function MovementSummary({ summary, sheet, canEdit }: Props) {
    const [editing, setEditing] = useState(false);
    const [edits, setEdits] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const get = (key: string): string =>
        edits[key] ?? sheet.saved[key] ?? sheet.auto[key] ?? '';
    const changed = (key: string): boolean =>
        key in edits
            ? edits[key] !== (sheet.auto[key] ?? '')
            : key in sheet.saved;

    function set(key: string, value: string) {
        setEdits((current) => ({ ...current, [key]: value }));
    }

    async function save() {
        const data: Record<string, string | null> = {};

        for (const [key, value] of Object.entries(edits)) {
            const autoValue = sheet.auto[key] ?? '';

            if (value === autoValue) {
                if (key in sheet.saved) {
                    data[key] = null;
                }
            } else {
                data[key] = value;
            }
        }

        if (Object.keys(data).length === 0) {
            setEditing(false);
            setEdits({});

            return;
        }

        setSaving(true);

        try {
            await putJson(
                `/loading/manifests/${sheet.manifest_id}/movement-sheet`,
                { data },
            );
            router.reload({
                only: ['sheet'],
                onSuccess: () => {
                    setEdits({});
                    setEditing(false);
                },
            });
        } catch (error) {
            toast.error(
                error instanceof HttpError
                    ? error.message
                    : 'Could not save the sheet.',
            );
        } finally {
            setSaving(false);
        }
    }

    const pallets = (direction: 'out' | 'in', columns: [string, string][]) => (
        <Table>
            <thead>
                <tr className="bg-muted/50">
                    <th className={cn(CELL, 'text-left')}>
                        {direction === 'out' ? 'Outbound' : 'Inbound'} pallet
                        count
                    </th>
                    {columns.map(([key, label]) => (
                        <th key={key} className={cn(CELL, 'w-16')}>
                            {label}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {(
                    [
                        ['total', 'Total physical count (incl. dunnage)'],
                        ['dunnage', 'Dunnage pallets used on load'],
                    ] as const
                ).map(([row, label]) => (
                    <tr key={row}>
                        <td className={CELL}>{label}</td>
                        {columns.map(([key]) => (
                            <td key={key} className={CELL}>
                                <Box
                                    k={`pal_${direction}_${row}_${key}`}
                                    align="center"
                                />
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    const equipment = (direction: 'out' | 'in') => (
        <Table>
            <thead>
                <tr className="bg-muted/50">
                    <th className={cn(CELL, 'text-left')} colSpan={2}>
                        {direction === 'out' ? 'Outbound' : 'Inbound'} ancillary
                        equipment count
                    </th>
                </tr>
            </thead>
            <tbody>
                {sheet.equipment.map((item) => (
                    <tr key={item.key}>
                        <td className={CELL}>
                            {item.label}
                            {item.code && (
                                <span className="text-muted-foreground">
                                    {' '}
                                    ({item.code})
                                </span>
                            )}
                        </td>
                        <td className={cn(CELL, 'w-16')}>
                            <Box
                                k={`eq_${direction}_${item.key}`}
                                align="center"
                            />
                        </td>
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    const checks = (lines: Line[], heading: string) => (
        <Table>
            <thead>
                <tr className="bg-muted/50">
                    <th className={cn(CELL, 'text-left')}>{heading}</th>
                    <th className={CELL} colSpan={3}>
                        Y, N, N/A
                    </th>
                    <th className={cn(CELL, 'w-1/4 text-left')}>Comment</th>
                </tr>
            </thead>
            <tbody>
                {lines.map((line) => (
                    <tr key={line.key}>
                        <td className={CELL}>{line.label}</td>
                        <YesNo k={line.key} />
                        <td className={CELL}>
                            <Box k={`${line.key}_comment`} />
                        </td>
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    return (
        <>
            <Head title={`Movement summary ${summary.manifest_number}`} />
            <div className="print:hidden">
                <PageHeader
                    title="Movement summary"
                    subtitle={summary.manifest_number}
                    actions={
                        <div className="flex gap-2">
                            {canEdit && !editing && (
                                <Button
                                    variant="outline"
                                    onClick={() => setEditing(true)}
                                >
                                    <Pencil /> Edit
                                </Button>
                            )}
                            {editing && (
                                <>
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            setEditing(false);
                                            setEdits({});
                                        }}
                                        disabled={saving}
                                    >
                                        <X /> Cancel
                                    </Button>
                                    <Button
                                        onClick={() => void save()}
                                        disabled={saving}
                                    >
                                        <Check />
                                        {saving ? 'Saving…' : 'Save'}
                                    </Button>
                                </>
                            )}
                            {!editing && (
                                <Button onClick={() => window.print()}>
                                    <Printer /> Print
                                </Button>
                            )}
                        </div>
                    }
                />
                {editing && (
                    <p className="mb-3 text-sm text-muted-foreground">
                        Change any box. A box with a blue edge differs from what
                        the app filled in. Clear it back to the app's value to
                        use the app's figure again.
                    </p>
                )}
            </div>

            <SheetContext.Provider value={{ editing, get, set, changed }}>
                <div className="mx-auto max-w-4xl space-y-1 rounded-3xl border bg-card p-5 text-sm print:max-w-none print:rounded-none print:border-0 print:p-0">
                    <div className="flex items-end justify-between border-b-2 border-foreground pb-1">
                        <p className="text-xl font-bold tracking-tight">
                            Linehaul Movement Summary
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {summary.manifest_number}
                            {sheet.status !== 'open' && ` · ${sheet.status}`}
                        </p>
                    </div>

                    <p className={PART}>Part A: Linehaul Movement Details</p>
                    <div className="grid gap-x-6 sm:grid-cols-2 print:grid-cols-2">
                        <Field k="origin" label="Origin" />
                        <Field k="destination" label="Destination" />
                        <Field k="carrier" label="Carrier" />
                        <Field k="driver" label="Driver" />
                        <Field k="prime_mover" label="Prime mover" />
                        <Field k="weighbridge" label="Weighbridge (kg)" />
                        <Field k="depart_date" label="Depart date" />
                        <Field k="etd" label="ETD" />
                        <Field k="lsd_cost" label="Manual LSD cost $" />
                        <Field
                            k="trailer_dolly"
                            label="Trailer & dolly equip"
                        />
                        <Field k="config" label="Config" />
                        <Field k="phone" label="Phone" />
                        <Field k="manifest_no" label="Manifest no." />
                        <Field k="seal_numbers" label="Seal numbers" />
                    </div>

                    <p className={PART}>
                        Part B: Pallet and Ancillary Equipment Counts
                    </p>
                    <div className="mb-2 flex items-center gap-2 text-xs">
                        <button
                            type="button"
                            disabled={!editing}
                            onClick={() =>
                                set(
                                    'direct_drop',
                                    get('direct_drop') === 'Y' ? '' : 'Y',
                                )
                            }
                            aria-pressed={get('direct_drop') === 'Y'}
                            aria-label="Direct customer drop"
                            className={cn(
                                'inline-flex size-5 items-center justify-center rounded border',
                                get('direct_drop') === 'Y'
                                    ? 'border-foreground bg-foreground text-background'
                                    : 'border-foreground/30',
                            )}
                        >
                            {get('direct_drop') === 'Y' && (
                                <Check className="size-4" />
                            )}
                        </button>
                        This linehaul movement includes a direct customer drop
                        (please complete a Direct Drop form for pallets)
                    </div>

                    <Table>
                        <thead>
                            <tr className="bg-muted/50">
                                <th className={cn(CELL, 'w-16 text-left')}>
                                    Load
                                </th>
                                <th className={cn(CELL, 'text-left')}>
                                    Origin
                                </th>
                                <th className={cn(CELL, 'text-left')}>
                                    Destination
                                </th>
                                <th className={cn(CELL, 'text-left')}>ETA</th>
                            </tr>
                        </thead>
                        <tbody>
                            {[1, 2, 3].map((load) => (
                                <tr key={load}>
                                    <td className={CELL}>Load {load}</td>
                                    <td className={CELL}>
                                        <Box k={`load${load}_origin`} />
                                    </td>
                                    <td className={CELL}>
                                        <Box k={`load${load}_destination`} />
                                    </td>
                                    <td className={CELL}>
                                        <Box k={`load${load}_eta`} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>

                    <div className="mt-3 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                        <div className="space-y-2">
                            {pallets('out', [
                                ['chep', 'CHEP'],
                                ['loscam', 'Loscam'],
                            ])}
                            <p className="text-xs text-muted-foreground">
                                Pallets scanned onto this manifest:{' '}
                                <span className="font-semibold text-foreground">
                                    {sheet.pallets_loaded}
                                </span>
                            </p>
                            {equipment('out')}
                        </div>
                        <div className="space-y-2">
                            {pallets('in', [
                                ['chep', 'CHEP'],
                                ['loscam', 'Loscam'],
                                ['chep_var', 'CHEP var'],
                                ['losc_var', 'Losc var'],
                            ])}
                            {equipment('in')}
                        </div>
                    </div>

                    <p className={PART}>
                        Part C: Outbound, Operations Compliance Checks (Y, N,
                        N/A)
                    </p>
                    {checks(
                        sheet.compliance,
                        'Indicate required documents completed in full and are compliant',
                    )}

                    <p className={PART}>
                        Part D: Outbound Freight Office / Administration
                        Checklist
                    </p>
                    {checks(
                        sheet.documents,
                        'The following documents included with outbound load paperwork',
                    )}

                    <div className="mt-4 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                        <Table>
                            <thead>
                                <tr className="bg-muted/50">
                                    <th
                                        className={cn(CELL, 'text-left')}
                                        colSpan={2}
                                    >
                                        Night log times
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {[
                                    [
                                        'night_load_completion',
                                        'Load completion',
                                    ],
                                    ['night_manifest_ready', 'Manifest ready'],
                                    [
                                        'night_paperwork_collected',
                                        'Paperwork collected',
                                    ],
                                    ['night_depart_time', 'Depart time'],
                                ].map(([key, label]) => (
                                    <tr key={key}>
                                        <td className={CELL}>{label}</td>
                                        <td className={CELL}>
                                            <Box k={key} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                        <div className="space-y-2">
                            <Field
                                k="parts_bc_by"
                                label="Parts B & C completed by"
                            />
                            <Field k="part_d_by" label="Part D completed by" />
                        </div>
                    </div>

                    {sheet.seals.length > 0 && (
                        <div className="break-inside-avoid pt-2">
                            <p className={PART}>Seal record</p>
                            <Table>
                                <tbody>
                                    {Array.from(
                                        new Set(
                                            sheet.seals.map(
                                                (seal) => seal.unit,
                                            ),
                                        ),
                                    ).flatMap((unit) =>
                                        ['passenger', 'driver'].map((side) => (
                                            <tr key={`${unit}-${side}`}>
                                                <td
                                                    className={cn(CELL, 'w-40')}
                                                >
                                                    Trailer {unit} ·{' '}
                                                    <span className="capitalize">
                                                        {side}
                                                    </span>
                                                </td>
                                                <td
                                                    className={cn(
                                                        CELL,
                                                        'font-mono',
                                                    )}
                                                >
                                                    {sheet.seals
                                                        .filter(
                                                            (seal) =>
                                                                seal.unit ===
                                                                    unit &&
                                                                seal.side ===
                                                                    side,
                                                        )
                                                        .map(
                                                            (seal) =>
                                                                seal.number,
                                                        )
                                                        .join('   ')}
                                                </td>
                                            </tr>
                                        )),
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    )}

                    {summary.dg_items.length > 0 && (
                        <div className="break-inside-avoid pt-2">
                            <p className={PART}>
                                Dangerous goods on board: where to find them
                            </p>
                            <Table>
                                <thead>
                                    <tr className="bg-muted/50 text-left">
                                        <th className={CELL}>Connote</th>
                                        <th className={CELL}>Class</th>
                                        <th className={CELL}>UN / name</th>
                                        <th className={CELL}>Position</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {summary.dg_items.map((item) => (
                                        <tr key={item.barcode}>
                                            <td className={CELL}>
                                                {item.connote_number}
                                            </td>
                                            <td className={CELL}>
                                                {item.dg_class}
                                            </td>
                                            <td className={CELL}>
                                                {[
                                                    item.un_number,
                                                    item.proper_shipping_name,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ') || '-'}
                                            </td>
                                            <td className={CELL}>
                                                {item.position
                                                    ? `Unit ${item.position.unit} · row ${item.position.row} · ${item.position.side} · ${item.position.level}`
                                                    : 'Not placed'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    )}
                </div>
            </SheetContext.Provider>
        </>
    );
}
