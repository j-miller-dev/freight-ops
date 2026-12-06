import type { Media } from '@/components/landing/feature-media';

/**
 * Everything the public overview page says, in one place, so the words and
 * clips can be changed without touching the layout.
 *
 * No invented numbers: every figure here is a count of steps, taps or walks
 * that can be checked against the app. Measured timings can be added once
 * they exist.
 *
 * Clips: public/landing/*.mp4, recorded from the demo data by
 * scripts/landing-clips (see its README). Short, silent, looping.
 */

export const meta = {
    title: 'freightOps: paperless freight operations',
    description:
        'Freight operations on a tablet. Trailer paperwork without the walk to the office, must-travel freight that gets chased, dangerous goods placed precisely, and trailer photos sorted for you.',
};

export const hero = {
    eyebrow: 'freightOps',
    title: 'Paperless, precise, and nobody walking to the office.',
    subtitle:
        'freightOps runs the whole trailer on a tablet: scan, flag, place, photograph and send. The paperwork is built as the work gets done.',
};

export const proof: { big: string; label: string }[] = [
    { big: '0', label: 'walks to the office to hand in forms' },
    { big: '3', label: 'steps to file a whole camera card of trailer photos' },
    { big: '1', label: 'tap to send a trailer’s paperwork to the office' },
];

export type ThenNowRow = {
    id: string;
    title: string;
    then: string[];
    now: string[];
    result: string;
};

export const thenNow: ThenNowRow[] = [
    {
        id: 'photos',
        title: 'Trailer photos',
        then: [
            'Plug the camera into a PC',
            'Open the day’s folder on the shared drive',
            'For every trailer: make the destination folder, then the trailer’s folder',
            'Hunt through the card for that trailer’s photos and drag them in',
        ],
        now: [
            'Drop the whole card onto one page',
            'Check the trailers it found',
            'Save',
        ],
        result: 'Filing by hand, trailer by trailer, becomes one drop, one check and one save.',
    },
    {
        id: 'paperwork',
        title: 'Trailer paperwork',
        then: [
            'Fill in the forms by hand',
            'Copy the equipment, rego and times onto the movement summary',
            'Walk from the hut to the office',
            'Hand it all in',
        ],
        now: [
            'Tick the load restraint checklist and count equipment on the tablet',
            'The movement summary and dangerous goods schedule are built from what was already recorded',
            'Check the list and press Send to office',
        ],
        result: 'A walk to the office for every trailer becomes none.',
    },
    {
        id: 'priority',
        title: 'Freight that has to go first',
        then: [
            'Freight that could wait was moved into a holding lane',
            'Then moved again when it was time to go',
        ],
        now: [
            'A flag on the pallet, right where it sits',
            'The must-travel list chases whatever has to go',
        ],
        result: 'Double handling removed, and priority freight still shows up first.',
    },
];

export const paperless = {
    title: 'Paper that is now done on the tablet',
    subtitle:
        'Each form is filled in as the work happens, so there is nothing to write up afterwards and nothing to carry across the yard.',
    items: [
        {
            label: 'Load restraint checklist',
            text: 'Ticked by the loader before the trailer leaves. Anything flagged tells the scaler straight away.',
        },
        {
            label: 'Linehaul movement summary',
            text: 'Built from the equipment counts, rego and times already recorded. No copying out by hand.',
        },
        {
            label: 'Dangerous goods schedule',
            text: 'Where each dangerous goods pallet sits and how much, ready to print.',
        },
        {
            label: 'Trailer photos',
            text: 'Added to the same pack, so the office has everything in one place.',
        },
    ],
    send: {
        label: 'Send to office',
        text: 'One tap. The office is told, and the pack is one clean printable page.',
    },
    media: {
        src: '/landing/paperwork.mp4',
        alt: 'Checking a trailer’s paperwork and sending it to the office',
        shotList: 'Send paperwork.',
    } satisfies Media,
};

export type FlagLook =
    'must-travel' | 'dg' | 'food' | 'ibc' | 'held-back' | 'split';

export const flags: { look: FlagLook; title: string; text: string }[] = [
    {
        look: 'must-travel',
        title: 'Must travel',
        text: 'Loud on the scan, first in Next up, and chased until it is on the trailer.',
    },
    {
        look: 'dg',
        title: 'Dangerous goods',
        text: 'Class and UN number on the scan, placed on the trailer map, and flagged for placards when a trailer carries over a tonne.',
    },
    {
        look: 'food',
        title: 'Food',
        text: 'Kept away from the classes it must not travel with. If they end up together, the scaler is told.',
    },
    {
        look: 'ibc',
        title: 'IBC',
        text: 'Asked on dangerous goods, since that is what they usually are. The scaler gets the class, UN number and name for the EIP sticker.',
    },
    {
        look: 'held-back',
        title: 'Held back',
        text: 'A gentle reminder that this freight can wait for something more important. It never slows the loader down.',
    },
    {
        look: 'split',
        title: 'Split consignment',
        text: 'Warned once per trailer, then left alone. No repeated pop-ups for a split already accepted.',
    },
];

export const flagsIntro = {
    title: 'One set of flags that follows the freight',
    subtitle:
        'Every pallet shows what matters about it the moment it is scanned. The same flags help loaders find what to load next.',
    finding: [
        {
            label: 'Next up',
            text: 'What to load next, with must-travel freight at the top.',
        },
        {
            label: 'In the bay',
            text: 'What is waiting in the bay for this trailer, without walking over to look.',
        },
    ],
};

export type Feature = {
    id: string;
    title: string;
    benefit: string;
    points: string[];
    media: Media;
};

export const features: Feature[] = [
    {
        id: 'must-travel',
        title: 'Must-travel freight, chased for you',
        benefit:
            'Paste a column of connote numbers once. The app tracks each one, tells loaders as it is scanned, puts it first in Next up, and keeps chasing anything that is not on a trailer.',
        points: [
            'Scalers paste straight from a spreadsheet; loaders just get the alert',
            'Each connote shows where it is: loaded, ready in the bay, elsewhere, missing, or not found',
            'Quiet freight that has been sitting is suggested to the scaler, and a person decides',
            'Replaces holding lanes: no extra lanes and no double handling',
        ],
        media: {
            src: '/landing/must-travel.mp4',
            alt: 'Pasting connote numbers, then the must-travel list appearing on a trailer',
            shotList: 'Paste connotes, then open the list on a trailer.',
        },
    },
    {
        id: 'photos',
        title: 'Trailer photos, sorted by the app',
        benefit:
            'Drop in a whole camera card. The app groups the photos by when each was taken, reads the trailer’s number to find the right trailer, and you check and save. They join that trailer’s paperwork pack.',
        points: [
            'Reads the fleet number or rego and matches it to that day’s trailers. It is a best guess, and a person always checks',
            'A photo it cannot place waits for you to pick the trailer',
            'A long pause between photos starts the next trailer',
            'One-off photos of damage or a trailer: scan a QR code with your phone, sign in with your PIN, and the photo lands on the right trailer or pallet',
            'Every photo records who took it and when',
        ],
        media: {
            src: '/landing/photos.mp4',
            alt: 'Dropping photos in, picking trailers, and saving them to the packs',
            shotList: 'Import and save photos.',
        },
    },
    {
        id: 'scan',
        title: 'Scan without leaving the screen',
        benefit:
            'No more page-and-OK for every pallet. A quick callout shows who sent it, who it is for and where, then gets out of the way, so the loader keeps moving.',
        points: [
            'Sender, receiver and suburb at a glance',
            'Wrong-bay pallet? Put it back or take it to the right bay, and it is recorded either way',
            'Works through patchy signal and never double-counts a retried scan',
        ],
        media: {
            src: '/landing/scan.mp4',
            alt: 'Pallets being scanned onto a trailer, each with a quick sender and receiver callout',
            shotList: 'Three scans in a row.',
        },
    },
    {
        id: 'dg',
        title: 'Dangerous goods, placed precisely',
        benefit:
            'Know exactly where every dangerous goods pallet sits, and stop clashes before the trailer leaves.',
        points: [
            'A top-and-floor trailer map with numbered rows: tap the spot, done',
            'Food and dangerous goods clashes caught at the scan, with an alert to scalers',
            'Over a tonne declared? The trailer is flagged so the placards get added or flipped',
            'Quantities can be pasted or uploaded from the paperwork instead of typed pallet by pallet',
        ],
        media: {
            src: '/landing/dg.mp4',
            alt: 'Placing dangerous goods pallets on the top and floor trailer map',
            shotList: 'Place DG pallets on the map.',
        },
    },
    {
        id: 'damage',
        title: 'Damage and faults, recorded on the spot',
        benefit:
            'Broken pallets, label problems and trailer faults are reported in seconds, and the right people hear immediately.',
        points: [
            'Scan the pallet, say what happened, done',
            'Scalers are notified straight away, not at the end of shift',
            'Photograph the damage with a phone by scanning a QR code',
        ],
        media: {
            src: '/landing/damage.mp4',
            alt: 'Reporting a damaged pallet by scanning it and choosing what happened',
            shotList: 'Report a damaged pallet.',
        },
    },
    {
        id: 'equipment',
        title: 'Equipment counted accurately',
        benefit:
            'Red and blue pallets, straps, chains and other equipment recorded against each trailer, so nothing goes missing.',
        points: [
            'Big +1, +5 and +10 buttons: counting a dozen straps is one tap',
            'Two columns on a tablet, so the whole list fits without scrolling',
            'Counts feed straight into the movement summary',
        ],
        media: {
            src: '/landing/equipment.mp4',
            alt: 'Counting straps, chains and pallets on the equipment screen',
            shotList: 'Count equipment.',
        },
    },
    {
        id: 'admin',
        title: 'An admin side that talks to the floor',
        benefit:
            'Open any manifest and see everything: connotes, sender to receiver, depart time, driver or contractor, who is loading right now.',
        points: [
            'Send a quick message to every loader currently on that trailer',
            'Departure countdown and at-risk alerts, before a trailer misses its window',
            'A yard map the admin can change, so a new starter can see exactly where each destination goes',
        ],
        media: {
            src: '/landing/admin.mp4',
            alt: 'The operations overview, a manifest, and a message to the loaders',
            shotList: 'Open a manifest and message loaders.',
        },
    },
];

export const floor = {
    title: 'Built for the people on the floor',
    cards: [
        {
            title: 'Made for a tablet',
            text: 'Every control within reach. A B-Double’s map and the equipment list fit the screen without scrolling.',
        },
        {
            title: 'Quick, then out of the way',
            text: 'Callouts appear and fade instead of pages to dismiss, so the loader stays on one screen.',
        },
        {
            title: 'Signs in fast, stays safe',
            text: 'A PIN, with the device remembering the last username, and an automatic sign-out when it is left idle.',
        },
        {
            title: 'Alerts to the right person',
            text: 'Scalers hear about problems as they happen. Loaders are not buried in messages meant for someone else.',
        },
    ],
};

export const next = {
    title: 'What is next',
    subtitle: 'Being straight about what is built and what is still to come.',
    items: [
        {
            title: 'Photos filed straight into the company cloud drive',
            needs: 'Needs the drive and an account for the app to use.',
        },
        {
            title: 'Must-travel lists pulled in automatically',
            needs: 'Needs the source of the list. Today a scaler pastes it.',
        },
        {
            title: 'Dangerous goods quantities read from the paperwork',
            needs: 'Needs the paperwork as data. Today they are pasted or uploaded.',
        },
        {
            title: 'The camera sending photos by itself',
            needs: 'Depends on what the camera supports.',
        },
    ],
};

export const closing = {
    title: 'Less paper, fewer steps, nothing missed.',
    body: 'Every screen is built to remove a step, a trip or a guess. The live demo moves freight all day, so there is always a trailer to try.',
};
