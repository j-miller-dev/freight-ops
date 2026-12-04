import { beforeEach, describe, expect, it } from 'vitest';
import {
    forgetRememberedUsername,
    getRememberedUsername,
    rememberUsername,
} from '@/lib/remembered-username';

describe('remembered-username', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('has nothing remembered by default', () => {
        expect(getRememberedUsername()).toBe('');
    });

    it('remembers a username and gives it back', () => {
        rememberUsername('jordan.loader');

        expect(getRememberedUsername()).toBe('jordan.loader');
    });

    it('overwrites an earlier remembered username', () => {
        rememberUsername('jordan.loader');
        rememberUsername('priya.scaler');

        expect(getRememberedUsername()).toBe('priya.scaler');
    });

    it('forgets the remembered username', () => {
        rememberUsername('jordan.loader');
        forgetRememberedUsername();

        expect(getRememberedUsername()).toBe('');
    });
});
