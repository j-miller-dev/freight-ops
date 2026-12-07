import { Head, router } from '@inertiajs/react';
import { Check, Pencil, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import PageHeader from '@/components/page-header';
import MovementSheetPaper from '@/components/paperwork/movement-sheet-paper';
import type { MovementSummaryProps } from '@/components/paperwork/movement-sheet-paper';
import { Button } from '@/components/ui/button';
import { HttpError, putJson } from '@/lib/http';

type Props = MovementSummaryProps & { canEdit: boolean };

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

            <MovementSheetPaper
                summary={summary}
                sheet={sheet}
                state={{ editing, get, set, changed }}
            />
        </>
    );
}
