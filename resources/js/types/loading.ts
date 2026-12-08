export type TrailerPosition = {
    unit: number;
    row: number;
    // D = driver side, P = passenger side.
    side: 'D' | 'P';
    // 1 = on the floor, 2 = stacked on top.
    level: 1 | 2;
};

export type DgItem = {
    id: string;
    barcode: string;
    piece_number: number;
    dg_class: string;
    un_number: string | null;
    proper_shipping_name: string | null;
    connote_number: string;
    position: TrailerPosition | null;
    verified: boolean;
    verified_by: string | null;
    verified_at: string | null;
};

export type TrailerTypeOption = {
    value: string;
    label: string;
    rows: number[];
    capacity: number;
    confirmed: boolean;
};

export type DgWeight = {
    kg: number;
    undeclared: number;
    threshold_kg: number;
    over: boolean;
};

export type ManifestSummary = {
    loaded_count: number;
    consignments_total: number;
    consignments_complete: number;
    dg: { class: string; count: number }[];
    dg_items: DgItem[];
    dg_total: number;
    dg_verified_count: number;
    dg_weight: DgWeight;
    food_count: number;
    photos_count: number;
    checklist_submitted: boolean;
    checklist_exceptions_count: number;
    segregation: Segregation;
};

export type SegregationStatus = 'clash' | 'undecided' | 'unavoidable';

export type SegregationIssue = {
    a: string;
    b: string;
    a_label: string;
    b_label: string;
    status: SegregationStatus;
    // Units (A = 1, B = 2, ...) the two share. Empty unless it is a clash.
    units: number[];
    unit_names: string[];
    reason: string | null;
};

export type UnitCategory = {
    key: string;
    label: string;
    // Where we know it from: a loader's label, a pallet placed on the map, or both.
    source: 'label' | 'placed' | 'both';
};

export type TrailerUnitState = {
    unit: number;
    name: string;
    categories: UnitCategory[];
};

export type Segregation = {
    units: TrailerUnitState[];
    issues: SegregationIssue[];
};

export type LoadCategoryOption = {
    key: string;
    label: string;
    kind: 'dg' | 'other';
};

export type ConsignmentState = 'complete' | 'ready' | 'not_ready' | 'elsewhere';

export type ConsignmentRow = {
    id: string;
    connote_number: string;
    sender_name: string | null;
    receiver_name: string | null;
    service_code: string | null;
    item_count: number;
    on_trailer: number;
    on_other_trailers: number;
    // Some pieces are on another manifest; those manifests' numbers.
    split: boolean;
    split_manifests: string[];
    in_bay: number;
    not_in_bay: number;
    bay_code: string | null;
    state: ConsignmentState;
    dg_classes: string[];
    has_food: boolean;
    held_back: boolean;
    damaged: number;
};

export type PieceState =
    | 'this_trailer'
    | 'other_trailer'
    | 'in_bay'
    | 'elsewhere'
    | 'not_scanned_in'
    | 'damaged';

export type PieceEvent = {
    type: string;
    occurred_at: string;
    actor: string;
    location_code: string | null;
    manifest_number: string | null;
};

export type Piece = {
    id: string;
    barcode: string;
    piece_number: number;
    weight_kg: number | null;
    dg_class: string | null;
    un_number: string | null;
    proper_shipping_name: string | null;
    is_food: boolean;
    where: { state: PieceState; label: string };
    events: PieceEvent[];
};

export type ConsignmentDetail = {
    id: string;
    connote_number: string;
    sender_name: string | null;
    receiver_name: string | null;
    item_count: number;
    pieces: Piece[];
    held_back: boolean;
    held_back_reason: string | null;
    held_back_by: string | null;
    held_back_at: string | null;
};

export type TrailerInfo = {
    id: string;
    name: string;
    owner: 'own' | 'contractor';
    operator_name: string | null;
};

export type EquipmentItemDef = {
    key: string;
    label: string;
    // The everyday items, shown first; the rest sit under "More equipment".
    main: boolean;
};

export type EquipmentCounts = Record<string, number>;

export type FinishedState = { at: string; by: string | null } | null;

export type ClosedState = { at: string | null; by: string | null } | null;

export type PriorityTier = 'P1' | 'P2' | 'P3' | 'P4';

// One consignment with freight ready to load, and why it ranks where it does.
export type NextUpRow = {
    id: string;
    must_travel: boolean;
    connote_number: string;
    sender_name: string | null;
    service_code: string | null;
    item_count: number;
    // Pieces ready in the bay now, and pieces already on this trailer.
    ready: number;
    on_trailer: number;
    dg_classes: string[];
    has_food: boolean;
    score: number;
    tier: PriorityTier;
    reasons: string[];
    waiting_minutes: number;
    // The customer's flag: priority, or stock that can wait. Null for an ordinary customer.
    customer_flag: 'priority' | 'can_wait' | null;
    // Waited longer than this customer's allowance.
    overdue: boolean;
};

export type NextUpList = {
    data: NextUpRow[];
    meta: {
        bay_code: string | null;
        total: number;
        shown: number;
        // Held back: deliberately not loadable.
        held_count: number;
        departs_at: string | null;
    };
};

// Freight already on a trailer that could seriously clash, told once to someone
// joining it.
export type HeadsUpItem = {
    key: string;
    label: string;
    units: string[];
    ibcs: number;
    avoid: string[];
};

// A unit carrying something a rule keeps apart from something else, with what
// to keep off that unit. Sent to every loader on the manifest.
export type UnitNotice = {
    unit: number;
    name: string;
    categories: { key: string; label: string; avoid: string[] }[];
};
