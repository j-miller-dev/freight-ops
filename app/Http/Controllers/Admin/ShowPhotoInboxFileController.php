<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PhotoInboxItem;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** The photo itself, for the organiser to read and show. */
class ShowPhotoInboxFileController extends Controller
{
    public function __invoke(PhotoInboxItem $item): StreamedResponse
    {
        Gate::authorize('viewOperationsBoard');

        return Storage::disk(config('freight.photo_disk'))->response($item->disk_path);
    }
}
