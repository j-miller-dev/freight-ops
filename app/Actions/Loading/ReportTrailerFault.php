<?php

namespace App\Actions\Loading;

use App\Enums\TrailerFaultCategory;
use App\Models\Manifest;
use App\Models\TrailerFault;
use App\Models\User;
use App\Support\Loading\TrailerPhotoPath;
use Illuminate\Http\UploadedFile;

/**
 * Puts a trailer fault straight on the record - a gate, a mezzanine pin, a
 * bare tyre - so the scaler sees it and can act, instead of it staying a
 * verbal "oh, and by the way" at the end of a shift.
 */
class ReportTrailerFault
{
    public function __construct(
        private readonly TrailerPhotoPath $paths,
        private readonly StoreTrailerFaultPhoto $photos,
    ) {}

    public function handle(
        Manifest $manifest,
        User $reportedBy,
        TrailerFaultCategory $category,
        ?string $note,
        ?UploadedFile $photo,
    ): TrailerFault {
        $fault = new TrailerFault;
        $fault->manifest_id = $manifest->getKey();
        $fault->trailer_label = $this->paths->labelFor($manifest);
        $fault->category = $category;
        $fault->note = $note;
        $fault->reported_by = $reportedBy->getKey();
        $fault->save();

        if ($photo !== null) {
            $this->photos->handle($fault, $photo);
        }

        return $fault;
    }
}
