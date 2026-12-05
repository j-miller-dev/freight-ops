<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Admin\ImportDgQuantities;
use App\Actions\Loading\AlertManifestOverDgThreshold;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Loading\DgWeight;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ImportManifestDgQuantitiesController extends Controller
{
    public function __invoke(
        Request $request,
        Manifest $manifest,
        ImportDgQuantities $import,
        DgWeight $dgWeight,
        AlertManifestOverDgThreshold $thresholdAlert,
    ): JsonResponse {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'rows' => ['required', 'string', 'max:50000'],
        ]);

        $result = $import->handle($manifest, $validated['rows']);

        if ($result['updated'] > 0) {
            $thresholdAlert->handle($manifest, $request->user());
        }

        return response()->json(['data' => [...$result, 'dg_weight' => $dgWeight->for($manifest)]]);
    }
}
