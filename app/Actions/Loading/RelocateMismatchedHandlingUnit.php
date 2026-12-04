<?php

namespace App\Actions\Loading;

use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\OperationalEvent;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * A pallet a loader found in the wrong bay and declined to load onto a
 * trailer that doesn't serve its destination, sent to where it actually
 * belongs - the dock it came from, or the bay for its real destination -
 * instead of being left recorded somewhere it no longer physically is.
 */
class RelocateMismatchedHandlingUnit
{
    public function handle(
        HandlingUnit $handlingUnit,
        Location $destination,
        User $actor,
        string $reason,
        string $clientEventId,
        CarbonInterface $occurredAt,
    ): HandlingUnit {
        return DB::transaction(function () use (
            $handlingUnit,
            $destination,
            $actor,
            $reason,
            $clientEventId,
            $occurredAt,
        ): HandlingUnit {
            $processedEvent = OperationalEvent::query()
                ->where('client_event_id', $clientEventId)
                ->first();

            if ($processedEvent !== null) {
                return $handlingUnit->refresh()->load('currentLocation');
            }

            $locked = HandlingUnit::query()
                ->lockForUpdate()
                ->whereKey($handlingUnit->getKey())
                ->firstOrFail();

            // Already there: the mismatch was in the scan, not the pallet's
            // placement, so there is nothing to correct.
            if ($locked->current_location_id === $destination->getKey()) {
                return $locked->setRelation('currentLocation', $destination);
            }

            $from = $locked->currentLocation;

            $locked->current_location_id = $destination->getKey();
            $locked->current_status = $destination->type === LocationType::Dock
                ? HandlingUnitStatus::Received
                : HandlingUnitStatus::Staged;
            $locked->save();

            $event = new OperationalEvent;
            $event->client_event_id = $clientEventId;
            $event->handling_unit_id = $locked->getKey();
            $event->actor_id = $actor->getKey();
            $event->event_type = EventType::Moved;
            $event->occurred_at = $occurredAt;
            $event->received_at = now();
            $event->metadata = [
                'reason' => $reason,
                'from_location_id' => $from?->getKey(),
                'from_location_code' => $from?->code,
                'to_location_id' => $destination->getKey(),
                'to_location_code' => $destination->code,
            ];
            $event->save();

            return $locked->setRelation('currentLocation', $destination);
        });
    }
}
