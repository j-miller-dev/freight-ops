import { putJson } from '@/lib/http';
import { saveMyDestinations } from '@/lib/my-destinations';

/**
 * Keeps the choice on this computer, and against my login so the server knows
 * which alerts are mine.
 */
export function rememberMyArea(codes: string[]): Promise<unknown> {
    saveMyDestinations(codes);

    return putJson('/me/area', { codes }).catch(() => undefined);
}
