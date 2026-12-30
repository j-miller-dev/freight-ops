import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { useOutbox } from '@/hooks/use-outbox';
import type { FlushCallbacks, OutboxEntry } from '@/hooks/use-outbox';
import {
    clearProblems,
    clearWarnings,
    isWarningCode,
    listProblems,
    listWarnings,
    refusedScanMessage,
    saveProblem,
    saveWarning,
} from '@/lib/scan-problems';
import type { WarningCode } from '@/lib/scan-problems';
import { queueWarning, removeWarning } from '@/lib/warning-queue';

export type Progress = {
    loaded_count: number;
    total_count: number;
};

export type ScanResult = {
    handlingUnitId?: string;
    barcode: string;
    connoteNumber?: string;
    senderName?: string | null;
    receiverName?: string | null;
    pieceNumber?: number;
    loader?: string;
    scannedAt?: string;
    progress?: Progress;
    consignmentProgress?: Progress;
    dgClass?: string | null;
    unNumber?: string | null;
    properShippingName?: string | null;
    isFood?: boolean;
    mustTravel?: boolean;
    heldBack?: boolean;
    heldBackReason?: string | null;
};

type PendingScan = {
    barcode: string;
    clientEventId: string;
    occurredAt: string;
    acknowledgedWarnings: string[];
};

export type WarningPrompt = PendingScan & {
    code: WarningCode;
    message: string;
    details?: Record<string, unknown>;
};

type SyncedResponse = {
    data: {
        handling_unit_id?: string;
        connote_number?: string;
        sender_name?: string | null;
        receiver_name?: string | null;
        piece_number?: number;
        dg_class?: string | null;
        un_number?: string | null;
        proper_shipping_name?: string | null;
        is_food?: boolean;
        must_travel?: boolean;
        held_back?: boolean;
        held_back_reason?: string | null;
        loader?: { name: string };
        loaded_at?: string;
        progress?: Progress;
        consignment_progress?: Progress;
    };
};

type WarningResponse = {
    error: {
        message?: string;
        details?: Record<string, unknown>;
    };
};

// The same dialog whether the answer has just arrived or was saved earlier.
function toPrompt(entry: OutboxEntry): WarningPrompt {
    return {
        barcode: entry.barcode,
        clientEventId: entry.client_event_id,
        occurredAt: entry.occurred_at,
        acknowledgedWarnings: entry.acknowledged_warnings,
        code: entry.warning!.code as WarningCode,
        message: entry.warning!.message,
        details: entry.warning!.details,
    };
}

export function useManifestScanner(manifestId: string) {
    const busyRef = useRef(false);

    const [barcode, setBarcode] = useState('');
    const [scanning, setScanning] = useState(false);
    const [simulating, setSimulating] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<ScanResult | null>(null);
    // Several queued scans can each need an answer; the first is on screen.
    const [warnings, setWarnings] = useState<WarningPrompt[]>([]);
    const warning = warnings[0] ?? null;
    const [problems, setProblems] = useState<string[]>([]);
    const userId = usePage().props.auth.user.id;

    // What was still on screen before a reload. Anything that has arrived
    // while this was being read is newer, so it wins.
    useEffect(() => {
        void listProblems(manifestId, userId).then((saved) =>
            setProblems((current) => [...new Set([...saved, ...current])]),
        );
        void listWarnings(manifestId, userId).then((saved) =>
            setWarnings((current) =>
                current.reduce(queueWarning, saved.map(toPrompt)),
            ),
        );
    }, [manifestId, userId]);

    // What to do when a scan's result arrives, whether from a tap or from the
    // queue sending it later (back online, or left from an earlier visit).
    const callbacks: FlushCallbacks = {
        onSynced(entry, json) {
            const { data } = json as SyncedResponse;

            setBarcode('');
            void clearWarnings(manifestId, userId, entry.barcode);
            setWarnings((queue) => removeWarning(queue, entry.barcode));
            setResult({
                handlingUnitId: data.handling_unit_id,
                barcode: entry.barcode,
                connoteNumber: data.connote_number,
                senderName: data.sender_name,
                receiverName: data.receiver_name,
                pieceNumber: data.piece_number,
                dgClass: data.dg_class,
                unNumber: data.un_number,
                properShippingName: data.proper_shipping_name,
                isFood: data.is_food,
                mustTravel: data.must_travel,
                heldBack: data.held_back,
                heldBackReason: data.held_back_reason,
                loader: data.loader?.name,
                scannedAt: data.loaded_at,
                progress: data.progress,
                consignmentProgress: data.consignment_progress,
            });
        },
        onWarning(entry, code, json) {
            const { error: detail } = json as WarningResponse;

            if (!isWarningCode(code)) {
                const problem = refusedScanMessage(
                    entry.barcode,
                    code,
                    detail?.message,
                );

                if (problem) {
                    void saveProblem(entry.id!, problem);
                    setProblems((current) =>
                        current.includes(problem)
                            ? current
                            : [...current, problem],
                    );
                }

                setBarcode('');
                void clearWarnings(manifestId, userId, entry.barcode);
                setWarnings((queue) => removeWarning(queue, entry.barcode));

                return;
            }

            const asked = {
                code,
                message: detail.message ?? 'This scan needs confirmation.',
                details: detail.details,
            };
            const prompt = toPrompt({ ...entry, warning: asked });

            void saveWarning(entry.id!, asked);
            setWarnings((queue) => queueWarning(queue, prompt));
        },
        onError(_entry, message) {
            setError(message);
        },
    };
    const outbox = useOutbox(
        'scan',
        callbacks,
        (entry) => entry.manifest_id === manifestId,
    );

    async function submitScan(scan: PendingScan) {
        if (!scan.barcode) {
            return;
        }

        busyRef.current = true;
        setScanning(true);
        setError('');
        setResult(null);

        try {
            await outbox.submit(
                {
                    client_event_id: scan.clientEventId,
                    manifest_id: manifestId,
                    barcode: scan.barcode,
                    occurred_at: scan.occurredAt,
                    acknowledged_warnings: scan.acknowledgedWarnings,
                },
                callbacks,
            );
        } finally {
            setScanning(false);
            busyRef.current = false;
        }
    }

    function scan(value: string) {
        const trimmed = value.trim();

        if (!trimmed || busyRef.current) {
            return;
        }

        setBarcode(trimmed);

        void submitScan({
            barcode: trimmed,
            clientEventId: crypto.randomUUID(),
            occurredAt: new Date().toISOString(),
            acknowledgedWarnings: [],
        });
    }

    async function simulate() {
        setSimulating(true);
        setError('');

        try {
            const response = await fetch(
                `/loading/manifests/${manifestId}/simulate-scan`,
                {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                },
            );
            const json = await response.json();

            if (!response.ok) {
                throw new Error(
                    json.error?.message ?? 'No simulated pallet is available.',
                );
            }

            scan(json.data.barcode);
        } catch (simulationError) {
            setError((simulationError as Error).message);
        } finally {
            setSimulating(false);
        }
    }

    function confirmWarning() {
        if (!warning) {
            return;
        }

        void submitScan({
            ...warning,
            acknowledgedWarnings: [
                ...warning.acknowledgedWarnings,
                warning.code,
            ],
        });
    }

    return {
        outbox,
        barcode,
        setBarcode,
        scanning,
        simulating,
        error,
        result,
        warning,
        problems,
        dismissProblems: () => {
            void clearProblems(manifestId, userId);
            setProblems([]);
        },
        scan,
        simulate,
        confirmWarning,
        dismissWarning: () => {
            if (warning) {
                void clearWarnings(manifestId, userId, warning.barcode);
                setWarnings((queue) => removeWarning(queue, warning.barcode));
            }
        },
        clearResult: () => {
            setResult(null);
            setError('');
        },
    };
}
