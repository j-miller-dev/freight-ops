<?php

namespace App\Enums;

/** How a customer's freight is treated: ahead of the queue, as normal, or as stock that can wait. */
enum CustomerFlagLevel: string implements HasLabel
{
    case Priority = 'priority';
    case Standard = 'standard';
    case CanWait = 'can_wait';

    public function label(): string
    {
        return match ($this) {
            self::Priority => 'Priority',
            self::Standard => 'Standard',
            self::CanWait => 'Can wait (stock)',
        };
    }
}
