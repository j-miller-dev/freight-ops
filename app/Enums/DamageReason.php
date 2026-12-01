<?php

namespace App\Enums;

enum DamageReason: string implements HasLabel
{
    case FoundInBay = 'found_in_bay';
    case CausedByLoader = 'caused_by_loader';
    case Unknown = 'unknown';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::FoundInBay => 'Found damaged in bay',
            self::CausedByLoader => 'I damaged it',
            self::Unknown => 'Unknown cause',
            self::Other => 'Other',
        };
    }
}
