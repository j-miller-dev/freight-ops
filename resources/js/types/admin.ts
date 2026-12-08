// One open manifest and how close it is to closing.
export type OverviewManifest = {
    id: string;
    manifest_number: string;
    status: string;
    service_date: string;
    trailer_name: string | null;
    destination_codes: string[];
    departs_at: string | null;
    consignments_total: number;
    consignments_complete: number;
    loading_finished: boolean;
    dg_total: number;
    dg_verified: number;
    dg_declared_kg: number;
    dg_over_threshold: boolean;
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
    photo_urls: string[];
    damaged: boolean;
    attended_by: string | null;
};

// An unresolved trailer fault or damage report, waiting on the scaler.
export type OverviewTrailerFault = {
    id: string;
    trailer_label: string;
    manifest_number: string | null;
    category_label: string;
    note: string | null;
    has_photo: boolean;
    photo_url: string | null;
    reported_by: string | null;
    reported_at: string | null;
};

export type OperationsSummary = {
    manifests: OverviewManifest[];
    exceptions: OverviewException[];
    trailer_faults: OverviewTrailerFault[];
};

export type OperationsFilters = {
    origin: string;
    destination: string;
    from: string;
    to: string;
};

export type OverviewDepot = { code: string; name: string };
