import {
    Bell,
    Camera,
    CheckCheck,
    CircleHelp,
    ClipboardCheck,
    FileText,
    KeyRound,
    LayoutDashboard,
    ListChecks,
    ListOrdered,
    Lock,
    Map as MapIcon,
    MessageSquare,
    OctagonAlert,
    Search,
    Siren,
    Star,
    Timer,
    TriangleAlert,
    Truck,
    Undo2,
    Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type TourStep = {
    icon: LucideIcon;
    title: string;
    description: string;
};

const WELCOME: TourStep = {
    icon: Truck,
    title: 'Welcome to freightOps',
    description:
        'A quick look at what you can do here. Skip any time. You can reopen this from the menu under your name later.',
};

const HELP: TourStep = {
    icon: CircleHelp,
    title: 'Help and the flag key',
    description:
        'The menu under your name has the Help and flag key, which explains every badge and colour you will see, and Take the tour to see this again.',
};

const LOADER_STEPS: TourStep[] = [
    WELCOME,
    {
        icon: Truck,
        title: 'Load PUD',
        description:
            'Pick where the load is going, then the trailer. Scan a pallet to load it. You get instant confirmation, and a clear warning if it is bound for the wrong depot or already split across trailers.',
    },
    {
        icon: Timer,
        title: 'Departure countdown',
        description:
            'The departure time and a live countdown sit at the top of the trailer screen. It turns amber inside two hours and red inside thirty minutes.',
    },
    {
        icon: ListOrdered,
        title: 'Next up',
        description:
            'Under More. What is ready in the bay, most urgent first, with the reason for each. Must travel comes first, priority customers are pushed up, stock that can wait sits lower, and a red Overdue means it has waited too long.',
    },
    {
        icon: Siren,
        title: 'Must travel',
        description:
            'The Must travel button lists the freight that has to go on this trailer. It stands out when you scan it, and drops off the list once it is loaded.',
    },
    {
        icon: ListChecks,
        title: 'Consignments',
        description:
            'See every consignment on the trailer and what is still waiting. Filter to splits, ready or not in the bay, and open one to see each piece and where it was last scanned.',
    },
    {
        icon: TriangleAlert,
        title: 'Dangerous goods',
        description:
            'Place each dangerous goods pallet on the DG map: tap the row, side and deck. You are warned about clashes, including toxic or corrosive freight near food, while there is still time to fix it. Anything not placed yet is listed.',
    },
    {
        icon: ClipboardCheck,
        title: 'Load restraint checklist',
        description:
            'Everything starts as OK, so tap only what is not. Items that rarely apply, like freezer, container and chains, start as N/A. Sign on screen. A trailer cannot be finished without it.',
    },
    {
        icon: Wrench,
        title: 'Equipment',
        description:
            'Count CHEP and Loscam pallets, angles, straps and ratchets as you go. Everything else is under More equipment. The counts go straight onto the paperwork.',
    },
    {
        icon: OctagonAlert,
        title: 'Damaged freight',
        description:
            'Under More, Report damage: scan the pallet, say what happened and add photos from your phone. If it cannot be scanned, choose I cannot scan this item. The scalers are told. Place it at the nearest hut and tell your supervisor.',
    },
    {
        icon: Camera,
        title: 'Trailer faults and photos',
        description:
            'Report a trailer fault and photograph it on the tablet, or scan the QR code and use your phone. No working camera? Choose from your photos instead. Every photo records who took it.',
    },
    {
        icon: MessageSquare,
        title: 'Message the scalers',
        description:
            'One tap under More: IBCs loaded, need a scaler, freight will not fit, check the placards, or dropped off for a label reprint.',
    },
    {
        icon: CheckCheck,
        title: 'Finish the trailer',
        description:
            'Finish takes three steps: equipment, checklist, then confirm. The scaler is told, and closes and dispatches the trailer.',
    },
    {
        icon: Undo2,
        title: 'Back where you were',
        description:
            'Signed out for a break? Signing back in takes you to the trailer you were on, or to that place’s list if the trailer has closed.',
    },
    HELP,
];

const OPERATIONS_STEPS: TourStep[] = [
    WELCOME,
    {
        icon: Truck,
        title: 'Load PUD and Unload',
        description:
            'The same scan-first workflow loaders use: load freight onto manifests, or receive it and get directed to a bay.',
    },
    {
        icon: LayoutDashboard,
        title: 'Operations overview',
        description:
            'Every trailer and how close it is to closing. Pick the depot it leaves, where it is going and the days: it starts at yesterday and today. Closed trailers stay on the list, marked, and any trailer can be closed or reopened with one button.',
    },
    {
        icon: Lock,
        title: 'Reconciling and closing',
        description:
            'Close a manifest once it is loaded. Outstanding consignments, unverified dangerous goods or an unfinished sign-off warn but never block you, and the override is recorded.',
    },
    {
        icon: Siren,
        title: 'Must travel',
        description:
            'Paste, type or scan the connotes that have to go. Loaders on those trailers are alerted, you see your own area first, and anything nobody can find is listed for you to chase.',
    },
    {
        icon: Star,
        title: 'Customer flags',
        description:
            'Give a customer a priority flag, or mark their stock as able to wait a day or two. Priority freight is pushed up Next up, and freight that waits longer than its allowance turns red.',
    },
    {
        icon: KeyRound,
        title: 'Seals',
        description:
            'Type the first seal number from the box and every open trailer gets its run: three a side on each trailer, A and B. Copy the first to last list for the spreadsheet.',
    },
    {
        icon: FileText,
        title: 'Paperwork pack',
        description:
            'When a manifest closes the pack is ready: the movement summary filled in from the work already recorded (you can edit any box), the load restraint checklist, the dangerous goods map and schedule, and the photos. One tap sends it to the office.',
    },
    {
        icon: Camera,
        title: 'Trailer photos',
        description:
            'Drop a whole camera card on one page. Photos are grouped by trailer, a fleet number in a photo helps match it, and you check and save. Photos sent from a depot PC folder wait there too, once that is set up.',
    },
    {
        icon: OctagonAlert,
        title: 'Damage and faults',
        description:
            'Damaged freight, trailer faults and freight that cannot be scanned reach the bell with their photos. Thumbnails show on the overview, and the photos go into the pack.',
    },
    {
        icon: MapIcon,
        title: 'Yard map (early version)',
        description:
            'Drag the bays and areas around the floor plan and point bays at destinations. It is an early version, so expect changes.',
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
            'Trailers finishing, trailer faults, damage, freight that cannot be scanned and loader messages all land here the moment they happen.',
    },
    HELP,
];

const OPERATIONS_ROLES = ['scaler', 'supervisor', 'admin'];

export function tourStepsFor(role: string | undefined): TourStep[] {
    return OPERATIONS_ROLES.includes(role ?? '')
        ? OPERATIONS_STEPS
        : LOADER_STEPS;
}
