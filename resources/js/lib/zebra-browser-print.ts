// Talks to Zebra's "Browser Print" local agent, a small app Zebra ships for
// free that runs on the tablet and exposes a local HTTP service so a web
// page can print to a locally-connected Zebra printer without a native app.
//
// IMPORTANT: this wraps Browser Print's local REST service directly rather
// than Zebra's own BrowserPrint-3.x.min.js, because that SDK is a
// proprietary file Zebra distributes outside npm - there was nothing to
// install here, and nothing to test against (no real agent, no real
// printer). The endpoint shapes below come from reading a third-party
// open-source wrapper's source, not Zebra's own docs, so treat this as a
// best-effort first pass: if printing doesn't work against the real agent,
// the fix is almost certainly in BASE_URL, the endpoint paths, or the
// request/response shapes below - not in the calling code.

export type ZebraDevice = {
    name: string;
    deviceType: string;
    connection: string;
    uid: string;
    provider: string;
};

// Browser Print listens on 9100 for pages served over http, and 9101 for
// https (it can't present a trusted cert for localhost, so a page loaded
// over https has to hit the https port or the browser blocks the request).
const BASE_URL =
    typeof location !== 'undefined' && location.protocol === 'https:'
        ? 'https://localhost:9101/'
        : 'http://localhost:9100/';

const REQUEST_TIMEOUT_MS = 3000;

function withTimeout(ms: number): { signal: AbortSignal; clear: () => void } {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), ms);

    return { signal: controller.signal, clear: () => clearTimeout(id) };
}

/** True if the local Browser Print agent answers at all - used to decide whether to show the printer flow or a fallback. */
export async function isBrowserPrintAvailable(): Promise<boolean> {
    const { signal, clear } = withTimeout(REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(BASE_URL + 'available', { signal });

        return response.ok;
    } catch {
        return false;
    } finally {
        clear();
    }
}

/**
 * The printer selected as default in the Browser Print app's own settings.
 * Older Browser Print versions return this as plain text in the form
 * "key: value" lines rather than JSON, so this tries JSON first and falls
 * back to that format.
 */
export async function getDefaultPrinter(): Promise<ZebraDevice> {
    const { signal, clear } = withTimeout(REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(BASE_URL + 'default', { signal });
        const text = await response.text();

        if (!response.ok) {
            throw new Error('No default printer is set in Browser Print.');
        }

        try {
            return JSON.parse(text) as ZebraDevice;
        } catch {
            return parseDefaultPrinterText(text);
        }
    } finally {
        clear();
    }
}

function parseDefaultPrinterText(text: string): ZebraDevice {
    const parts = text.split('\n\t');

    if (parts.length < 6) {
        throw new Error('No default printer is set in Browser Print.');
    }

    const clean = (part: string) => (part.split(':')[1] ?? '').trim();

    return {
        name: clean(parts[1]),
        deviceType: clean(parts[2]),
        connection: clean(parts[3]),
        uid: clean(parts[4]),
        provider: clean(parts[5]),
    };
}

/** Sends raw ZPL to a device. Throws on any failure - callers show the ZPL as a fallback rather than silently failing. */
export async function printZpl(
    zpl: string,
    device: ZebraDevice,
): Promise<void> {
    const { signal, clear } = withTimeout(REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(BASE_URL + 'write', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: JSON.stringify({ device, data: zpl }),
            signal,
        });

        if (!response.ok) {
            throw new Error('Browser Print refused the label.');
        }
    } finally {
        clear();
    }
}
