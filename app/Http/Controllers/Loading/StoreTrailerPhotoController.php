<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\StoreTrailerPhoto;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loading\StoreTrailerPhotoRequest;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;

class StoreTrailerPhotoController extends Controller
{
    public function __invoke(StoreTrailerPhotoRequest $request, Manifest $manifest, StoreTrailerPhoto $action): JsonResponse
    {
        $photo = $action->handle(
            $manifest,
            SignedIn::user($request),
            $request->file('photo'),
            $request->section(),
        );

        return response()->json(['data' => [
            'id' => $photo->getKey(),
            'section' => $photo->section?->value,
            'section_label' => $photo->section?->label(),
            'uploaded_by' => SignedIn::user($request)->name,
            'created_at' => $photo->created_at?->toISOString(),
        ]], 201);
    }
}
