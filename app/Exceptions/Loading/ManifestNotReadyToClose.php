<?php

namespace App\Exceptions\Loading;

use App\Models\Manifest;
use RuntimeException;

class ManifestNotReadyToClose extends RuntimeException
{
    public function __construct(
        public readonly Manifest $manifest,
        public readonly int $consignmentsTotal,
        public readonly int $consignmentsComplete,
        public readonly bool $loadingFinished,
        public readonly int $dgTotal = 0,
        public readonly int $dgVerified = 0,
        public readonly int $photosTaken = 0,
        public readonly bool $checklistSubmitted = false,
    ) {
        $outstanding = $consignmentsTotal - $consignmentsComplete;
        $dgOutstanding = $dgTotal - $dgVerified;

        $reasons = array_filter([
            $outstanding > 0 ? "{$outstanding} of {$consignmentsTotal} consignments still outstanding" : null,
            $loadingFinished ? null : 'loading was never marked finished',
            $dgOutstanding > 0 ? "{$dgOutstanding} of {$dgTotal} dangerous goods pallets not yet verified" : null,
            $photosTaken > 0 ? null : 'no trailer photos taken yet',
            $checklistSubmitted ? null : 'no load restraint checklist submitted yet',
        ]);

        parent::__construct(
            "Manifest {$manifest->manifest_number}: ".implode(', ', $reasons).'.',
        );
    }
}
