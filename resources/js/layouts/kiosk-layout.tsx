import { Link, usePage } from '@inertiajs/react';
import { CircleHelp, House, Siren, Truck, WifiOff } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import DemoTabletFrame from '@/components/demo-tablet-frame';
import NotificationBell from '@/components/notification-bell';
import SessionExpiredDialog from '@/components/session-expired-dialog';
import TourDialog from '@/components/tour-dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import Wordmark from '@/components/wordmark';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { hasSeenTour, markTourSeen } from '@/hooks/use-tour-seen';
import { rememberPlace } from '@/lib/last-place';
import { onAuthExpired } from '@/lib/session';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';

type FooterItem = {
    title: string;
    href: string;
    icon: LucideIcon;
    // Path prefixes that keep this item highlighted.
    match: string[];
    alertRolesOnly?: boolean;
};

// Roles that close and dispatch trailers: they get "trailer finished" alerts
// and manage the must travel list.
const ALERT_ROLES = ['scaler', 'supervisor', 'admin'];

const FOOTER_ITEMS: FooterItem[] = [
    {
        title: 'Home',
        href: dashboard().url,
        icon: House,
        match: ['/dashboard'],
    },
    { title: 'Load PUD', href: '/loading', icon: Truck, match: ['/loading'] },
    {
        title: 'Must travel',
        href: '/admin/must-travels',
        icon: Siren,
        match: ['/admin/must-travels'],
        alertRolesOnly: true,
    },
];

export default function KioskLayout({ children }: { children: ReactNode }) {
    const { auth, demoMode } = usePage<{ demoMode?: boolean }>().props;

    return (
        <DemoTabletFrame
            enabled={Boolean(demoMode) && auth.user.role === 'operator'}
        >
            <KioskShell>{children}</KioskShell>
        </DemoTabletFrame>
    );
}

function KioskShell({ children }: { children: ReactNode }) {
    const { auth } = usePage().props;
    const { url } = usePage();
    const online = useOnlineStatus();
    const [sessionExpired, setSessionExpired] = useState(false);
    const role = auth.user.role ?? '';
    const [tourOpen, setTourOpen] = useState(() => !hasSeenTour(role));

    useEffect(() => onAuthExpired(() => setSessionExpired(true)), []);

    // Remember the trailer or place list this loader is on, so signing back in after a break returns here.
    useEffect(() => {
        if (auth.user.username) {
            rememberPlace(auth.user.username, url.split('?')[0]);
        }
    }, [url, auth.user.username]);

    useEffect(() => {
        if (tourOpen) {
            markTourSeen(role);
        }
        // Only once, for the auto-open on mount; reopening from the account
        // menu later must not write to storage again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const path = url.split('?')[0];
    const alertRole = ALERT_ROLES.includes(auth.user.role ?? '');
    const footerItems = FOOTER_ITEMS.filter(
        (item) => alertRole || !item.alertRolesOnly,
    );

    return (
        <div className="flex min-h-svh flex-col bg-background">
            <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur print:hidden phone-land:h-11">
                <Link href={dashboard().url} aria-label="Home">
                    <Wordmark />
                </Link>

                <div className="flex items-center gap-3 text-sm">
                    {!online && (
                        <span className="flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 font-medium text-warning-foreground">
                            <WifiOff className="size-4" /> Offline
                        </span>
                    )}
                    {alertRole && <NotificationBell />}
                    <button
                        type="button"
                        onClick={() => setTourOpen(true)}
                        aria-label="Take the tour"
                        className="flex h-10 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium hover:bg-accent"
                    >
                        <CircleHelp className="size-4" />
                        <span className="hidden sm:inline">Tour</span>
                    </button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="flex h-10 items-center gap-2 rounded-full border bg-card px-3 text-sm font-medium hover:bg-accent"
                            >
                                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                                    {auth.user.name.charAt(0).toUpperCase()}
                                </span>
                                <span className="hidden sm:inline">
                                    {auth.user.name}
                                </span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-56">
                            <UserMenuContent
                                user={auth.user}
                                onOpenTour={() => setTourOpen(true)}
                            />
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-28 sm:p-6 sm:pb-28 print:p-0 print:pb-0 phone-land:p-2 phone-land:pb-2 phone-land:pl-[4.5rem]">
                {children}
            </main>

            <SessionExpiredDialog
                open={sessionExpired}
                username={auth.user.username ?? null}
                name={auth.user.name}
                onRestored={() => setSessionExpired(false)}
            />

            <TourDialog
                open={tourOpen}
                onOpenChange={setTourOpen}
                role={auth.user.role}
            />

            <nav
                aria-label="Primary"
                className="fixed inset-x-0 bottom-0 z-10 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden phone-land:inset-x-auto phone-land:top-11 phone-land:left-0 phone-land:w-16 phone-land:border-t-0 phone-land:border-r phone-land:pb-0"
            >
                <ul className="mx-auto flex max-w-xl phone-land:flex-col">
                    {footerItems.map((item) => {
                        const active = item.match.some((prefix) =>
                            path.startsWith(prefix),
                        );

                        return (
                            <li key={item.title} className="flex-1">
                                <Link
                                    href={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={cn(
                                        'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors phone-land:h-14 phone-land:text-[10px]',
                                        active
                                            ? 'text-primary'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                                            active && 'bg-primary/12',
                                        )}
                                    >
                                        <item.icon className="size-6" />
                                    </span>
                                    {item.title}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
        </div>
    );
}
