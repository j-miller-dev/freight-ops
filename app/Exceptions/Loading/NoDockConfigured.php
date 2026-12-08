<?php

namespace App\Exceptions\Loading;

use App\Models\Depot;
use RuntimeException;

class NoDockConfigured extends RuntimeException
{
    public function __construct(public readonly Depot $depot)
    {
        parent::__construct(
            "No active breezeway is set up for {$depot->code}. Ask a supervisor."
        );
    }
}
