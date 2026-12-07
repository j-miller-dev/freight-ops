<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\RelocateMismatchedHandlingUnit;
use App\Enums\LocationType;
use App\Exceptions\Loading\NoDockConfigured;
use App\Exceptions\Unload\NoBayForDestination;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loading\RelocateMismatchedHandlingUnitRequest;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class RelocateMismatchedHandlingUnitController extends Controller
{
    public function __invoke(
        RelocateMismatchedHandlingUnitRequest $request,
        Manifest $manifest,
        RelocateMismatchedHandlingUnit $action,
    ): JsonResponse {
        Gate::authorize('load', $manifest);

        $handlingUnit = HandlingUnit::query()
            ->where('barcode', $request->validated('barcode'))
            ->with('consignment')
            ->firstOrFail();

        $destination = $request->validated('choice') === 'dock'
            ? $this->dockFor($manifest)
            : $this->bayFor($handlingUnit);

        $moved = $action->handle(
            handlingUnit: $handlingUnit,
            destination: $destination,
            actor: SignedIn::user($request),
            reason: "Declined for {$manifest->manifest_number}: destination mismatch",
            clientEventId: $request->validated('client_event_id'),
            occurredAt: CarbonImmutable::parse($request->validated('occurred_at')),
        );

        return response()->json([
            'data' => [
                'handling_unit_id' => $moved->getKey(),
                'barcode' => $moved->barcode,
                'location' => $destination->only(['id', 'code', 'name']),
                'status' => $moved->current_status->value,
            ],
        ]);
    }

    private function dockFor(Manifest $manifest): Location
    {
        return Location::query()
            ->where('type', LocationType::Dock)
            ->where('depot_id', $manifest->depot_id)
            ->where('is_active', true)
            ->first() ?? throw new NoDockConfigured($manifest->depot);
    }

    private function bayFor(HandlingUnit $handlingUnit): Location
    {
        return Location::query()
            ->where('type', LocationType::Bay)
            ->where('destination_depot_id', $handlingUnit->consignment->destination_depot_id)
            ->where('is_active', true)
            ->first() ?? throw new NoBayForDestination($handlingUnit->consignment->destinationDepot);
    }
}
