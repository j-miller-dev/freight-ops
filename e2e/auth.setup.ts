import { expect, test as setup } from '@playwright/test';

// Sign in once with the seeded dev user's PIN and reuse the session.
setup('sign in with a PIN', async ({ request, browser }) => {
    await request.get('/session/ping');

    const state = await request.storageState();
    const xsrf = state.cookies.find((cookie) => cookie.name === 'XSRF-TOKEN');

    const response = await request.post('/login/pin', {
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': decodeURIComponent(xsrf?.value ?? ''),
        },
        data: { username: 'jason.miller', pin: '1234' },
    });

    expect(response.ok()).toBe(true);

    await request.storageState({ path: 'e2e/.auth/state.json' });

    // Mark the first-time tour as already seen (role: operator, the seeded
    // user's default) so it doesn't pop up and intercept every spec that
    // follows - the API-request storage state above only has cookies, no
    // localStorage, so without this every spec would see it fresh.
    const context = await browser.newContext({
        storageState: 'e2e/.auth/state.json',
    });
    const page = await context.newPage();
    await page.goto('/dashboard');
    await page.evaluate(() =>
        localStorage.setItem('freight.tourSeen.v2.operator', '1'),
    );
    await context.storageState({ path: 'e2e/.auth/state.json' });
    await context.close();
});
