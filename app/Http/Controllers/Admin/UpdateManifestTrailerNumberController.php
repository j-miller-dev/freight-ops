<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * The number painted on tonight's trailer (linehaul number or rego), which the
 * photo sorting looks for. Two trailers in a set can be written "A / B".
 */
class UpdateManifestTrailerNumberController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'number' => ['nullable', 'string', 'max:60'],
        ]);

        $number = strtoupper(trim((string) ($validated['number'] ?? '')));
        $manifest->trailer_registration = $number === '' ? null : $number;
        $manifest->save();

        return response()->json(['data' => ['number' => $manifest->trailer_registration]]);
    }
}
