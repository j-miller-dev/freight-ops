// The places this computer looks after: a hut's camera covers a few
// destinations (Sydney, Canberra, Newcastle...), so the choice is kept on the
// device and shared by the operations overview and the photo page. An empty
// list means everywhere.

const KEY = 'freight.myDestinations';

// Which places each hut looks after. A working grouping, to be adjusted; a new
// depot has no area until it is added here (it can still be picked by itself).
export const AREAS: { label: string; codes: string[] }[] = [
    { label: 'NSW', codes: ['SYD', 'NCL', 'CBR', 'WGA', 'ALB'] },
    { label: 'SA / WA / NT', codes: ['ADL', 'PER', 'DWN'] },
    { label: 'QLD', codes: ['BNE', 'GLD', 'TSV', 'ROK', 'MKY'] },
    {
        label: 'Melbourne & regional Vic',
        codes: ['MEL', 'BEN', 'BAL', 'WOD', 'WBL', 'GEE', 'SHP', 'TRG', 'MIL'],
    },
    { label: 'TAS', codes: ['HBA', 'LST'] },
];

export function hasArea(codes: string[], chosen: string[]): boolean {
    return codes.length > 0 && codes.every((code) => chosen.includes(code));
}

/** Switch a whole area on, or off if all of it is already on. */
export function toggleArea(codes: string[], chosen: string[]): string[] {
    return hasArea(codes, chosen)
        ? chosen.filter((code) => !codes.includes(code))
        : [...new Set([...chosen, ...codes])].sort();
}

export function parseDestinations(value: string | null | undefined): string[] {
    return [
        ...new Set(
            (value ?? '')
                .split(',')
                .map((code) => code.trim().toUpperCase())
                .filter((code) => /^[A-Z0-9]{1,10}$/.test(code)),
        ),
    ].sort();
}

export function loadMyDestinations(): string[] {
    try {
        return parseDestinations(localStorage.getItem(KEY));
    } catch {
        return [];
    }
}

export function saveMyDestinations(codes: string[]): void {
    try {
        localStorage.setItem(KEY, codes.join(','));
    } catch {
        // Private browsing or a full disk: the choice lasts for this visit.
    }
}

/** Is a trailer going to any of the chosen places? Nothing chosen means yes. */
export function goesTo(destinations: string[], chosen: string[]): boolean {
    return (
        chosen.length === 0 ||
        destinations.some((code) => chosen.includes(code))
    );
}
