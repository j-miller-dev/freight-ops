<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Support\MustTravel\MustTravelBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The whole depot's list, for the people who manage it. */
class ListMustTravelsController extends Controller
{
    public function __invoke(Request $request, MustTravelBoard $board): JsonResponse
    {
        abort_unless($request->user()->receivesTrailerAlerts(), 403);

        return response()->json(['data' => $board->rows()]);
    }
}
