<?php

namespace App\Http\Controllers\Admin;

use App\Enums\LocationType;
use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Adds a new area to the yard (say a new bay) so it can then be placed on the map. */
class StoreYardLocationController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:20', 'regex:/^[A-Za-z0-9-]+$/'],
            'name' => ['required', 'string', 'max:80'],
            'type' => ['required', Rule::in([
                LocationType::Bay->value,
                LocationType::Dock->value,
                LocationType::HoldingArea->value,
                LocationType::DgArea->value,
                LocationType::ExceptionArea->value,
            ])],
        ]);

        $home = Depot::query()->where('code', config('freight.home_depot_code'))->firstOrFail();
        $code = strtoupper($validated['code']);

        if (Location::query()->where('depot_id', $home->getKey())->where('code', $code)->exists()) {
            return response()->json(['error' => [
                'code' => 'code_taken',
                'message' => "{$code} already exists in this yard.",
            ]], 422);
        }

        $location = new Location;
        $location->depot_id = $home->getKey();
        $location->code = $code;
        $location->name = $validated['name'];
        $location->type = LocationType::from($validated['type']);
        $location->is_active = true;
        $location->save();

        return response()->json(['data' => ['id' => $location->getKey()]], 201);
    }
}
