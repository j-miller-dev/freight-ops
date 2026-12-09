import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    about,
    features,
    flags,
    glance,
    moreFeatures,
    moreGlance,
    next,
    thenNow,
} from './landing-content';

const publicFile = (src: string) => join(process.cwd(), 'public', src);

describe('overview content', () => {
    it('only points at clips and photos that exist', () => {
        const sources = [
            ...[...features, ...moreFeatures].map((f) => f.media.src),
            about.photo.src,
        ];

        for (const src of sources) {
            expect(src, 'every feature has media').toBeTruthy();
            expect(existsSync(publicFile(src as string)), `${src} exists`).toBe(
                true,
            );
        }
    });

    it('gives each feature a unique id', () => {
        const ids = [...features, ...moreFeatures].map((f) => f.id);

        expect(new Set(ids).size).toBe(ids.length);
    });

    it('links the at-a-glance list to sections on the page, in order', () => {
        expect(glance.map((item) => item.id)).toEqual([
            ...features.map((f) => f.id),
            'flags',
        ]);
    });

    it('has a name to pick for every secondary feature, in order', () => {
        expect(moreGlance.map((item) => item.id)).toEqual(
            moreFeatures.map((f) => f.id),
        );
    });

    it('shows the old way and the new way for every comparison', () => {
        for (const row of thenNow) {
            expect(row.then.length).toBeGreaterThan(0);
            expect(row.now.length).toBeGreaterThan(0);
            expect(row.result).not.toBe('');
        }
    });

    it('has a legend entry for each flag, and says what is still to come', () => {
        expect(new Set(flags.map((f) => f.look)).size).toBe(flags.length);
        expect(next.items.length).toBeGreaterThan(0);
    });

    it('states no timings it cannot back up', () => {
        const everything = JSON.stringify({
            features,
            moreFeatures,
            flags,
            thenNow,
            next,
        });

        expect(everything).not.toMatch(
            /\b\d+\s*(min|mins|minutes|sec|secs|seconds)\b/i,
        );
        expect(everything).not.toMatch(/\d+\s*×/);
    });
});
