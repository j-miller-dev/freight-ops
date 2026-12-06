<?php

namespace App\Actions\Demo;

use App\Actions\Unload\MoveHandlingUnit;
use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\MustTravel;
use App\Models\OperationalEvent;
use App\Models\User;
use App\Support\Unload\BayDirector;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;

/**
 * Makes a demo look like a working depot: yesterday's trailers are history,
 * nothing sits for days, and pallets left in a retired holding lane are run to
 * their bay. Only for demo data: on a real site these are things people do.
 */
class MoveDemoFreight
{
    /** Longer than this in the depot and a pallet is taken to have left. */
    public const MAX_HOURS = 48;

    public function __construct(
        private readonly BayDirector $director,
        private readonly MoveHandlingUnit $move,
    ) {}

    /**
     * @param  array{home: Depot, loader: User}  $yard
     * @return array{closed: int, shipped: int}
     */
    public function handle(array $yard, CarbonImmutable $now, CarbonImmutable $day): array
    {
        $closed = $this->closeOldTrailers($now, $day);
        $shipped = $this->shipStaleFreight($yard, $now, $day);
        $this->emptyRetiredLanes($yard['loader'], $now);
        $this->clearFinishedMustTravels($now);

        return ['closed' => $closed, 'shipped' => $shipped];
    }

    /** Yesterday's stay open for late loading; anything older has gone. */
    private function closeOldTrailers(CarbonImmutable $now, CarbonImmutable $day): int
    {
        return Manifest::query()
            ->whereIn('source', ['demo', 'seed'])
            ->where('status', 'open')
            ->whereDate('service_date', '<', $day->subDay())
            ->update(['status' => 'closed', 'closed_at' => $now]);
    }

    /**
     * @param  array{home: Depot, loader: User}  $yard
     */
    private function shipStaleFreight(array $yard, CarbonImmutable $now, CarbonImmutable $day): int
    {
        $cutoff = $now->subHours(self::MAX_HOURS);

        $stale = HandlingUnit::query()
            ->with('consignment.destinationDepot')
            ->doesntHave('manifestItem')
            ->where('created_at', '<=', $now)
            ->whereRaw(
                'coalesce((select min(occurred_at) from operational_events where operational_events.handling_unit_id = handling_units.id), handling_units.created_at) <= ?',
                [$cutoff],
            )
            ->get();

        $gone = [];

        foreach ($stale as $pallet) {
            $destination = $pallet->consignment?->destinationDepot;

            if (! $destination instanceof Depot) {
                continue;
            }

            $manifest = $gone[$destination->getKey()] ??= $this->departedTrailer($yard['home'], $destination, $now, $day);

            $item = new ManifestItem;
            $item->forceFill([
                'manifest_id' => $manifest->getKey(),
                'handling_unit_id' => $pallet->getKey(),
                'loaded_by' => $yard['loader']->getKey(),
                'client_event_id' => (string) Str::uuid(),
                'loaded_at' => $now,
            ])->save();

            $pallet->forceFill(['current_status' => HandlingUnitStatus::Loaded])->save();

            $event = new OperationalEvent;
            $event->forceFill([
                'client_event_id' => (string) Str::uuid(),
                'handling_unit_id' => $pallet->getKey(),
                'actor_id' => $yard['loader']->getKey(),
                'event_type' => EventType::Loaded,
                'occurred_at' => $now,
                'received_at' => $now,
                'metadata' => ['manifest_id' => $manifest->getKey(), 'manifest_number' => $manifest->manifest_number, 'seeded' => true],
            ])->save();
        }

        return $stale->count();
    }

    /** A closed trailer, dated out of sight of the loading list, for freight that has left. */
    private function departedTrailer(Depot $home, Depot $destination, CarbonImmutable $now, CarbonImmutable $day): Manifest
    {
        $date = $day->subDays(2);
        $manifest = Manifest::query()->firstOrNew([
            'source' => 'demo-gone',
            'external_id' => sprintf('gone-%s-%s', $date->format('ymd'), $destination->code),
        ]);

        if (! $manifest->exists) {
            $manifest->forceFill([
                'depot_id' => $home->getKey(),
                'manifest_number' => sprintf('%s-%s-%s-0', $home->code, $destination->code, $date->format('ymd')),
                'service_date' => $date->toDateString(),
                'status' => 'closed',
                'closed_at' => $now,
                'source_updated_at' => $now,
                'last_synced_at' => $now,
            ])->save();
            $manifest->destinations()->attach($destination->getKey(), ['is_primary' => true]);
        }

        return $manifest;
    }

    private function emptyRetiredLanes(User $runner, CarbonImmutable $now): void
    {
        $left = HandlingUnit::query()
            ->with('consignment')
            ->doesntHave('manifestItem')
            ->whereHas('currentLocation', fn ($location) => $location->where('type', LocationType::HoldingArea))
            ->get();

        foreach ($left as $pallet) {
            $this->move->handle($pallet, $this->director->direct($pallet), $runner, (string) Str::uuid(), $now);
        }
    }

    /** Loaded must travels from earlier days are only clutter. */
    private function clearFinishedMustTravels(CarbonImmutable $now): void
    {
        MustTravel::query()
            ->where('created_at', '<', $now->subDay())
            ->whereDoesntHave('consignment.handlingUnits', fn ($unit) => $unit->doesntHave('manifestItem'))
            ->delete();
    }
}
