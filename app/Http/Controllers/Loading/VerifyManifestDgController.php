<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\VerifyHandlingUnitDg;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;

class VerifyManifestDgController extends Controller
{
    public function __invoke(
        Request $request,
        Manifest $manifest,
        HandlingUnit $handlingUnit,
        VerifyHandlingUnitDg $action,
    ): JsonResponse {
        Gate::authorize('close', $manifest);

        ManifestItem::query()
            ->where('manifest_id', $manifest->getKey())
            ->where('handling_unit_id', $handlingUnit->getKey())
            ->firstOrFail();

        $action->handle($handlingUnit, SignedIn::user($request), Carbon::now());

        return response()->json(['data' => ['verified' => true]]);
    }
}
