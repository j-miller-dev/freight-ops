import { describe, expect, it } from 'vitest';
import { tourStepsFor } from './tour-steps';

describe('tourStepsFor', () => {
    it.each([['operator'], ['scaler'], ['supervisor'], ['admin'], [undefined]])(
        'gives %s a tour of whole, distinct cards',
        (role) => {
            const steps = tourStepsFor(role);

            expect(steps.length).toBeGreaterThan(5);
            expect(new Set(steps.map((step) => step.title)).size).toBe(
                steps.length,
            );

            for (const step of steps) {
                expect(step.title.trim()).not.toBe('');
                expect(step.description.trim().length).toBeGreaterThan(30);
            }
        },
    );

    it('covers the checklist and the departure countdown for loaders', () => {
        const titles = tourStepsFor('operator').map((step) => step.title);

        expect(titles).toContain('Load restraint checklist');
        expect(titles).toContain('Departure countdown');
        expect(titles).toContain('Equipment');
    });

    it('covers flags, seals and the pack for the office', () => {
        const titles = tourStepsFor('scaler').map((step) => step.title);

        expect(titles).toEqual(
            expect.arrayContaining([
                'Customer flags',
                'Seals',
                'Paperwork pack',
            ]),
        );
    });
});
