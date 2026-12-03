<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Support\Loading\LabelSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchLabelConnoteController extends Controller
{
    public function __invoke(Request $request, LabelSearch $search): JsonResponse
    {
        $validated = $request->validate([
            'connote' => ['required', 'string', 'max:255'],
        ]);

        $result = $search->forConnote($validated['connote']);

        return response()->json(['data' => $result]);
    }
}
