<?php

namespace App\Support\MustTravel;

use App\Models\Manifest;
use Carbon\CarbonInterface;

/** The last trailer of each night to each place, from this depot. */
class LastDepartures
{
    /**
     * @return list<array{destination_id: string, departs_at: CarbonInterface}>
     */
    public function between(CarbonInterface $from, CarbonInterface $to): array
    {
        // A day either side of the window, so a night is never judged on half its trailers.
        $manifests = Manifest::query()
            ->whereNotNull('departs_at')
            ->whereDate('service_date', '>=', $from->copy()->subDays(2))
            ->whereDate('service_date', '<=', $to->copy()->addDays(2))
            ->whereHas('depot', fn ($depot) => $depot->where('code', (string) config('freight.home_depot_code')))
            ->with('destinations:id')
            ->get();

        $last = [];

        foreach ($manifests as $manifest) {
            $departs = $manifest->departs_at;

            if ($departs === null) {
                continue;
            }

            foreach ($manifest->destinations as $destination) {
                $id = (string) $destination->getKey();
                $night = $id.'|'.$manifest->service_date->toDateString();

                if (! isset($last[$night]) || $departs->greaterThan($last[$night]['departs_at'])) {
                    $last[$night] = ['destination_id' => $id, 'departs_at' => $departs];
                }
            }
        }

        return array_values(array_filter(
            $last,
            fn (array $row): bool => $row['departs_at']->betweenIncluded($from, $to),
        ));
    }
}
