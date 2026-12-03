<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ListTrailerPhotosController extends Controller
{
    public function __invoke(Manifest $manifest): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $photos = TrailerPhoto::query()
            ->where('manifest_id', $manifest->getKey())
            ->with('uploadedBy:id,name')
            ->orderBy('created_at')
            ->get();

        $data = [];

        foreach ($photos as $photo) {
            $data[] = [
                'id' => $photo->getKey(),
                'section' => $photo->section?->value,
                'section_label' => $photo->section?->label(),
                'uploaded_by' => $photo->uploadedBy?->name,
                'created_at' => $photo->created_at?->toISOString(),
                'url' => route('loading.manifest.photos.show', [$manifest, $photo]),
            ];
        }

        return response()->json(['data' => $data]);
    }
}
