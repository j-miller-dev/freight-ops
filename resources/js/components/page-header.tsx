import { Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

type Props = {
    title: string;
    subtitle?: ReactNode;
    backHref?: string;
    actions?: ReactNode;
};

export default function PageHeader({
    title,
    subtitle,
    backHref,
    actions,
}: Props) {
    return (
        <div className="mb-6 flex flex-wrap items-center gap-3 phone-land:mb-2 phone-land:flex-nowrap">
            {backHref && (
                <Button
                    asChild
                    variant="outline"
                    size="icon"
                    className="size-12 shrink-0 rounded-xl phone-land:size-10"
                >
                    <Link href={backHref} aria-label="Back">
                        <ChevronLeft className="size-6" />
                    </Link>
                </Button>
            )}

            <div className="min-w-[10rem] flex-1">
                <h1 className="truncate text-2xl font-bold tracking-tight phone-land:text-lg">
                    {title}
                </h1>
                {subtitle && (
                    <p className="truncate text-sm text-muted-foreground">
                        {subtitle}
                    </p>
                )}
            </div>

            {actions && (
                <div className="ml-auto flex max-w-full gap-2">{actions}</div>
            )}
        </div>
    );
}
