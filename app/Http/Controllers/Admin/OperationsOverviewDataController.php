<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Admin\OperationsFilters;
use App\Support\Admin\OperationsOverview;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class OperationsOverviewDataController extends Controller
{
    public function __invoke(Request $request, OperationsOverview $overview): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        return response()->json(['data' => $overview->summary(OperationsFilters::fromRequest($request))]);
    }
}
