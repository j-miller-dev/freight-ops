import { useState } from 'react';
import CategoryIcon from '@/components/loading/category-icon';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { HeadsUpItem } from '@/types/loading';

// Set by the clip recorder so the walkthrough videos are not interrupted.
const OFF_KEY = 'freight.headsUpOff';

function switchedOff(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.localStorage.getItem(OFF_KEY) !== null
    );
}

// Shown once to someone joining a trailer another person has been loading, so
// they plan around bulk dangerous goods or food before their first scan.
export default function TrailerHeadsUpDialog({
    items,
}: {
    items: HeadsUpItem[];
}) {
    const [dismissed, setDismissed] = useState(switchedOff);

    return (
        <Dialog
            open={!dismissed && items.length > 0}
            onOpenChange={(open) => !open && setDismissed(true)}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        Before you start
                    </DialogTitle>
                    <DialogDescription>
                        Someone has already been loading this trailer.
                    </DialogDescription>
                </DialogHeader>

                <ul className="space-y-2">
                    {items.map((item) => (
                        <li
                            key={item.key}
                            className="flex items-center gap-3 rounded-2xl border bg-muted/40 p-3"
                        >
                            <CategoryIcon category={item.key} size={36} />
                            <span className="min-w-0">
                                <span className="block font-semibold">
                                    {item.label}
                                    {item.ibcs > 0 &&
                                        ` · ${item.ibcs} ${item.ibcs === 1 ? 'IBC' : 'IBCs'}`}
                                    {item.units.length > 0 &&
                                        ` · on ${item.units.join(' and ')}`}
                                </span>
                                <span className="block text-sm text-muted-foreground">
                                    Keep apart from {item.avoid.join(' and ')}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>

                <DialogFooter>
                    <Button size="touch" onClick={() => setDismissed(true)}>
                        Got it
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
