import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { BASE, php, sleep, tap } from './lib.mjs';

/** Get to one of today's trailers by tapping through, as a loader would. */
async function openTrailer(page, code, number) {
    const link = new RegExp(`MEL-${code}-\\d{6}-${number}\\b`);
    await page.goto(`${BASE}/loading`);
    await sleep(700);
    await tap(page, page.getByRole('link', { name: new RegExp(`^${code}`) }));
    await page.getByRole('link', { name: link }).first().waitFor();
    await sleep(500);
    await tap(page, page.getByRole('link', { name: link }));
    await page
        .getByText(/Ready to scan|Scan item ID/)
        .first()
        .waitFor();
    await sleep(600);
    await dismissHeadsUp(page);
}

async function dismissHeadsUp(page) {
    const gotIt = page.getByRole('button', { name: 'Got it' });

    if (await gotIt.isVisible().catch(() => false)) {
        await tap(page, gotIt);
    }
}

/** Fictional connotes: some waiting in the Sydney bay, one already loaded. */
function mustTravelConnotes() {
    const out = php(`
        DB::table('must_travels')->delete();
        $bay = App\\Models\\Location::where('code', 'SYD02')->value('id');
        $inBay = App\\Models\\Consignment::whereHas('handlingUnits', fn ($u) => $u->where('current_location_id', $bay)->doesntHave('manifestItem'))
            ->whereDoesntHave('handlingUnits', fn ($u) => $u->whereHas('manifestItem'))
            ->orderBy('connote_number')->limit(4)->pluck('connote_number');
        $loaded = App\\Models\\Consignment::whereHas('handlingUnits', fn ($u) => $u->whereHas('manifestItem'))
            ->whereDoesntHave('handlingUnits', fn ($u) => $u->doesntHave('manifestItem'))
            ->orderBy('connote_number')->value('connote_number');
        echo json_encode([...$inBay, $loaded, 'SY000001']);
    `);

    return JSON.parse(out.split('\n').pop());
}

export const clips = {
    async scan(page) {
        await openTrailer(page, 'BNE', 1);

        for (let i = 0; i < 3; i++) {
            await tap(page, page.getByText('Simulate seeded scan'), {
                pause: 2000,
            });
            // A dangerous goods pallet opens the trailer map: skip it, the next clip is about that.
            const skip = page.getByRole('button', { name: 'Skip for now' });

            if (await skip.isVisible().catch(() => false)) {
                await tap(page, skip, { pause: 500 });
            }
        }
    },

    async 'must-travel'(page) {
        const connotes = mustTravelConnotes();
        await page.goto(`${BASE}/admin/must-travels`);
        await sleep(900);
        const box = page.getByPlaceholder(/Paste a column/);
        await tap(page, box);
        await page.keyboard.type(connotes.join('\n'), { delay: 22 });
        await sleep(500);
        await tap(page, page.getByPlaceholder(/Note/));
        await page.keyboard.type('Customer complaint', { delay: 30 });
        await sleep(300);
        await tap(
            page,
            page.getByRole('button', { name: /Add to must travel/ }),
            { pause: 1500 },
        );
        await page.mouse.wheel(0, 380);
        await sleep(1700);
        await openTrailer(page, 'SYD', 2);
        await sleep(900);
        await tap(page, page.getByRole('button', { name: /^Must travel/ }), {
            pause: 2400,
        });
    },

    async dg(page) {
        await openTrailer(page, 'SYD', 3);
        await tap(page, page.getByRole('button', { name: /^DG map/ }), {
            pause: 1400,
        });
        const spot = (row, side, deck) =>
            page
                .getByRole('button', {
                    name: new RegExp(
                        `^Row ${row}, ${side} side, ${deck} deck, empty`,
                    ),
                })
                .first();
        await tap(page, spot(2, 'Driver', 'top'), { pause: 1100 });
        await tap(page, spot(6, 'Passenger', 'floor'), { pause: 1100 });
        await tap(page, spot(3, 'Driver', 'floor'), { pause: 1100 });
        await tap(page, spot(5, 'Passenger', 'top'), { pause: 1800 });
    },

    async equipment(page) {
        await openTrailer(page, 'SYD', 3);
        await tap(page, page.getByRole('button', { name: /^Equipment/ }), {
            pause: 1100,
        });
        await tap(page, page.getByRole('button', { name: 'Add 10 Straps' }), {
            pause: 500,
        });
        await tap(page, page.getByRole('button', { name: 'Add 5 Ratchets' }), {
            pause: 500,
        });

        for (let i = 0; i < 3; i++) {
            await tap(
                page,
                page.getByRole('button', { name: 'More Red pallets' }),
                { pause: 200 },
            );
        }

        await tap(page, page.getByRole('button', { name: 'Add 5 Chains' }), {
            pause: 500,
        });
        await tap(
            page,
            page.getByRole('button', { name: 'More Blue pallets' }),
            { pause: 1700 },
        );
        await page.keyboard.press('Escape');
        await sleep(1000);
    },

    async damage(page) {
        const barcode = php(
            `echo App\\Models\\HandlingUnit::whereHas('manifestItem')->orderBy('barcode')->value('barcode');`,
        )
            .split('\n')
            .pop();
        await openTrailer(page, 'SYD', 3);
        await tap(page, page.getByRole('button', { name: /^More$/ }), {
            pause: 700,
        });
        await tap(page, page.getByRole('button', { name: /^Report damage/ }), {
            pause: 900,
        });
        await tap(page, page.getByPlaceholder('Barcode'), { pause: 300 });
        await page.keyboard.type(barcode, { delay: 40 });
        await sleep(500);
        await tap(page, page.getByRole('button', { name: 'Next' }), {
            pause: 1600,
        });
        await tap(
            page,
            page.getByRole('button', { name: /Found damaged in bay/ }),
            { pause: 2400 },
        );
    },

    async admin(page) {
        await page.goto(`${BASE}/admin/operations`);
        await sleep(1500);
        await tap(page, page.getByRole('link', { name: /MEL-SYD-\d{6}-3/ }), {
            pause: 1800,
        });
        await tap(page, page.getByPlaceholder('Driver name'), { pause: 300 });
        await page.keyboard.type('Dingo Creek Haulage', { delay: 30 });
        await sleep(500);
        await page.mouse.wheel(0, 700);
        await sleep(1200);
        await tap(
            page,
            page
                .getByRole('button', {
                    name: /Hold the|Tell|Check|Change|Trailer/,
                })
                .first(),
            { pause: 900 },
        );
        await tap(page, page.getByRole('button', { name: /^Send$/ }), {
            pause: 1800,
        });
    },

    async paperwork(page) {
        php(
            `DB::table('manifests')->where('manifest_number', 'like', 'MEL-SYD-%-4')->update(['status' => 'closed', 'paperwork_sent_at' => null]); echo 'ok';`,
        );
        const id = php(
            `echo App\\Models\\Manifest::where('manifest_number', 'like', 'MEL-SYD-%-4')->value('id');`,
        )
            .split('\n')
            .pop();
        await page.goto(`${BASE}/admin/manifests/${id}`);
        await sleep(1500);
        await page.mouse.move(900, 300, { steps: 10 });
        await sleep(1500);
        await tap(page, page.getByRole('button', { name: /Send to office/ }), {
            pause: 2400,
        });
    },

    async photos(page) {
        const dir = '/tmp/clip-photos';
        mkdirSync(dir, { recursive: true });
        const files = [];
        const stamps = [
            '10:00:00',
            '10:00:25',
            '10:00:50',
            '10:40:00',
            '10:40:30',
            '10:41:00',
        ];
        stamps.forEach((time, i) => {
            const file = `${dir}/trailer-${i + 1}.jpg`;
            const tint = i < 3 ? 'teal' : 'steelblue';
            execFileSync('magick', [
                '-size',
                '1200x800',
                `gradient:${tint}-black`,
                '-gravity',
                'center',
                '-fill',
                'white',
                '-pointsize',
                '64',
                '-annotate',
                '0',
                `Demo trailer photo ${i + 1}`,
                file,
            ]);
            execFileSync('touch', ['-d', `today ${time}`, file]);
            files.push(file);
        });
        await page.goto(`${BASE}/admin/photos`);
        await sleep(1300);
        await page.locator('input[type=file]').setInputFiles(files);
        await sleep(1800);
        const selects = page
            .locator('select')
            .filter({ hasText: 'Choose the trailer' });
        const n = await selects.count();

        for (let i = 0; i < n; i++) {
            await selects.nth(i).selectOption({ index: 1 + i });
            await sleep(500);
        }

        await sleep(600);
        await tap(
            page,
            page.getByRole('button', { name: /^Save \d+ photos?/ }),
            { pause: 2500 },
        );
    },
};
