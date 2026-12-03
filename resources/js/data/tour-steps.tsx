import {
    Bell,
    Clock,
    Lock,
    OctagonAlert,
    Search,
    TriangleAlert,
    Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type TourStep = {
    icon: LucideIcon;
    title: string;
    description: string;
};

const LOADER_STEPS: TourStep[] = [
    {
        icon: Truck,
        title: 'Welcome to freightOps',
        description:
            'A quick look at what you can do here. Skip any time - you can reopen this from your account menu later.',
    },
    {
        icon: Truck,
        title: 'Load PUD',
        description:
            "Scan a pallet's barcode to load it onto an open manifest. You get instant confirmation, and a clear warning if it's bound for the wrong depot or already split across trailers.",
    },
    {
        icon: TriangleAlert,
        title: 'Dangerous goods',
        description:
            'DG freight shows up on the trailer map automatically, with a warning if it would clash with food or other DG nearby.',
    },
    {
        icon: OctagonAlert,
        title: "Can't scan it? Something damaged?",
        description:
            "Use Report damage, or flag an unreadable label from the Consignments list. Either way, it's routed straight to the scaler without stopping you.",
    },
    {
        icon: Bell,
        title: 'Stay in the loop',
        description:
            "If you're a scaler, supervisor or admin, the bell tells you the moment a trailer finishes, a holding lane goes overdue, or a loader raises an exception.",
    },
];

const OPERATIONS_STEPS: TourStep[] = [
    {
        icon: Truck,
        title: 'Welcome to freightOps',
        description:
            'A quick look at what you can do here. Skip any time - you can reopen this from your account menu later.',
    },
    {
        icon: Truck,
        title: 'Load PUD & Unload',
        description:
            'The same scan-first workflow loaders use: load freight onto manifests, or receive it and get directed to a bay or holding lane.',
    },
    {
        icon: Lock,
        title: 'Reconciling and closing',
        description:
            "Close a manifest once it's loaded. Outstanding consignments, unverified DG, or an unfinished loader sign-off warn but never block you, and the override is recorded.",
    },
    {
        icon: Clock,
        title: 'Lane Watch',
        description:
            "Holding lanes show their own readiness - settled, an opportunity to catch a departing trailer, or overdue - and you're alerted the moment one needs attention.",
    },
    {
        icon: Search,
        title: 'Connote lookup',
        description:
            'Paste one or more connote numbers to see exactly where each one is right now, instead of cross-checking a spreadsheet by hand.',
    },
    {
        icon: Bell,
        title: 'The bell has you covered',
        description:
            'Trailers finishing, overdue lanes, loader-raised exceptions - all land here, the moment they happen.',
    },
];

const OPERATIONS_ROLES = ['scaler', 'supervisor', 'admin'];

export function tourStepsFor(role: string | undefined): TourStep[] {
    return OPERATIONS_ROLES.includes(role ?? '')
        ? OPERATIONS_STEPS
        : LOADER_STEPS;
}
