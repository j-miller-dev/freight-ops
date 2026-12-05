<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class UpdateManifestDriverController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'driver_name' => ['nullable', 'string', 'max:120'],
            'driver_phone' => ['nullable', 'string', 'max:30'],
            'driver_dg_licence' => ['required', 'boolean'],
        ]);

        $manifest->forceFill([
            'driver_name' => $validated['driver_name'] ?? null,
            'driver_phone' => $validated['driver_phone'] ?? null,
            'driver_dg_licence' => $validated['driver_dg_licence'],
        ])->save();

        return response()->json([
            'data' => [
                'name' => $manifest->driver_name,
                'phone' => $manifest->driver_phone,
                'dg_licence' => $manifest->driver_dg_licence,
            ],
        ]);
    }
}
