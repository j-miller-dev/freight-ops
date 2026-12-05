import type { BarRow } from '@/components/landing/before-after-bars';
import type { Media } from '@/components/landing/feature-media';

/**
 * Everything the public overview page says, in one place, so the numbers and
 * clips can be swapped without touching the layout.
 *
 * THE FIGURES BELOW ARE ILLUSTRATIVE ESTIMATES, NOT MEASUREMENTS. Replace them
 * with timings from the floor before sending the link to anyone who will
 * quote them, then set `showIllustrativeNote` to false.
 *
 * Clips: drop an .mp4/.webm (best, tiny, autoplays muted) or .gif into
 * public/landing/ and set `src` to `/landing/<file>`. Until then each
 * feature shows a labelled placeholder describing what to record.
 */
export const showIllustrativeNote = true;

export const hero = {
    eyebrow: 'freightOps',
    title: 'Scan it. Load it. Done.',
    subtitle:
        'A freight operations app built around the people on the floor: faster scans, fewer mistakes, and no more walking paperwork across the yard.',
};

export const stats: {
    value: number;
    prefix?: string;
    suffix?: string;
    label: string;
}[] = [
    { value: 5, suffix: '×', label: 'quicker from scan to confirmed' },
    { value: 13, suffix: ' min', label: 'saved on paperwork per trailer' },
    { value: 0, label: 'trips to the office to hand in forms' },
];

export const comparison: BarRow[] = [
    {
        label: 'Scan a pallet and confirm it',
        before: 12,
        after: 2,
        unit: 'sec',
    },
    { label: 'Find where a DG pallet sits', before: 5, after: 1, unit: 'min' },
    {
        label: 'Finish and hand in trailer paperwork',
        before: 15,
        after: 2,
        unit: 'min',
    },
    {
        label: 'Tell everyone on a trailer something changed',
        before: 10,
        after: 1,
        unit: 'min',
    },
];

export type Feature = {
    id: string;
    title: string;
    benefit: string;
    points: string[];
    media: Media;
};

export const features: Feature[] = [
    {
        id: 'scan',
        title: 'Scan without leaving the screen',
        benefit:
            'No more page-and-OK for every pallet. A quick callout shows who sent it, who it is for and where, then gets out of the way.',
        points: [
            'Sender, receiver and suburb at a glance: "that\'s Mission Foods, that\'s Coles"',
            'Wrong-bay pallet? Put it back in the breezeway or take it to the right bay, and it is recorded either way',
            'Works through patchy signal and never double-counts a retried scan',
        ],
        media: {
            alt: 'A pallet being scanned with the sender and receiver callout',
            shotList:
                'Screen-record 3 scans in a row: callout appears, fades, next scan. Show the wrong-bay prompt once.',
        },
    },
    {
        id: 'priority',
        title: 'Priority flags, not holding lanes',
        benefit:
            'Stock replenishment can wait for the important freight, with no double handling and no extra lanes.',
        points: [
            'A small flag on the pallet says what can wait and what takes precedence',
            'Nothing slows the loader down: it is a reminder, not a blocker',
            'Split consignments are tracked once, so loaders are not nagged about a split they already accepted',
        ],
        media: {
            alt: 'A held-back flag on a scanned pallet',
            shotList:
                'Scan a held-back pallet (amber flag), then a priority one. Show the split-consignment page briefly.',
        },
    },
    {
        id: 'dg',
        title: 'Dangerous goods, placed precisely',
        benefit:
            'Know exactly where every DG pallet sits, and stop clashes before the trailer leaves.',
        points: [
            'A trailer map with exact DG positions',
            'DG and food clashes caught at the scan, with an alert to scalers',
            'Over a tonne of declared DG? The trailer is flagged so the placards get added or flipped',
            'Drivers with a DG licence are shown to loaders on the manifest',
        ],
        media: {
            alt: 'The trailer map with dangerous goods positions and the over-a-tonne banner',
            shotList:
                'Open the DG map, place a pallet, trigger the clash warning, then show the red "over 1 t" banner.',
        },
    },
    {
        id: 'damage',
        title: 'Damage and faults, recorded on the spot',
        benefit:
            'Broken pallets, label problems and trailer faults are reported in seconds with photos, and the right people hear immediately.',
        points: [
            'Freight damage and trailer faults captured with photos',
            'Scalers are notified straight away, not at the end of shift',
            'Mistaken IBC flag? One tap undoes it',
        ],
        media: {
            alt: 'Reporting a damaged pallet and the scaler notification',
            shotList:
                'Report a damaged pallet with a photo on one device; show the notification arriving on the scaler screen.',
        },
    },
    {
        id: 'equipment',
        title: 'Equipment counted accurately',
        benefit:
            'Red and blue pallets, cages and other ancillary equipment recorded against each trailer, so nothing goes missing.',
        points: [
            'Counts feed straight into the movement summary',
            'The paper sheet nobody wants to copy out is generated for you',
        ],
        media: {
            alt: 'Recording equipment on a trailer',
            shotList:
                'Tap through the equipment counts, then show the movement summary they appear on.',
        },
    },
    {
        id: 'deadline',
        title: 'A close deadline everyone can see',
        benefit:
            'Departure time is always in front of the crew, and scalers are warned when a trailer is at risk of missing it.',
        points: [
            'Countdown to departure on the loader and admin screens',
            'At-risk trailers raise an alert before they miss the window',
            'Automated manifest notes keep the next shift in the picture',
        ],
        media: {
            alt: 'The departure countdown and an at-risk alert',
            shotList:
                'Show the countdown badge turning amber then red, and the at-risk notification appearing.',
        },
    },
    {
        id: 'admin',
        title: 'An admin side that talks to the floor',
        benefit:
            'Click any manifest and see everything: connotes, sender to receiver, depart time, driver or contractor, who is loading right now.',
        points: [
            'Send a quick message to every loader currently on that trailer',
            'Scalers are told when an IBC needs a big EIP sticker or a pallet is set aside',
            'One live view of what is ready, held and at risk',
        ],
        media: {
            alt: 'The admin manifest page and a broadcast reaching loaders',
            shotList:
                'Open a manifest in admin, tap a quick message, cut to the loader screen where the toast lands.',
        },
    },
    {
        id: 'paperwork',
        title: 'Paperwork to the office with one tap',
        benefit:
            'Close the manifest, check the forms, press send. The office gets the pack and the walk across the yard disappears.',
        points: [
            'A checklist shows what is in order before it goes',
            'The packet is one clean printable page',
            'Supervisors and admins are told the moment it lands',
        ],
        media: {
            alt: 'Sending the paperwork pack to the office',
            shotList:
                'Close a manifest, show the paperwork checklist, press Send, then show the pack arriving for the office.',
        },
    },
];

export const closing = {
    title: 'Time, accuracy, and less of the annoying stuff',
    body: 'Every screen is built to make the job quicker and the freight more accurate. That saves time, and time is money.',
};
