<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** A trailer photo for the paperwork pack, viewable by the people who send and file it. */
class ShowAdminTrailerPhotoController extends Controller
{
    public function __invoke(Manifest $manifest, TrailerPhoto $trailerPhoto): StreamedResponse
    {
        Gate::authorize('viewOperationsBoard');

        abort_unless($trailerPhoto->manifest_id === $manifest->getKey(), 404);

        $disk = Storage::disk(config('freight.photo_disk'));

        abort_unless($disk->exists($trailerPhoto->disk_path), 404);

        return $disk->response($trailerPhoto->disk_path);
    }
}
