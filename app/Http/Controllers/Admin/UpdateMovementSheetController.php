<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\ManifestMovementSheet;
use App\Support\Auth\SignedIn;
use App\Support\Loading\MovementSheet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * A scaler, supervisor or admin changes anything on a manifest's movement
 * sheet. A value of null puts the app's own figure back.
 */
class UpdateMovementSheetController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'data' => ['required', 'array'],
            'data.*' => ['nullable', 'string', 'max:200'],
        ]);

        $allowed = array_flip(MovementSheet::keys());
        $unknown = array_diff(array_keys($validated['data']), array_keys($allowed));

        if ($unknown !== []) {
            throw ValidationException::withMessages(['data' => 'Not a field on the sheet: '.implode(', ', $unknown)]);
        }

        $sheet = ManifestMovementSheet::query()->where('manifest_id', $manifest->getKey())->first() ?? new ManifestMovementSheet;
        $data = $sheet->data ?? [];

        foreach ($validated['data'] as $key => $value) {
            // The second trailer's rego belongs to the manifest, so the photo organiser can match it too.
            if ($key === 'rego_b') {
                if ($value !== null) {
                    $manifest->trailer_registration_b = trim($value) === '' ? null : trim($value);
                    $manifest->save();
                }

                continue;
            }

            if ($value === null) {
                unset($data[$key]);
            } else {
                $data[$key] = $value;
            }
        }

        $sheet->manifest_id = $manifest->getKey();
        $sheet->data = $data;
        $sheet->updated_by = SignedIn::user($request)->getKey();
        $sheet->save();

        return response()->json(['data' => ['saved' => (object) $data]]);
    }
}
