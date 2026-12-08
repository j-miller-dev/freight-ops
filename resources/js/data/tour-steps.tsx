import {
    Bell,
    Lock,
    OctagonAlert,
    Search,
    TriangleAlert,
    Truck,
    Siren,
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
            'A quick look at what you can do here. Skip any time - you can reopen this from the menu under your name later.',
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
            "Press Message to tell the scaler in one tap. Report damage and the Consignments list, for unreadable labels, are under More. Either way, it's routed straight to the scaler without stopping you.",
    },
    {
        icon: Bell,
        title: 'Stay in the loop',
        description:
            "If you're a scaler, supervisor or admin, the bell tells you the moment a trailer finishes, a trailer fault is reported, or a loader raises an exception.",
    },
];

const OPERATIONS_STEPS: TourStep[] = [
    {
        icon: Truck,
        title: 'Welcome to freightOps',
        description:
            'A quick look at what you can do here. Skip any time - you can reopen this from the menu under your name later.',
    },
    {
        icon: Truck,
        title: 'Load PUD & Unload',
        description:
            'The same scan-first workflow loaders use: load freight onto manifests, or receive it and get directed to a bay.',
    },
    {
        icon: Lock,
        title: 'Reconciling and closing',
        description:
            "Close a manifest once it's loaded. Outstanding consignments, unverified DG, or an unfinished loader sign-off warn but never block you, and the override is recorded.",
    },
    {
        icon: Siren,
        title: 'Must travel',
        description:
            'Paste the connotes that have to go tonight. Loaders on those trailers are alerted, and anything nobody can find is listed for you to chase.',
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
            'Trailers finishing, trailer faults, loader-raised exceptions - all land here, the moment they happen.',
    },
];

const OPERATIONS_ROLES = ['scaler', 'supervisor', 'admin'];

export function tourStepsFor(role: string | undefined): TourStep[] {
    return OPERATIONS_ROLES.includes(role ?? '')
        ? OPERATIONS_STEPS
        : LOADER_STEPS;
}
