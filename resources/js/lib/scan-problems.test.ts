import { describe, expect, it } from 'vitest';
import { refusedScanMessage } from '@/lib/scan-problems';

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
