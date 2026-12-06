<?php

namespace App\Support\MustTravel;

use App\Models\Consignment;
use App\Models\MustTravel;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Orders that have gone quiet and probably should be must travels: express with
 * no scan for a couple of days, anything else with none for about a week. They
 * are only suggested; a person decides, so a removed one stays removed.
 */
class MustTravelSuggestions
{
    private const LIMIT = 50;

    /**
     * @return list<array{connote_number: string, destination_code: string|null, sender_name: string|null, service_code: string|null, quiet_days: int}>
     */
    public function at(CarbonImmutable $now): array
    {
        $expressDays = (int) config('freight.must_travel_express_quiet_days');
        $otherDays = (int) config('freight.must_travel_quiet_days');

        // When anyone last scanned any piece; an order never scanned counts from
        // when the system first heard of it.
        $lastSeen = 'coalesce(max(operational_events.occurred_at), consignments.created_at)';

        $rows = Consignment::query()
            ->leftJoin('handling_units', 'handling_units.consignment_id', '=', 'consignments.id')
            ->leftJoin('operational_events', 'operational_events.handling_unit_id', '=', 'handling_units.id')
            ->leftJoin('depots', 'depots.id', '=', 'consignments.destination_depot_id')
            ->whereNotIn('consignments.connote_number', MustTravel::query()->select('connote_number'))
            // Still something to send: a piece that is not on a trailer.
            ->whereExists(fn ($query) => $query->select(DB::raw(1))
                ->from('handling_units as waiting')
                ->whereColumn('waiting.consignment_id', 'consignments.id')
                ->whereNotExists(fn ($items) => $items->select(DB::raw(1))
                    ->from('manifest_items')
                    ->whereColumn('manifest_items.handling_unit_id', 'waiting.id')))
            ->groupBy('consignments.id', 'consignments.connote_number', 'consignments.sender_name', 'consignments.service_code', 'consignments.created_at', 'depots.code')
            ->havingRaw(
                "{$lastSeen} <= case when upper(consignments.service_code) = 'EXPRESS' then ? else ? end",
                [$now->subDays($expressDays), $now->subDays($otherDays)],
            )
            ->orderByRaw($lastSeen)
            ->limit(self::LIMIT)
            ->toBase()
            ->get([
                'consignments.connote_number',
                'consignments.sender_name',
                'consignments.service_code',
                'depots.code as destination_code',
                DB::raw("{$lastSeen} as last_seen"),
            ]);

        return array_values($rows->map(fn (object $row): array => [
            'connote_number' => (string) $row->connote_number,
            'destination_code' => $row->destination_code,
            'sender_name' => $row->sender_name,
            'service_code' => $row->service_code,
            'quiet_days' => (int) CarbonImmutable::parse($row->last_seen)->diffInDays($now),
        ])->all());
    }
}
