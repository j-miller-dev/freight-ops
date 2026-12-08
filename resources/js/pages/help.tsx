import { Head } from '@inertiajs/react';
import {
    Apple,
    Clock,
    Container,
    PauseCircle,
    Split,
    Star,
    TriangleAlert,
} from 'lucide-react';
import type { ReactNode } from 'react';
import DgDiamond from '@/components/loading/dg-diamond';
import PageHeader from '@/components/page-header';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';

type Entry = { look: ReactNode; text: string };

// The same shapes and colours as on the loading screens, so what is read here
// is what is seen there.
function Chip({
    className,
    children,
}: {
    className: string;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold',
                className,
            )}
        >
            {children}
        </span>
    );
}

const SECTIONS: { title: string; entries: Entry[] }[] = [
    {
        title: 'How urgent it is',
        entries: [
            {
                look: (
                    <Chip className="bg-destructive text-white">
                        MUST TRAVEL
                    </Chip>
                ),
                text: 'Has to go. First in Next up, and the supervisor is told if it is not loaded 2 hours before the last trailer.',
            },
            {
                look: (
                    <>
                        <Chip className="bg-destructive text-white">P1</Chip>
                        <Chip className="bg-orange-500 text-white">P2</Chip>
                        <Chip className="bg-warning text-warning-foreground">
                            P3
                        </Chip>
                        <Chip className="bg-muted">P4</Chip>
                    </>
                ),
                text: 'Order in Next up, P1 first. Worked out from the service, the customer, departure time, splits and time waiting.',
            },
            {
                look: (
                    <Chip className="bg-amber-500 text-white">
                        <Star className="size-3" /> Priority
                    </Chip>
                ),
                text: 'A customer whose freight goes ahead.',
            },
            {
                look: (
                    <Chip className="bg-destructive text-white">
                        <Clock className="size-3" /> Overdue
                    </Chip>
                ),
                text: 'Waited longer than allowed. Usually 6 hours for priority, 24 standard, 48 for can wait.',
            },
            {
                look: (
                    <Chip className="bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                        Can wait
                    </Chip>
                ),
                text: 'Stock freight. Load more urgent freight first.',
            },
            {
                look: (
                    <Chip className="bg-secondary text-secondary-foreground">
                        <PauseCircle className="size-3" /> Hold
                    </Chip>
                ),
                text: 'Held back on purpose. Left out of Next up.',
            },
        ],
    },
    {
        title: 'What it is',
        entries: [
            {
                look: (
                    <>
                        <DgDiamond cls="3" size={30} />
                        <DgDiamond cls="6.1" size={30} />
                        <DgDiamond cls="8" size={30} />
                    </>
                ),
                text: 'Dangerous goods, with the class number. Place it on the DG map.',
            },
            {
                look: <Apple className="size-7 text-success" />,
                text: 'Food. Keep it apart from class 6.1 and class 8.',
            },
            {
                look: (
                    <Chip className="border bg-card">
                        <Container className="size-3" /> IBC
                    </Chip>
                ),
                text: 'Bulk container. Flag it from Message (under More) so the scaler can bring the EIP sticker.',
            },
        ],
    },
    {
        title: 'Consignments list',
        entries: [
            {
                look: (
                    <Chip className="bg-success text-success-foreground">
                        Ready in bay
                    </Chip>
                ),
                text: 'Everything still to load is in the bay.',
            },
            {
                look: (
                    <Chip className="bg-warning text-warning-foreground">
                        Not in bay
                    </Chip>
                ),
                text: 'Something is not in the bay yet. Tap it to see where each item is.',
            },
            {
                look: (
                    <Chip className="bg-primary text-primary-foreground">
                        All loaded
                    </Chip>
                ),
                text: 'The whole order is on this trailer.',
            },
            {
                look: (
                    <Chip className="bg-blue-600 text-white">
                        <Split className="size-3" /> Split
                    </Chip>
                ),
                text: 'Part of the order is on another trailer.',
            },
        ],
    },
    {
        title: 'Warnings on the trailer',
        entries: [
            {
                look: (
                    <Chip className="bg-destructive text-white">
                        <TriangleAlert className="size-3" /> Red
                    </Chip>
                ),
                text: 'These must not travel together, or there is no way to separate them. Fix it before the trailer leaves.',
            },
            {
                look: (
                    <Chip className="bg-amber-500/20 text-amber-800 dark:text-amber-200">
                        <TriangleAlert className="size-3" /> Amber
                    </Chip>
                ),
                text: 'Say which part of the trailer each one is on.',
            },
        ],
    },
];

const HOW_TO: { task: string; steps: string }[] = [
    {
        task: 'Label will not scan',
        steps: 'Consignments, open the order, tap the item, then “Can’t scan this label”.',
    },
    { task: 'Damaged pallet', steps: 'More, then Report damage.' },
    {
        task: 'Something wrong with the trailer',
        steps: 'More, then Trailer fault.',
    },
    { task: 'Tell the scaler something', steps: 'More, then Message.' },
    {
        task: 'Took the wrong pallet',
        steps: 'Scan off (under Load), scan it, then Done taking off.',
    },
];

export default function Help() {
    return (
        <>
            <Head title="Help" />
            <PageHeader
                title="Help"
                subtitle="What the flags mean, and quick how-tos."
                backHref={dashboard().url}
            />

            <div className="grid gap-4 lg:grid-cols-2">
                {SECTIONS.map((section) => (
                    <section
                        key={section.title}
                        className="rounded-3xl border bg-card p-5 shadow-xs"
                    >
                        <h2 className="mb-3 text-lg font-bold">
                            {section.title}
                        </h2>
                        <dl className="space-y-3">
                            {section.entries.map((entry) => (
                                <div
                                    key={entry.text}
                                    className="grid gap-1 sm:grid-cols-[8.5rem_1fr] sm:gap-3"
                                >
                                    <dt className="flex flex-wrap items-center gap-1">
                                        {entry.look}
                                    </dt>
                                    <dd className="text-sm">{entry.text}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                ))}
            </div>

            <section className="mt-4 rounded-3xl border bg-card p-5 shadow-xs">
                <h2 className="mb-3 text-lg font-bold">Quick how-tos</h2>
                <dl className="space-y-2 text-sm">
                    {HOW_TO.map((item) => (
                        <div
                            key={item.task}
                            className="grid gap-1 sm:grid-cols-[16rem_1fr] sm:gap-3"
                        >
                            <dt className="font-semibold">{item.task}</dt>
                            <dd>{item.steps}</dd>
                        </div>
                    ))}
                </dl>
            </section>
        </>
    );
}
