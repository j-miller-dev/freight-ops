<?php

namespace App\Support\Unload;

use App\Enums\HandlingUnitStatus;
use App\Models\HandlingUnit;
use App\Models\Location;
use Illuminate\Support\Collection;

/**
 * How full each holding lane is, and whose freight is in it.
 */
class LaneOccupancy
{
    /**
     * @param  Collection<int, Location>  $lanes
     * @param  string|null  $ignoreUnitId  the pallet in hand, which must not count against its own lane
     * @return array<string, array{count: int, destinations: list<string>}> keyed by lane id; empty lanes are left out
     */
    public function for(Collection $lanes, ?string $ignoreUnitId = null): array
    {
        $rows = HandlingUnit::query()
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->whereIn('handling_units.current_location_id', $lanes->pluck('id'))
            ->where('handling_units.current_status', HandlingUnitStatus::Held)
            ->when($ignoreUnitId !== null, fn ($query) => $query->where('handling_units.id', '!=', $ignoreUnitId))
            ->toBase()
            ->get(['handling_units.current_location_id as lane_id', 'consignments.destination_depot_id as destination_id']);

        $occupancy = [];

        foreach ($rows->groupBy('lane_id') as $laneId => $pallets) {
            $occupancy[(string) $laneId] = [
                'count' => $pallets->count(),
                'destinations' => array_values($pallets->pluck('destination_id')->unique()->map(fn ($id): string => (string) $id)->all()),
            ];
        }

        return $occupancy;
    }
}
