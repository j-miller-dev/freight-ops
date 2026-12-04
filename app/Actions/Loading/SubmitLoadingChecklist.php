<?php

namespace App\Actions\Loading;

use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Support\Carbon;

/**
 * Records the load restraint/dimension checklist for a manifest. Submitting
 * again (the loader fixed something and re-signs) replaces the record
 * rather than piling up - there is one checklist per manifest, the same as
 * the paper form it replaces.
 */
class SubmitLoadingChecklist
{
    /**
     * @param  list<array{key: string, note: string|null}>  $exceptions
     */
    public function handle(
        Manifest $manifest,
        User $submittedBy,
        array $exceptions,
        bool $driverPresent,
        ?string $strapperName,
        string $loaderSignature,
    ): LoadingChecklist {
        return LoadingChecklist::query()->updateOrCreate(
            ['manifest_id' => $manifest->getKey()],
            [
                'exceptions' => $exceptions,
                'driver_present' => $driverPresent,
                'strapper_name' => $strapperName,
                'loader_signature' => $loaderSignature,
                'loader_name' => $submittedBy->name,
                'submitted_by' => $submittedBy->getKey(),
                'submitted_at' => Carbon::now(),
            ],
        );
    }
}
