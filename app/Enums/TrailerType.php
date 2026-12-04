<?php

namespace App\Enums;

enum TrailerType: string implements HasLabel
{
    case Rigid = 'rigid';
    case Semi = 'semi';
    case BDouble = 'b_double';
    case BTriple = 'b_triple';
    case BTripleRoadTrain = 'b_triple_road_train';
    case ADouble = 'a_double';
    case Container = 'container';
    case Other = 'other';

    /**
     * The trailer types a loader can choose between - the handful that
     * actually turn up day to day. Everything else (a one-off hire, a
     * configuration the fleet doesn't run) goes under "Other" rather than
     * growing this list for a trailer that might show up once.
     *
     * @return list<self>
     */
    public static function selectable(): array
    {
        return [self::Rigid, self::BDouble, self::BTriple, self::BTripleRoadTrain, self::Other];
    }

    public function label(): string
    {
        return match ($this) {
            self::Rigid => 'Single/Rigid',
            self::Semi => 'Semi',
            self::BDouble => 'B-Double',
            self::BTriple => 'B-Triple',
            self::BTripleRoadTrain => 'B-Triple Road Train',
            self::ADouble => 'A-Double',
            self::Container => 'Container',
            self::Other => 'Other',
        };
    }

    /**
     * Pallet rows on each trailer unit, front to back. Every row holds two
     * pallets, one each side.
     *
     * @return list<int>
     */
    public function rows(): array
    {
        return match ($this) {
            self::BDouble => [7, 10],
            // Placeholders until the real layouts are confirmed.
            self::BTriple => [7, 7, 8],
            self::BTripleRoadTrain => [7, 7, 8],
            self::ADouble => [7, 7],
            self::Semi, self::Container => [11],
            self::Rigid => [8],
            // No fixed layout exists for a one-off "Other" trailer - a single
            // generic unit is a safer starting point than guessing a length.
            self::Other => [8],
        };
    }

    /** Whether the layout comes from the floor rather than a placeholder. */
    public function isLayoutConfirmed(): bool
    {
        return $this === self::BDouble;
    }

    public function capacity(): int
    {
        return array_sum($this->rows()) * 2;
    }
}
