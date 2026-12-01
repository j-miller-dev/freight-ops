<?php

namespace App\Exceptions\Unload;

use RuntimeException;

class ReleaseRunClosed extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('That freight has already been run.');
    }
}
