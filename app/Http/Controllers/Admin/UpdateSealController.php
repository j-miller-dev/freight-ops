<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ManifestSeal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Fix one seal number, for a seal that was damaged and swapped for the next. */
class UpdateSealController extends Controller
{
    public function __invoke(Request $request, ManifestSeal $seal): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate(['number' => ['required', 'string', 'max:30']]);

        $seal->number = trim($validated['number']);
        $seal->save();

        return response()->json(['data' => ['id' => $seal->getKey(), 'number' => $seal->number]]);
    }
}
