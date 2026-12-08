<?php

namespace App\Exceptions\Loading;

use App\Models\HandlingUnit;
use RuntimeException;

/** A pallet reported damaged and not yet cleared by a scaler is being loaded. */
class DamagedFreight extends RuntimeException
{
    public function __construct(public readonly HandlingUnit $handlingUnit)
    {
        $attendant = $handlingUnit->damageAttendedBy?->name;

        parent::__construct(
            "{$handlingUnit->barcode} was reported damaged and has not been cleared. "
            .($attendant === null ? 'Check with a scaler before loading it.' : "{$attendant} is looking at it.")
        );
    }
}
