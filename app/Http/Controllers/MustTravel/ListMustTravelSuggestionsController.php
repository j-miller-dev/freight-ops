<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Support\MustTravel\MustTravelSuggestions;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ListMustTravelSuggestionsController extends Controller
{
    public function __invoke(Request $request, MustTravelSuggestions $suggestions): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        return response()->json(['data' => $suggestions->at(CarbonImmutable::now())]);
    }
}
