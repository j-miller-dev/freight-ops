<?php

namespace App\Enums;

enum EventType: string implements HasLabel
{
    case Received = 'received';
    case Moved = 'moved';
    case Staged = 'staged';
    case Loaded = 'loaded';
    case Unloaded = 'unloaded';
    case Dispatched = 'dispatched';
    case ExceptionReported = 'exception_reported';
    case DgVerified = 'dg_verified';
    case LabelReprinted = 'label_reprinted';
    case EquipmentAssigned = 'equipment_assigned';
    case ManifestClosed = 'manifest_closed';
    case ReleasedFromHold = 'released_from_hold';
    case DamageCleared = 'damage_cleared';

    public function label(): string
    {
        return match ($this) {
            self::Received => 'Received',
            self::Moved => 'Moved',
            self::Staged => 'Staged',
            self::Loaded => 'Loaded',
            self::Unloaded => 'Unloaded',
            self::Dispatched => 'Dispatched',
            self::ExceptionReported => 'Exception Reported',
            self::DgVerified => 'DG Verified',
            self::LabelReprinted => 'Label Reprinted',
            self::EquipmentAssigned => 'Equipment Assigned',
            self::ManifestClosed => 'Manifest Closed',
            self::ReleasedFromHold => 'Released From Hold',
            self::DamageCleared => 'Damage Cleared',
        };
    }
}
