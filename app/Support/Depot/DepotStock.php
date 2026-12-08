<?php

namespace App\Support\Depot;

use App\Enums\CustomerFlagLevel;
use App\Enums\EventType;
use App\Models\HandlingUnit;
use App\Models\MustTravel;
use App\Support\Priority\CustomerFlags;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Everything sitting in the home depot and not yet on a trailer, grouped by
 * who sent it and where it is going, so a loader can plan before the trailer
 * is in front of them.
 */
class DepotStock
{
    public function __construct(private readonly CustomerFlags $customerFlags) {}

    /**
     * @return array{
     *     totals: array{pallets: int, must_travel: int, oversize: int, dg: int, new_last_hour: int},
     *     groups: list<array<string, mixed>>,
     * }
     */
    public function summary(): array
    {
        $units = HandlingUnit::query()
            ->doesntHave('manifestItem')
            ->whereHas('currentLocation', fn (Builder $location) => $location
                ->whereHas('depot', fn (Builder $depot) => $depot->where('code', config('freight.home_depot_code'))))
            ->with(['consignment.destinationDepot', 'currentLocation'])
            ->get();

        $mustTravel = MustTravel::query()->pluck('connote_number')->flip();
        $flags = $this->customerFlags->forSenders($units->map(fn (HandlingUnit $unit) => $unit->consignment->sender_name)->all());
        $recent = $this->arrivedSince($units, 60);

        $groups = $units
            ->groupBy(fn (HandlingUnit $unit): string => $unit->consignment->sender_name.'|'.$unit->consignment->destination_depot_id)
            ->map(function (Collection $group) use ($mustTravel, $flags, $recent): array {
                /** @var Collection<int, HandlingUnit> $group */
                $first = $group->firstOrFail()->consignment;
                $sender = $first->sender_name;
                $oversize = $group->filter(fn (HandlingUnit $unit): bool => $this->isOversize($unit));
                $longest = $oversize->max('length_cm');

                return [
                    'sender_name' => $sender ?? 'Unknown sender',
                    'destination_code' => $first->destinationDepot->code,
                    'pallets' => $group->count(),
                    'weight_kg' => (int) $group->sum('weight_kg'),
                    'new_last_hour' => $group->filter(fn (HandlingUnit $unit): bool => $recent->has($unit->getKey()))->count(),
                    'must_travel' => $group->filter(fn (HandlingUnit $unit): bool => $mustTravel->has($unit->consignment->connote_number))->count(),
                    'oversize' => $oversize->count(),
                    'longest_cm' => $longest === null ? null : (int) $longest,
                    'damaged' => $group->whereNotNull('damage_reported_at')->count(),
                    'dg_pallets' => $group->whereNotNull('dg_class')->count(),
                    'dg_classes' => $group->pluck('dg_class')->filter()->unique()->sort()->values()->all(),
                    'has_food' => $group->contains('is_food', true),
                    'priority' => $this->customerFlags->levelOf($flags[mb_strtolower(trim((string) $sender))] ?? null) === CustomerFlagLevel::Priority,
                    'locations' => $group
                        ->countBy(fn (HandlingUnit $unit): string => (string) $unit->currentLocation?->code)
                        ->map(fn (int $count, string $code): array => ['code' => $code, 'pallets' => $count])
                        ->values()
                        ->all(),
                ];
            })
            // What needs thought comes first, then the biggest lots.
            ->sortBy([
                ['must_travel', 'desc'],
                ['priority', 'desc'],
                ['oversize', 'desc'],
                ['pallets', 'desc'],
                ['sender_name', 'asc'],
            ])
            ->values();

        return [
            'totals' => [
                'pallets' => $units->count(),
                'must_travel' => (int) $groups->sum('must_travel'),
                'oversize' => (int) $groups->sum('oversize'),
                'dg' => (int) $groups->sum('dg_pallets'),
                'new_last_hour' => $recent->count(),
            ],
            'groups' => array_values($groups->all()),
        ];
    }

    private function isOversize(HandlingUnit $unit): bool
    {
        return (int) $unit->getAttribute('length_cm') > (int) config('freight.oversize_cm.length')
            || (int) $unit->getAttribute('width_cm') > (int) config('freight.oversize_cm.width');
    }

    /**
     * The pieces first scanned into the depot in the last so many minutes.
     *
     * @param  Collection<int, HandlingUnit>  $units
     * @return Collection<array-key, mixed> keyed by handling unit id
     */
    private function arrivedSince(Collection $units, int $minutes): Collection
    {
        return DB::table('operational_events')
            ->whereIn('handling_unit_id', $units->map(fn (HandlingUnit $unit) => $unit->getKey())->all())
            ->whereIn('event_type', [EventType::Received->value, EventType::Staged->value, EventType::Moved->value])
            ->groupBy('handling_unit_id')
            ->havingRaw('min(occurred_at) >= ?', [now()->subMinutes($minutes)])
            ->pluck('handling_unit_id')
            ->flip();
    }
}
