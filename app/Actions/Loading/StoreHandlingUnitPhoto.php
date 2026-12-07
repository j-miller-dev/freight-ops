<?php

namespace App\Actions\Loading;

use App\Models\HandlingUnit;
use App\Models\HandlingUnitPhoto;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

/** Saves a photo of a damaged or unreadable pallet against that pallet, whether or not it is on a manifest. */
class StoreHandlingUnitPhoto
{
    public function handle(
        HandlingUnit $handlingUnit,
        User $uploadedBy,
        UploadedFile $file,
        ?CarbonInterface $takenAt = null,
        string $source = 'loader',
    ): HandlingUnitPhoto {
        $folder = 'handling-unit-photos/'.(trim((string) preg_replace('/[^A-Za-z0-9]+/', '-', $handlingUnit->barcode), '-') ?: 'unknown');
        $filename = Str::uuid().'.'.($file->extension() ?: 'jpg');
        $diskPath = $file->storeAs($folder, $filename, config('freight.photo_disk'));

        if ($diskPath === false) {
            throw new RuntimeException('Could not save the pallet photo to disk.');
        }

        $photo = new HandlingUnitPhoto;
        $photo->handling_unit_id = $handlingUnit->getKey();
        $photo->uploaded_by = $uploadedBy->getKey();
        $photo->disk_path = $diskPath;
        $photo->original_filename = $file->getClientOriginalName();
        $photo->taken_at = $takenAt;
        $photo->source = $source;
        $path = $file->getRealPath();
        $photo->sha256 = $path === false ? null : (hash_file('sha256', $path) ?: null);
        $photo->save();

        return $photo;
    }
}
