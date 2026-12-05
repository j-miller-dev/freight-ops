/**
 * When a photo was taken, from the camera's own record, so a card of photos
 * sorts into the order they were shot. Falls back to the file's date, and
 * says so, because a copied file's date is when it was copied.
 */
export async function readPhotoTime(
    file: File,
): Promise<{ takenAt: number | null; fromCamera: boolean }> {
    try {
        const exifr = await import('exifr');
        const tags = await exifr.parse(file, ['DateTimeOriginal']);
        const taken: unknown = tags?.DateTimeOriginal;

        if (taken instanceof Date && !Number.isNaN(taken.getTime())) {
            return { takenAt: taken.getTime(), fromCamera: true };
        }
    } catch {
        // No readable metadata: fall through to the file's date.
    }

    return {
        takenAt: file.lastModified > 0 ? file.lastModified : null,
        fromCamera: false,
    };
}
