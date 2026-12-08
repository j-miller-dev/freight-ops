<?php

namespace App\Actions\Loading;

use App\Enums\DamageReason;
use App\Enums\EventType;
use App\Enums\ExceptionCategory;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Exceptions\Loading\NoExceptionAreaConfigured;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\OperationalEvent;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * A loader pulls a pallet out of the normal flow: an unreadable label, or
 * freight that's damaged. Either way it goes behind the scaler hut and the
 * scaler is told why.
 */
class ReportHandlingUnitException
{
    public function handle(
        HandlingUnit $handlingUnit,
        User $reporter,
        ExceptionCategory $category,
        ?DamageReason $reason,
        ?string $note,
        CarbonInterface $occurredAt,
    ): HandlingUnit {
        return DB::transaction(function () use ($handlingUnit, $reporter, $category, $reason, $note, $occurredAt): HandlingUnit {
            $locked = HandlingUnit::query()->whereKey($handlingUnit->getKey())->lockForUpdate()->firstOrFail();
            $exceptionArea = $this->exceptionArea();

            $locked->forceFill([
                'current_status' => HandlingUnitStatus::Exception,
                'current_location_id' => $exceptionArea->getKey(),
            ]);

            // Stays on the pallet until a scaler clears it, wherever it moves.
            if ($category === ExceptionCategory::Damage) {
                $locked->forceFill(['damage_reported_at' => $occurredAt, 'damage_attended_by' => null]);
            }

            $locked->save();

            $event = new OperationalEvent;
            $event->client_event_id = (string) Str::uuid();
            $event->handling_unit_id = $locked->getKey();
            $event->actor_id = $reporter->getKey();
            $event->event_type = EventType::ExceptionReported;
            $event->occurred_at = $occurredAt;
            $event->received_at = $occurredAt;
            $event->metadata = [
                'category' => $category->value,
                'reason' => $reason?->value,
                'note' => $note,
                'location_code' => $exceptionArea->code,
            ];
            $event->save();

            return $locked;
        });
    }

    private function exceptionArea(): Location
    {
        $depot = Depot::query()->where('code', config('freight.home_depot_code'))->firstOrFail();

        $location = Location::query()
            ->where('depot_id', $depot->getKey())
            ->where('type', LocationType::ExceptionArea)
            ->where('is_active', true)
            ->first();

        if ($location === null) {
            throw new NoExceptionAreaConfigured($depot);
        }

        return $location;
    }
}
