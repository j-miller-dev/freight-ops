import { IdCard, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
    name: string | null;
    dgLicence: boolean;
};

// Loaders need to know at a glance whether bulk dangerous goods can go on this
// trailer, so the answer is on the page header rather than in a menu.
export default function DriverBadge({ name, dgLicence }: Props) {
    if (!name) {
        return (
            <span className="rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground">
                Driver not set
            </span>
        );
    }

    return (
        <span
            className={cn(
                'flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold',
                dgLicence
                    ? 'border-success bg-success/15 text-success'
                    : 'border-warning bg-warning/15 text-warning-foreground',
            )}
            title={
                dgLicence
                    ? 'Driver holds a dangerous goods licence'
                    : 'Driver has no dangerous goods licence'
            }
        >
            {dgLicence ? (
                <IdCard className="size-4" />
            ) : (
                <ShieldAlert className="size-4" />
            )}
            {name}
            <span className="font-normal opacity-80">
                {dgLicence ? '· DG licensed' : '· no DG licence'}
            </span>
        </span>
    );
}
