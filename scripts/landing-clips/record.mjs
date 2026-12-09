// Re-makes the overview page's clips from a freshly seeded demo database:
//   node scripts/landing-clips/record.mjs [clip ...]
// See README.md in this folder for the setup. Fictional data only.
import { rmSync } from 'node:fs';
import process from 'node:process';
import { clips } from './clips.mjs';
import { launch, session, finish } from './lib.mjs';

const wanted = process.argv.slice(2);
rmSync(new URL('./.raw/', import.meta.url).pathname, {
    recursive: true,
    force: true,
});
const browser = await launch();

for (const [name, run] of Object.entries(clips)) {
    if (wanted.length > 0 && !wanted.includes(name)) {
        continue;
    }

    const context = await session(browser);
    const page = await context.newPage();
    const started = Date.now();

    try {
        await run(page);
    } catch (error) {
        await page.screenshot({ path: `/tmp/clip-fail-${name}.png` });

        throw error;
    }

    const video = await finish(
        context,
        page,
        name,
        page.skipUntil
            ? { trimStart: (page.skipUntil - started) / 1000 }
            : undefined,
    );
    console.log('made', video);
}

await browser.close();
