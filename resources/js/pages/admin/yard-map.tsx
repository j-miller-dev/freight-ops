import { Head, router } from '@inertiajs/react';
import { Plus, Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import YardEditor from '@/components/unload/yard-editor';
import { HttpError, patchJson, postJson } from '@/lib/http';
import { moveArea } from '@/lib/yard-move';
import type { Square } from '@/lib/yard-move';
import type { YardArea } from '@/types/yard';

type Depot = { id: string; code: string; name: string };
type Props = {
    areas: YardArea[];
    depots: Depot[];
    grid: { rows: number; cols: number };
};

type Draft = {
    name: string;
    destination_depot_id: string;
    map_note: string;
    is_active: boolean;
};

function draftFor(area: YardArea): Draft {
    return {
        name: area.name,
        destination_depot_id: area.destination_id ?? '',
        map_note: area.note ?? '',
        is_active: area.is_active,
    };
}

function AreaCard({
    area,
    depots,
    onTakeOff,
}: {
    area: YardArea;
    depots: Depot[];
    onTakeOff: () => void;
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
        <Card className="rounded-3xl shadow-xs">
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
                <div className="flex flex-wrap gap-2">
                    <Button onClick={() => void save()} disabled={saving}>
                        <Save /> {saving ? 'Saving…' : saved ? 'Saved' : 'Save'}
                    </Button>
                    {area.row !== null && (
                        <Button variant="outline" onClick={onTakeOff}>
                            Take off the map
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

export default function AdminYardMap({ areas: saved, depots, grid }: Props) {
    // Shown at once, then replaced by what the server has.
    const [areas, setAreas] = useState(saved);
    const [lastSaved, setLastSaved] = useState(saved);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [moving, setMoving] = useState(false);
    const selected = areas.find((area) => area.id === selectedId);

    if (saved !== lastSaved) {
        setLastSaved(saved);
        setAreas(saved);
    }

    async function move(id: string, to: Square | null, undoable = true) {
        const area = areas.find((candidate) => candidate.id === id);

        if (!area || moving) {
            return;
        }

        const from =
            area.row !== null && area.col !== null
                ? { row: area.row, col: area.col }
                : null;

        if (from?.row === to?.row && from?.col === to?.col) {
            setSelectedId(null);

            return;
        }

        setMoving(true);
        setSelectedId(null);
        setAreas(moveArea(areas, id, to));

        try {
            await postJson(`/admin/yard-map/${id}/move`, {
                row: to?.row ?? null,
                col: to?.col ?? null,
            });
            toast.success(
                `${area.code} ${to ? 'moved' : 'taken off the map'}`,
                {
                    // Moving back also swaps back anything it displaced.
                    action:
                        undoable && from
                            ? {
                                  label: 'Undo',
                                  onClick: () => undo(id, from),
                              }
                            : undefined,
                },
            );
        } catch (caught) {
            toast.error(
                caught instanceof HttpError
                    ? caught.message
                    : 'Could not move it. Check the connection.',
            );
            setAreas(saved);
        } finally {
            setMoving(false);
            router.reload({ only: ['areas'] });
        }
    }

    // Sent straight to the server: the toast outlives this render's state.
    function undo(id: string, to: Square) {
        void postJson(`/admin/yard-map/${id}/move`, to)
            .catch(() => toast.error('Could not undo that move.'))
            .finally(() => router.reload({ only: ['areas'] }));
    }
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
                subtitle="Drag, or tap then tap. Saves as you go."
                backHref="/dashboard"
            />

            <div className="mb-6">
                <YardEditor
                    areas={areas}
                    max={grid}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onMove={(id, to) => void move(id, to)}
                />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                {selected ? (
                    <AreaCard
                        // Re-seed the draft when the saved values change underneath it.
                        key={`${selected.id}-${selected.name}-${selected.destination_id}-${selected.note}-${selected.is_active}`}
                        area={selected}
                        depots={depots}
                        onTakeOff={() => void move(selected.id, null)}
                    />
                ) : (
                    <p className="rounded-3xl border border-dashed p-6 text-sm text-muted-foreground">
                        Tap an area to change its name, destination or hint.
                    </p>
                )}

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
