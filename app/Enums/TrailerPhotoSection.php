<?php

namespace App\Enums;

enum TrailerPhotoSection: string implements HasLabel
{
    case Rego = 'rego';
    case Front = 'front';
    case DriverSide = 'driver_side';
    case PassengerSide = 'passenger_side';
    case RearDoors = 'rear_doors';
    case LoadSecured = 'load_secured';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Rego => 'Rego plate',
            self::Front => 'Front',
            self::DriverSide => 'Driver side',
            self::PassengerSide => 'Passenger side',
            self::RearDoors => 'Rear doors',
            self::LoadSecured => 'Load secured',
            self::Other => 'Other',
        };
    }
}
