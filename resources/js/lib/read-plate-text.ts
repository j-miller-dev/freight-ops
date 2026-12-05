// Reads the text on a photo, in the browser, so the photo never leaves the
// device for this step. The recogniser is loaded only when someone asks for
// it, and it is a best guess: callers must treat the result as a suggestion.

type Recogniser = {
    recognize: (
        image: HTMLCanvasElement,
    ) => Promise<{ data: { text: string } }>;
    terminate: () => Promise<unknown>;
};

const MAX_EDGE = 1600;

async function toCanvas(file: File): Promise<HTMLCanvasElement> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
        .getContext('2d')
        ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    return canvas;
}

export async function createPlateReader(): Promise<{
    read: (file: File) => Promise<string>;
    stop: () => Promise<void>;
}> {
    const tesseract = await import('tesseract.js');
    const worker = (await tesseract.createWorker(
        'eng',
    )) as unknown as Recogniser & {
        setParameters: (params: Record<string, string>) => Promise<unknown>;
    };

    await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ',
        // Sparse text: a plate is a few characters somewhere in a busy photo.
        tessedit_pageseg_mode: tesseract.PSM.SPARSE_TEXT,
    });

    return {
        read: async (file) =>
            (await worker.recognize(await toCanvas(file))).data.text,
        stop: async () => {
            await worker.terminate();
        },
    };
}
