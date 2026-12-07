<?php

namespace App\Support\Loading;

use App\Models\Manifest;
use App\Models\TrailerPhoto;

/**
 * The folder and file names a person sees when trailer photos are saved off
 * the app: the trailer, where it is going, when the photo was taken and its
 * place in the set, so a file still makes sense on its own in a shared drive.
 */
class PhotoFileName
{
    public function __construct(private readonly TrailerPhotoPath $paths) {}

    /** The trailer's own number when it has one, else its name or manifest. */
    public function trailer(Manifest $manifest): string
    {
        return $this->safe($manifest->trailer_registration ?? $this->paths->labelFor($manifest));
    }

    public function folder(Manifest $manifest, string $destination): string
    {
        return implode('_', [$this->safe($destination), $this->trailer($manifest), $this->safe($manifest->manifest_number)]);
    }

    public function file(Manifest $manifest, string $destination, TrailerPhoto $photo, int $position): string
    {
        $taken = ($photo->taken_at ?? $photo->created_at)?->copy()->setTimezone((string) config('freight.timezone'));
        $extension = strtolower(pathinfo($photo->disk_path, PATHINFO_EXTENSION)) ?: 'jpg';

        $parts = array_filter([
            $this->trailer($manifest),
            $this->safe($destination),
            $taken?->format('Y-m-d_Hi'),
            sprintf('%02d', $position),
            $photo->section?->value,
        ]);

        return implode('_', $parts).'.'.$extension;
    }

    private function safe(string $value): string
    {
        $safe = trim((string) preg_replace('/[^A-Za-z0-9]+/', '-', $value), '-');

        return $safe === '' ? 'unknown' : $safe;
    }
}
