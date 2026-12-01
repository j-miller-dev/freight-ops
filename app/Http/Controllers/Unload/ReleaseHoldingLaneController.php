<?php

namespace App\Http\Controllers\Unload;

use App\Actions\Unload\CreateReleaseRuns;
use App\Enums\HandlingUnitStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Location;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Release a whole holding lane, or only its freight for one destination from
 * every lane.
 */
class ReleaseHoldingLaneController extends Controller
{
    public function __invoke(Request $request, CreateReleaseRuns $action): JsonResponse
    {
        abort_unless(in_array($request->user()->role, UserRole::trailerAlertRoles(), true), 403);

        $validated = $request->validate([
            'location_id' => ['required_without:destination_depot_id', 'uuid'],
            'destination_depot_id' => ['required_without:location_id', 'uuid'],
        ]);

        $lanes = Location::query()->where('type', 'holding_area')
            ->when(isset($validated['location_id']), fn ($query) => $query->whereKey($validated['location_id']))
            ->pluck('id');

        $ids = HandlingUnit::query()
            ->whereIn('current_location_id', $lanes)
            ->where('current_status', HandlingUnitStatus::Held)
            ->when(isset($validated['destination_depot_id']), fn ($query) => $query->whereHas(
                'consignment',
                fn ($consignment) => $consignment->where('destination_depot_id', $validated['destination_depot_id']),
            ))
            ->get(['id'])
            ->map(fn (HandlingUnit $pallet): string => (string) $pallet->id)
            ->all();

        $released = $action->handle(array_values($ids), $request->user(), CarbonImmutable::now());

        return response()->json(['data' => ['released' => $released]]);
    }
}
