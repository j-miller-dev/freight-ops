<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ShowTrailerPhotoController extends Controller
{
    public function __invoke(Manifest $manifest, TrailerPhoto $trailerPhoto): StreamedResponse
    {
        Gate::authorize('load', $manifest);

        abort_unless($trailerPhoto->manifest_id === $manifest->getKey(), 404);

        return Storage::disk(config('freight.photo_disk'))->response($trailerPhoto->disk_path);
    }
}
