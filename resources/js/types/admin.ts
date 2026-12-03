import type { HoldingLane } from '@/types/unload';

// One open manifest and how close it is to closing.
export type OverviewManifest = {
    id: string;
    manifest_number: string;
    trailer_name: string | null;
    destination_codes: string[];
    departs_at: string | null;
    consignments_total: number;
    consignments_complete: number;
    loading_finished: boolean;
    dg_total: number;
    dg_verified: number;
    ready_to_close: boolean;
};

// A pallet a loader has pulled out as an exception, still sitting there.
export type OverviewException = {
    id: string;
    barcode: string;
    connote_number: string | null;
    location_code: string | null;
    category_label: string | null;
    note: string | null;
    reported_by: string | null;
    reported_at: string | null;
};

export type OperationsSummary = {
    manifests: OverviewManifest[];
    holding_lanes: HoldingLane[];
    exceptions: OverviewException[];
};
