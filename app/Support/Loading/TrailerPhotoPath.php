<?php

namespace App\Support\Loading;

use App\Models\Manifest;

/**
 * Where a manifest's trailer photos live on disk: year, month, day of its
 * service date, then destination, then the trailer - the same drill-down a
 * scaler already used to find photos by hand in a shared drive, so nothing
 * has to be searched for.
 */
class TrailerPhotoPath
{
    public function folderFor(Manifest $manifest): string
    {
        $manifest->loadMissing('trailer');

        $date = $manifest->service_date;

        $destination = $manifest->destinations()
            ->orderByDesc('manifest_destinations.is_primary')
            ->first(['depots.code']);

        $segments = [
            (string) $date->year,
            $date->format('F'),
            (string) $date->day,
            $destination === null ? 'unknown-destination' : $destination->code,
            $this->labelFor($manifest),
        ];

        return 'trailer-photos/'.implode('/', array_map($this->slug(...), $segments));
    }

    /** The trailer's name/rego as a person would recognise it - used anywhere a trailer needs a display label, not just for the photo folder. */
    public function labelFor(Manifest $manifest): string
    {
        $parts = array_filter([
            $manifest->trailer?->name,
            $manifest->trailer_registration ?? $manifest->trailer?->registration,
        ]);

        return $parts === [] ? $manifest->manifest_number : implode('-', $parts);
    }

    private function slug(string $value): string
    {
        $slug = trim((string) preg_replace('/[^A-Za-z0-9]+/', '-', $value), '-');

        return $slug === '' ? 'unknown' : $slug;
    }
}
