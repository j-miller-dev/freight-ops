import { useState } from 'react';
import Stepper from '@/components/loading/stepper';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { EquipmentCounts, EquipmentItemDef } from '@/types/loading';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    items: EquipmentItemDef[];
    counts: EquipmentCounts;
    onAdjust: (key: string, delta: number) => void;
};

const SWATCH: Record<string, string> = {
    red_pallets: 'bg-red-500',
    blue_pallets: 'bg-blue-500',
};

export default function EquipmentDialog({
    open,
    onOpenChange,
    items,
    counts,
    onAdjust,
}: Props) {
    const [showMore, setShowMore] = useState(false);
    const main = items.filter((item) => item.main);
    const more = items.filter((item) => !item.main);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[96dvh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle className="text-xl">Equipment</DialogTitle>
                    <DialogDescription>
                        Count the equipment on the trailer as you go. Each tap
                        is saved straight away.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-3 sm:grid-cols-2">
                    {main.map((item) => (
                        <Stepper
                            key={item.key}
                            label={item.label}
                            swatch={SWATCH[item.key]}
                            value={counts[item.key] ?? 0}
                            onChange={(delta) => onAdjust(item.key, delta)}
                        />
                    ))}
                </div>

                {more.length > 0 && (
                    <>
                        <button
                            type="button"
                            onClick={() => setShowMore((current) => !current)}
                            aria-expanded={showMore}
                            className="flex h-12 items-center justify-between rounded-2xl border px-4 text-left font-medium"
                        >
                            More equipment
                            <span className="text-sm text-muted-foreground">
                                {more.reduce(
                                    (total, item) =>
                                        total + (counts[item.key] ?? 0),
                                    0,
                                ) > 0
                                    ? 'some counted · '
                                    : ''}
                                {showMore ? 'Hide' : 'Show'}
                            </span>
                        </button>
                        {showMore && (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {more.map((item) => (
                                    <Stepper
                                        key={item.key}
                                        label={item.label}
                                        value={counts[item.key] ?? 0}
                                        onChange={(delta) =>
                                            onAdjust(item.key, delta)
                                        }
                                    />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
