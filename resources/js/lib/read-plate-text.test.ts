import { describe, expect, it } from 'vitest';
import { tileRects } from './read-plate-text';

describe('tileRects', () => {
    const rects = tileRects(4096, 3072);

    it('makes nine tiles, centre first', () => {
        expect(rects).toHaveLength(9);
        // The middle tile is centred on the image.
        expect(rects[0].left + rects[0].width / 2).toBeCloseTo(2048, -1);
        expect(rects[0].top + rects[0].height / 2).toBeCloseTo(1536, -1);
    });

    it('keeps every tile inside the image', () => {
        for (const rect of rects) {
            expect(rect.left).toBeGreaterThanOrEqual(0);
            expect(rect.top).toBeGreaterThanOrEqual(0);
            expect(rect.left + rect.width).toBeLessThanOrEqual(4096);
            expect(rect.top + rect.height).toBeLessThanOrEqual(3072);
        }
    });

    it('overlaps neighbours so a number split by an edge is whole in another tile', () => {
        const byLeft = [...rects].sort((a, b) => a.left - b.left);
        const lefts = [...new Set(byLeft.map((rect) => rect.left))];

        expect(lefts[0] + rects[0].width).toBeGreaterThan(lefts[1]);
    });

    it('covers the whole image', () => {
        expect(Math.min(...rects.map((r) => r.left))).toBe(0);
        expect(Math.max(...rects.map((r) => r.left + r.width))).toBe(4096);
        expect(Math.min(...rects.map((r) => r.top))).toBe(0);
        expect(Math.max(...rects.map((r) => r.top + r.height))).toBe(3072);
    });
});
