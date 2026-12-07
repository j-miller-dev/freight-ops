<?php

namespace Database\Seeders;

use App\Actions\Loading\SyncManifests;
use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\ManifestSources\FixtureManifestSource;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /** Seed a repeatable warehouse loading scenario. */
    public function run(): void
    {
        $loader = User::query()->updateOrCreate(
            ['email' => 'test@example.com'],
            // Dev login: username jason.miller with the PIN below; change it with
            // `php artisan freight:set-pin jason.miller`.
            ['name' => 'Jason Miller', 'username' => 'jason.miller', 'password' => bcrypt('password'), 'pin' => '1234'],
        );

        // A scaler to receive "trailer finished" alerts: username sam.scaler, same dev PIN.
        User::query()->updateOrCreate(
            ['email' => 'sam.scaler@example.com'],
            ['name' => 'Sam Scaler', 'username' => 'sam.scaler', 'password' => bcrypt('password'), 'pin' => '1234', 'role' => 'scaler', 'email_verified_at' => now()],
        );

        $this->depot('MEL', 'Melbourne Cross-Dock', 'Australia/Melbourne');
        $this->depot('SYD', 'Sydney Depot', 'Australia/Sydney');
        $this->depot('BNE', 'Brisbane Depot', 'Australia/Brisbane');

        app(SyncManifests::class)->handle(new FixtureManifestSource);

        $todaySydney = Manifest::query()->where('source', 'fixture')->where('external_id', 'fixture-mel-syd-today')->firstOrFail();
        $todayBrisbane = Manifest::query()->where('source', 'fixture')->where('external_id', 'fixture-mel-bne-today')->firstOrFail();
        $yesterdaySydney = Manifest::query()->where('source', 'fixture')->where('external_id', 'fixture-mel-syd-yesterday')->firstOrFail();

        $sydney = Depot::query()->where('code', 'SYD')->firstOrFail();
        $brisbane = Depot::query()->where('code', 'BNE')->firstOrFail();

        $split = $this->consignment('CN-SPLIT-001', $sydney, 4);
        $this->pallet($split, 'PALLET-SPLIT-001', 1, $todaySydney, $loader, 'split-001');
        $this->pallet($split, 'PALLET-SPLIT-002', 2, $todaySydney, $loader, 'split-002');
        $this->pallet($split, 'PALLET-SPLIT-003', 3, $yesterdaySydney, $loader, 'split-003');
        $this->pallet($split, 'PALLET-SPLIT-004', 4);

        $multi = $this->consignment('CN-MULTI-001', $sydney, 4);
        $this->pallet($multi, 'PALLET-MULTI-001', 1, $todaySydney, $loader, 'multi-001');
        $this->pallet($multi, 'PALLET-MULTI-002', 2, $todaySydney, $loader, 'multi-002');
        $this->pallet($multi, 'PALLET-MULTI-003', 3);
        $this->pallet($multi, 'PALLET-MULTI-004', 4);

        $wrongDestination = $this->consignment('CN-WRONG-001', $sydney, 1);
        $this->pallet($wrongDestination, 'PALLET-WRONG-001', 1, $todayBrisbane, $loader, 'wrong-destination-001');

        $wrongDestinationPending = $this->consignment('CN-WRONG-002', $brisbane, 1);
        $this->pallet($wrongDestinationPending, 'PALLET-WRONG-002', 1);

        $alreadyLoaded = $this->consignment('CN-LOADED-001', $sydney, 1);
        $this->pallet($alreadyLoaded, 'PALLET-LOADED-001', 1, $todaySydney, $loader, 'loaded-001');

        $this->call(SydneyFreightSeeder::class);
    }

    private function depot(string $code, string $name, string $timezone): Depot
    {
        return Depot::query()->updateOrCreate(
            ['code' => $code],
            ['name' => $name, 'timezone' => $timezone, 'is_active' => true],
        );
    }

    private function consignment(string $connote, Depot $destination, int $itemCount): Consignment
    {
        return Consignment::query()->updateOrCreate(
            ['connote_number' => $connote],
            ['destination_depot_id' => $destination->getKey(), 'item_count' => $itemCount],
        );
    }

    private function pallet(
        Consignment $consignment,
        string $barcode,
        int $pieceNumber,
        ?Manifest $manifest = null,
        ?User $loader = null,
        ?string $eventKey = null,
    ): HandlingUnit {
        $pallet = HandlingUnit::query()->updateOrCreate(
            ['barcode' => $barcode],
            [
                'consignment_id' => $consignment->getKey(),
                'piece_number' => $pieceNumber,
                'current_status' => $manifest ? HandlingUnitStatus::Loaded : HandlingUnitStatus::Pending,
            ],
        );

        if (! $manifest || ! $loader) {
            return $pallet;
        }

        $clientEventId = sprintf(
            '00000000-0000-4000-8000-%012s',
            dechex(crc32($eventKey ?? $pallet->getKey())),
        );
        $assignment = ManifestItem::query()->updateOrCreate(
            ['handling_unit_id' => $pallet->getKey()],
            [
                'manifest_id' => $manifest->getKey(),
                'loaded_by' => $loader->getKey(),
                'client_event_id' => $clientEventId,
                'loaded_at' => now(),
            ],
        );

        OperationalEvent::query()->updateOrCreate(
            ['client_event_id' => $clientEventId],
            [
                'handling_unit_id' => $pallet->getKey(),
                'actor_id' => $loader->getKey(),
                'event_type' => EventType::Loaded,
                'occurred_at' => $assignment->loaded_at,
                'received_at' => now(),
                'metadata' => ['manifest_id' => $manifest->getKey(), 'manifest_number' => $manifest->manifest_number, 'seeded' => true],
            ],
        );

        return $pallet;
    }
}
