<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\UnflagHandlingUnitIbc;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class UnflagHandlingUnitIbcController extends Controller
{
    public function __invoke(Manifest $manifest, HandlingUnit $handlingUnit, UnflagHandlingUnitIbc $action): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $cleared = $action->handle($manifest, $handlingUnit);

        return response()->json([
            'data' => [
                'handling_unit_id' => $handlingUnit->getKey(),
                'ibc' => false,
                'cleared' => $cleared,
            ],
        ]);
    }
}
