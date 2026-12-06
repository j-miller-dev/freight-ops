<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Support\MustTravel\MustTravelSuggestions;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ListMustTravelSuggestionsController extends Controller
{
    public function __invoke(Request $request, MustTravelSuggestions $suggestions): JsonResponse
    {
        abort_unless($request->user()->receivesTrailerAlerts(), 403);

        return response()->json(['data' => $suggestions->at(CarbonImmutable::now())]);
    }
}
