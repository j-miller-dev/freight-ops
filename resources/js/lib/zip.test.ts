// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { crc32, zip } from '@/lib/zip';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('zip', () => {
    it('computes the standard checksum', () => {
        expect(crc32(bytes('123456789'))).toBe(0xcbf43926);
    });

    it('writes every file and the closing record', async () => {
        const blob = zip([
            { path: 'SYD_LH1/', data: new Uint8Array() },
            { path: 'SYD_LH1/a.jpg', data: bytes('abc') },
        ]);
        const buffer = new Uint8Array(await blob.arrayBuffer());
        const view = new DataView(buffer.buffer);

        expect(view.getUint32(0, true)).toBe(0x04034b50);
        expect(view.getUint32(buffer.length - 22, true)).toBe(0x06054b50);
        expect(view.getUint16(buffer.length - 12, true)).toBe(2);
        expect(new TextDecoder().decode(buffer)).toContain('SYD_LH1/a.jpgabc');
    });
});
