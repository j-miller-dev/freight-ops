<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\FlagHandlingUnitAsIbc;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class FlagHandlingUnitIbcController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest, HandlingUnit $handlingUnit, FlagHandlingUnitAsIbc $action): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $newlyFlagged = $action->handle($manifest, $handlingUnit, SignedIn::user($request));

        return response()->json([
            'data' => [
                'handling_unit_id' => $handlingUnit->getKey(),
                'ibc' => true,
                'newly_flagged' => $newlyFlagged,
            ],
        ]);
    }
}
