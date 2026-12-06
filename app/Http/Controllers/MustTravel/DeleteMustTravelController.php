<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Models\MustTravel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class DeleteMustTravelController extends Controller
{
    public function __invoke(Request $request, MustTravel $mustTravel): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $mustTravel->delete();

        return response()->json(['data' => ['removed' => true]]);
    }
}
