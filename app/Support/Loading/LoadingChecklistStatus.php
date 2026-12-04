<?php

namespace App\Support\Loading;

use App\Models\LoadingChecklist;
use App\Models\Manifest;

/** Whether a manifest's load restraint checklist has been signed off, and how clean it was. */
class LoadingChecklistStatus
{
    /**
     * @return array{submitted: bool, exceptions_count: int}
     */
    public function for(Manifest $manifest): array
    {
        $checklist = LoadingChecklist::query()->where('manifest_id', $manifest->getKey())->first();

        return [
            'submitted' => $checklist !== null,
            'exceptions_count' => $checklist === null ? 0 : count($checklist->exceptions),
        ];
    }
}
