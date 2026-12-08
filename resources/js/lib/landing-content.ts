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
        'A faster freight floor: dangerous goods mapped precisely, consignments tracked, checklists built in, must travel freight chased, and trailer photos filed.',
};

export const hero = {
    eyebrow: 'freightOps',
    title: 'Faster loading. Fewer mistakes. No paper chase.',
    subtitle:
        'One app for the dock and the office. Scan, place, check and report as the work happens, and the people who need to know do.',
};

// Why it exists, said plainly before any feature.
export const goal = {
    title: 'The goal: move the whole operation forward',
    body: 'To be concise and accurate in everything we do, while making the work easier and more accessible for the people doing it.',
    aims: [
        'More accurate freight movements',
        'Faster freight movements',
        'Less paperwork',
        'Promises to customers kept',
    ],
};

// The main things, in order. Each id is a section further down the page.
export const glance: { id: string; label: string }[] = [
    { id: 'speed', label: 'Faster loader screen' },
    { id: 'countdown', label: 'Departure countdown' },
    { id: 'dg', label: 'Dangerous goods map' },
    { id: 'consignments', label: 'Consignment tracker' },
    { id: 'checklist', label: 'Built-in checklist' },
    { id: 'dg-print', label: 'Printed DG map' },
    { id: 'yard', label: 'Yard map (in progress)' },
    { id: 'damage', label: 'Damage scan' },
    { id: 'qr', label: 'QR reporting' },
    { id: 'labels', label: 'Bad label fix' },
    { id: 'alerts', label: 'Messages and alerts' },
    { id: 'must-travel', label: 'Must travel' },
    { id: 'flags', label: 'Freight flags' },
    { id: 'admin', label: 'Admin dashboard' },
    { id: 'photos', label: 'Trailer photos' },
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
];

export const paperless = {
    title: 'Close the manifest and the paperwork is ready',
    subtitle:
        'By the time a manifest closes, the required paperwork is mostly automated and prefilled from the work already recorded, ready to be handed off.',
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
        text: 'Flagged by the loader from Message, under More. The scaler gets the class, UN number and name for the EIP sticker.',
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
    title: 'Flags that say what moves and what can sit',
    subtitle:
        'Customers and orders can be flagged up or down, live and on demand, to help keep the promises made to them. Holding bays were considered and decided against: they take time and space and mean handling freight twice.',
    control: [
        {
            label: 'A customer',
            text: 'Scalers, supervisors and admins mark a customer as priority or able to wait. Priority moves up Next up, and anything waiting too long turns red.',
        },
        {
            label: 'An order',
            text: 'Add it to must travel to push it up, or hold a consignment back so more important freight goes first.',
        },
    ],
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
        id: 'speed',
        title: 'A faster, clearer loader screen',
        benefit:
            'Everything a loader needs sits on one screen: scan in the middle, the common jobs one tap away down the side.',
        points: [
            'Sender, receiver and suburb flash up on each scan, then get out of the way',
            'Wrong bay pallet? Put it back or move it, and it is recorded either way',
            'Joining a trailer someone else started shows what is already on it, once',
            'Quick PIN sign in, and a retried scan is never counted twice',
        ],
        media: {
            src: '/landing/scan.mp4',
            alt: 'Pallets being scanned onto a trailer, each with a quick callout',
            shotList: 'Three scans in a row.',
        },
    },
    {
        id: 'countdown',
        title: 'Every loader can see when it has to be finished',
        benefit:
            'The departure time and a live countdown sit at the top of the trailer screen, so nobody has to ask how long is left.',
        points: [
            'Turns amber inside two hours and red inside thirty minutes',
            'Scalers, supervisors and admins are warned when a trailer is close to leaving and not finished',
        ],
        media: {
            src: '/landing/countdown.mp4',
            alt: 'The departure countdown on the trailer screen changing colour',
            shotList: 'Open a trailer near departure.',
        },
    },
    {
        id: 'dg',
        title: 'Dangerous goods mapped as they are loaded',
        benefit:
            'Every dangerous goods pallet is placed on a picture of the trailer, so each one is accounted for and clashes are caught before it leaves.',
        points: [
            'Tap the row, side and deck: done',
            'Clashes with food or other classes are warned at the scan, and scalers are told',
            'Over a tonne declared flags the trailer for placards',
            'Anything not placed yet is listed, not forgotten',
        ],
        media: {
            src: '/landing/dg.mp4',
            alt: 'Placing dangerous goods pallets on the trailer map',
            shotList: 'Place DG pallets on the map.',
        },
    },
    {
        id: 'consignments',
        title: 'Consignments and splits at a glance',
        benefit:
            'One tap shows every consignment on the trailer, what is loaded, and what is still waiting.',
        points: [
            'Colour shows whether the rest is ready in the bay or missing from it',
            'Filter to splits, ready, not in bay or complete',
            'Open one to see each piece and where it was last scanned',
            'Finishing a trailer lists anything part loaded, and asks if you are sure',
        ],
        media: {
            src: '/landing/consignments.mp4',
            alt: 'Opening the consignment list and checking one',
            shotList: 'Open Consignments, filter, open one.',
        },
    },
    {
        id: 'checklist',
        title: 'Restraint and dimension checklist, built in',
        benefit:
            'The load restraint and dimension checks are done on the tablet, with no form to find, write up or walk across the yard.',
        points: [
            'Everything starts as OK: tap only what is not',
            'Items that rarely apply start as not applicable',
            'Signed on screen, and anything flagged goes to the scaler',
            'A trailer cannot be finished without it',
        ],
        media: {
            src: '/landing/checklist.mp4',
            alt: 'Flagging one item on the checklist and signing it',
            shotList: 'Checklist: flag one, sign, submit.',
        },
    },
    {
        id: 'dg-print',
        title: 'A precise dangerous goods map on paper',
        benefit:
            'The map made while loading prints as it is, so the sheet matches the trailer.',
        points: [
            'Each trailer unit drawn row by row, with class diamonds and UN numbers',
            'Top deck and food are marked',
            'Included in the trailer paperwork, ready to print',
        ],
        media: {
            src: '/landing/dg-print.mp4',
            alt: 'The dangerous goods map in the paperwork pack',
            shotList: 'Scroll to the DG map in the pack.',
        },
    },
    {
        id: 'yard',
        title: 'A yard map of every bay, now being built',
        benefit:
            'Still under construction. The main goal is clarity: anyone, including a new starter, can see where every bay and location is throughout the warehouse, so freight ends up in the right place.',
        points: [
            'Working today as an early version: drag an area, or tap it and tap where it goes',
            'Saves as you go, with undo',
            'Runners see the same map while they work',
            'Still to come: the real warehouse layout',
        ],
        media: {
            src: '/landing/yard-map.mp4',
            alt: 'Moving areas around on the yard map',
            shotList: 'Move two areas.',
        },
    },
    {
        id: 'damage',
        title: 'Damage reported with a quick scan',
        benefit:
            'Scan the pallet, say what happened, done. Trailer faults can be reported from the same screen.',
        points: [
            'Scalers hear about it straight away, not at the end of the shift',
            'The pallet is pulled out as an exception so it is not lost track of',
        ],
        media: {
            src: '/landing/damage.mp4',
            alt: 'Reporting a damaged pallet by scanning it',
            shotList: 'Report a damaged pallet.',
        },
    },
    {
        id: 'qr',
        title: 'Scan a QR code and report from your phone',
        benefit:
            'Standing at the damage? Scan the code on the tablet and your phone becomes the camera.',
        points: [
            'Sign in with your PIN, take the photo, and it lands on the right pallet or trailer',
            'The code works for a short time and for that one thing only',
            'Every photo records who took it and when',
        ],
        media: {
            src: '/landing/qr.mp4',
            alt: 'Making a QR code for damage photos',
            shotList: 'Report damage, make a code.',
        },
    },
    {
        id: 'labels',
        title: 'Bad labels sorted from the fork',
        benefit:
            'A label that will not scan is one of the most annoying jobs on the floor. Look up the connote and print a new one, or flag it and keep moving.',
        points: [
            'Type the connote, pick the piece and send it to a Zebra label printer',
            'No label, damaged, or just will not scan? Report it in a couple of taps',
            'The scaler is told, so the pallet does not quietly sit',
        ],
        media: {
            src: '/landing/labels.mp4',
            alt: 'Looking up a connote to reprint a label',
            shotList: 'Search a connote on the reprint page.',
        },
    },
    {
        id: 'alerts',
        title: 'Messages and alerts that reach the right person',
        benefit:
            'No walking over or hunting someone down. The app tells the admin side what needs attention, and the admin side can talk back to the floor.',
        points: [
            'One press to say IBCs are loaded, a scaler is needed, freight will not fit or placards need checking',
            'IBC flagged? The scaler gets what the EIP sticker needs',
            'Damage to inspect, trailer faults, unscannable freight and finished trailers show in notifications',
            'The office can send a message to everyone loading a trailer',
        ],
        media: {
            src: '/landing/alerts.mp4',
            alt: 'Opening the notifications list on the admin side',
            shotList: 'Open the bell.',
        },
    },
    {
        id: 'must-travel',
        title: 'Must travel keeps everyone on the same page',
        benefit:
            'One live list connects the office, scalers, loaders and supervisors until the freight is loaded.',
        points: [
            'Office, scalers and supervisors add connotes by pasting, typing or scanning',
            'Scalers see their own area first; loaders are told as it is scanned and see it first in Next up',
            'Anyone looking can say so, leave a note and see the last scan',
            'Not loaded two hours before the last trailer? The supervisor is told',
            'Loaded freight drops off the list',
        ],
        media: {
            src: '/landing/must-travel.mp4',
            alt: 'Pasting connote numbers, then the list appearing on a trailer',
            shotList: 'Paste connotes, then open the list on a trailer.',
        },
    },
];

// Shown after the flags: where it all comes together.
export const officeFeatures: Feature[] = [
    {
        id: 'admin',
        title: 'An admin dashboard that joins it up',
        benefit:
            'What used to be chased by walking, calling and copying is gathered automatically from the work already recorded.',
        points: [
            'Every trailer with how close it is to closing',
            'Damage, trailer faults and dangerous goods weight surfaced without asking',
            'Departure countdown and at risk alerts before a trailer misses its window',
            'Open a manifest and message everyone loading it',
            'On closing a manifest the paperwork is mostly prefilled and ready to hand off in one tap',
        ],
        media: {
            src: '/landing/admin.mp4',
            alt: 'The operations overview, a manifest, and a message to the loaders',
            shotList: 'Open a manifest and message loaders.',
        },
    },
    {
        id: 'photos',
        title: 'Trailer photos filed for you',
        benefit:
            'Drop in a whole camera card. The app groups the photos by trailer, suggests which one each group is, and you check and save.',
        points: [
            'Reads the fleet number or rego as a best guess, and a person always checks',
            'Photos join that trailer’s paperwork',
            'Phone photos work too, through a QR code',
            'The goal is photos going straight from the camera to the right folder, once there is Wi-Fi and drive access',
        ],
        media: {
            src: '/landing/photos.mp4',
            alt: 'Dropping photos in, picking trailers, and saving them',
            shotList: 'Import and save photos.',
        },
    },
];

export const next = {
    title: 'What is next',
    subtitle: 'Being straight about what is built and what is still to come.',
    items: [
        {
            title: 'The yard map drawn to the real warehouse',
            needs: 'Needs the actual floor layout. An early draggable version works today.',
        },
        {
            title: 'Photos filed straight into the day’s folder on the company drive',
            needs: 'Needs permission, the drive and an account for the app to use.',
        },
        {
            title: 'Must-travel lists pulled in automatically',
            needs: 'Needs the source of the list. Today people paste or scan it in.',
        },
        {
            title: 'Dangerous goods quantities read from the paperwork',
            needs: 'Needs the paperwork as data. Today they are pasted or uploaded.',
        },
        {
            title: 'The camera sending photos by itself',
            needs: 'Needs access to its Wi-Fi, and depends on what the camera supports.',
        },
    ],
};

export const closing = {
    title: 'Less paper, fewer steps, nothing missed.',
    body: 'Every screen is built to remove a step, a trip or a guess. The live demo moves freight all day, so there is always a trailer to try.',
};
