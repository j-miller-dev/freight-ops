export type YardArea = {
    id: string;
    code: string;
    name: string;
    type: string;
    type_label: string;
    destination_id: string | null;
    destination_code: string | null;
    destination_name: string | null;
    row: number | null;
    col: number | null;
    note: string | null;
    is_active: boolean;
};

export type YardDestination = { id: string; code: string; name: string };
