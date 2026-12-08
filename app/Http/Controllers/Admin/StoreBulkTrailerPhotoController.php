<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Loading\StoreTrailerPhoto;
use App\Enums\TrailerPhotoSection;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Support\Auth\SignedIn;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * One photo from the bulk import. A photo already on that trailer (same file
 * contents) is not stored twice, so re-dropping a card is harmless.
 */
class StoreBulkTrailerPhotoController extends Controller
{
    public function __invoke(Request $request, StoreTrailerPhoto $action): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'manifest_id' => ['required', 'uuid', Rule::exists('manifests', 'id')],
            'photo' => ['required', 'image', 'max:15360'],
            'section' => ['nullable', Rule::enum(TrailerPhotoSection::class)],
            'taken_at' => ['nullable', 'date'],
        ]);

        $manifest = Manifest::query()->whereKey($validated['manifest_id'])->firstOrFail();
        $file = $request->file('photo');
        $hash = hash_file('sha256', $file->getRealPath());

        $existing = TrailerPhoto::query()
            ->where('manifest_id', $manifest->getKey())
            ->where('sha256', $hash)
            ->first();

        $duplicate = $existing !== null;

        // A record whose file has gone is repaired by adding the same photo again.
        if ($existing !== null) {
            $disk = Storage::disk(config('freight.photo_disk'));

            if (! $disk->exists($existing->disk_path)) {
                abort_if($file->storeAs(dirname($existing->disk_path), basename($existing->disk_path), config('freight.photo_disk')) === false, 500, 'Could not save the trailer photo to disk.');
                $duplicate = false;
            }
        }

        $photo = $existing ?? $action->handle(
            $manifest,
            SignedIn::user($request),
            $file,
            isset($validated['section']) ? TrailerPhotoSection::from($validated['section']) : null,
            // Stored in the app's timezone, so a time sent with any offset reads back as the same moment.
            isset($validated['taken_at']) ? CarbonImmutable::parse($validated['taken_at'])->setTimezone((string) config('app.timezone')) : null,
            'bulk',
        );

        return response()->json(['data' => [
            'id' => $photo->getKey(),
            'duplicate' => $duplicate,
            'photo_count' => TrailerPhoto::query()->where('manifest_id', $manifest->getKey())->count(),
        ]], $duplicate ? 200 : 201);
    }
}
