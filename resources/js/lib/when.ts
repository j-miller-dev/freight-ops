/** The time if it was today, with the day in front if it was not. */
export function whenShort(iso: string, now = new Date()): string {
    const at = new Date(iso);
    const time = at.toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (at.toDateString() === now.toDateString()) {
        return time;
    }

    return `${at.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}
