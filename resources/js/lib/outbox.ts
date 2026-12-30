import Dexie from 'dexie';
import type { Table } from 'dexie';
import { isAuthFailure, notifyAuthExpired, xsrfToken } from '@/lib/session';

export type OutboxStatus =
    'pending' | 'syncing' | 'synced' | 'failed' | 'refused' | 'warned';

/** What an entry does when it is sent. Entries saved before kinds existed are scans. */
export type OutboxKind = 'scan' | 'unload_confirm';

export interface OutboxEntry {
    id?: number;
    kind?: OutboxKind;
    client_event_id: string;
    // The manifest a scan loads onto; unused by other kinds.
    manifest_id?: string;
    // The bay or lane a runner dropped a pallet in.
    location_id?: string;
    // Set when the confirm was made offline, so the server records the pallet
    // where it was physically put.
    queued?: boolean;
    barcode: string;
    occurred_at: string;
    acknowledged_warnings: string[];
    // Whose scan this is; it is only ever sent while that user is signed in.
    user_id?: number;
    status: OutboxStatus;
    retry_count: number;
    created_at: number;
    // Why the server refused it, shown until the loader dismisses it.
    problem?: string;
    // A warning the loader has not answered yet.
    warning?: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
    };
}

export interface FlushCallbacks {
    onSynced: (entry: OutboxEntry, json: unknown) => void;
    onWarning: (entry: OutboxEntry, warningCode: string, json: unknown) => void;
    onError: (entry: OutboxEntry, message: string) => void;
}

class OutboxDb extends Dexie {
    outbox!: Table<OutboxEntry, number>;

    constructor() {
        super('freight-ops-outbox');
        this.version(1).stores({
            outbox: '++id, client_event_id, manifest_id, status, created_at',
        });
        this.version(2)
            .stores({
                outbox: '++id, client_event_id, manifest_id, kind, status, created_at',
            })
            .upgrade((tx) =>
                tx
                    .table('outbox')
                    .toCollection()
                    .modify((entry: OutboxEntry) => {
                        entry.kind ??= 'scan';
                    }),
            );
    }
}

export const db = new OutboxDb();

export const MAX_RETRIES = 5;
// How long a delivered entry stays on the device.
const KEEP_SYNCED_MS = 24 * 60 * 60 * 1000;
let flushing = false;

/** Entries this user may send: their own, plus any from before users were recorded. */
export function isOwnedBy(entry: OutboxEntry, userId?: number): boolean {
    return (
        userId === undefined ||
        entry.user_id === undefined ||
        entry.user_id === userId
    );
}

export const kindOf = (entry: OutboxEntry): OutboxKind => entry.kind ?? 'scan';

/**
 * Sends what is waiting for this user, oldest first. Each kind of entry is
 * flushed by the screen that knows how to show its result.
 */
export async function flushOutbox(
    callbacks: FlushCallbacks,
    userId?: number,
    kind: OutboxKind = 'scan',
    // Narrows the flush to entries this screen can show a result for.
    match: (entry: OutboxEntry) => boolean = () => true,
): Promise<void> {
    if (flushing) {
        return;
    }

    flushing = true;

    try {
        await db.outbox
            .where('status')
            .equals('synced')
            .filter((e) => e.created_at < Date.now() - KEEP_SYNCED_MS)
            .delete();

        const pending = await db.outbox
            .where('status')
            .anyOf('pending', 'syncing')
            .sortBy('created_at');

        const mine = pending.filter(
            (e) => isOwnedBy(e, userId) && kindOf(e) === kind && match(e),
        );

        for (const entry of mine) {
            await db.outbox.update(entry.id!, { status: 'syncing' });

            try {
                const response = await postEntry(entry);

                // The session ended. Keep the scan exactly as it was (no retry
                // is spent), stop, and let the app ask the user to sign back in.
                if (isAuthFailure(response)) {
                    await db.outbox.update(entry.id!, { status: 'pending' });
                    notifyAuthExpired();

                    return;
                }

                const json = (await response.json()) as Record<string, unknown>;

                if (response.ok) {
                    await db.outbox.update(entry.id!, { status: 'synced' });
                    callbacks.onSynced(entry, json);
                } else if (response.status === 409 || response.status === 422) {
                    await db.outbox.update(entry.id!, { status: 'synced' });
                    const errorCode =
                        ((json.error as Record<string, unknown>)
                            ?.code as string) ?? '';
                    callbacks.onWarning(entry, errorCode, json);
                } else if (response.status === 404) {
                    // Asking again cannot make an unknown barcode exist.
                    await db.outbox.update(entry.id!, { status: 'synced' });
                    callbacks.onWarning(entry, 'not_found', {
                        error: { message: 'Not found. Check the barcode.' },
                    });
                } else {
                    await handleFlushError(entry);
                    const message =
                        ((json.error as Record<string, unknown>)
                            ?.message as string) ?? 'Server error';
                    callbacks.onError(entry, message);
                }
            } catch {
                // No connection is not the entry's fault. Keep it exactly as it
                // was, without spending a retry, and stop: the rest would fail
                // the same way. It goes out when the connection is back.
                await db.outbox.update(entry.id!, {
                    status: 'pending',
                    queued: true,
                });
                callbacks.onError(entry, 'Network error');

                return;
            }
        }
    } finally {
        flushing = false;
    }
}

async function handleFlushError(entry: OutboxEntry): Promise<void> {
    const next = entry.retry_count + 1;
    await db.outbox.update(entry.id!, {
        status: next >= MAX_RETRIES ? 'failed' : 'pending',
        retry_count: next,
    });
}

function postEntry(entry: OutboxEntry): Promise<Response> {
    const token = xsrfToken();
    const confirm = kindOf(entry) === 'unload_confirm';

    return fetch(
        confirm
            ? '/unload/confirm'
            : `/loading/manifests/${entry.manifest_id}/scan`,
        {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(token ? { 'X-XSRF-TOKEN': token } : {}),
            },
            body: JSON.stringify(
                confirm
                    ? {
                          barcode: entry.barcode,
                          location_id: entry.location_id,
                          client_event_id: entry.client_event_id,
                          occurred_at: entry.occurred_at,
                          // Anything that has already been tried once is a
                          // replay: the pallet is down, wherever it was put.
                          queued:
                              entry.queued === true || entry.retry_count > 0,
                      }
                    : {
                          barcode: entry.barcode,
                          client_event_id: entry.client_event_id,
                          occurred_at: entry.occurred_at,
                          acknowledged_warnings: entry.acknowledged_warnings,
                      },
            ),
        },
    );
}
