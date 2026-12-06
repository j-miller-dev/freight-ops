<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PhotoInboxItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/** What the depot helpers have sent that is waiting to be put on a trailer. */
class ListPhotoInboxController extends Controller
{
    public function __invoke(): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $items = PhotoInboxItem::query()
            ->orderByRaw('taken_at is null')
            ->orderBy('taken_at')
            ->orderBy('created_at')
            ->limit(300)
            ->get()
            ->map(fn (PhotoInboxItem $item) => [
                'id' => $item->getKey(),
                'name' => $item->original_filename ?? 'photo.jpg',
                'taken_at' => $item->taken_at?->toISOString(),
                'url' => route('admin.photos.inbox.file', $item),
            ]);

        return response()->json(['data' => $items]);
    }
}
