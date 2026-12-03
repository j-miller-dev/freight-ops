<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\StoreTrailerPhoto;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loading\StoreTrailerPhotoRequest;
use App\Models\Manifest;
use Illuminate\Http\JsonResponse;

class StoreTrailerPhotoController extends Controller
{
    public function __invoke(StoreTrailerPhotoRequest $request, Manifest $manifest, StoreTrailerPhoto $action): JsonResponse
    {
        $photo = $action->handle(
            $manifest,
            $request->user(),
            $request->file('photo'),
            $request->section(),
        );

        return response()->json(['data' => [
            'id' => $photo->getKey(),
            'section' => $photo->section?->value,
            'section_label' => $photo->section?->label(),
            'uploaded_by' => $request->user()->name,
            'created_at' => $photo->created_at?->toISOString(),
        ]], 201);
    }
}
