import {
    Boxes,
    Camera,
    FileText,
    ListChecks,
    ListOrdered,
    OctagonAlert,
    TriangleAlert,
    Truck,
    Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    trailerLabel: string;
    consignmentsBadge: string;
    nextUpDisabled: boolean;
    trailerDisabled: boolean;
    equipmentDisabled: boolean;
    onConsignments: () => void;
    onNextUp: () => void;
    onTrailer: () => void;
    onEquipment: () => void;
    movementSummaryHref: string;
    damageDisabled: boolean;
    mapDisabled: boolean;
    photosBadge: string | undefined;
    onDamage: () => void;
    onFault: () => void;
    onMap: () => void;
    onPhotos: () => void;
    unitLabels: boolean;
    onUnitLabelsChange: (value: boolean) => void;
};

function Tile({
    icon: Icon,
    label,
    sub,
    disabled,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    sub?: string;
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="flex flex-col items-center justify-center gap-1 rounded-2xl border bg-card px-2 py-5 text-sm font-medium transition active:scale-[0.97] disabled:opacity-50"
        >
            <Icon className="size-7" />
            <span className="text-center leading-tight">{label}</span>
            {sub && (
                <span className="text-xs text-muted-foreground">{sub}</span>
            )}
        </button>
    );
}

// Everything a loader needs only now and then, tucked out of the way so the main
// screen stays to scanning and the few things used all the time.
export default function MoreActionsSheet({
    open,
    onOpenChange,
    trailerLabel,
    consignmentsBadge,
    nextUpDisabled,
    trailerDisabled,
    equipmentDisabled,
    onConsignments,
    onNextUp,
    onTrailer,
    onEquipment,
    movementSummaryHref,
    damageDisabled,
    mapDisabled,
    photosBadge,
    onDamage,
    onFault,
    onMap,
    onPhotos,
    unitLabels,
    onUnitLabelsChange,
}: Props) {
    function go(action: () => void) {
        onOpenChange(false);
        action();
    }

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="bottom"
                className="max-h-[85vh] overflow-y-auto"
            >
                <SheetHeader>
                    <SheetTitle>More</SheetTitle>
                    <SheetDescription>
                        Everything else for this trailer.
                    </SheetDescription>
                </SheetHeader>

                <div className="grid grid-cols-3 gap-3 px-4">
                    <Tile
                        icon={OctagonAlert}
                        label="Report damage"
                        disabled={damageDisabled}
                        onClick={() => go(onDamage)}
                    />
                    <Tile
                        icon={Wrench}
                        label="Trailer fault"
                        onClick={() => go(onFault)}
                    />
                    <Tile
                        icon={TriangleAlert}
                        label="DG map"
                        disabled={mapDisabled}
                        onClick={() => go(onMap)}
                    />
                    <Tile
                        icon={Camera}
                        label="Photos"
                        sub={photosBadge}
                        onClick={() => go(onPhotos)}
                    />
                    <Tile
                        icon={ListChecks}
                        label="Consignments"
                        sub={consignmentsBadge}
                        onClick={() => go(onConsignments)}
                    />
                    <Tile
                        icon={ListOrdered}
                        label="Next up"
                        disabled={nextUpDisabled}
                        onClick={() => go(onNextUp)}
                    />
                    <Tile
                        icon={Truck}
                        label={trailerLabel}
                        disabled={trailerDisabled}
                        onClick={() => go(onTrailer)}
                    />
                    <Tile
                        icon={Boxes}
                        label="Equipment"
                        disabled={equipmentDisabled}
                        onClick={() => go(onEquipment)}
                    />
                    <Tile
                        icon={FileText}
                        label="Movement summary"
                        onClick={() => {
                            onOpenChange(false);
                            window.open(movementSummaryHref, '_blank');
                        }}
                    />
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3 border-t px-4 py-4 text-sm">
                    <span>
                        Label trailer sections A, B, C
                        <span className="block text-xs text-muted-foreground">
                            Shows a strip on the loading screen to say what each
                            part carries.
                        </span>
                    </span>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={unitLabels}
                        onClick={() => onUnitLabelsChange(!unitLabels)}
                        className={cn(
                            'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
                            unitLabels ? 'bg-primary' : 'bg-muted',
                        )}
                    >
                        <span
                            className={cn(
                                'absolute top-0.5 left-0.5 size-4.5 rounded-full bg-background shadow transition-transform',
                                unitLabels && 'translate-x-5',
                            )}
                        />
                    </button>
                </label>
            </SheetContent>
        </Sheet>
    );
}
