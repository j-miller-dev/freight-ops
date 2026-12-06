<?php

use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function relocateManifest(Depot $home, Depot $servedDestination): Manifest
{
    $manifest = Manifest::factory()->create(['depot_id' => $home->getKey(), 'status' => 'open']);
    $manifest->destinations()->attach($servedDestination, ['is_primary' => true]);

    return $manifest;
}

/** A pallet whose real destination isn't served by $manifest, mistakenly sitting in a bay. */
function mismatchedPallet(Depot $actualDestination, ?Location $currentLocation = null): HandlingUnit
{
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $actualDestination->getKey(),
        'item_count' => 1,
    ]);

    return HandlingUnit::factory()->for($consignment)->create([
        'current_status' => HandlingUnitStatus::Staged,
        'current_location_id' => $currentLocation?->getKey(),
    ]);
}

function relocatePayload(HandlingUnit $pallet, string $choice): array
{
    return [
        'barcode' => $pallet->barcode,
        'choice' => $choice,
        'client_event_id' => (string) Str::uuid(),
        'occurred_at' => now()->toISOString(),
    ];
}

it('sends a mismatched pallet back to the dock', function () {
    $home = Depot::factory()->create();
    $servedDestination = Depot::factory()->create();
    $actualDestination = Depot::factory()->create();
    $manifest = relocateManifest($home, $servedDestination);
    $dock = Location::factory()->create(['depot_id' => $home->getKey(), 'type' => LocationType::Dock]);
    $wrongBay = Location::factory()->create(['type' => LocationType::Bay, 'destination_depot_id' => $servedDestination->getKey()]);
    $pallet = mismatchedPallet($actualDestination, $wrongBay);
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson(route('loading.relocate-mismatched', $manifest), relocatePayload($pallet, 'dock'))
        ->assertOk()
        ->assertJsonPath('data.barcode', $pallet->barcode)
        ->assertJsonPath('data.status', 'received')
        ->assertJsonPath('data.location.code', $dock->code);

    $pallet->refresh();

    expect($pallet->current_status)->toBe(HandlingUnitStatus::Received)
        ->and($pallet->current_location_id)->toBe($dock->getKey());

    $event = OperationalEvent::query()->sole();

    expect($event->event_type)->toBe(EventType::Moved)
        ->and($event->actor_id)->toBe($user->getKey())
        ->and($event->metadata['from_location_code'])->toBe($wrongBay->code)
        ->and($event->metadata['to_location_code'])->toBe($dock->code);
});

it('sends a mismatched pallet to the bay for its real destination', function () {
    $home = Depot::factory()->create();
    $servedDestination = Depot::factory()->create();
    $actualDestination = Depot::factory()->create();
    $manifest = relocateManifest($home, $servedDestination);
    $correctBay = Location::factory()->create(['type' => LocationType::Bay, 'destination_depot_id' => $actualDestination->getKey()]);
    $pallet = mismatchedPallet($actualDestination);
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson(route('loading.relocate-mismatched', $manifest), relocatePayload($pallet, 'bay'))
        ->assertOk()
        ->assertJsonPath('data.status', 'staged')
        ->assertJsonPath('data.location.code', $correctBay->code);

    expect($pallet->refresh()->current_location_id)->toBe($correctBay->getKey());
});

it('fails clearly when the home depot has no dock configured', function () {
    $home = Depot::factory()->create(['code' => 'MEL']);
    $servedDestination = Depot::factory()->create();
    $manifest = relocateManifest($home, $servedDestination);
    $pallet = mismatchedPallet(Depot::factory()->create());

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.relocate-mismatched', $manifest), relocatePayload($pallet, 'dock'))
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'no_dock_configured')
        ->assertJsonPath('error.details.depot_code', 'MEL');
});

it('fails clearly when the real destination has no bay configured', function () {
    $home = Depot::factory()->create();
    $servedDestination = Depot::factory()->create();
    $actualDestination = Depot::factory()->create(['code' => 'ADL']);
    $manifest = relocateManifest($home, $servedDestination);
    $pallet = mismatchedPallet($actualDestination);

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.relocate-mismatched', $manifest), relocatePayload($pallet, 'bay'))
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'no_bay_for_destination')
        ->assertJsonPath('error.details.destination_code', 'ADL');
});

it('treats a retried relocate request as the same move', function () {
    $home = Depot::factory()->create();
    $servedDestination = Depot::factory()->create();
    $actualDestination = Depot::factory()->create();
    $manifest = relocateManifest($home, $servedDestination);
    Location::factory()->create(['depot_id' => $home->getKey(), 'type' => LocationType::Dock]);
    $pallet = mismatchedPallet($actualDestination);
    $payload = relocatePayload($pallet, 'dock');
    $user = User::factory()->create();

    $this->actingAs($user)->postJson(route('loading.relocate-mismatched', $manifest), $payload)->assertOk();
    $this->actingAs($user)->postJson(route('loading.relocate-mismatched', $manifest), $payload)->assertOk();

    expect(OperationalEvent::query()->count())->toBe(1);
});

it('requires a signed-in user', function () {
    $home = Depot::factory()->create();
    $manifest = relocateManifest($home, Depot::factory()->create());
    $pallet = mismatchedPallet(Depot::factory()->create());

    $this->postJson(route('loading.relocate-mismatched', $manifest), relocatePayload($pallet, 'dock'))
        ->assertUnauthorized();
});

it('rejects an invalid choice', function () {
    $home = Depot::factory()->create();
    $manifest = relocateManifest($home, Depot::factory()->create());
    $pallet = mismatchedPallet(Depot::factory()->create());

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.relocate-mismatched', $manifest), [
            ...relocatePayload($pallet, 'dock'),
            'choice' => 'somewhere_else',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['choice']);
});
