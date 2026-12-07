// A phone photo is 3-6 MB; a trailer shot only has to be good enough to see
// the freight, the seals and the plate. Scaling the long edge down and saving
// as a JPEG makes it a few hundred KB, which uploads quickly on patchy signal.
export const MAX_EDGE = 1600;
export const JPEG_QUALITY = 0.72;
// Anything already this small is left exactly as it is.
export const SMALL_ENOUGH = 350_000;

/** The size to draw at, never larger than the original. */
export function fitWithin(
    width: number,
    height: number,
    maxEdge: number = MAX_EDGE,
): { width: number; height: number } {
    const longest = Math.max(width, height);

    if (longest <= maxEdge) {
        return { width, height };
    }

    const scale = maxEdge / longest;

    return {
        width: Math.round(width * scale),
        height: Math.round(height * scale),
    };
}

/**
 * Returns a smaller copy of the photo, or the original when it is already
 * small, is not an image the browser can decode, or anything goes wrong:
 * a photo that uploads big is better than one that does not upload.
 */
export async function shrinkPhoto(file: File): Promise<File> {
    if (!file.type.startsWith('image/') || file.size <= SMALL_ENOUGH) {
        return file;
    }

    try {
        // "from-image" applies the phone's rotation, which the canvas would
        // otherwise drop along with the rest of the EXIF data.
        const bitmap = await createImageBitmap(file, {
            imageOrientation: 'from-image',
        });
        const { width, height } = fitWithin(bitmap.width, bitmap.height);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');

        if (!context) {
            return file;
        }

        context.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
        );

        if (!blob || blob.size >= file.size) {
            return file;
        }

        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';

        return new File([blob], name, {
            type: 'image/jpeg',
            lastModified: file.lastModified,
        });
    } catch {
        return file;
    }
}
