import { Head, router } from '@inertiajs/react';
import { Clock, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Level = 'priority' | 'standard' | 'can_wait';

type Flag = {
    id: string;
    sender_name: string;
    level: Level;
    can_wait_days: number | null;
    overdue_after_hours: number | null;
    note: string | null;
    overdue_after_minutes: number;
};

type Props = {
    flags: Flag[];
    recent_senders: { sender_name: string; consignments: number }[];
    levels: { value: Level; label: string }[];
    defaults: Record<Level, number>;
    status: string | null;
};

const BADGE: Record<Level, string> = {
    priority: 'bg-amber-500 text-white',
    standard: 'bg-muted text-foreground',
    can_wait:
        'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100',
};

function hours(minutes: number): string {
    return minutes % 1440 === 0 && minutes >= 2880
        ? `${minutes / 1440} days`
        : `${Math.round(minutes / 60)} hours`;
}

// Customer flags: who goes ahead, and whose stock can sit for a day or two.
// Freight from a flagged customer carries the flag through the loading screens
// and turns red when it has waited longer than its allowance.
export default function Flags({
    flags,
    recent_senders: recent,
    levels,
    defaults,
    status,
}: Props) {
    const [name, setName] = useState('');
    const [level, setLevel] = useState<Level>('priority');
    const [days, setDays] = useState('2');
    const [overdue, setOverdue] = useState('');
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);

    function save(senderName: string, chosen: Level) {
        router.post(
            '/admin/flags',
            {
                sender_name: senderName,
                level: chosen,
                can_wait_days: chosen === 'can_wait' ? Number(days) || 2 : null,
                overdue_after_hours: overdue === '' ? null : Number(overdue),
                note: note.trim() === '' ? null : note.trim(),
            },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => {
                    setName('');
                    setNote('');
                    setOverdue('');
                },
                onError: (errors) =>
                    toast.error(Object.values(errors)[0] ?? 'Could not save.'),
            },
        );
    }

    function remove(flag: Flag) {
        if (
            window.confirm(
                `Take the flag off ${flag.sender_name}? They go back to standard.`,
            )
        ) {
            router.delete(`/admin/flags/${flag.id}`, { preserveScroll: true });
        }
    }

    return (
        <>
            <Head title="Customer flags" />
            <PageHeader
                title="Customer flags"
                subtitle="Give a customer a priority flag, or mark their stock as able to wait."
                backHref="/dashboard"
            />

            <section className="mb-6 space-y-3 rounded-3xl border bg-card p-4">
                <p className="font-semibold">Add or change a customer</p>
                <div className="flex flex-wrap items-end gap-3">
                    <label className="min-w-64 flex-1 text-sm">
                        <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Customer (sender name, as on the label)
                        </span>
                        <input
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            list="recent-senders"
                            className="h-10 w-full rounded-md border bg-background px-3"
                        />
                        <datalist id="recent-senders">
                            {recent.map((sender) => (
                                <option
                                    key={sender.sender_name}
                                    value={sender.sender_name}
                                />
                            ))}
                        </datalist>
                    </label>
                    <label className="text-sm">
                        <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Treat as
                        </span>
                        <select
                            value={level}
                            onChange={(event) =>
                                setLevel(event.target.value as Level)
                            }
                            className="h-10 rounded-md border bg-background px-3"
                        >
                            {levels.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    {level === 'can_wait' && (
                        <label className="text-sm">
                            <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                Can wait (days)
                            </span>
                            <input
                                type="number"
                                min={1}
                                max={14}
                                value={days}
                                onChange={(event) =>
                                    setDays(event.target.value)
                                }
                                className="h-10 w-24 rounded-md border bg-background px-3"
                            />
                        </label>
                    )}
                    <label className="text-sm">
                        <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Overdue after (hours, optional)
                        </span>
                        <input
                            type="number"
                            min={1}
                            max={336}
                            value={overdue}
                            placeholder={String(defaults[level])}
                            onChange={(event) => setOverdue(event.target.value)}
                            className="h-10 w-32 rounded-md border bg-background px-3"
                        />
                    </label>
                    <label className="min-w-48 flex-1 text-sm">
                        <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Note (optional)
                        </span>
                        <input
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            maxLength={255}
                            className="h-10 w-full rounded-md border bg-background px-3"
                        />
                    </label>
                    <Button
                        onClick={() => save(name, level)}
                        disabled={busy || name.trim() === ''}
                    >
                        <Plus /> Save
                    </Button>
                </div>
                {status && (
                    <p className="text-sm font-medium text-success">{status}</p>
                )}
                <p className="text-sm text-muted-foreground">
                    Priority customers sit directly under must travel on the
                    loader&apos;s next-up list and are badged. Stock freight
                    sits lower and is badged quietly. Anyone not listed is
                    standard. Freight turns red once it has waited longer than
                    its allowance (priority {defaults.priority}h, standard{' '}
                    {defaults.standard}h, stock {defaults.can_wait}h unless you
                    set days).
                </p>
            </section>

            {recent.length > 0 && (
                <section className="mb-6 space-y-2 rounded-3xl border bg-card p-4">
                    <p className="font-semibold">
                        Recent customers with no flag
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {recent.map((sender) => (
                            <button
                                key={sender.sender_name}
                                type="button"
                                onClick={() => setName(sender.sender_name)}
                                className="rounded-full border px-3 py-1.5 text-sm hover:bg-accent"
                            >
                                {sender.sender_name}
                                <span className="ml-1.5 text-xs text-muted-foreground">
                                    {sender.consignments}
                                </span>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            <section className="rounded-3xl border bg-card p-4">
                <p className="mb-2 font-semibold">
                    Flagged customers ({flags.length})
                </p>
                {flags.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                        No customers are flagged yet.
                    </p>
                ) : (
                    <ul>
                        {flags.map((flag) => (
                            <li
                                key={flag.id}
                                className="flex flex-wrap items-center gap-3 border-t py-3 first:border-t-0"
                            >
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold',
                                        BADGE[flag.level],
                                    )}
                                >
                                    {flag.level === 'priority' && (
                                        <Star className="size-3.5" />
                                    )}
                                    {levels.find((l) => l.value === flag.level)
                                        ?.label ?? flag.level}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block font-semibold">
                                        {flag.sender_name}
                                    </span>
                                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                        <Clock className="size-3" />
                                        Overdue after{' '}
                                        {hours(flag.overdue_after_minutes)}
                                        {flag.note && ` · ${flag.note}`}
                                    </span>
                                </span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setName(flag.sender_name);
                                        setLevel(flag.level);
                                        setDays(
                                            String(flag.can_wait_days ?? 2),
                                        );
                                        setOverdue(
                                            flag.overdue_after_hours === null
                                                ? ''
                                                : String(
                                                      flag.overdue_after_hours,
                                                  ),
                                        );
                                        setNote(flag.note ?? '');
                                        window.scrollTo({ top: 0 });
                                    }}
                                >
                                    Edit
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => remove(flag)}
                                >
                                    <Trash2 /> Remove
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </>
    );
}
