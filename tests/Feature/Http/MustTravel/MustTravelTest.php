<?php

use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\MustTravel;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('takes a pasted column of connotes and reports the unknown ones', function () {
    Consignment::factory()->create(['connote_number' => '0000000001']);

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => "0000000001\r\n9999999999\n\n0000000001\n"])
        ->assertOk()
        ->assertJsonPath('data.added', 2)
        ->assertJsonPath('data.not_found', ['9999999999']);

    expect(MustTravel::query()->count())->toBe(2);
});

it('does not duplicate a connote pasted again', function () {
    $scaler = User::factory()->scaler()->create();

    foreach (range(1, 2) as $attempt) {
        $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    }

    expect(MustTravel::query()->count())->toBe(1);
});

it('does not let a loader add must travels', function () {
    $this->actingAs(User::factory()->create(['role' => 'operator']))
        ->postJson(route('must-travels.store'), ['connotes' => '0000000001'])
        ->assertForbidden();
});

it('shows a part-loaded consignment as still outstanding', function () {
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001', 'item_count' => 3]);
    $bay = Location::factory()->create([
        'code' => 'SYD02',
        'type' => LocationType::Bay,
        'destination_depot_id' => $consignment->destination_depot_id,
    ]);
    $loaded = HandlingUnit::factory()->for($consignment)->create(['piece_number' => 1]);
    ManifestItem::factory()->create(['handling_unit_id' => $loaded->getKey()]);
    HandlingUnit::factory()->for($consignment)->create(['piece_number' => 2, 'current_location_id' => $bay->getKey()]);

    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();

    $response = $this->actingAs($scaler)->getJson(route('must-travels.index'))
        ->assertOk()
        ->assertJsonPath('data.0.loaded', 1)
        ->assertJsonPath('data.0.in_bay', 1)
        ->assertJsonPath('data.0.not_scanned', 1)
        ->assertJsonPath('data.0.bay_codes', ['SYD02']);

    expect($response->json('data.0.status'))->toBe('missing');
});

it('removes a must travel, and keeps loaders out of the depot list', function () {
    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    $mustTravel = MustTravel::query()->sole();
    $loader = User::factory()->create(['role' => 'operator']);

    $this->actingAs($loader)->getJson(route('must-travels.index'))->assertForbidden();
    $this->actingAs($loader)->deleteJson(route('must-travels.destroy', $mustTravel))->assertForbidden();
    $this->actingAs($scaler)->deleteJson(route('must-travels.destroy', $mustTravel))->assertOk();

    expect(MustTravel::query()->count())->toBe(0);
});

it('shows a loader only the must travels for their trailer, and flags the scans', function () {
    config(['freight.home_depot_code' => 'MEL']);
    $home = Depot::factory()->create(['code' => 'MEL']);
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001', 'item_count' => 1]);
    Consignment::factory()->create(['connote_number' => '0000000002']);
    Location::factory()->create([
        'depot_id' => $home->getKey(),
        'type' => LocationType::Bay,
        'destination_depot_id' => $consignment->destination_depot_id,
    ]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $manifest->destinations()->attach($consignment->destination_depot_id, ['is_primary' => true]);
    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => "0000000001\n0000000002"])->assertOk();

    $this->actingAs(User::factory()->create(['role' => 'operator']));

    $this->getJson(route('loading.manifest.must-travels', $manifest))
        ->assertOk()
        ->assertJsonPath('data.*.connote_number', ['0000000001']);

    $this->postJson(route('unload.direction'), ['barcode' => $pallet->barcode])
        ->assertOk()
        ->assertJsonPath('data.must_travel', true);

    $this->postJson(route('loading.scan', $manifest), [
        'barcode' => $pallet->barcode,
        'client_event_id' => (string) Str::uuid(),
        'occurred_at' => now()->toISOString(),
    ])->assertCreated()->assertJsonPath('data.must_travel', true);
});

it('suggests express quiet for two days and other freight quiet for a week', function () {
    $quiet = fn (string $connote, string $service, int $days) => HandlingUnit::factory()->for(
        Consignment::factory()->create(['connote_number' => $connote, 'service_code' => $service, 'created_at' => now()->subDays($days)])
    )->create();

    $quiet('EXPRESS-OLD', 'EXPRESS', 3);
    $quiet('EXPRESS-NEW', 'EXPRESS', 1);
    $quiet('NORMAL-OLD', 'STANDARD', 8);
    $quiet('NORMAL-NEW', 'STANDARD', 3);
    $scanned = $quiet('SCANNED-TODAY', 'EXPRESS', 9);
    OperationalEvent::factory()->create(['handling_unit_id' => $scanned->getKey(), 'occurred_at' => now()]);
    ManifestItem::factory()->create(['handling_unit_id' => $quiet('GONE', 'STANDARD', 30)->getKey()]);

    $this->actingAs(User::factory()->scaler()->create())
        ->getJson(route('must-travels.suggestions'))
        ->assertOk()
        ->assertJsonPath('data.*.connote_number', ['NORMAL-OLD', 'EXPRESS-OLD']);
});
