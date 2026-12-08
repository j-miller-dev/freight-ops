<?php

namespace App\Actions\Loading;

use App\Models\TrailerFault;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

/** Saves the photo of a trailer fault, from the tablet or from a phone link. */
class StoreTrailerFaultPhoto
{
    public function handle(TrailerFault $fault, UploadedFile $photo): void
    {
        $filename = Str::uuid().'.'.($photo->extension() ?: 'jpg');
        $stored = $photo->storeAs('trailer-faults', $filename, config('freight.photo_disk'));

        if ($stored === false) {
            throw new RuntimeException('Could not save the fault photo to disk.');
        }

        $fault->photo_path = $stored;
        $fault->save();
    }
}
