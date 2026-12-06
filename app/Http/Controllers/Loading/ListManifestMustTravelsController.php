<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\MustTravel\MustTravelBoard;
use Illuminate\Http\JsonResponse;

/** The must travels bound for where this trailer is going. Open to loaders. */
class ListManifestMustTravelsController extends Controller
{
    public function __invoke(Manifest $manifest, MustTravelBoard $board): JsonResponse
    {
        $destinationIds = $manifest->destinations()->pluck('depots.id')->all();

        return response()->json(['data' => $board->rows(array_values(array_map('strval', $destinationIds)))]);
    }
}
