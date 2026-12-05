<?php

namespace App\Http\Controllers\Admin;

use App\Enums\LocationType;
use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Models\Location;
use App\Support\Unload\YardMap;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * Edits one area on the runner map. Two bays must never claim the same
 * destination (runners would be sent to two places) or the same map cell, so
 * both are refused with a plain reason rather than silently overwritten.
 */
class UpdateYardLocationController extends Controller
{
    public function __invoke(Request $request, Location $location): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'destination_depot_id' => ['sometimes', 'nullable', 'uuid', Rule::exists('depots', 'id')],
            'map_row' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:'.YardMap::MAX_ROWS],
            'map_col' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:'.YardMap::MAX_COLS],
            'map_note' => ['sometimes', 'nullable', 'string', 'max:120'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $homeId = Depot::query()->where('code', config('freight.home_depot_code'))->value('id');

        if ($location->depot_id !== $homeId) {
            return $this->error('location_not_at_this_depot', 'That area is not at this depot.', 404);
        }

        $destinationId = array_key_exists('destination_depot_id', $validated)
            ? $validated['destination_depot_id']
            : $location->destination_depot_id;

        if ($destinationId !== null && $location->type !== LocationType::Bay) {
            return $this->error('only_bays_take_a_destination', 'Only a bay can be set to collect a destination.', 422);
        }

        $active = $validated['is_active'] ?? $location->is_active;

        if ($destinationId !== null && $active) {
            $clash = Location::query()
                ->where('depot_id', $homeId)
                ->where('type', LocationType::Bay)
                ->where('is_active', true)
                ->where('destination_depot_id', $destinationId)
                ->whereKeyNot($location->getKey())
                ->first();

            if ($clash !== null) {
                return $this->error('destination_already_has_a_bay', "{$clash->code} already collects that destination. Change or clear it first so runners are only sent one place.", 422);
            }
        }

        $row = array_key_exists('map_row', $validated) ? $validated['map_row'] : $location->map_row;
        $col = array_key_exists('map_col', $validated) ? $validated['map_col'] : $location->map_col;

        if (($row === null) !== ($col === null)) {
            return $this->error('incomplete_position', 'Set both the row and the column, or neither.', 422);
        }

        if ($row !== null && $active) {
            $occupant = Location::query()
                ->where('depot_id', $homeId)
                ->where('is_active', true)
                ->where('map_row', $row)
                ->where('map_col', $col)
                ->whereKeyNot($location->getKey())
                ->first();

            if ($occupant !== null) {
                return $this->error('map_cell_taken', "Row {$row}, column {$col} is already {$occupant->code}.", 422);
            }
        }

        // Models here are guarded, so set each submitted field explicitly.
        foreach (['name', 'destination_depot_id', 'map_row', 'map_col', 'map_note', 'is_active'] as $field) {
            if (array_key_exists($field, $validated)) {
                $location->{$field} = $validated[$field];
            }
        }

        $location->save();

        return response()->json(['data' => ['id' => $location->getKey()]]);
    }

    private function error(string $code, string $message, int $status): JsonResponse
    {
        return response()->json(['error' => ['code' => $code, 'message' => $message]], $status);
    }
}
