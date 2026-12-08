<?php

namespace App\Enums;

/** Why a must travel did not go the normal way. */
enum MustTravelReason: string
{
    case CouldNotFind = 'could_not_find';
    case NoRoom = 'no_room';
    case ArrivedTooLate = 'arrived_too_late';
    case Damaged = 'damaged';
    case InDamageBay = 'in_damage_bay';
    case HeldBySupervisor = 'held_by_supervisor';
    case SentWithoutScan = 'sent_without_scan';

    public function label(): string
    {
        return match ($this) {
            self::CouldNotFind => 'Could not find it',
            self::NoRoom => 'No room',
            self::ArrivedTooLate => 'Arrived too late',
            self::Damaged => 'Damaged',
            self::InDamageBay => 'In discrepancy / damage bay for assessment',
            self::HeldBySupervisor => 'Supervisor said to sit it',
            self::SentWithoutScan => 'Sent with no scan',
        };
    }

    /** Nothing left for a supervisor to chase: it has gone, or they chose to hold it. */
    public function stopsEscalation(): bool
    {
        return $this === self::SentWithoutScan || $this === self::HeldBySupervisor;
    }
}
