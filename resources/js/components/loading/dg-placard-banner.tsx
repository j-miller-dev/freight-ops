import { ShieldAlert } from 'lucide-react';
import { formatWeight } from '@/lib/format-weight';
import type { DgWeight } from '@/types/loading';

type Props = {
    dgWeight: DgWeight;
    // Scalers also want to know when the total can't be trusted; a loader
    // looking at a trailer doesn't need that on every screen.
    showMissing?: boolean;
};

// Above the threshold the trailer needs its placards displayed: someone has
// to add or flip signs on the trailer, so it is impossible to miss.
export default function DgPlacardBanner({ dgWeight, showMissing }: Props) {
    const showUndeclared =
        dgWeight.undeclared > 0 && (dgWeight.over || showMissing);

    if (!dgWeight.over && !showUndeclared) {
        return null;
    }

    return (
        <div className="mb-4 space-y-2">
            {dgWeight.over && (
                <p
                    role="alert"
                    className="flex items-start gap-3 rounded-2xl bg-destructive px-4 py-3 text-white"
                >
                    <ShieldAlert className="mt-0.5 size-6 shrink-0" />
                    <span>
                        <span className="block text-lg font-bold">
                            Over {formatWeight(dgWeight.threshold_kg)} of
                            dangerous goods
                        </span>
                        <span className="block text-sm opacity-90">
                            {formatWeight(dgWeight.kg)} declared on this
                            trailer. Check the placards are displayed: add or
                            flip the signs.
                        </span>
                    </span>
                </p>
            )}
            {showUndeclared && (
                <p className="rounded-xl bg-warning px-3 py-2 text-sm font-medium text-warning-foreground">
                    {dgWeight.undeclared} dangerous goods{' '}
                    {dgWeight.undeclared === 1 ? 'pallet has' : 'pallets have'}{' '}
                    no quantity entered from the DG paperwork, so the real total
                    could be higher.
                </p>
            )}
        </div>
    );
}
