import { IdCard, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import Section from '@/components/admin/manifest/section';
import AlertError from '@/components/alert-error';
import { Input } from '@/components/ui/input';
import { HttpError, patchJson } from '@/lib/http';
import { cn } from '@/lib/utils';

type Driver = {
    name: string | null;
    phone: string | null;
    dg_licence: boolean;
};

export default function DriverCard({
    manifestId,
    driver,
}: {
    manifestId: string;
    driver: Driver;
}) {
    const [driverName, setDriverName] = useState(driver.name ?? '');
    const [driverPhone, setDriverPhone] = useState(driver.phone ?? '');
    const [dgLicence, setDgLicence] = useState(driver.dg_licence);
    const [savingDriver, setSavingDriver] = useState(false);
    const [driverError, setDriverError] = useState('');

    async function saveDriver(next: {
        name: string;
        phone: string;
        dg_licence: boolean;
    }) {
        setSavingDriver(true);
        setDriverError('');

        try {
            await patchJson(`/admin/manifests/${manifestId}/driver`, {
                driver_name: next.name.trim() || null,
                driver_phone: next.phone.trim() || null,
                driver_dg_licence: next.dg_licence,
            });
        } catch (error) {
            setDriverError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not save the driver.',
            );
        } finally {
            setSavingDriver(false);
        }
    }

    return (
        <Section title="Driver" icon={IdCard}>
            <div className="space-y-2">
                <Input
                    value={driverName}
                    onChange={(event) => setDriverName(event.target.value)}
                    onBlur={() =>
                        void saveDriver({
                            name: driverName,
                            phone: driverPhone,
                            dg_licence: dgLicence,
                        })
                    }
                    placeholder="Driver name"
                    maxLength={120}
                    disabled={savingDriver}
                    className="h-10 rounded-xl"
                />
                <Input
                    value={driverPhone}
                    onChange={(event) => setDriverPhone(event.target.value)}
                    onBlur={() =>
                        void saveDriver({
                            name: driverName,
                            phone: driverPhone,
                            dg_licence: dgLicence,
                        })
                    }
                    placeholder="Phone"
                    maxLength={30}
                    disabled={savingDriver}
                    className="h-10 rounded-xl"
                />
            </div>

            <button
                type="button"
                aria-pressed={dgLicence}
                disabled={savingDriver}
                onClick={() => {
                    const next = !dgLicence;

                    setDgLicence(next);
                    void saveDriver({
                        name: driverName,
                        phone: driverPhone,
                        dg_licence: next,
                    });
                }}
                className={cn(
                    'flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left font-semibold transition-colors',
                    dgLicence
                        ? 'border-success bg-success/15 text-success'
                        : 'border-warning bg-warning/15 text-warning-foreground',
                )}
            >
                <span className="flex items-center gap-2">
                    {dgLicence ? (
                        <IdCard className="size-4" />
                    ) : (
                        <ShieldAlert className="size-4" />
                    )}
                    {dgLicence ? 'DG licensed driver' : 'No DG licence'}
                </span>
                <span className="text-xs font-normal opacity-80">
                    Tap to change
                </span>
            </button>
            <p className="text-xs text-muted-foreground">
                Shown to loaders on the trailer screen, so they know whether
                bulk dangerous goods can go on this trailer.
            </p>
            {driverError && <AlertError errors={[driverError]} />}
        </Section>
    );
}
