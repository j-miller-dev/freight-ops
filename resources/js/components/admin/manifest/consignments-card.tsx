import { Apple } from 'lucide-react';
import DgDiamond from '@/components/loading/dg-diamond';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type Consignment = {
    id: string;
    connote_number: string;
    sender_name: string | null;
    receiver_name: string | null;
    service_code: string | null;
    item_count: number;
    on_trailer: number;
    split: boolean;
    held: number;
    held_back: boolean;
    state: string;
    dg_classes: string[];
    has_food: boolean;
};

const STATE: Record<string, { label: string; chip: string }> = {
    complete: { label: 'Complete', chip: 'bg-success/15 text-success' },
    ready: { label: 'Ready', chip: 'bg-primary/15 text-primary' },
    not_ready: {
        label: 'Not ready',
        chip: 'bg-destructive/15 text-destructive',
    },
    held: { label: 'Held', chip: 'bg-warning/15 text-warning-foreground' },
    elsewhere: { label: 'Elsewhere', chip: 'bg-muted text-muted-foreground' },
};

export default function ConsignmentsCard({
    consignments,
}: {
    consignments: Consignment[];
}) {
    return (
        <Card className="rounded-3xl shadow-xs">
            <CardHeader>
                <CardTitle className="text-base">
                    Connotes on this manifest
                </CardTitle>
            </CardHeader>
            <CardContent>
                {consignments.length === 0 ? (
                    <p className="py-6 text-center text-muted-foreground">
                        No freight is assigned to this manifest yet.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="py-2 font-medium">
                                        Connote
                                    </th>
                                    <th className="py-2 font-medium">
                                        Sender → receiver
                                    </th>
                                    <th className="py-2 font-medium">
                                        Service
                                    </th>
                                    <th className="py-2 text-right font-medium">
                                        Pieces
                                    </th>
                                    <th className="py-2 font-medium">Flags</th>
                                    <th className="py-2 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {consignments.map((row) => {
                                    const state =
                                        STATE[row.state] ?? STATE.elsewhere;

                                    return (
                                        <tr
                                            key={row.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="py-2 font-semibold">
                                                {row.connote_number}
                                            </td>
                                            <td className="py-2">
                                                {[
                                                    row.sender_name,
                                                    row.receiver_name,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' → ') || '—'}
                                            </td>
                                            <td className="py-2 text-muted-foreground">
                                                {row.service_code ?? '—'}
                                            </td>
                                            <td className="py-2 text-right font-semibold tabular-nums">
                                                {row.on_trailer}/
                                                {row.item_count}
                                            </td>
                                            <td className="py-2">
                                                <span className="flex items-center gap-1">
                                                    {row.dg_classes.map(
                                                        (cls) => (
                                                            <DgDiamond
                                                                key={cls}
                                                                cls={cls}
                                                                size={22}
                                                            />
                                                        ),
                                                    )}
                                                    {row.has_food && (
                                                        <Apple className="size-4 text-success" />
                                                    )}
                                                    {row.split && (
                                                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">
                                                            Split
                                                        </span>
                                                    )}
                                                    {row.held_back && (
                                                        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning-foreground">
                                                            Held back
                                                        </span>
                                                    )}
                                                </span>
                                            </td>
                                            <td className="py-2">
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2.5 py-1 text-xs font-bold',
                                                        state.chip,
                                                    )}
                                                >
                                                    {state.label}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
