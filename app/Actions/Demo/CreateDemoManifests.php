<?php

namespace App\Actions\Demo;

use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Enums\TrailerType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\OperationalEvent;
use App\Models\Trailer;
use App\Models\User;
use App\Support\Demo\DemoNetwork;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Random\Randomizer;

/**
 * The day's trailers: empty, open and waiting to be loaded, with the odd
 * consignment already on one. A trailer that exists is never touched again, so
 * closing or loading one is not undone by the next refresh.
 */
class CreateDemoManifests
{
    /** A tester should always find a few trailers to load, even if others were closed. */
    private const MIN_OPEN = 4;

    /**
     * @param  array{home: Depot, depots: array<string, Depot>, trailers: list<Trailer>, loader: User}  $yard
     * @return int how many manifests were created
     */
    public function handle(array $yard, CarbonImmutable $serviceDate): int
    {
        $random = new Randomizer;
        $plan = DemoNetwork::plan($serviceDate);
        $perPlace = array_count_values(array_column($plan, 'primary'));
        $created = 0;

        foreach ($plan as $slot) {
            $primary = $slot['primary'];

            // The Sydney seeder already built a full Sydney day: do not double it.
            if ($primary === 'SYD' && $this->seededSydneyDay($serviceDate)) {
                continue;
            }

            $externalId = sprintf('demo-%s-%s-%d', $serviceDate->format('ymd'), $primary, $slot['number']);
            $manifest = Manifest::query()->firstOrNew(['source' => 'demo', 'external_id' => $externalId]);

            if ($manifest->exists) {
                continue;
            }

            $label = implode('/', $slot['destinations']);
            $manifest->forceFill([
                'depot_id' => $yard['home']->getKey(),
                'trailer_id' => $yard['trailers'][($slot['number'] + $created) % count($yard['trailers'])]->getKey(),
                'manifest_number' => sprintf('%s-%s-%s-%d', $yard['home']->code, $primary, $serviceDate->format('ymd'), $slot['number']),
                'service_date' => $serviceDate->toDateString(),
                'departs_at' => $this->departure($serviceDate, $slot['number'], $perPlace[$primary], $primary),
                'status' => 'open',
                'trailer_label' => "{$label} FreightOps {$slot['number']}",
                'trailer_type' => $random->getInt(1, 5) === 1 ? TrailerType::BTriple : TrailerType::BDouble,
                'source_updated_at' => now(),
                'last_synced_at' => now(),
            ])->save();

            $manifest->destinations()->sync(
                collect($slot['destinations'])->mapWithKeys(fn (string $code): array => [
                    $yard['depots'][$code]->getKey() => ['is_primary' => $code === $primary],
                ])->all(),
            );

            // The odd trailer already has a consignment on it.
            if ($random->getInt(1, 8) === 1) {
                $this->loadAConsignment($manifest, $yard['depots'][$primary], $yard['loader'], $random);
            }

            $created++;
        }

        $created += $this->keepSomeOpen($yard, $serviceDate);

        $this->tidyOldDays($serviceDate);

        return $created;
    }

    /**
     * @param  array{home: Depot, depots: array<string, Depot>, trailers: list<Trailer>}  $yard
     */
    private function keepSomeOpen(array $yard, CarbonImmutable $serviceDate): int
    {
        $open = Manifest::query()->where('status', 'open')->whereDate('service_date', $serviceDate)->count();
        $places = ['SYD', 'BNE', 'ADL', 'CBR'];
        $date = $serviceDate->format('ymd');
        $added = 0;

        for ($number = 1; $open + $added < self::MIN_OPEN; $number++) {
            $code = $places[($number - 1) % count($places)];
            $manifest = Manifest::query()->firstOrNew(['source' => 'demo', 'external_id' => "demo-{$date}-extra-{$number}"]);

            if ($manifest->exists) {
                continue;
            }

            $manifest->forceFill([
                'depot_id' => $yard['home']->getKey(),
                'trailer_id' => $yard['trailers'][$number % count($yard['trailers'])]->getKey(),
                'manifest_number' => sprintf('%s-%s-%s-%d', $yard['home']->code, $code, $date, 50 + $number),
                'service_date' => $serviceDate->toDateString(),
                'departs_at' => $this->departure($serviceDate, 1, 1, $code),
                'status' => 'open',
                'trailer_label' => "{$code} FreightOps extra {$number}",
                'trailer_type' => TrailerType::BDouble,
                'source_updated_at' => now(),
                'last_synced_at' => now(),
            ])->save();
            $manifest->destinations()->attach($yard['depots'][$code]->getKey(), ['is_primary' => true]);
            $added++;
        }

        return $added;
    }

    private function seededSydneyDay(CarbonImmutable $serviceDate): bool
    {
        return Manifest::query()
            ->where('source', 'seed')
            ->whereDate('service_date', $serviceDate)
            ->whereHas('destinations', fn ($query) => $query->where('code', 'SYD'))
            ->exists();
    }

    /**
     * Spread through the day, 6:30am to 9:30pm depot time, stored in UTC. A
     * place with one trailer gets its own usual time, so they do not all leave at once.
     */
    private function departure(CarbonImmutable $serviceDate, int $number, int $of, string $place): CarbonImmutable
    {
        $start = CarbonImmutable::parse($serviceDate->toDateString(), (string) config('freight.timezone'))->setTime(6, 30);
        $minutes = $of === 1
            ? 30 + crc32($place) % 780
            : intdiv(900 * (2 * $number - 1), 2 * $of);

        return $start->addMinutes($minutes)->utc();
    }

    private function loadAConsignment(Manifest $manifest, Depot $destination, User $loader, Randomizer $random): void
    {
        $connote = DemoFreight::connote($destination->code, $random);
        $pieces = $random->getInt(1, 3);
        $consignment = Consignment::query()->create([
            'connote_number' => $connote,
            'destination_depot_id' => $destination->getKey(),
            'item_count' => $pieces,
            'sender_name' => DemoFreight::SENDERS[$random->getInt(0, count(DemoFreight::SENDERS) - 1)],
            'receiver_name' => "{$destination->name} customer",
            'service_code' => 'STANDARD',
        ]);

        foreach (range(1, $pieces) as $piece) {
            $loadedAt = now()->subMinutes($random->getInt(5, 120));
            $pallet = new HandlingUnit;
            $pallet->forceFill([
                'consignment_id' => $consignment->getKey(),
                'barcode' => sprintf('%s-%02d', $connote, $piece),
                'piece_number' => $piece,
                'weight_kg' => $random->getInt(40, 900),
                'current_status' => HandlingUnitStatus::Loaded,
            ])->save();

            $item = new ManifestItem;
            $item->forceFill([
                'manifest_id' => $manifest->getKey(),
                'handling_unit_id' => $pallet->getKey(),
                'loaded_by' => $loader->getKey(),
                'client_event_id' => (string) Str::uuid(),
                'loaded_at' => $loadedAt,
            ])->save();

            $event = new OperationalEvent;
            $event->forceFill([
                'client_event_id' => (string) Str::uuid(),
                'handling_unit_id' => $pallet->getKey(),
                'actor_id' => $loader->getKey(),
                'event_type' => EventType::Loaded,
                'occurred_at' => $loadedAt,
                'received_at' => $loadedAt,
                'metadata' => ['manifest_id' => $manifest->getKey(), 'manifest_number' => $manifest->manifest_number, 'seeded' => true],
            ])->save();
        }
    }

    /** Empty demo trailers from a few days ago are only clutter. */
    private function tidyOldDays(CarbonImmutable $serviceDate): void
    {
        $old = Manifest::query()
            ->where('source', 'demo')
            ->whereDate('service_date', '<', $serviceDate->subDays(3))
            ->whereDoesntHave('manifestItems')
            ->pluck('id');

        DB::table('manifest_destinations')->whereIn('manifest_id', $old)->delete();
        Manifest::query()->whereIn('id', $old)->delete();
    }
}
