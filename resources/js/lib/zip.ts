// A zip file with no compression: the photos are already JPEGs, so squeezing
// them again would cost time and save nothing. Small enough to own rather than
// add a package.

export type ZipEntry = { path: string; data: Uint8Array };

const TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;

    for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }

    return c >>> 0;
});

export function crc32(data: Uint8Array): number {
    let crc = 0xffffffff;

    for (const byte of data) {
        crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }

    return (crc ^ 0xffffffff) >>> 0;
}

/** Little-endian fields, each written as [value, number of bytes]. */
function record(fields: [number, 2 | 4][]): Uint8Array {
    const out = new Uint8Array(
        fields.reduce((total, [, size]) => total + size, 0),
    );
    const view = new DataView(out.buffer);
    let at = 0;

    for (const [value, size] of fields) {
        if (size === 2) {
            view.setUint16(at, value, true);
        } else {
            view.setUint32(at, value, true);
        }

        at += size;
    }

    return out;
}

// Names are written as UTF-8, and this flag says so.
const UTF8 = 0x0800;
// 1 January 1980, the earliest date a zip can hold; the file names carry the real time.
const DATE = 0x21;

/** A path ending in "/" with no data makes an empty folder. */
export function zip(entries: ZipEntry[]): Blob {
    const parts: Uint8Array[] = [];
    const directory: Uint8Array[] = [];
    let offset = 0;

    for (const entry of entries) {
        const name = new TextEncoder().encode(entry.path);
        const crc = crc32(entry.data);
        const size = entry.data.length;
        const local = record([
            [0x04034b50, 4],
            [20, 2],
            [UTF8, 2],
            [0, 2],
            [0, 2],
            [DATE, 2],
            [crc, 4],
            [size, 4],
            [size, 4],
            [name.length, 2],
            [0, 2],
        ]);

        directory.push(
            record([
                [0x02014b50, 4],
                [20, 2],
                [20, 2],
                [UTF8, 2],
                [0, 2],
                [0, 2],
                [DATE, 2],
                [crc, 4],
                [size, 4],
                [size, 4],
                [name.length, 2],
                [0, 2],
                [0, 2],
                [0, 2],
                [0, 2],
                [0, 4],
                [offset, 4],
            ]),
            name,
        );
        parts.push(local, name, entry.data);
        offset += local.length + name.length + size;
    }

    const directorySize = directory.reduce(
        (total, part) => total + part.length,
        0,
    );
    const end = record([
        [0x06054b50, 4],
        [0, 2],
        [0, 2],
        [entries.length, 2],
        [entries.length, 2],
        [directorySize, 4],
        [offset, 4],
        [0, 2],
    ]);

    return new Blob([...parts, ...directory, end] as BlobPart[], {
        type: 'application/zip',
    });
}
