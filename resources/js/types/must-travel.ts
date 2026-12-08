export type MustTravelStatus =
    | 'not_found'
    | 'missing'
    | 'ready'
    | 'elsewhere'
    | 'loaded'
    | 'sent_without_scan';

export type MustTravelRow = {
    id: string;
    connote_number: string;
    note: string | null;
    added_by: string | null;
    destination_code: string | null;
    sender_name: string | null;
    item_count: number;
    loaded: number;
    in_bay: number;
    elsewhere: number;
    not_scanned: number;
    bay_codes: string[];
    other_location_codes: string[];
    old_lanes: { code: string; pieces: number }[];
    status: MustTravelStatus;
    status_label: string;
    looking: { user_id: number; name: string; since: string } | null;
    latest_note: { body: string; by: string; at: string } | null;
    last_scan: MustTravelScan | null;
    reason: { value: string; label: string; by: string; at: string } | null;
    missed_departure_at: string | null;
    needs_reason: boolean;
    escalated_at: string | null;
};

export type MustTravelScan = {
    action: string;
    where: string | null;
    by: string;
    at: string;
};

export type MustTravelHistoryEntry = {
    id: string;
    title: string;
    body: string | null;
    by: string;
    at: string;
};

export type MustTravelSuggestion = {
    connote_number: string;
    destination_code: string | null;
    sender_name: string | null;
    service_code: string | null;
    quiet_days: number;
};

export type MustTravelReason = { value: string; label: string };

/** Nothing left for anyone to do. */
export const isFinished = (row: { status: MustTravelStatus }) =>
    row.status === 'loaded' || row.status === 'sent_without_scan';
