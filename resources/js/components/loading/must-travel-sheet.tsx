import MustTravelCard from '@/components/must-travel/must-travel-card';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { isFinished } from '@/types/must-travel';
import type { MustTravelRow } from '@/types/must-travel';

type Props = {
    rows: MustTravelRow[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export default function MustTravelSheet({ rows, open, onOpenChange }: Props) {
    // What can be loaded now comes first; finished ones sink.
    const rank = (row: MustTravelRow) =>
        isFinished(row) ? 2 : row.in_bay > 0 ? 0 : 1;
    const sorted = [...rows].sort((a, b) => rank(a) - rank(b));

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="w-full gap-0 sm:max-w-2xl">
                <SheetHeader className="border-b pr-12">
                    <SheetTitle className="text-xl">Must travel</SheetTitle>
                    <SheetDescription>
                        For this trailer&apos;s destinations, in the bay first.
                    </SheetDescription>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto p-4">
                    {sorted.length === 0 && (
                        <p className="py-8 text-center text-lg text-muted-foreground">
                            No must travels for this trailer.
                        </p>
                    )}
                    <ul className="space-y-3">
                        {sorted.map((row) => (
                            <MustTravelCard key={row.id} row={row} />
                        ))}
                    </ul>
                </div>
            </SheetContent>
        </Sheet>
    );
}
