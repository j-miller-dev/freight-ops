// One consignment's progress into its bay, for the runner's guide.
export type ConsignmentPillData = {
    id: string;
    connote_number: string;
    sender_name: string | null;
    item_count: number;
    in_bay: number;
    // Already on a trailer, so no longer in the yard.
    loaded: number;
    // Not in the bay and not loaded: still to be found and placed.
    out_there: number;
    placed_share: number;
};

export type BayBoard = {
    bay: { code: string; name: string } | null;
    current: ConsignmentPillData;
    others: ConsignmentPillData[];
    complete_count: number;
    in_progress_count: number;
};
