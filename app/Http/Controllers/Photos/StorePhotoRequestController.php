<?php

namespace App\Http\Controllers\Photos;

use App\Actions\Photos\CreatePhotoRequest;
use App\Enums\TrailerPhotoSection;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\PhotoRequest;
use App\Models\TrailerFault;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Makes the QR code behind "take this photo on your phone". */
class StorePhotoRequestController extends Controller
{
    public function __invoke(Request $request, CreatePhotoRequest $create): JsonResponse
    {
        $validated = $request->validate([
            'kind' => ['required', Rule::in([PhotoRequest::KIND_TRAILER, PhotoRequest::KIND_HANDLING_UNIT, PhotoRequest::KIND_TRAILER_FAULT])],
            'manifest_id' => ['required_if:kind,'.PhotoRequest::KIND_TRAILER, 'nullable', 'uuid', Rule::exists('manifests', 'id')],
            'section' => ['nullable', Rule::enum(TrailerPhotoSection::class)],
            'barcode' => ['required_if:kind,'.PhotoRequest::KIND_HANDLING_UNIT, 'nullable', 'string', 'max:100'],
            'fault_id' => ['required_if:kind,'.PhotoRequest::KIND_TRAILER_FAULT, 'nullable', 'uuid', Rule::exists('trailer_faults', 'id')],
        ]);

        if ($validated['kind'] === PhotoRequest::KIND_TRAILER_FAULT) {
            $fault = TrailerFault::query()->whereKey($validated['fault_id'])->firstOrFail();

            // Only whoever reported it, or the scalers, can add its photo.
            abort_unless(
                (int) $fault->getAttribute('reported_by') === (int) SignedIn::user($request)->getKey() || Gate::allows('viewOperationsBoard'),
                403,
            );

            $made = $create->forTrailerFault($fault, SignedIn::user($request));
        } elseif ($validated['kind'] === PhotoRequest::KIND_TRAILER) {
            $manifest = Manifest::query()->whereKey($validated['manifest_id'])->firstOrFail();
            Gate::authorize('load', $manifest);

            $section = isset($validated['section']) ? TrailerPhotoSection::from($validated['section']) : null;
            $made = $create->forManifest($manifest, $section, SignedIn::user($request));
        } else {
            $unit = HandlingUnit::query()->where('barcode', $validated['barcode'])->first();

            if ($unit === null) {
                return response()->json(['error' => [
                    'code' => 'handling_unit_not_found',
                    'message' => 'Pallet not found. Check the barcode.',
                ]], 404);
            }

            $made = $create->forHandlingUnit($unit, SignedIn::user($request));
        }

        return response()->json(['data' => [
            'id' => $made['request']->getKey(),
            'url' => url('/p/'.$made['token']),
            'expires_at' => $made['request']->expires_at->toISOString(),
            'max_photos' => $made['request']->max_photos,
        ]], 201);
    }
}
