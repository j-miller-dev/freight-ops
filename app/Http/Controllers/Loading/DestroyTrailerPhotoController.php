<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class DestroyTrailerPhotoController extends Controller
{
    public function __invoke(Manifest $manifest, TrailerPhoto $trailerPhoto): JsonResponse
    {
        Gate::authorize('load', $manifest);

        abort_unless($trailerPhoto->manifest_id === $manifest->getKey(), 404);

        Storage::disk(config('freight.photo_disk'))->delete($trailerPhoto->disk_path);
        $trailerPhoto->delete();

        return response()->json(['data' => ['deleted' => true]]);
    }
}
