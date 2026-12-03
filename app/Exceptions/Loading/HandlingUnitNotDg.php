<?php

namespace App\Exceptions\Loading;

use App\Models\HandlingUnit;
use RuntimeException;

class HandlingUnitNotDg extends RuntimeException
{
    public function __construct(public readonly HandlingUnit $handlingUnit)
    {
        parent::__construct(
            "{$handlingUnit->barcode} is not dangerous goods; there is nothing to verify."
        );
    }
}
