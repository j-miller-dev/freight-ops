<?php

namespace App\Support\Unload;

use Illuminate\Support\Facades\DB;

class NearestDepartures
{
    /**
     * The soonest open manifest's departure serving each destination depot.
     *
     * @param  array<string>  $destinationDepotIds
     * @return array<string, array{departs_at: string, code: string}>
     */
    public function for(array $destinationDepotIds): array
    {
        if ($destinationDepotIds === []) {
            return [];
        }

        return DB::table('manifests')
            ->join('manifest_destinations', 'manifest_destinations.manifest_id', '=', 'manifests.id')
            ->where('manifests.status', 'open')
            ->whereNotNull('manifests.departs_at')
            ->whereIn('manifest_destinations.destination_depot_id', $destinationDepotIds)
            ->orderBy('manifests.departs_at')
            ->get([
                'manifest_destinations.destination_depot_id as destination_depot_id',
                'manifests.departs_at',
                'manifests.manifest_number',
            ])
            // Rows arrive soonest-departure first, so the first one kept per
            // destination is the nearest.
            ->unique('destination_depot_id')
            ->mapWithKeys(fn (object $row): array => [
                $row->destination_depot_id => ['departs_at' => $row->departs_at, 'code' => $row->manifest_number],
            ])
            ->all();
    }
}
