<?php

namespace App\Enums;

enum TrailerFaultCategory: string implements HasLabel
{
    case Gate = 'gate';
    case ReflectorLights = 'reflector_lights';
    case Curtain = 'curtain';
    case Mezzanine = 'mezzanine';
    case MezzaninePins = 'mezzanine_pins';
    case Toolbox = 'toolbox';
    case Tyres = 'tyres';
    case Structural = 'structural';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Gate => 'Gate damaged',
            self::ReflectorLights => 'Reflector lights missing',
            self::Curtain => 'Curtain ripped or hard to move',
            self::Mezzanine => 'Mezzanine damaged',
            self::MezzaninePins => 'Mezzanine pins missing or inoperable',
            self::Toolbox => 'Toolbox damaged',
            self::Tyres => 'Tyres bare or unsafe',
            self::Structural => 'Structural damage (beams, roof, mezzanine support)',
            self::Other => 'Other',
        };
    }
}
