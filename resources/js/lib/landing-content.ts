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
        'A tablet app for the warehouse and the office that takes a trailer from first scan to finished paperwork: faster, more accurate and with far less paper.',
};

// The first screen: what the app is and does, readable in a few seconds.
export const hero = {
    eyebrow: 'freightOps',
    title: 'Run the freight depot from one app.',
    subtitle:
        'A tablet app for the warehouse and the office that takes a trailer from first scan to finished paperwork: faster, more accurate and with far less paper.',
    does: [
        { label: 'Load', text: 'Scan freight on and place dangerous goods' },
        { label: 'Prioritise', text: 'See what must move and what can wait' },
        { label: 'Report', text: 'Damage, alerts and messages, on the spot' },
        { label: 'Hand off', text: 'Checklists, maps and paperwork ready' },
    ],
};

// Why it exists, said plainly before any feature.
export const goal = {
    title: 'Built to move us into the future',
    body: 'The goal is simple: be concise and accurate in everything we do, and make the work easier and more accessible for everyone doing it.',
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
    { id: 'damage', label: 'Damage and faults' },
    { id: 'qr', label: 'QR reporting' },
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
];

export const paperless = {
    title: 'Close the manifest and the paperwork is ready',
    subtitle:
        'By the time a manifest closes, the required paperwork is mostly automated and prefilled from the work already recorded, ready to be handed off. No walk from the hut to the office.',
    items: [
        {
            label: 'Load restraint checklist',
            text: 'Already signed by the loader on the tablet.',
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
        text: 'One tap. The office is told, and everything is in one printable pack.',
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
        text: 'Label a trailer unit as carrying food, and the app guards it: toxic or corrosive freight headed there is warned before it is placed.',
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
            text: 'Scalers, supervisors and admins mark a customer as priority or able to wait. Priority sits directly under must travel in Next up, and anything waiting too long turns red.',
        },
        {
            label: 'An order',
            text: 'Add it to must travel to push it up, or hold a consignment back so more important freight goes first.',
        },
    ],
    finding: [
        {
            label: 'Next up',
            text: 'Ranks the freight ready in the bay: must travel first, then priority customers, then the rest by urgency, counting service level, departure time, part loaded orders and time waiting. Each one says why, and held back freight stays off the list.',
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
        title: 'One clear screen for loaders',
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
        title: 'Everyone knows when the trailer has to go',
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
        title: 'Every dangerous goods pallet accounted for',
        benefit:
            'Every dangerous goods pallet is accounted for on an interactive DG map, so clashes are caught while loading, not after the trailer has gone.',
        points: [
            'Tap the row, side and deck: done',
            'Label a trailer unit as food, and placing toxic or corrosive freight on it stops with a warning',
            'Food on the same trailer as toxic or corrosive freight also alerts the scalers',
            'Over a tonne declared flags the trailer for placards, and the scaler is notified for compliance',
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
        title: 'Find any consignment in a tap',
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
        title: 'Load checks done properly, without paper',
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
        title: 'A DG map you can print and trust',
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
        title: 'Know where every bay is (being built)',
        benefit:
            'Still under construction. The main goal is clarity: anyone, including a new starter, can see where every bay and location is throughout the warehouse, so freight ends up in the right place.',
        points: [
            'Working today as an early version: drag an area, or tap it and tap where it goes',
            'Saves as you go, with undo',
            'Runners see the same map while they work',
        ],
        media: {
            src: '/landing/yard-map.mp4',
            alt: 'Moving areas around on the yard map',
            shotList: 'Move two areas.',
        },
    },
    {
        id: 'damage',
        title: 'See it, snap it, send it',
        benefit:
            'Spot damage on a trailer? See freight that is not fit to send? Take a photo and send it straight away.',
        points: [
            'Freight: scan the pallet, say what happened, then add photos from your phone',
            'Trailer: pick the fault and snap it on the tablet, or on your phone with a secure QR code',
            'Scalers hear about it straight away, not at the end of the shift',
            'Damaged freight stays flagged until a scaler clears it, so it never just goes missing while being looked at',
            'Scalers mark it as theirs, so the floor can see who has it',
            'Try to load it before it is cleared and the loader is warned',
        ],
        media: {
            src: '/landing/damage.mp4',
            alt: 'Reporting a damaged pallet by scanning it',
            shotList: 'Report a damaged pallet.',
        },
    },
    {
        id: 'qr',
        title: 'Your phone is the camera',
        benefit:
            'Found some damage? Scan the code on the tablet and take the photo with your phone.',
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
        id: 'alerts',
        title: 'The right person hears straight away',
        benefit:
            'No walking over or hunting someone down. The app tells the admin side what needs attention, and the admin side can talk back to the floor.',
        points: [
            'One press to say IBCs are loaded, a scaler is needed, freight will not fit or placards need checking',
            'IBCs needing a sticker, damage to inspect, trailer faults and finished trailers show in notifications',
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
        title: 'Must travel: stay on top of it, live',
        benefit:
            'The system for must travel freight: one live, real-time list that keeps the office, scalers, loaders and supervisors on top of it until it is loaded.',
        points: [
            'Office, scalers and supervisors add connotes by pasting, typing or scanning',
            'Loaders are notified as must travel freight comes up in their bay, warned again on the scan, and see it first in Next up',
            'Scalers see their own area first',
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
        title: 'The whole operation at a glance',
        benefit:
            'What used to be chased by walking, calling and copying is gathered automatically from the work already recorded.',
        points: [
            'Every trailer with how close it is to closing',
            'Damage, trailer faults and dangerous goods weight surfaced without asking',
            'Open any manifest for its connotes, driver, departure time and who is loading',
            'Customer flags, must travel and trailer seals managed from the same place',
        ],
        media: {
            src: '/landing/admin.mp4',
            alt: 'The operations overview, a manifest, and a message to the loaders',
            shotList: 'Open a manifest and message loaders.',
        },
    },
    {
        id: 'photos',
        title: 'Trailer photos, heading for hands-free',
        benefit:
            'Today you drop in a whole camera card, check the trailers the app suggests, and save. The next step is photos that upload and file themselves.',
        points: [
            'Working now: photos are grouped by trailer, with the fleet number or rego read as a best guess that a person checks',
            'Working now: saved photos join that trailer’s paperwork',
            'Not built yet: the camera has its own Wi-Fi, so with the right permissions photos could upload with nothing plugged in',
            'Not built yet: text recognition placing each photo in the folder for its exact trailer',
        ],
        media: {
            src: '/landing/photos.mp4',
            alt: 'Dropping photos in, picking trailers, and saving them',
            shotList: 'Import and save photos.',
        },
    },
];

export const next = {
    title: 'Where it goes next',
    subtitle: 'What is still to come, and what each one needs.',
    items: [
        {
            title: 'Trailer photos that upload and file themselves',
            needs: 'From the camera’s own Wi-Fi into each trailer’s folder. Needs permission for the camera and the company drive.',
        },
        {
            title: 'The yard map drawn to the real warehouse',
            needs: 'Needs the actual floor layout. An early draggable version works today.',
        },
        {
            title: 'Must travel lists pulled in automatically',
            needs: 'Needs the source of the list. Today people paste or scan it in.',
        },
        {
            title: 'Dangerous goods quantities read from the paperwork',
            needs: 'Needs the paperwork as data. Today they are pasted or uploaded.',
        },
    ],
};

// The person behind it, in their own words (lightly tidied).
export const about = {
    title: 'Why I built this',
    name: 'Jason',
    role: 'Freight loader and scaler by day, software developer in the making by night',
    photo: {
        src: '/landing/about.jpg',
        alt: 'Jason wearing a navy FreightOps cap',
    },
    story: [
        'I have more than five years of experience in freight, and I have been learning to code. Combining those two worlds put me in a unique position.',
        'I could see the pain points first hand, and the many things that could make freight logistics better. Ideas and features kept popping into my head: what would make this easier, faster or more sensible?',
        'I want to truly help the company move forward and progress, with tools that feel intuitive, and show that nothing can stop us.',
    ],
};

export const closing = {
    title: 'Move freight faster, and get it right.',
    body: 'More accurate movements, less paperwork, and promises to customers kept. Every screen is built to remove a step, a trip or a guess. Try it: the live demo always has a trailer to load.',
};
