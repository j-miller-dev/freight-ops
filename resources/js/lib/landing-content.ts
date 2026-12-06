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
 * Clips: public/landing/*.gif, recorded from the demo data by
 * scripts/landing-clips (see its README). A feature without a `src` shows a
 * labelled placeholder instead.
 */
export const showIllustrativeNote = true;

export const hero = {
    eyebrow: 'freightOps',
    title: 'Scan it. Load it. Done.',
    subtitle:
        'A freight operations app built around the people on the floor, on a tablet: faster scans, must-travel freight nobody misses, dangerous goods placed exactly, and no more walking paperwork across the yard.',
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
            'No more page-and-OK for every pallet. A quick callout shows who sent it, who it is for and where, then gets out of the way, so the loader keeps moving.',
        points: [
            'Sender, receiver and suburb at a glance',
            'Wrong-bay pallet? Put it back or take it to the right bay, and it is recorded either way',
            'Works through patchy signal and never double-counts a retried scan',
            'Built for a tablet: every control in reach, nothing to scroll',
        ],
        media: {
            src: '/landing/scan.gif',
            alt: 'Pallets being scanned onto a trailer, each with a quick sender and receiver callout',
            shotList: 'Three scans in a row.',
        },
    },
    {
        id: 'must-travel',
        title: 'Must-travel freight that nobody can miss',
        benefit:
            'Paste a column of connote numbers and every loader hears about it. Priority freight goes to the top of the list, and anything not yet in the bay is chased, not forgotten.',
        points: [
            'Scalers paste straight from a spreadsheet; loaders just get the alert',
            'Each connote shows its state: loaded, ready in the bay, elsewhere, missing, or not found',
            'Flagged pallets jump to the top of Next up, with an alert on the trailer',
            'Replaces holding lanes: no extra lanes, no double handling',
        ],
        media: {
            src: '/landing/must-travel.gif',
            alt: 'Pasting connote numbers, then the must-travel list appearing on a trailer',
            shotList: 'Paste connotes, then open the list on a trailer.',
        },
    },
    {
        id: 'dg',
        title: 'Dangerous goods, placed precisely',
        benefit:
            'Know exactly where every DG pallet sits, and stop clashes before the trailer leaves.',
        points: [
            'A top-and-floor trailer map with numbered rows: tap the spot, done',
            'DG and food clashes caught at the scan, with an alert to scalers',
            'Over a tonne of declared DG? The trailer is flagged so the placards get added or flipped',
            'Optional A/B/C trailer labels for crews who want them, tucked away until needed',
        ],
        media: {
            src: '/landing/dg.gif',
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
            'Mistaken IBC flag? One tap undoes it',
        ],
        media: {
            src: '/landing/damage.gif',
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
            src: '/landing/equipment.gif',
            alt: 'Counting straps, chains and pallets on the equipment screen',
            shotList: 'Count equipment.',
        },
    },
    {
        id: 'photos',
        title: 'Trailer photos sorted for you',
        benefit:
            'Drop in a camera card and photos group themselves into trailers by the time they were taken. Check, save, and they join the paperwork pack.',
        points: [
            'A pause in the photos starts a new trailer; no filing by hand',
            'Nothing is uploaded until you press Save',
            'Phone-sized photos are fine',
        ],
        media: {
            src: '/landing/photos.gif',
            alt: 'Dropping photos in, picking trailers, and saving them to the packs',
            shotList: 'Import and save photos.',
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
            'One live view of what is ready, held and at risk',
        ],
        media: {
            src: '/landing/admin.gif',
            alt: 'The operations overview, a manifest, and a message to the loaders',
            shotList: 'Open a manifest and message loaders.',
        },
    },
    {
        id: 'paperwork',
        title: 'Paperwork to the office with one tap',
        benefit:
            'Check the forms, press send. The office gets the pack and the walk across the yard disappears.',
        points: [
            'A checklist shows what is in order before it goes',
            'The packet is one clean printable page',
            'Supervisors and admins are told the moment it lands',
        ],
        media: {
            src: '/landing/paperwork.gif',
            alt: 'Sending the paperwork pack to the office',
            shotList: 'Send paperwork.',
        },
    },
];

export const closing = {
    title: 'Time, accuracy, and less of the annoying stuff',
    body: 'Every screen is built to make the job quicker and the freight more accurate. The live demo moves freight all day, so there is always a trailer to try.',
};
