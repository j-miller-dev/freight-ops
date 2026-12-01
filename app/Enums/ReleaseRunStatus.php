<?php

namespace App\Enums;

enum ReleaseRunStatus: string
{
    case Open = 'open';
    case Done = 'done';
    case Cancelled = 'cancelled';
}
