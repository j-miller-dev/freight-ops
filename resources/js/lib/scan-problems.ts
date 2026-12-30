import { db, isOwnedBy } from '@/lib/outbox';
import type { OutboxEntry } from '@/lib/outbox';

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

const held = (
    status: 'refused' | 'warned',
    manifestId: string,
    userId: number,
) =>
    db.outbox
        .where('status')
        .equals(status)
        .filter((e) => e.manifest_id === manifestId && isOwnedBy(e, userId));

export async function listProblems(
    manifestId: string,
    userId: number,
): Promise<string[]> {
    const entries = await held('refused', manifestId, userId).toArray();

    return [...new Set(entries.flatMap((e) => e.problem ?? []))];
}

export async function clearProblems(
    manifestId: string,
    userId: number,
): Promise<void> {
    await held('refused', manifestId, userId).modify({ status: 'synced' });
}

export async function listWarnings(
    manifestId: string,
    userId: number,
): Promise<OutboxEntry[]> {
    return held('warned', manifestId, userId).sortBy('created_at');
}

export async function clearWarnings(
    manifestId: string,
    userId: number,
    barcode: string,
): Promise<void> {
    await held('warned', manifestId, userId)
        .and((e) => e.barcode === barcode)
        .modify({ status: 'synced' });
}

// Kept until answered. A newer warning for the same pallet replaces the old.
export async function saveWarning(
    id: number,
    warning: NonNullable<OutboxEntry['warning']>,
): Promise<void> {
    const entry = await db.outbox.get(id);

    if (!entry) {
        return;
    }

    await clearWarnings(entry.manifest_id!, entry.user_id!, entry.barcode);
    await db.outbox.update(id, { status: 'warned', warning });
}
