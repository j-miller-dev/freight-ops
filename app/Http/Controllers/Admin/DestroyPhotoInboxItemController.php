<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PhotoInboxItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

/** The photo is on its trailer now, or was not wanted: clear it from the inbox. */
class DestroyPhotoInboxItemController extends Controller
{
    public function __invoke(PhotoInboxItem $item): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        Storage::disk(config('freight.photo_disk'))->delete($item->disk_path);
        $item->delete();

        return response()->json(['data' => ['deleted' => true]]);
    }
}
