import { Apple, Clock, Container, Siren, Split } from 'lucide-react';
import type { ReactNode } from 'react';
import DgDiamond from '@/components/loading/dg-diamond';
import type { FlagLook } from '@/lib/landing-content';

// The flags as they look in the app, so what is read here is what is seen there.
const LOOKS: Record<FlagLook, ReactNode> = {
    'must-travel': (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-3 py-1 text-sm font-black text-white">
            <Siren className="size-4" /> MUST TRAVEL
        </span>
    ),
    dg: (
        <span className="inline-flex items-center gap-1">
            <DgDiamond cls="8" size={34} />
            <DgDiamond cls="3" size={34} />
            <DgDiamond cls="6.1" size={34} />
        </span>
    ),
    food: (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-sm font-semibold text-success">
            <Apple className="size-4" /> Food
        </span>
    ),
    ibc: (
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-sm font-medium">
            <Container className="size-4" /> Last pallet is an IBC
        </span>
    ),
    'held-back': (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-sm font-semibold text-warning">
            <Clock className="size-4" /> Held back
        </span>
    ),
    split: (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm font-medium">
            <Split className="size-4" /> 1 of 3 for this consignment
        </span>
    ),
};

export default function FlagLegend({
    look,
    title,
    text,
}: {
    look: FlagLook;
    title: string;
    text: string;
}) {
    return (
        <article className="flex flex-col gap-3 rounded-3xl border bg-card p-5">
            <div className="flex min-h-10 items-center">{LOOKS[look]}</div>
            <h3 className="text-lg font-bold">{title}</h3>
            <p className="text-sm text-muted-foreground">{text}</p>
        </article>
    );
}
