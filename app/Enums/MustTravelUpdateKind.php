<?php

namespace App\Enums;

/** What someone did while following up a must travel. */
enum MustTravelUpdateKind: string
{
    case Looking = 'looking';
    case StoppedLooking = 'stopped_looking';
    case Note = 'note';
    case Reason = 'reason';
    case Reopened = 'reopened';

    public function label(): string
    {
        return match ($this) {
            self::Looking => 'Started looking',
            self::StoppedLooking => 'Stopped looking',
            self::Note => 'Note',
            self::Reason => 'Did not go',
            self::Reopened => 'Put back on the list',
        };
    }
}
