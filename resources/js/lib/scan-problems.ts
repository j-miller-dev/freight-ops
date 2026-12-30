export const WARNING_CODES = [
    'destination_mismatch',
    'consignment_split',
    'handling_unit_already_assigned',
    'segregation_clash',
    'damaged_freight',
] as const;

export type WarningCode = (typeof WARNING_CODES)[number];

export function isWarningCode(code: string): code is WarningCode {
    return (WARNING_CODES as readonly string[]).includes(code);
}

// null means the loader can confirm it; a string goes on the problem list.
export function refusedScanMessage(
    barcode: string,
    code: string,
    message = 'The scan could not be recorded.',
): string | null {
    if (isWarningCode(code)) {
        return null;
    }

    return `${barcode}: ${message}`;
}
