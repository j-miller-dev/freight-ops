<?php

namespace App\Actions\Demo;

use App\Actions\Unload\MoveHandlingUnit;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\MustTravel;
use App\Models\User;
use App\Support\Demo\DemoNetwork;
use App\Support\Unload\BayDirector;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Random\Randomizer;

/**
 * Freight to play with: pallets waiting to be loaded for every place. Tops up
 * only what has been used, so a tester never meets an empty yard.
 */
class DemoFreight
{
    /** @var list<string> */
    public const SENDERS = [
        'Harbourline Hardware', 'Parkside Building Supplies', 'Northgate Office Products',
        'Evergreen Produce Co', 'Coastal Packaging', 'Ironbark Timber', 'Bluegum Beverages',
        'Apex Auto Parts', 'Summit Pool & Garden', self::LONG_FREIGHT_SENDER,
    ];

    /** Sends long, awkward pieces, so the depot view has something to plan around. */
    private const LONG_FREIGHT_SENDER = 'Stonecrest Benchtops';

    /** Keep at least this many oversize pieces waiting. */
    private const OVERSIZE_WAITING = 8;

    public static function connote(string $code, Randomizer $random): string
    {
        do {
            $connote = sprintf('%s%06d', strtoupper(substr($code, 0, 2)), $random->getInt(100000, 999999));
        } while (Consignment::query()->where('connote_number', $connote)->exists());

        return $connote;
    }

    /** Dangerous goods a sender ships: class, UN number, proper shipping name. */
    private const DANGEROUS = [
        'Summit Pool & Garden' => ['5.1', 'UN1748', 'CALCIUM HYPOCHLORITE, DRY'],
        'Apex Auto Parts' => ['2.1', 'UN1950', 'AEROSOLS, FLAMMABLE'],
    ];

    /** Waiting pallets to keep for each open trailer going to a place, enough to load a good part of it. */
    private const PALLETS_PER_TRAILER = 15;

    /** Keep this many must travels still to load, so the feature can be tried. */
    private const MUST_TRAVELS = 5;

    public function __construct(
        private readonly BayDirector $director,
        private readonly MoveHandlingUnit $move,
    ) {}

    /**
     * @param  array{depots: array<string, Depot>, loader: User}  $yard
     * @return array{pending: int, arrived: int}
     */
    public function handle(array $yard, CarbonImmutable $now, CarbonImmutable $day): array
    {
        $random = new Randomizer;
        $result = [
            'pending' => $this->topUpPending($yard, $day, $random),
            'arrived' => $this->topUpBays($yard, $now, $day, $random),
        ];
        $result['arrived'] += $this->keepSomeOversize($yard, $now, $random);
        $this->keepSomeMustTravels($now);

        return $result;
    }

    /**
     * Freight that came in over the last day and is sitting in the bay of every
     * place with a trailer to load today.
     *
     * @param  array{depots: array<string, Depot>, loader: User}  $yard
     */
    private function topUpBays(array $yard, CarbonImmutable $now, CarbonImmutable $day, Randomizer $random): int
    {
        $added = 0;

        foreach ($yard['depots'] as $code => $depot) {
            $leaving = Manifest::query()
                ->where('status', 'open')
                ->whereDate('service_date', $day)
                ->whereHas('destinations', fn ($query) => $query->whereKey($depot->getKey()))
                ->exists();

            if (! $leaving) {
                continue;
            }

            $inBay = HandlingUnit::query()
                ->doesntHave('manifestItem')
                ->whereHas('currentLocation', fn ($location) => $location->where('type', LocationType::Bay))
                ->whereHas('consignment', fn ($query) => $query->where('destination_depot_id', $depot->getKey()))
                ->count();
            $missing = DemoNetwork::freightTarget($code) - $inBay;

            while ($missing > 0) {
                $pieces = min($missing, $random->getInt(1, 4));
                $arrived = $now->subMinutes($random->getInt(30, 20 * 60));

                foreach ($this->consignment($depot, $pieces, self::SENDERS[$random->getInt(0, count(self::SENDERS) - 1)], $random) as $pallet) {
                    $this->move->handle($pallet, $this->director->direct($pallet), $yard['loader'], (string) Str::uuid(), $arrived);
                }

                $missing -= $pieces;
                $added += $pieces;
            }
        }

        return $added;
    }

    /**
     * @param  array{depots: array<string, Depot>, loader: User}  $yard
     */
    private function keepSomeOversize(array $yard, CarbonImmutable $now, Randomizer $random): int
    {
        $waiting = HandlingUnit::query()->doesntHave('manifestItem')->whereNotNull('current_location_id')->whereNotNull('length_cm')->count();
        $destination = $yard['depots']['SYD'] ?? null;
        $missing = self::OVERSIZE_WAITING - $waiting;

        if ($destination === null || $missing <= 0) {
            return 0;
        }

        foreach ($this->consignment($destination, $missing, self::LONG_FREIGHT_SENDER, $random) as $pallet) {
            $this->move->handle($pallet, $this->director->direct($pallet), $yard['loader'], (string) Str::uuid(), $now->subMinutes($random->getInt(5, 50)));
        }

        return $missing;
    }

    private function keepSomeMustTravels(CarbonImmutable $now): void
    {
        $waiting = fn ($unit) => $unit->doesntHave('manifestItem');
        $missing = self::MUST_TRAVELS - MustTravel::query()->whereHas('consignment.handlingUnits', $waiting)->count();
        $addedBy = User::query()->where('username', (string) config('freight.demo_logins.1.username'))->value('id');

        if ($missing <= 0 || $addedBy === null) {
            return;
        }

        Consignment::query()
            ->whereNotIn('connote_number', MustTravel::query()->select('connote_number'))
            ->whereHas('handlingUnits', fn ($unit) => $unit
                ->doesntHave('manifestItem')
                ->whereHas('currentLocation', fn ($location) => $location->where('type', LocationType::Bay)))
            // Sydney first: it always has the most trailers to load.
            ->orderByRaw('destination_depot_id = ? desc', [Depot::query()->where('code', 'SYD')->value('id')])
            ->inRandomOrder()
            ->limit($missing)
            ->pluck('connote_number')
            ->each(fn (string $connote) => (new MustTravel)->forceFill([
                'connote_number' => $connote,
                'added_by' => $addedBy,
                'created_at' => $now,
            ])->save());
    }

    /**
     * @param  array{depots: array<string, Depot>}  $yard
     */
    private function topUpPending(array $yard, CarbonImmutable $day, Randomizer $random): int
    {
        // How many open trailers are going to each place today: each one needs freight to load.
        $trailers = DB::table('manifest_destinations')
            ->join('manifests', 'manifests.id', '=', 'manifest_destinations.manifest_id')
            ->where('manifests.status', 'open')
            ->whereDate('manifests.service_date', $day)
            ->groupBy('manifest_destinations.destination_depot_id')
            ->selectRaw('manifest_destinations.destination_depot_id as depot_id, count(*) as total')
            ->pluck('total', 'depot_id');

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
            $target = max(DemoNetwork::freightTarget($code), self::PALLETS_PER_TRAILER * (int) ($trailers[$depot->getKey()] ?? 0));
            $missing = $target - (int) ($have[$depot->getKey()] ?? 0);

            while ($missing > 0) {
                $pieces = min($missing, $random->getInt(1, 5));
                $this->consignment($depot, $pieces, self::SENDERS[$random->getInt(0, count(self::SENDERS) - 1)], $random);
                $missing -= $pieces;
                $added += $pieces;
            }
        }

        return $added;
    }

    /**
     * A few more pallets waiting for a place, made on the spot. A simulated scan
     * on a demo site calls this when its trailer has run out, so the button
     * never comes up empty in front of someone.
     */
    public function stock(Depot $destination, int $pieces = 4): void
    {
        $random = new Randomizer;

        // The hourly refresh runs unguarded; a web request does not, and the demo data is written in bulk.
        Model::unguarded(fn () => $this->consignment($destination, $pieces, self::SENDERS[$random->getInt(0, count(self::SENDERS) - 1)], $random));
    }

    /**
     * @return list<HandlingUnit>
     */
    private function consignment(Depot $destination, int $pieces, string $sender, Randomizer $random): array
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

        $pallets = [];
        $dangerous = self::DANGEROUS[$sender] ?? null;

        foreach (range(1, $pieces) as $piece) {
            $pallet = new HandlingUnit;
            $pallet->forceFill([
                'consignment_id' => $consignment->getKey(),
                'barcode' => sprintf('%s-%02d', $connote, $piece),
                'piece_number' => $piece,
                'weight_kg' => $random->getInt(40, 900),
                'length_cm' => $sender === self::LONG_FREIGHT_SENDER ? $random->getInt(300, 360) : null,
                'width_cm' => $sender === self::LONG_FREIGHT_SENDER ? 90 : null,
                'is_food' => in_array($sender, ['Evergreen Produce Co', 'Bluegum Beverages'], true),
                'current_status' => HandlingUnitStatus::Pending,
                'dg_class' => $dangerous[0] ?? null,
                'un_number' => $dangerous[1] ?? null,
                'proper_shipping_name' => $dangerous[2] ?? null,
            ])->save();
            $pallets[] = $pallet;
        }

        return $pallets;
    }
}
