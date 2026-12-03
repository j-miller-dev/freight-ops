<?php

namespace App\Actions\Loading;

use App\Enums\TrailerPhotoSection;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Models\User;
use App\Support\Loading\TrailerPhotoPath;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Saves a trailer photo straight to its final folder - year, month, day,
 * destination, trailer - instead of a loader's camera roll needing to be
 * plugged in and sorted into a shared drive by hand afterwards.
 */
class StoreTrailerPhoto
{
    public function __construct(private readonly TrailerPhotoPath $paths) {}

    public function handle(
        Manifest $manifest,
        User $uploadedBy,
        UploadedFile $file,
        ?TrailerPhotoSection $section,
    ): TrailerPhoto {
        $folder = $this->paths->folderFor($manifest);
        $filename = Str::uuid().'.'.($file->extension() ?: 'jpg');
        $diskPath = $file->storeAs($folder, $filename, 'local');

        if ($diskPath === false) {
            throw new RuntimeException('Could not save the trailer photo to disk.');
        }

        $photo = new TrailerPhoto;
        $photo->manifest_id = $manifest->getKey();
        $photo->uploaded_by = $uploadedBy->getKey();
        $photo->section = $section;
        $photo->disk_path = $diskPath;
        $photo->original_filename = $file->getClientOriginalName();
        $photo->save();

        return $photo;
    }
}
