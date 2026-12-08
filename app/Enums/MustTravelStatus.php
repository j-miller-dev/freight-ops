<?php

namespace App\Enums;

enum MustTravelStatus: string implements HasLabel
{
    /** A pasted number the system has no consignment for, usually a typo. */
    case NotFound = 'not_found';
    /** The order exists, but nobody knows where at least one piece is. */
    case Missing = 'missing';
    case Ready = 'ready';
    case Elsewhere = 'elsewhere';
    case Loaded = 'loaded';
    case SentWithoutScan = 'sent_without_scan';

    public function label(): string
    {
        return match ($this) {
            self::NotFound => 'Not in system',
            self::Missing => 'Missing',
            self::Ready => 'In bay, ready to load',
            self::Elsewhere => 'In depot, not in bay',
            self::Loaded => 'Loaded',
            self::SentWithoutScan => 'Sent, no scan',
        };
    }
}
