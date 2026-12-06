<?php

namespace App\Support\Unload;

use App\Enums\LocationType;
use App\Exceptions\Unload\NoBayForDestination;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;

/** Decides which bay a pallet goes to: the one that collects its destination. */
class BayDirector
{
    public function direct(HandlingUnit $handlingUnit): BayDirection
    {
        $destination = Depot::query()->findOrFail($handlingUnit->consignment->destination_depot_id);

        $bay = Location::query()
            ->where('depot_id', $this->homeDepotId())
            ->where('type', LocationType::Bay)
            ->where('is_active', true)
            ->where('destination_depot_id', $destination->getKey())
            ->orderBy('code')
            ->first();

        if ($bay === null) {
            throw new NoBayForDestination($destination);
        }

        return new BayDirection(location: $bay, reason: "Freight for {$destination->code}");
    }

    /**
     * A drop the runner already made while offline: the pallet is physically in
     * that bay, so record it there even though the direction now says otherwise.
     * Null when it isn't an active bay at the home depot.
     */
    public function physicalDrop(BayDirection $direction, string $locationId): ?BayDirection
    {
        $location = Location::query()
            ->whereKey($locationId)
            ->where('depot_id', $this->homeDepotId())
            ->where('type', LocationType::Bay)
            ->where('is_active', true)
            ->first();

        if ($location === null) {
            return null;
        }

        return new BayDirection(
            location: $location,
            reason: "Dropped in {$location->code} while offline. {$direction->reason}",
            suggested: $direction->location,
            overrideReason: 'offline_stale_direction',
        );
    }

    private function homeDepotId(): ?string
    {
        return Depot::query()
            ->where('code', config('freight.home_depot_code'))
            ->value('id');
    }
}
