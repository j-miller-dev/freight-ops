<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Support\MustTravel\MustTravelBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** The whole depot's list, for the people who manage it. */
class ListMustTravelsController extends Controller
{
    public function __invoke(Request $request, MustTravelBoard $board): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        return response()->json(['data' => $board->rows()]);
    }
}
