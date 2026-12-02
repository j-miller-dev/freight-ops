<?php

namespace App\Enums;

enum ReleaseRunReason: string
{
    case Due = 'due';
    case Trailer = 'trailer';
    case Manual = 'manual';

    /** Lower goes first on the runners' list. */
    public function urgency(): int
    {
        return match ($this) {
            self::Due => 0,
            self::Trailer => 1,
            self::Manual => 2,
        };
    }
}
