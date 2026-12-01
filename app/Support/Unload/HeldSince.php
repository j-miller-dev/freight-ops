<?php

namespace App\Support\Unload;

use App\Enums\EventType;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * When each pallet arrived at wherever it currently is. The latest staged/moved
 * event is always the one that set its current location, since both are written
 * together in the same transaction.
 */
class HeldSince
{
    /**
     * @param  array<string>  $handlingUnitIds
     * @return array<string, Carbon>
     */
    public function for(array $handlingUnitIds): array
    {
        return DB::table('operational_events')
            ->whereIn('handling_unit_id', $handlingUnitIds)
            ->whereIn('event_type', [EventType::Staged->value, EventType::Moved->value])
            ->groupBy('handling_unit_id')
            ->selectRaw('handling_unit_id, max(occurred_at) as held_since')
            ->pluck('held_since', 'handling_unit_id')
            ->map(fn (string $at) => Carbon::parse($at))
            ->all();
    }
}
