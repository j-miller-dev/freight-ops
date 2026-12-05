<?php

namespace App\Support\Unload;

use App\Models\Depot;
use App\Models\Location;

/**
 * The yard as runners see it: every active area at this depot, where it sits
 * on the grid, and which destination (if any) it takes. Computed fresh from
 * the locations, so when an admin moves a bay the map is right straight away.
 */
class YardMap
{
    public const MAX_ROWS = 12;

    public const MAX_COLS = 12;

    /**
     * @return list<array{id: string, code: string, name: string, type: string, type_label: string, destination_id: string|null, destination_code: string|null, destination_name: string|null, row: int|null, col: int|null, note: string|null, is_active: bool}>
     */
    public function areas(bool $includeInactive = false): array
    {
        $homeId = Depot::query()->where('code', config('freight.home_depot_code'))->value('id');

        $areas = [];

        foreach (Location::query()
            ->where('depot_id', $homeId)
            ->whereNotIn('type', ['trailer', 'vehicle'])
            ->when(! $includeInactive, fn ($query) => $query->where('is_active', true))
            ->with('destinationDepot:id,code,name')
            ->orderBy('code')
            ->get() as $location) {
            $areas[] = [
                'id' => $location->getKey(),
                'code' => $location->code,
                'name' => $location->name,
                'type' => $location->type->value,
                'type_label' => $location->type->label(),
                'destination_id' => $location->destination_depot_id,
                'destination_code' => $location->destinationDepot?->code,
                'destination_name' => $location->destinationDepot?->name,
                'row' => $location->map_row,
                'col' => $location->map_col,
                'note' => $location->map_note,
                'is_active' => $location->is_active,
            ];
        }

        return $areas;
    }

    /**
     * Destinations a runner can look up: the depots that have a bay.
     *
     * @return list<array{id: string, code: string, name: string}>
     */
    public function destinations(): array
    {
        $destinations = [];

        foreach ($this->areas() as $area) {
            if ($area['type'] === 'bay' && $area['destination_id'] !== null) {
                $destinations[$area['destination_id']] = [
                    'id' => $area['destination_id'],
                    'code' => (string) $area['destination_code'],
                    'name' => (string) $area['destination_name'],
                ];
            }
        }

        $list = array_values($destinations);
        usort($list, fn (array $a, array $b): int => strcmp($a['code'], $b['code']));

        return $list;
    }
}
