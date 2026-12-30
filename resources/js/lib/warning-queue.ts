// One entry per pallet: the first is the one on screen, the rest wait.
type Queued = { barcode: string };

export function queueWarning<T extends Queued>(queue: T[], next: T): T[] {
    return queue.some((item) => item.barcode === next.barcode)
        ? queue.map((item) => (item.barcode === next.barcode ? next : item))
        : [...queue, next];
}

export function removeWarning<T extends Queued>(
    queue: T[],
    barcode: string,
): T[] {
    return queue.filter((item) => item.barcode !== barcode);
}
