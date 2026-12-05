export type ImportManifest = {
    id: string;
    manifest_number: string;
    label: string;
    registration: string | null;
    destination: string | null;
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
    status: 'ready' | 'uploading' | 'done' | 'duplicate' | 'failed';
    error?: string;
};

export type PlateSuggestion = {
    manifestId: string;
    registration: string;
    score: number;
    itemId: string;
};
