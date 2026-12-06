<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Models\MustTravel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DeleteMustTravelController extends Controller
{
    public function __invoke(Request $request, MustTravel $mustTravel): JsonResponse
    {
        abort_unless($request->user()->receivesTrailerAlerts(), 403);

        $mustTravel->delete();

        return response()->json(['data' => ['removed' => true]]);
    }
}
