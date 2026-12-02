<?php

namespace App\Actions\Demo;

use App\Actions\Unload\AutoReleaseDueFreight;
use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Enums\ReleaseRunStatus;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\HoldingRule;
use App\Models\Location;
use App\Models\OperationalEvent;
use App\Models\ReleaseRunItem;
use App\Models\User;
use App\Support\Demo\DemoNetwork;
use App\Support\Unload\HoldingDeadline;
use App\Support\Unload\LaneOccupancy;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use Random\Randomizer;

/**
 * Freight to play with: pallets waiting to be loaded for every place, freight
 * sitting in the holding lanes, and some of it already due to be run. Tops up
 * only what has been used, so a tester never meets an empty yard.
 */
class DemoFreight
{
    /** @var list<string> */
    public const SENDERS = [
        'Harbourline Hardware', 'Parkside Building Supplies', 'Northgate Office Products',
        'Evergreen Produce Co', 'Coastal Packaging', 'Ironbark Timber', 'Bluegum Beverages',
        'Apex Auto Parts', 'Summit Pool & Garden',
    ];

    /** Freight to keep sitting in the lanes, and on the runners' list. */
    private const HELD_TARGET = 14;

    private const ON_RUN_TARGET = 6;

    private const LANE_CAPACITY_FALLBACK = 20;

    public function __construct(
        private readonly AutoReleaseDueFreight $autoRelease,
        private readonly LaneOccupancy $occupancy,
        private readonly HoldingDeadline $deadline,
    ) {}

    public static function connote(string $code, Randomizer $random): string
    {
        do {
            $connote = sprintf('%s%06d', strtoupper(substr($code, 0, 2)), $random->getInt(100000, 999999));
        } while (Consignment::query()->where('connote_number', $connote)->exists());

        return $connote;
    }

    /**
     * @param  array{home: Depot, depots: array<string, Depot>, lanes: array<int, Location>, loader: User}  $yard
     * @return array{pending: int, held: int, listed: int}
     */
    public function handle(array $yard, CarbonImmutable $now): array
    {
        $random = new Randomizer;
        $pending = $this->topUpPending($yard, $random);
        $held = $this->topUpHeld($yard, $now, $random);
        $listed = $this->autoRelease->handle($now);

        return ['pending' => $pending, 'held' => $held, 'listed' => $listed];
    }

    /**
     * @param  array{depots: array<string, Depot>, loader: User}  $yard
     */
    private function topUpPending(array $yard, Randomizer $random): int
    {
        $have = HandlingUnit::query()
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->where('handling_units.current_status', HandlingUnitStatus::Pending)
            ->whereNull('handling_units.current_location_id')
            ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('manifest_items')->whereColumn('manifest_items.handling_unit_id', 'handling_units.id'))
            ->groupBy('consignments.destination_depot_id')
            ->toBase()
            ->selectRaw('consignments.destination_depot_id as depot_id, count(*) as total')
            ->pluck('total', 'depot_id');
        $added = 0;

        foreach ($yard['depots'] as $code => $depot) {
            $missing = DemoNetwork::freightTarget($code) - (int) ($have[$depot->getKey()] ?? 0);

            while ($missing > 0) {
                $pieces = min($missing, $random->getInt(1, 5));
                $this->consignment($depot, $pieces, self::SENDERS[$random->getInt(0, count(self::SENDERS) - 1)], $random, HandlingUnitStatus::Pending);
                $missing -= $pieces;
                $added += $pieces;
            }
        }

        return $added;
    }

    /**
     * @param  array{depots: array<string, Depot>, lanes: array<int, Location>, loader: User}  $yard
     */
    private function topUpHeld(array $yard, CarbonImmutable $now, Randomizer $random): int
    {
        $laneIds = collect($yard['lanes'])->pluck('id');
        $held = HandlingUnit::query()
            ->whereIn('current_location_id', $laneIds)
            ->where('current_status', HandlingUnitStatus::Held)
            ->whereNull('released_from_hold_at')
            ->count();
        $onRuns = ReleaseRunItem::query()
            ->whereNull('moved_at')
            ->whereRelation('releaseRun', 'status', ReleaseRunStatus::Open)
            ->count();

        // First enough that is already due, so there is always something on the list.
        $due = max(0, self::ON_RUN_TARGET - $onRuns);
        $fresh = max(0, self::HELD_TARGET - $held - $due);
        $added = 0;

        foreach ([[$due, true], [$fresh, false]] as [$count, $dueToday]) {
            while ($count > 0) {
                $pieces = min($count, $random->getInt(1, 4));
                $destination = $this->destination($yard['depots'], $random);
                $sender = array_keys(PrepareDemoYard::HOLDING_SENDERS)[$random->getInt(0, count(PrepareDemoYard::HOLDING_SENDERS) - 1)];
                $heldAt = $dueToday
                    ? $this->heldAtDueToday($now, HoldingRule::query()->where('sender_name', $sender)->first(), $random)
                    : $now->subHours($random->getInt(1, 30));

                $this->consignment($destination, $pieces, $sender, $random, HandlingUnitStatus::Held, $yard, $heldAt);
                $count -= $pieces;
                $added += $pieces;
            }
        }

        return $added;
    }

    /**
     * A time to have been put down so that it is due on the list now, but not
     * yet late: the demo should show "Due today", not days overdue.
     */
    private function heldAtDueToday(CarbonImmutable $now, ?HoldingRule $rule, Randomizer $random): CarbonImmutable
    {
        $options = [];

        foreach (range(2, 170) as $hours) {
            $heldAt = $now->subHours($hours);

            if ($this->deadline->releaseFrom($heldAt, $rule)->lte($now) && $this->deadline->dueAt($heldAt, $rule)->gt($now)) {
                $options[] = $heldAt;
            }
        }

        return $options === [] ? $now->subHours(72) : $options[$random->getInt(0, count($options) - 1)];
    }

    /**
     * @param  array<string, Depot>  $depots
     */
    private function destination(array $depots, Randomizer $random): Depot
    {
        $weighted = [...array_keys($depots), 'SYD', 'SYD', 'BNE', 'BNE', 'ADL', 'PER'];

        return $depots[$weighted[$random->getInt(0, count($weighted) - 1)]];
    }

    /**
     * @param  array{lanes: array<int, Location>, loader: User}|null  $yard  given for freight that is already in a lane
     */
    private function consignment(Depot $destination, int $pieces, string $sender, Randomizer $random, HandlingUnitStatus $status, ?array $yard = null, ?CarbonImmutable $heldAt = null): void
    {
        $connote = self::connote($destination->code, $random);
        $consignment = Consignment::query()->create([
            'connote_number' => $connote,
            'destination_depot_id' => $destination->getKey(),
            'item_count' => $pieces,
            'sender_name' => $sender,
            'receiver_name' => "{$destination->name} customer",
            'service_code' => ['STANDARD', 'STANDARD', 'ECONOMY', 'EXPRESS'][$random->getInt(0, 3)],
        ]);

        foreach (range(1, $pieces) as $piece) {
            $lane = $yard !== null ? $this->laneFor($yard['lanes'], $sender) : null;

            $pallet = new HandlingUnit;
            $pallet->forceFill([
                'consignment_id' => $consignment->getKey(),
                'barcode' => sprintf('%s-%02d', $connote, $piece),
                'piece_number' => $piece,
                'weight_kg' => $random->getInt(40, 900),
                'is_food' => in_array($sender, ['Evergreen Produce Co', 'Bluegum Beverages'], true),
                'current_status' => $status,
                'current_location_id' => $lane?->getKey(),
            ])->save();

            if ($lane !== null && $heldAt !== null) {
                $this->history($pallet, $yard['loader'], $lane, $heldAt);
            }
        }
    }

    /**
     * The lane the sender's rule asks for, or the nearest one with room.
     *
     * @param  array<int, Location>  $lanes
     */
    private function laneFor(array $lanes, string $sender): Location
    {
        $target = PrepareDemoYard::HOLDING_SENDERS[$sender] ?? 3;
        $occupancy = $this->occupancy->for(collect($lanes));
        $ordered = collect($lanes)->sortBy(fn (Location $lane): int => abs($lane->lane - $target));

        return $ordered->first(fn (Location $lane): bool => ($occupancy[(string) $lane->id]['count'] ?? 0) < ($lane->capacity ?? (int) config('freight.holding_lane_capacity', self::LANE_CAPACITY_FALLBACK)))
            ?? $ordered->first();
    }

    private function history(HandlingUnit $pallet, User $actor, Location $lane, CarbonImmutable $heldAt): void
    {
        foreach ([[EventType::Received, $heldAt->subMinutes(20), ['location_code' => 'MEL05']], [EventType::Staged, $heldAt, ['to_location_id' => $lane->getKey(), 'to_location_code' => $lane->code, 'is_holding' => true]]] as [$type, $at, $metadata]) {
            $event = new OperationalEvent;
            $event->forceFill([
                'client_event_id' => (string) Str::uuid(),
                'handling_unit_id' => $pallet->getKey(),
                'actor_id' => $actor->getKey(),
                'event_type' => $type,
                'occurred_at' => $at,
                'received_at' => $at,
                'metadata' => $metadata + ['seeded' => true],
            ])->save();
        }
    }
}
