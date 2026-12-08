<?php

namespace App\Actions\Admin;

use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Models\HandlingUnit;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** A scaler has checked a damaged pallet and it is fine to send: the flag comes off. */
class ClearDamagedFreight
{
    public function handle(HandlingUnit $handlingUnit, User $clearedBy): HandlingUnit
    {
        return DB::transaction(function () use ($handlingUnit, $clearedBy): HandlingUnit {
            $locked = HandlingUnit::query()->whereKey($handlingUnit->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->damage_reported_at === null) {
                return $locked;
            }

            $locked->forceFill(['damage_reported_at' => null, 'damage_attended_by' => null]);

            if ($locked->current_status === HandlingUnitStatus::Exception) {
                $locked->current_status = $locked->manifestItem()->exists()
                    ? HandlingUnitStatus::Loaded
                    : HandlingUnitStatus::Staged;
            }

            $locked->save();

            $event = new OperationalEvent;
            $event->client_event_id = (string) Str::uuid();
            $event->handling_unit_id = $locked->getKey();
            $event->actor_id = $clearedBy->getKey();
            $event->event_type = EventType::DamageCleared;
            $event->occurred_at = now();
            $event->received_at = now();
            $event->save();

            return $locked;
        });
    }
}
