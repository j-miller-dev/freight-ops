<?php

namespace App\Exceptions\Unload;

use RuntimeException;

class ReleaseRunFull extends RuntimeException
{
    /**
     * @param  list<string>  $runnerNames
     */
    public function __construct(public readonly array $runnerNames)
    {
        parent::__construct(
            'All places on released freight are taken by '.implode(', ', $runnerNames).'.'
        );
    }
}
