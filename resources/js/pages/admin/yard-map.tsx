import { Head, router } from '@inertiajs/react';
import { Plus, Save } from 'lucide-react';
import { useState } from 'react';
import AlertError from '@/components/alert-error';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import YardGrid from '@/components/unload/yard-grid';
import { HttpError, patchJson, postJson } from '@/lib/http';
import type { YardArea } from '@/types/yard';

type Depot = { id: string; code: string; name: string };
type Props = { areas: YardArea[]; depots: Depot[] };

type Draft = {
    name: string;
    destination_depot_id: string;
    map_row: string;
    map_col: string;
    map_note: string;
    is_active: boolean;
};

function draftFor(area: YardArea): Draft {
    return {
        name: area.name,
        destination_depot_id: area.destination_id ?? '',
        map_row: area.row?.toString() ?? '',
        map_col: area.col?.toString() ?? '',
        map_note: area.note ?? '',
        is_active: area.is_active,
    };
}

function AreaCard({
    area,
    depots,
    onFocus,
}: {
    area: YardArea;
    depots: Depot[];
    onFocus: () => void;
}) {
    const [draft, setDraft] = useState(() => draftFor(area));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);

    function set<K extends keyof Draft>(key: K, value: Draft[K]) {
        setDraft((current) => ({ ...current, [key]: value }));
        setSaved(false);
    }

    async function save() {
        setSaving(true);
        setError('');

        try {
            await patchJson(`/admin/yard-map/${area.id}`, {
                name: draft.name,
                ...(area.type === 'bay'
                    ? {
                          destination_depot_id:
                              draft.destination_depot_id || null,
                      }
                    : {}),
                map_row: draft.map_row === '' ? null : Number(draft.map_row),
                map_col: draft.map_col === '' ? null : Number(draft.map_col),
                map_note: draft.map_note || null,
                is_active: draft.is_active,
            });
            setSaved(true);
            router.reload({ only: ['areas'] });
        } catch (caught) {
            setError(
                caught instanceof HttpError
                    ? caught.message
                    : 'Could not save this area.',
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <Card className="rounded-3xl shadow-xs" onFocus={onFocus}>
            <CardHeader>
                <CardTitle className="flex items-baseline justify-between text-base">
                    <span>{area.code}</span>
                    <span className="text-xs font-normal text-muted-foreground">
                        {area.type_label}
                    </span>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
                <Input
                    value={draft.name}
                    onChange={(event) => set('name', event.target.value)}
                    aria-label={`${area.code} name`}
                />
                {area.type === 'bay' && (
                    <select
                        value={draft.destination_depot_id}
                        onChange={(event) =>
                            set('destination_depot_id', event.target.value)
                        }
                        aria-label={`${area.code} destination`}
                        className="h-10 w-full rounded-md border bg-background px-3"
                    >
                        <option value="">Takes no destination</option>
                        {depots.map((depot) => (
                            <option key={depot.id} value={depot.id}>
                                {depot.code} · {depot.name}
                            </option>
                        ))}
                    </select>
                )}
                <div className="grid grid-cols-2 gap-2">
                    <Input
                        inputMode="numeric"
                        placeholder="Row"
                        value={draft.map_row}
                        onChange={(event) => set('map_row', event.target.value)}
                        aria-label={`${area.code} map row`}
                    />
                    <Input
                        inputMode="numeric"
                        placeholder="Column"
                        value={draft.map_col}
                        onChange={(event) => set('map_col', event.target.value)}
                        aria-label={`${area.code} map column`}
                    />
                </div>
                <Input
                    placeholder="Hint for runners, e.g. past the scaler hut"
                    value={draft.map_note}
                    onChange={(event) => set('map_note', event.target.value)}
                    aria-label={`${area.code} hint`}
                />
                <label className="flex items-center gap-2">
                    <input
                        type="checkbox"
                        checked={draft.is_active}
                        onChange={(event) =>
                            set('is_active', event.target.checked)
                        }
                    />
                    In use
                </label>
                {error && <AlertError errors={[error]} />}
                <Button onClick={() => void save()} disabled={saving}>
                    <Save /> {saving ? 'Saving…' : saved ? 'Saved' : 'Save'}
                </Button>
            </CardContent>
        </Card>
    );
}

export default function AdminYardMap({ areas, depots }: Props) {
    const [focusId, setFocusId] = useState<string | null>(null);
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [adding, setAdding] = useState(false);
    const [addError, setAddError] = useState('');

    async function addBay() {
        setAdding(true);
        setAddError('');

        try {
            await postJson('/admin/yard-map', { code, name, type: 'bay' });
            setCode('');
            setName('');
            router.reload({ only: ['areas'] });
        } catch (caught) {
            setAddError(
                caught instanceof HttpError
                    ? caught.message
                    : 'Could not add the bay.',
            );
        } finally {
            setAdding(false);
        }
    }

    return (
        <>
            <Head title="Yard map" />
            <PageHeader
                title="Yard map"
                subtitle="Move a bay, change where it sends freight, or add one. Runners see it straight away."
                backHref="/dashboard"
            />

            <div className="mb-6">
                <YardGrid
                    areas={areas}
                    highlightId={focusId}
                    onSelect={(area) => setFocusId(area.id)}
                />
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {areas.map((area) => (
                    <AreaCard
                        // Re-seed the draft when the saved values change underneath it.
                        key={`${area.id}-${area.name}-${area.destination_id}-${area.row}-${area.col}-${area.note}-${area.is_active}`}
                        area={area}
                        depots={depots}
                        onFocus={() => setFocusId(area.id)}
                    />
                ))}

                <Card className="rounded-3xl border-dashed shadow-xs">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Plus className="size-5" /> Add a bay
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <Input
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            placeholder="Code, e.g. ADL01"
                            aria-label="New bay code"
                        />
                        <Input
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Name, e.g. Adelaide bay"
                            aria-label="New bay name"
                        />
                        {addError && <AlertError errors={[addError]} />}
                        <Button
                            onClick={() => void addBay()}
                            disabled={adding || code === '' || name === ''}
                        >
                            <Plus /> Add bay
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
