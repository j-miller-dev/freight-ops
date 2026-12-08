import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { BASE, php, sleep, tap } from './lib.mjs';

/** Get to one of today's trailers by tapping through, as a loader would. */
async function openTrailer(page, code, number) {
    const link = new RegExp(`MEL-${code}-\\d{6}-${number}\\b`);
    // A clip that opens on a trailer starts there, not on the way to it.
    const opening = page.url() === 'about:blank';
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

    if (opening) {
        page.skipUntil = Date.now();
    }

    await sleep(600);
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
        await tap(page, page.getByText('Paste a list'), { pause: 500 });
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

    async consignments(page) {
        await openTrailer(page, 'SYD', 3);
        await tap(page, page.getByRole('button', { name: /^Consignments/ }), {
            pause: 1800,
        });
        const sheet = page.getByRole('dialog');

        for (const name of ['Ready in bay', 'Split', 'All']) {
            await tap(page, sheet.getByRole('button', { name, exact: true }), {
                pause: 1100,
            });
        }

        await tap(page, sheet.locator('ul li button'), { pause: 2400 });
    },

    async checklist(page) {
        php(`DB::table('loading_checklists')->delete(); echo 'ok';`);
        await openTrailer(page, 'SYD', 3);
        await tap(page, page.getByRole('button', { name: /^Checklist/ }), {
            pause: 1800,
        });
        await tap(
            page,
            page.getByRole('button', { name: /^Straps used to restrain/ }),
            { pause: 800 },
        );
        await tap(page, page.getByPlaceholder(/What's wrong/), { pause: 200 });
        await page.keyboard.type('One strap frayed, replaced', { delay: 30 });
        await sleep(400);
        const pad = page.getByRole('dialog').locator('canvas');
        await pad.scrollIntoViewIfNeeded();
        await sleep(500);
        const box = await pad.boundingBox();
        await page.mouse.move(box.x + 40, box.y + box.height / 2);
        await page.mouse.down();

        for (let i = 1; i <= 24; i++) {
            await page.mouse.move(
                box.x + 40 + i * 9,
                box.y + box.height / 2 + Math.sin(i / 2) * 18,
                { steps: 2 },
            );
        }

        await page.mouse.up();
        await sleep(500);
        await tap(page, page.getByRole('button', { name: /^Submit/ }), {
            pause: 2200,
        });
    },

    async 'dg-print'(page) {
        const id = php(
            `echo App\\Models\\Manifest::where('manifest_number', 'like', 'MEL-SYD-%-3')->value('id');`,
        )
            .split('\n')
            .pop();
        await page.goto(`${BASE}/admin/manifests/${id}/paperwork`);
        await sleep(1500);
        await page
            .getByRole('region', { name: 'Dangerous goods map' })
            .evaluate((el) =>
                el.scrollIntoView({ behavior: 'smooth', block: 'start' }),
            );
        await sleep(4000);
    },

    async 'yard-map'(page) {
        // The demo data places nothing, so lay a few areas out to move.
        php(`
            App\\Models\\Location::query()->update(['map_row' => null, 'map_col' => null]);
            foreach (['MEL05' => [1, 1], 'BNE03' => [1, 3], 'ADL04' => [1, 4], 'CBR10' => [2, 1], 'EXC1' => [3, 1]] as $code => [$row, $col]) {
                App\\Models\\Location::where('code', $code)->update(['map_row' => $row, 'map_col' => $col]);
            }
            echo 'ok';
        `);
        await page.goto(`${BASE}/admin/yard-map`);
        const map = page.getByRole('group', { name: 'Yard map' });
        await map.waitFor();
        await sleep(1200);
        const centre = async (locator) => {
            const box = await locator.boundingBox();

            return [box.x + box.width / 2, box.y + box.height / 2];
        };
        const drag = async (from, to) => {
            await page.mouse.move(...(await centre(from)), { steps: 12 });
            await page.mouse.down();
            await page.mouse.move(...(await centre(to)), { steps: 30 });
            await sleep(250);
            await page.mouse.up();
            await sleep(1500);
        };
        const empty = (row, col) =>
            map.getByRole('button', {
                name: `Empty square, row ${row}, column ${col}`,
            });
        const area = (code) =>
            page.getByRole('button', { name: new RegExp(`^${code}`) });
        await drag(area('SYD02'), empty(1, 2));
        await drag(area('ADL04'), empty(2, 4));
        await drag(area('CBR10'), empty(2, 3));
        await sleep(800);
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
        await tap(page, page.getByRole('dialog').getByPlaceholder('Barcode'), {
            pause: 300,
        });
        const field = page.getByRole('dialog').getByPlaceholder('Barcode');
        await field.pressSequentially(barcode, { delay: 40 });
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

    async qr(page) {
        const barcode = php(
            `echo App\\Models\\HandlingUnit::whereHas('manifestItem')->orderByDesc('barcode')->value('barcode');`,
        )
            .split('\n')
            .pop();
        await openTrailer(page, 'SYD', 3);
        await tap(page, page.getByRole('button', { name: /^More$/ }), {
            pause: 700,
        });
        await tap(page, page.getByRole('button', { name: /^Report damage/ }), {
            pause: 700,
        });
        await tap(page, page.getByRole('dialog').getByPlaceholder('Barcode'), {
            pause: 200,
        });
        const field = page.getByRole('dialog').getByPlaceholder('Barcode');
        await field.pressSequentially(barcode, { delay: 40 });
        await tap(page, page.getByRole('button', { name: 'Next' }), {
            pause: 700,
        });
        await tap(
            page,
            page.getByRole('button', { name: /Found damaged in bay/ }),
            { pause: 1200 },
        );
        await tap(
            page,
            page.getByRole('button', { name: /Take photos on your phone/ }),
            { pause: 3000 },
        );
    },

    async countdown(page) {
        const leaveIn = (minutes) =>
            php(
                `App\\Models\\Manifest::where('manifest_number', 'like', 'MEL-SYD-%-3')->update(['departs_at' => now()->addMinutes(${minutes})]); echo 'ok';`,
            );
        leaveIn(95);
        await openTrailer(page, 'SYD', 3);
        await page.mouse.move(1000, 105, { steps: 20 });
        await sleep(2600);
        leaveIn(25);
        await page.reload();
        await page.getByText(/Ready to scan/).waitFor();
        await page.mouse.move(1000, 105);
        await sleep(2800);
    },

    async labels(page) {
        const connote = php(
            `echo App\\Models\\Consignment::whereHas('handlingUnits')->orderBy('connote_number')->value('connote_number');`,
        )
            .split('\n')
            .pop();
        await page.goto(`${BASE}/loading/labels`);
        await sleep(1200);
        await tap(page, page.getByPlaceholder('Connote number'), {
            pause: 300,
        });
        await page.keyboard.type(connote, { delay: 90 });
        await tap(page, page.getByRole('button', { name: 'Search' }), {
            pause: 1500,
        });
        const print = page.getByRole('button', { name: 'Print' }).first();
        const box = await print.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
            steps: 20,
        });
        await sleep(2200);
    },

    async alerts(page) {
        // Made-up alerts of the kinds the floor sends, for the demo scaler.
        php(`
            DB::table('notifications')->delete();
            $user = App\\Models\\User::where('username', 'demo')->firstOrFail();
            $m = ['manifest_number' => 'MEL-SYD-DEMO-3', 'manifest_id' => null, 'trailer_name' => 'F-Ops 3'];
            $rows = [
                'LoaderMessageSent' => $m + ['message' => 'IBCs loaded', 'sent_by' => 'Demo Loader'],
                'IbcNeedsEipSticker' => $m + ['dg_class' => '8', 'un_number' => 'UN1789', 'proper_shipping_name' => 'HYDROCHLORIC ACID', 'connote_number' => 'SY400001', 'sender_name' => 'Demo Chemicals', 'flagged_by' => 'Demo Loader'],
                'HandlingUnitExceptionReported' => $m + ['category_label' => 'Damage', 'barcode' => 'SY400002-01', 'connote_number' => 'SY400002', 'reason_label' => 'Found damaged in bay', 'location_code' => 'the scaler hut'],
                'TrailerFaultReported' => $m + ['category_label' => 'Curtain', 'trailer_label' => 'F-Ops 3', 'reported_by' => 'Demo Loader'],
            ];
            $i = 0;
            foreach ($rows as $type => $data) {
                $user->notifications()->create(['id' => (string) Str::uuid(), 'type' => 'App\\\\Notifications\\\\'.$type, 'data' => $data, 'created_at' => now()->subMinutes(++$i)]);
            }
            echo 'ok';
        `);
        await page.goto(`${BASE}/dashboard`);
        await sleep(1500);
        await tap(page, page.getByRole('button', { name: /^Notifications/ }), {
            pause: 4000,
        });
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
        // A closed trailer always has its signed checklist.
        php(`
            $m = App\\Models\\Manifest::where('manifest_number', 'like', 'MEL-SYD-%-4')->firstOrFail();
            $m->forceFill(['status' => 'closed', 'paperwork_sent_at' => null])->save();
            App\\Models\\LoadingChecklist::where('manifest_id', $m->id)->delete();
            App\\Models\\LoadingChecklist::factory()->create(['manifest_id' => $m->id]);
            echo 'ok';
        `);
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
        await page.locator('input[type=file]').first().setInputFiles(files);
        await sleep(1800);
        const pickers = page.getByPlaceholder(/Type the number to pick/);
        await pickers.first().waitFor();
        const count = await pickers.count();

        for (let i = 0; i < count; i++) {
            const picker = pickers.nth(i);
            const list = await picker.getAttribute('list');
            const label = await page
                .locator(`[id="${list}"] option`)
                .nth(i)
                .getAttribute('value');
            // Centre it first: at the bottom edge a tap lands on the nav bar.
            await picker.evaluate((el) =>
                el.scrollIntoView({ block: 'center' }),
            );
            await sleep(300);
            await tap(page, picker, { pause: 300 });
            await picker.fill(label);
            await sleep(900);
        }

        await sleep(600);
        const save = page.getByRole('button', { name: /^Save \d+ photos?/ });
        await save.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await sleep(500);
        await tap(
            page,
            page.getByRole('button', { name: /^Save \d+ photos?/ }),
            { pause: 2500 },
        );
    },
};
