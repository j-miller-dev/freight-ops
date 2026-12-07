<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\AlertFoodNearDangerousGoods;
use App\Actions\Loading\AlertManifestOverDgThreshold;
use App\Actions\Loading\LoadHandlingUnit;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loading\LoadHandlingUnitRequest;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\MustTravel;
use App\Support\Auth\SignedIn;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class LoadHandlingUnitController extends Controller
{
    public function __invoke(
        LoadHandlingUnitRequest $request,
        Manifest $manifest,
        LoadHandlingUnit $action,
        AlertFoodNearDangerousGoods $foodDgAlert,
        AlertManifestOverDgThreshold $dgThresholdAlert,
    ): JsonResponse {
        Gate::authorize('load', $manifest);

        $handlingUnit = HandlingUnit::query()
            ->where('barcode', $request->validated('barcode'))
            ->with('consignment')
            ->firstOrFail();

        $manifestItem = $action->handle(
            manifest: $manifest,
            handlingUnit: $handlingUnit,
            loader: SignedIn::user($request),
            clientEventId: $request->validated('client_event_id'),
            occurredAt: CarbonImmutable::parse($request->validated('occurred_at')),
            acknowledgedWarnings: $request->acknowledgedWarnings(),
        );

        // Cheap to skip on the vast majority of scans that are neither side
        // of the clash; the action itself re-checks the manifest's current
        // state and dedupes, so a retried scan never double-alerts.
        if ($handlingUnit->is_food || in_array($handlingUnit->dg_class, AlertFoodNearDangerousGoods::CLASHING_DG_CLASSES, true)) {
            $foodDgAlert->handle($manifest, SignedIn::user($request));
        }

        // A DG pallet that already has its quantity declared can tip the trailer over.
        if ($handlingUnit->dg_class !== null) {
            $dgThresholdAlert->handle($manifest, SignedIn::user($request));
        }

        $destinationIds = $manifest->destinations()->pluck('depots.id');
        $loadedCount = $manifest->manifestItems()->count();
        $totalCount = HandlingUnit::query()
            ->whereHas(
                'consignment',
                fn ($query) => $query->whereIn('destination_depot_id', $destinationIds),
            )
            ->count();

        return response()->json([
            'data' => [
                'manifest_item_id' => $manifestItem->getKey(),
                'manifest_id' => $manifestItem->manifest_id,
                'handling_unit_id' => $manifestItem->handling_unit_id,
                'barcode' => $handlingUnit->barcode,
                'piece_number' => $handlingUnit->piece_number,
                'connote_number' => $handlingUnit->consignment->connote_number,
                'sender_name' => $handlingUnit->consignment->sender_name,
                'receiver_name' => $handlingUnit->consignment->receiver_name,
                'dg_class' => $handlingUnit->dg_class,
                'un_number' => $handlingUnit->un_number,
                'proper_shipping_name' => $handlingUnit->proper_shipping_name,
                'is_food' => $handlingUnit->is_food,
                'must_travel' => MustTravel::query()->where('connote_number', $handlingUnit->consignment->connote_number)->exists(),
                'held_back' => $handlingUnit->consignment->isHeldBack(),
                'held_back_reason' => $handlingUnit->consignment->held_back_reason,
                'loaded_at' => $manifestItem->loaded_at?->toISOString(),
                'loader' => [
                    'id' => SignedIn::user($request)->getKey(),
                    'name' => SignedIn::user($request)->name,
                ],
                'progress' => [
                    'loaded_count' => $loadedCount,
                    'total_count' => $totalCount,
                ],
                'consignment_progress' => [
                    'loaded_count' => $handlingUnit->consignment->loadedCount(),
                    'total_count' => $handlingUnit->consignment->item_count,
                ],
            ],
        ], 201);
    }
}
