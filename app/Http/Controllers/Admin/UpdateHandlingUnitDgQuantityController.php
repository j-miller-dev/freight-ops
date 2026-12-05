<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Loading\AlertManifestOverDgThreshold;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Support\Loading\DgWeight;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * A scaler enters how much dangerous goods a pallet carries, read off the DG
 * paperwork. Nothing else in the app knows this, so until someone does, the
 * pallet counts as undeclared rather than as zero.
 */
class UpdateHandlingUnitDgQuantityController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest, HandlingUnit $handlingUnit, DgWeight $dgWeight, AlertManifestOverDgThreshold $thresholdAlert): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'dg_quantity_kg' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $assignment = ManifestItem::query()->where('handling_unit_id', $handlingUnit->getKey())->first();

        if ($assignment === null || $assignment->manifest_id !== $manifest->getKey()) {
            return response()->json(['error' => [
                'code' => 'handling_unit_not_on_manifest',
                'message' => "{$handlingUnit->barcode} is not on manifest {$manifest->manifest_number}.",
            ]], 409);
        }

        if ($handlingUnit->dg_class === null) {
            return response()->json(['error' => [
                'code' => 'handling_unit_not_dg',
                'message' => "{$handlingUnit->barcode} is not dangerous goods, so it has no DG quantity.",
            ]], 422);
        }

        $handlingUnit->dg_quantity_kg = $validated['dg_quantity_kg'] ?? null;
        $handlingUnit->save();

        $thresholdAlert->handle($manifest, $request->user());

        return response()->json([
            'data' => [
                'handling_unit_id' => $handlingUnit->getKey(),
                'dg_quantity_kg' => $handlingUnit->dg_quantity_kg,
                'dg_weight' => $dgWeight->for($manifest),
            ],
        ]);
    }
}
