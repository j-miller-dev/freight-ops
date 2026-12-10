import { expect, test } from '@playwright/test';
import type { Browser, BrowserContext } from '@playwright/test';
import { cleanPallet, manifestItemsFor, openManifestId, php } from './db';

/** A browser context signed in as another seeded user (PIN 1234). */
async function signInAs(
    browser: Browser,
    username: string,
): Promise<BrowserContext> {
    const context = await browser.newContext({
        storageState: { cookies: [], origins: [] },
    });
    await context.request.get('/session/ping');
    const state = await context.storageState();
    const xsrf = state.cookies.find((cookie) => cookie.name === 'XSRF-TOKEN');

    const response = await context.request.post('/login/pin', {
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': decodeURIComponent(xsrf?.value ?? ''),
        },
        data: { username, pin: '1234' },
    });
    expect(response.ok()).toBe(true);

    await context.addInitScript(() => {
        localStorage.setItem('freight.tourSeen.v2.scaler', '1');
    });

    return context;
}

test('a loader scans a pallet onto a trailer and it is stored', async ({
    page,
}) => {
    const manifestId = openManifestId();
    const pallet = cleanPallet();

    await page.goto(`/loading/manifests/${manifestId}`);
    await page.getByPlaceholder('Barcode').fill(pallet.barcode);
    await page.getByRole('button', { name: 'Load', exact: true }).click();

    await expect(page.getByText('Item loaded')).toBeVisible();
    expect(manifestItemsFor(pallet.barcode)).toBe(1);
});

test('a scaler pastes connotes and sees where each one is', async ({
    browser,
}) => {
    const context = await signInAs(browser, 'sam.scaler');
    const page = await context.newPage();

    await page.goto('/admin/must-travels');
    await page.getByText('Paste a list').click();
    await page
        .getByPlaceholder(/Paste a column/)
        .fill('E2E0000011\nNOPE0000001');
    await page.getByRole('button', { name: /Add to must travel/ }).click();

    await expect(page.getByText('E2E0000011').first()).toBeVisible();
    await expect(page.getByText('NOPE0000001').first()).toBeVisible();
    await expect(page.getByText(/Not in the system/).first()).toBeVisible();

    await context.close();
});

test('the office pack puts every sheet on its own page', async ({
    browser,
}) => {
    // The last open manifest, so the loader test above keeps the first.
    const manifestId = php<string>(`
        $manifest = App\\Models\\Manifest::query()
            ->where('status', 'open')
            ->orderByDesc('manifest_number')
            ->firstOrFail();
        $manifest->forceFill(['status' => 'closed', 'closed_at' => now()])->save();

        return $manifest->getKey();
    `);

    const context = await signInAs(browser, 'sam.scaler');
    const page = await context.newPage();

    await page.goto(`/admin/manifests/${manifestId}/paperwork`);

    for (const sheet of [
        'Cover',
        'Linehaul movement summary',
        'Load restraint checklist',
    ]) {
        await expect(page.getByRole('region', { name: sheet })).toBeVisible();
    }

    await expect(page.getByText('In this pack')).toBeVisible();
    await context.close();
});

test('the nav sits at the bottom on a tablet and at the side on a landscape phone', async ({
    page,
}) => {
    await page.goto('/dashboard');
    const nav = page.getByRole('navigation', { name: 'Primary' });

    // The Galaxy Tab project viewport: full-width bar along the bottom.
    const tablet = await nav.boundingBox();
    expect(tablet!.x).toBe(0);
    expect(tablet!.width).toBeGreaterThan(600);

    // A phone held sideways: a narrow rail down the left.
    await page.setViewportSize({ width: 844, height: 390 });
    await expect
        .poll(async () => (await nav.boundingBox())!.width)
        .toBeLessThan(100);
    expect((await nav.boundingBox())!.x).toBe(0);
});
