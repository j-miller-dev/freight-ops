import { describe, expect, it } from 'vitest';
import { queueWarning, removeWarning } from '@/lib/warning-queue';

const a = { barcode: 'A', code: 'destination_mismatch' };
const b = { barcode: 'B', code: 'consignment_split' };

describe('warning queue', () => {
    it('keeps the first warning in front when another arrives', () => {
        expect(queueWarning([a], b)).toEqual([a, b]);
    });

    it('updates a pallet already queued without losing its place', () => {
        const next = { barcode: 'A', code: 'damaged_freight' };

        expect(queueWarning([a, b], next)).toEqual([next, b]);
    });

    it('removes only the pallet that was resolved', () => {
        expect(removeWarning([a, b], 'A')).toEqual([b]);
    });
});
