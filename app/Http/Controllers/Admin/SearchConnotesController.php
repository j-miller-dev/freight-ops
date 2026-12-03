<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Admin\ConnoteReconciliationBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SearchConnotesController extends Controller
{
    public function __invoke(Request $request, ConnoteReconciliationBoard $board): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'connotes' => ['required', 'string', 'max:10000'],
        ]);

        $connoteNumbers = array_values(array_filter(
            preg_split('/[\s,]+/', trim($validated['connotes'])) ?: [],
        ));

        return response()->json(['data' => $board->forConnotes($connoteNumbers)]);
    }
}
