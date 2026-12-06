import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { tourStepsFor } from '@/data/tour-steps';
import { cn } from '@/lib/utils';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    role: string | undefined;
};

export default function TourDialog({ open, onOpenChange, role }: Props) {
    const steps = tourStepsFor(role);
    const [index, setIndex] = useState(0);
    const step = steps[index];
    const last = index === steps.length - 1;

    function close(next: boolean) {
        if (!next) {
            setIndex(0);
        }

        onOpenChange(next);
    }

    if (!step) {
        return null;
    }

    const Icon = step.icon;

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent>
                <DialogHeader>
                    <div className="flex items-center gap-3">
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Icon className="size-6" />
                        </span>
                        <DialogTitle className="text-xl">
                            {step.title}
                        </DialogTitle>
                    </div>
                    <DialogDescription className="pt-2 text-base">
                        {step.description}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex items-center justify-center gap-1.5 py-2">
                    {steps.map((_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'h-1.5 w-6 rounded-full',
                                i === index ? 'bg-primary' : 'bg-muted',
                            )}
                        />
                    ))}
                </div>

                <DialogFooter className="items-center sm:justify-between">
                    <Button variant="ghost" onClick={() => close(false)}>
                        Skip
                    </Button>

                    <div className="flex gap-2">
                        {index > 0 && (
                            <Button
                                variant="outline"
                                onClick={() => setIndex((i) => i - 1)}
                            >
                                Back
                            </Button>
                        )}
                        <Button
                            onClick={() =>
                                last ? close(false) : setIndex((i) => i + 1)
                            }
                        >
                            {last ? 'Done' : 'Next'}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
