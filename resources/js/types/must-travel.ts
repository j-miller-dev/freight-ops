export type MustTravelStatus =
    'not_found' | 'missing' | 'ready' | 'elsewhere' | 'loaded';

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
