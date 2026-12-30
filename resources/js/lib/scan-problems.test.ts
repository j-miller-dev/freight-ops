import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/outbox';
import {
    clearProblems,
    listProblems,
    refusedScanMessage,
    saveProblem,
} from '@/lib/scan-problems';

describe('refusedScanMessage', () => {
    it('names the barcode when the server refuses to scan', () => {
        const result = refusedScanMessage(
            'BARCODE-001',
            'manifest_not_open',
            'This manifest is closed.',
        );

        expect(result).toBe('BARCODE-001: This manifest is closed.');
    });

    it('returns null for a warning the loader can confirm', () => {
        expect(
            refusedScanMessage('BARCODE-001', 'destination_mismatch'),
        ).toBeNull();
    });

    it('still says something when there is no code or message', () => {
        expect(refusedScanMessage('BARCODE-001', '')).toBe(
            'BARCODE-001: The scan could not be recorded.',
        );
    });
});

describe('saved problems', () => {
    const add = (manifestId: string, userId = 1) =>
        db.outbox.add({
            client_event_id: crypto.randomUUID(),
            manifest_id: manifestId,
            user_id: userId,
            barcode: 'BARCODE-001',
            occurred_at: '2026-12-30T00:00:00.000Z',
            acknowledged_warnings: [],
            status: 'synced',
            retry_count: 0,
            created_at: Date.now(),
        });

    beforeEach(async () => {
        await db.outbox.clear();
    });

    it('lists only this manifest and this user', async () => {
        await saveProblem(await add('one'), 'mine');
        await saveProblem(await add('two'), 'other manifest');
        await saveProblem(await add('one', 2), 'other user');

        expect(await listProblems('one', 1)).toEqual(['mine']);
    });

    it('forgets them once dismissed', async () => {
        await saveProblem(await add('one'), 'mine');
        await clearProblems('one', 1);

        expect(await listProblems('one', 1)).toEqual([]);
    });
});
