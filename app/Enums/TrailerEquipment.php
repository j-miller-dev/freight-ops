<?php

namespace App\Enums;

/**
 * What a loader uses to secure and pack a trailer, counted per manifest. The
 * list follows the paper movement sheet's ancillary equipment table, with the
 * handful used every day first.
 */
enum TrailerEquipment: string
{
    case Angles = 'angles';
    case Ratchets = 'ratchets';
    case Straps = 'straps';
    case Dogs = 'dogs';
    case Chains = 'chains';
    case Plywood = 'plywood';
    case RedPallets = 'red_pallets';
    case BluePallets = 'blue_pallets';
    case Ausbinders = 'ausbinders';
    case Binders = 'binders';
    case Cages = 'cages';
    case CoilRacks = 'coil_racks';
    case CoilRackTimber = 'coil_rack_timber';
    case CrossBars = 'cross_bars';
    case Gates = 'gates';
    case MezzanineFloors = 'mezzanine_floors';
    case MezzHeadboards = 'mezz_headboards';
    case PipeRacks = 'pipe_racks';
    case PogoPoles = 'pogo_poles';
    case Tarps = 'tarps';
    case OtherEquipment = 'other_equipment';

    public function label(): string
    {
        return match ($this) {
            self::RedPallets => 'Red pallets',
            self::BluePallets => 'Blue pallets',
            self::Ausbinders => 'Ausbinders',
            self::Binders => 'Binders (other)',
            self::Cages => 'Cages',
            self::CoilRacks => 'Coil racks',
            self::CoilRackTimber => 'Coil rack timber',
            self::CrossBars => 'Cross bars',
            self::Gates => 'Gates (unsecured)',
            self::MezzanineFloors => 'Mezzanine floors',
            self::MezzHeadboards => 'Mezz. headboards',
            self::PipeRacks => 'Pipe racks',
            self::PogoPoles => 'Pogo / Ancra poles',
            self::Tarps => 'Tarps',
            self::OtherEquipment => 'Other',
            default => ucfirst($this->value),
        };
    }

    /**
     * The code and wording on the paper sheet, or null for the pallets, which have their own rows.
     *
     * @return array{0: string, 1: string}|null
     */
    public function sheetLine(): ?array
    {
        return match ($this) {
            self::Angles => ['ANGL', 'Angle'],
            self::Ausbinders => ['AUSB', 'Ausbinder'],
            self::Dogs => ['DOGS', 'Binder, Dog'],
            self::Binders => ['BNDS', 'Binder, Other'],
            self::Cages => ['CAGE', 'Cage'],
            self::Chains => ['CHNS', 'Chain'],
            self::CoilRacks => ['RACK', 'Coil Rack'],
            self::CoilRackTimber => ['TIMB', 'Coil Rack Timber'],
            self::CrossBars => ['CROS', 'Cross Bar'],
            self::Gates => ['GATE', 'Gate (Unsecured)'],
            self::Ratchets => ['HRAT', 'Hand Ratchet'],
            self::MezzanineFloors => ['MEZF', 'Mezzanine Floor'],
            self::MezzHeadboards => ['MEZH', 'Mezz. Headboard'],
            self::PipeRacks => ['PIRC', 'Pipe Rack'],
            self::Plywood => ['PLY/CORE/MAS', 'Ply, Corflute, Masonite'],
            self::PogoPoles => ['POGO', 'Pogo / Ancra Pole'],
            self::Straps => ['STRP', 'Strap'],
            self::Tarps => ['TARP', 'Tarp'],
            self::OtherEquipment => ['', 'Other'],
            self::RedPallets, self::BluePallets => null,
        };
    }

    /**
     * The sheet's equipment rows in the order printed on the form.
     *
     * @return list<self>
     */
    public static function sheetOrder(): array
    {
        return [
            self::Angles, self::Ausbinders, self::Dogs, self::Binders, self::Cages,
            self::Chains, self::CoilRacks, self::CoilRackTimber, self::CrossBars, self::Gates,
            self::Ratchets, self::MezzanineFloors, self::MezzHeadboards, self::PipeRacks,
            self::Plywood, self::PogoPoles, self::Straps, self::Tarps, self::OtherEquipment,
        ];
    }
}
