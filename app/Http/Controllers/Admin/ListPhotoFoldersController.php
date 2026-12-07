<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Support\Loading\PhotoFileName;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * What to put in each trailer's folder: the browser fetches the photos and
 * packs them into one download.
 */
class ListPhotoFoldersController extends Controller
{
    public function __invoke(Request $request, PhotoFileName $names): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'manifests' => ['required', 'array', 'max:60'],
            'manifests.*' => ['uuid'],
        ]);

        $manifests = Manifest::query()
            ->whereKey($validated['manifests'])
            ->with(['trailer', 'destinations'])
            ->orderBy('manifest_number')
            ->get();

        $photos = TrailerPhoto::query()
            ->whereIn('manifest_id', $manifests->modelKeys())
            ->orderBy('taken_at')
            ->orderBy('created_at')
            ->get()
            ->groupBy('manifest_id');

        $folders = [];

        foreach ($manifests as $manifest) {
            $destination = $manifest->destinations->sortByDesc('pivot.is_primary')->first()->code ?? 'unknown';
            $files = [];

            foreach ($photos->get($manifest->getKey(), collect())->values() as $index => $photo) {
                $files[] = [
                    'name' => $names->file($manifest, $destination, $photo, $index + 1),
                    'url' => route('admin.manifests.photos.show', [$manifest, $photo], false),
                ];
            }

            $folders[] = ['folder' => $names->folder($manifest, $destination), 'files' => $files];
        }

        return response()->json(['data' => $folders]);
    }
}
