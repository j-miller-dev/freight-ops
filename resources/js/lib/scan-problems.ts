import { db, isOwnedBy } from '@/lib/outbox';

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

// Kept on the device until dismissed, so a reload cannot lose one.
export async function saveProblem(id: number, problem: string): Promise<void> {
    await db.outbox.update(id, { status: 'refused', problem });
}

const refused = (manifestId: string, userId: number) =>
    db.outbox
        .where('status')
        .equals('refused')
        .filter((e) => e.manifest_id === manifestId && isOwnedBy(e, userId));

export async function listProblems(
    manifestId: string,
    userId: number,
): Promise<string[]> {
    const entries = await refused(manifestId, userId).toArray();

    return [...new Set(entries.flatMap((e) => e.problem ?? []))];
}

export async function clearProblems(
    manifestId: string,
    userId: number,
): Promise<void> {
    await refused(manifestId, userId).modify({ status: 'synced' });
}
