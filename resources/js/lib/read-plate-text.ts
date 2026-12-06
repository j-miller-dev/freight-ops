// Reads the text on a photo, in the browser, so the photo never leaves the
// device for this step. The recogniser is loaded only when someone asks for
// it, and it is a best guess: callers must treat the result as a suggestion.
//
// A trailer's number (a painted fleet number or a plate) is small in a wide
// photo. Reading the whole picture at once finds the big signs and misses it,
// so the photo is read in overlapping tiles at full size, centre first.

export type Rect = { left: number; top: number; width: number; height: number };

const MAX_EDGE = 4096;
const GRID = 3;
// Each tile is this much wider and taller than an even third, so a number
// split by a tile edge still sits whole in the next tile.
const OVERLAP = 1.35;
// Centre first (where a number on the back of a trailer usually is), then outward.
const ORDER = [4, 1, 5, 3, 7, 0, 2, 6, 8];

/** The overlapping tiles for an image of this size, in the order to read them. */
export function tileRects(width: number, height: number): Rect[] {
    const tileWidth = Math.round((width / GRID) * OVERLAP);
    const tileHeight = Math.round((height / GRID) * OVERLAP);

    return ORDER.map((index) => {
        const row = Math.floor(index / GRID);
        const col = index % GRID;

        return {
            left: Math.round((col * (width - tileWidth)) / (GRID - 1)),
            top: Math.round((row * (height - tileHeight)) / (GRID - 1)),
            width: tileWidth,
            height: tileHeight,
        };
    });
}

/** Greyscale, then stretch so the darkest and lightest parts use the full range. */
function stretchContrast(context: CanvasRenderingContext2D, rect: Rect): void {
    const image = context.getImageData(0, 0, rect.width, rect.height);
    const data = image.data;
    const grey = new Uint8Array(data.length / 4);
    const histogram = new Uint32Array(256);

    for (let i = 0; i < grey.length; i++) {
        const value = Math.round(
            data[i * 4] * 0.299 +
                data[i * 4 + 1] * 0.587 +
                data[i * 4 + 2] * 0.114,
        );
        grey[i] = value;
        histogram[value]++;
    }

    // Ignore the darkest and lightest 1% so one glint or shadow does not set the range.
    const cut = grey.length * 0.01;
    let low = 0;
    let seen = 0;

    while (low < 255 && seen + histogram[low] < cut) {
        seen += histogram[low];
        low++;
    }

    let high = 255;
    seen = 0;

    while (high > 0 && seen + histogram[high] < cut) {
        seen += histogram[high];
        high--;
    }

    const range = Math.max(1, high - low);

    for (let i = 0; i < grey.length; i++) {
        const value = Math.max(
            0,
            Math.min(255, ((grey[i] - low) * 255) / range),
        );
        data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = value;
    }

    context.putImageData(image, 0, 0);
}

/** How many readers to run side by side: most of the device's cores, but not all, and never more than four. */
function defaultWorkers(): number {
    return Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
}

export async function createPlateReader(workers = defaultWorkers()): Promise<{
    /** How many readers are sharing the work. */
    workers: number;
    /** The text found in each tile of the photo, one at a time, so a caller can stop at the first good match. */
    tiles: (file: File) => AsyncGenerator<string>;
    stop: () => Promise<void>;
}> {
    const tesseract = await import('tesseract.js');
    const scheduler = tesseract.createScheduler();

    // Several readers share the work, so photos can be read side by side.
    await Promise.all(
        Array.from({ length: workers }, async () => {
            const worker = await tesseract.createWorker('eng');

            await worker.setParameters({
                // Sparse text: a number is a few characters somewhere in a busy photo.
                tessedit_pageseg_mode: tesseract.PSM.SPARSE_TEXT,
            });
            scheduler.addWorker(worker);
        }),
    );

    async function* tiles(file: File): AsyncGenerator<string> {
        const bitmap = await createImageBitmap(file);

        try {
            const scale = Math.min(
                1,
                MAX_EDGE / Math.max(bitmap.width, bitmap.height),
            );
            const width = Math.round(bitmap.width * scale);
            const height = Math.round(bitmap.height * scale);

            for (const rect of tileRects(width, height)) {
                const canvas = document.createElement('canvas');
                canvas.width = rect.width;
                canvas.height = rect.height;
                const context = canvas.getContext('2d', {
                    willReadFrequently: true,
                });

                if (!context) {
                    return;
                }

                context.drawImage(
                    bitmap,
                    rect.left / scale,
                    rect.top / scale,
                    rect.width / scale,
                    rect.height / scale,
                    0,
                    0,
                    rect.width,
                    rect.height,
                );
                stretchContrast(context, rect);

                const result = await scheduler.addJob('recognize', canvas);

                yield result.data.text;
            }
        } finally {
            bitmap.close();
        }
    }

    return {
        workers,
        tiles,
        stop: async () => {
            await scheduler.terminate();
        },
    };
}
