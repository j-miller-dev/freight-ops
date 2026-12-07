import { beforeEach, describe, expect, it } from 'vitest';
import {
    AREAS,
    goesTo,
    hasArea,
    loadMyDestinations,
    parseDestinations,
    saveMyDestinations,
    toggleArea,
} from '@/lib/my-destinations';

describe('my destinations', () => {
    beforeEach(() => localStorage.clear());

    it('tidies a stored list and drops anything that is not a code', () => {
        expect(parseDestinations('syd, CBR,syd,,<b>')).toEqual(['CBR', 'SYD']);
        expect(parseDestinations(null)).toEqual([]);
    });

    it('remembers the choice on the device', () => {
        saveMyDestinations(['CBR', 'SYD']);

        expect(loadMyDestinations()).toEqual(['CBR', 'SYD']);
    });

    it('switches a whole area on and off, leaving other places alone', () => {
        const on = toggleArea(['SYD', 'CBR'], ['BNE', 'SYD']);

        expect(on).toEqual(['BNE', 'CBR', 'SYD']);
        expect(hasArea(['SYD', 'CBR'], on)).toBe(true);
        expect(toggleArea(['SYD', 'CBR'], on)).toEqual(['BNE']);
    });

    it('puts no place in two areas', () => {
        const codes = AREAS.flatMap((area) => area.codes);

        expect(new Set(codes).size).toBe(codes.length);
    });

    it('matches a trailer going to any chosen place, or all when none are chosen', () => {
        expect(goesTo(['SYD', 'WGA'], ['WGA'])).toBe(true);
        expect(goesTo(['ADL'], ['SYD'])).toBe(false);
        expect(goesTo(['ADL'], [])).toBe(true);
    });
});
