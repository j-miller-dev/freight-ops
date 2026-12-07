<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PhotoDropKey;
use App\Models\PhotoInboxItem;
use App\Models\TrailerPhoto;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * One photo from a depot computer's helper. It waits in the inbox until a
 * scaler puts it on a trailer. A photo already in the inbox, or already filed
 * on a trailer, is not stored again, so the helper can safely resend.
 */
class StorePhotoDropController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'image', 'max:15360'],
            // The file's own date, used when the camera left no time in the photo.
            'taken_at' => ['nullable', 'date'],
        ]);

        /** @var PhotoDropKey $key */
        $key = $request->attributes->get('photoDropKey');
        $file = $request->file('photo');
        $hash = (string) hash_file('sha256', $file->getRealPath());

        $known = PhotoInboxItem::query()->where('sha256', $hash)->exists()
            || TrailerPhoto::query()->where('sha256', $hash)->exists();

        if ($known) {
            return response()->json(['data' => ['duplicate' => true]]);
        }

        $folder = 'photo-inbox/'.now()->format('Y/m/d');
        $filename = Str::uuid()->toString().'.'.($file->guessExtension() ?: 'jpg');
        $diskPath = $file->storeAs($folder, $filename, config('freight.photo_disk'));

        if ($diskPath === false) {
            abort(500, 'Could not save the photo to disk.');
        }

        $item = new PhotoInboxItem;
        $item->photo_drop_key_id = $key->getKey();
        $item->disk_path = $diskPath;
        $item->original_filename = Str::limit($file->getClientOriginalName(), 200, '');
        $item->taken_at = isset($validated['taken_at'])
            ? CarbonImmutable::parse($validated['taken_at'])->setTimezone((string) config('app.timezone'))
            : null;
        $item->sha256 = $hash;
        $item->size_bytes = (int) $file->getSize();
        $item->save();

        return response()->json(['data' => ['duplicate' => false, 'id' => $item->getKey()]], 201);
    }
}
