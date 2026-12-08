<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Models\Location;
use App\Support\Unload\YardMap;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Puts an area on a square, or takes it off the map. Whatever was already on
 * that square takes the mover's old place, so two areas swap in one step.
 */
class MoveYardLocationController extends Controller
{
    public function __invoke(Request $request, Location $location): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'row' => ['present', 'nullable', 'integer', 'min:1', 'max:'.YardMap::MAX_ROWS, 'required_with:col'],
            'col' => ['present', 'nullable', 'integer', 'min:1', 'max:'.YardMap::MAX_COLS, 'required_with:row'],
        ]);

        $homeId = Depot::query()->where('code', config('freight.home_depot_code'))->value('id');

        abort_unless($location->depot_id === $homeId, 404);

        $row = $validated['row'] === null ? null : (int) $validated['row'];
        $col = $validated['col'] === null ? null : (int) $validated['col'];

        DB::transaction(function () use ($location, $homeId, $row, $col): void {
            $mover = Location::query()->whereKey($location->getKey())->lockForUpdate()->firstOrFail();

            if ($row !== null) {
                $occupants = Location::query()
                    ->where('depot_id', $homeId)
                    ->where('map_row', $row)
                    ->where('map_col', $col)
                    ->whereKeyNot($mover->getKey())
                    ->lockForUpdate()
                    ->get();

                foreach ($occupants as $occupant) {
                    $occupant->map_row = $mover->map_row;
                    $occupant->map_col = $mover->map_col;
                    $occupant->save();
                }
            }

            $mover->map_row = $row;
            $mover->map_col = $col;
            $mover->save();
        });

        return response()->json(['data' => ['id' => $location->getKey()]]);
    }
}
