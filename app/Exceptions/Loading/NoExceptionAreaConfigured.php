<?php

namespace App\Exceptions\Loading;

use App\Models\Depot;
use RuntimeException;

class NoExceptionAreaConfigured extends RuntimeException
{
    public function __construct(public readonly Depot $depot)
    {
        parent::__construct(
            "No exception area is set up for {$depot->code}. Ask a supervisor."
        );
    }
}
