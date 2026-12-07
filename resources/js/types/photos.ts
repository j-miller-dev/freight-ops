export type ImportManifest = {
    id: string;
    manifest_number: string;
    label: string;
    registration: string | null;
    // Tonight's painted number, as typed on the photo page.
    number: string | null;
    // Every number this trailer might be photographed with: plate, name, fleet number.
    identifiers: string[];
    destination: string | null;
    // Every place it drops at, for filtering to one hut's trailers.
    destinations: string[];
    trailer_type: string;
    photo_count: number;
};

export type PhotoSection = { value: string; label: string };

export type ImportItem = {
    id: string;
    file: File;
    url: string;
    takenAt: number | null;
    // false when the camera left no time and the file's own date was used.
    timeFromCamera: boolean;
    section: string;
    // Set when the photo came from the depot inbox, so it can be cleared once filed.
    inboxId?: string;
    status: 'ready' | 'uploading' | 'done' | 'duplicate' | 'failed';
    error?: string;
};

export type PlateSuggestion = {
    manifestId: string;
    matched: string;
    score: number;
    itemId: string;
};
