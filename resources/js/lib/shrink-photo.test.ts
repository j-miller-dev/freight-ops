import { describe, expect, it } from 'vitest';
import { fitWithin, shrinkPhoto, SMALL_ENOUGH } from './shrink-photo';

describe('fitWithin', () => {
    it('scales the long edge down and keeps the shape', () => {
        expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
        expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    });

    it('never scales a small photo up', () => {
        expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    });
});

describe('shrinkPhoto', () => {
    it('leaves small photos and non-images alone', async () => {
        const small = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
        const pdf = new File([new Uint8Array(SMALL_ENOUGH + 1)], 'a.pdf', {
            type: 'application/pdf',
        });

        expect(await shrinkPhoto(small)).toBe(small);
        expect(await shrinkPhoto(pdf)).toBe(pdf);
    });

    it('returns the original when the browser cannot decode it', async () => {
        const broken = new File([new Uint8Array(SMALL_ENOUGH + 1)], 'b.jpg', {
            type: 'image/jpeg',
        });

        expect(await shrinkPhoto(broken)).toBe(broken);
    });
});
