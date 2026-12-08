import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

export const BASE = process.env.CLIP_BASE ?? 'http://127.0.0.1:8770';
export const OUT = new URL('../../public/landing/', import.meta.url).pathname;
const RAW = new URL('./.raw/', import.meta.url).pathname;
export const SIZE = { width: 1280, height: 720 };

// A dot that follows the pointer and ripples on click, since a recording
// does not show the real cursor.
const CURSOR = `
(() => {
  const dot = document.createElement('div');
  dot.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(15,118,110,.35);border:2px solid #0f766e;transition:transform .12s;left:-50px;top:-50px';
  const attach = () => document.documentElement.appendChild(dot);
  document.documentElement ? attach() : addEventListener('DOMContentLoaded', attach);
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', () => { dot.style.transform = 'scale(.6)'; }, true);
  addEventListener('mouseup', () => { dot.style.transform = 'scale(1)'; }, true);
})();`;

export async function launch() {
    return chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    });
}

/** Sign in as the demo scaler, and skip the first-time tour and heads-up. */
export async function session(browser, { record = true } = {}) {
    const boot = await browser.newContext();
    await boot.request.get(`${BASE}/session/ping`);
    const state = await boot.storageState();
    const xsrf = state.cookies.find((c) => c.name === 'XSRF-TOKEN');
    const res = await boot.request.post(`${BASE}/login/pin`, {
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': decodeURIComponent(xsrf?.value ?? ''),
        },
        data: { username: 'demo', pin: '1234' },
    });

    if (!res.ok()) {
        throw new Error(`login failed ${res.status()}`);
    }

    const storageState = await boot.storageState();
    await boot.close();

    mkdirSync(RAW, { recursive: true });
    const context = await browser.newContext({
        storageState,
        viewport: SIZE,
        deviceScaleFactor: 1,
        ...(record ? { recordVideo: { dir: RAW, size: SIZE } } : {}),
    });
    await context.addInitScript(() => {
        localStorage.setItem('freight.tourSeen.scaler', '1');
        localStorage.setItem('freight.headsUpOff', '1');
    });
    await context.addInitScript(CURSOR);

    return context;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Move the pointer to the middle of an element, then click it. */
export async function tap(page, locator, { pause = 450 } = {}) {
    const el = locator.first();
    await el.scrollIntoViewIfNeeded();
    const box = await el.boundingBox();

    if (!box) {
        throw new Error('nothing to tap');
    }

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: 14,
    });
    await sleep(160);
    await page.mouse.down();
    await sleep(70);
    await page.mouse.up();
    await sleep(pause);
}

/** Close the page, then turn its recording into a small looping GIF. */
export async function finish(
    context,
    page,
    name,
    { trimStart = 0.6, width = 760, fps = 12 } = {},
) {
    await sleep(900);
    await page.close();
    await context.close();
    const file = readdirSync(RAW).find((f) => f.endsWith('.webm'));

    if (!file) {
        throw new Error('no recording');
    }

    const raw = `${RAW}${file}`;
    mkdirSync(OUT, { recursive: true });
    const gif = `${OUT}${name}.gif`;
    const filters = `fps=${fps},scale=${width}:-1:flags=lanczos`;
    execFileSync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-ss',
        String(trimStart),
        '-i',
        raw,
        '-vf',
        `${filters},split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
        '-loop',
        '0',
        gif,
    ]);
    renameSync(raw, `${RAW}${name}.webm`);
    rmSync(`${RAW}${name}.webm`);

    return gif;
}

/** Run a little PHP against the same database the clips are recorded on. */
export function php(code) {
    return execFileSync('php', ['artisan', 'tinker', '--execute', code], {
        cwd: new URL('../../', import.meta.url).pathname,
        env: process.env,
        encoding: 'utf8',
    }).trim();
}
