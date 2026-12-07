<?php

namespace App\Actions\Loading;

use App\Enums\TrailerFaultCategory;
use App\Models\Manifest;
use App\Models\TrailerFault;
use App\Models\User;
use App\Support\Loading\TrailerPhotoPath;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Puts a trailer fault straight on the record - a gate, a mezzanine pin, a
 * bare tyre - so the scaler sees it and can act, instead of it staying a
 * verbal "oh, and by the way" at the end of a shift.
 */
class ReportTrailerFault
{
    public function __construct(private readonly TrailerPhotoPath $paths) {}

    public function handle(
        Manifest $manifest,
        User $reportedBy,
        TrailerFaultCategory $category,
        ?string $note,
        ?UploadedFile $photo,
    ): TrailerFault {
        $photoPath = null;

        if ($photo !== null) {
            $filename = Str::uuid().'.'.($photo->extension() ?: 'jpg');
            $stored = $photo->storeAs('trailer-faults', $filename, config('freight.photo_disk'));

            if ($stored === false) {
                throw new RuntimeException('Could not save the fault photo to disk.');
            }

            $photoPath = $stored;
        }

        $fault = new TrailerFault;
        $fault->manifest_id = $manifest->getKey();
        $fault->trailer_label = $this->paths->labelFor($manifest);
        $fault->category = $category;
        $fault->note = $note;
        $fault->photo_path = $photoPath;
        $fault->reported_by = $reportedBy->getKey();
        $fault->save();

        return $fault;
    }
}
