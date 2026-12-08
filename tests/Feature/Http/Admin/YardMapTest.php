<?php

use App\Enums\LocationType;
use App\Models\Depot;
use App\Models\Location;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

beforeEach(function () {
    config(['freight.home_depot_code' => 'MEL']);
    $this->home = Depot::factory()->create(['code' => 'MEL']);
    $this->sydney = Depot::factory()->create(['code' => 'SYD', 'name' => 'Sydney']);
    $this->adelaide = Depot::factory()->create(['code' => 'ADL', 'name' => 'Adelaide']);
});

/** A bay at the home depot. */
function yardBay(string $code, ?Depot $destination = null, array $attributes = []): Location
{
    return Location::factory()->create([
        'depot_id' => test()->home->getKey(),
        'code' => $code,
        'type' => LocationType::Bay,
        'destination_depot_id' => $destination?->getKey(),
        ...$attributes,
    ]);
}

it('shows runners the yard with the bays and the destinations they take', function () {
    yardBay('SYD02', $this->sydney, ['name' => 'Sydney bay', 'map_row' => 1, 'map_col' => 2]);
    yardBay('OLD', $this->adelaide, ['is_active' => false]);

    $this->actingAs(User::factory()->create())
        ->get(route('unload.map'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('unload/map')
            ->has('areas', 1)
            ->where('areas.0.code', 'SYD02')
            ->where('areas.0.destination_code', 'SYD')
            ->where('areas.0.row', 1)
            ->has('destinations', 1)
            ->where('destinations.0.code', 'SYD'));
});

it('lets a scaler move a bay and re-point it at another destination', function () {
    $bay = yardBay('B1', $this->sydney);

    $this->actingAs(User::factory()->scaler()->create())
        ->patchJson(route('admin.yard-map.update', $bay), [
            'destination_depot_id' => $this->adelaide->getKey(),
            'map_row' => 3,
            'map_col' => 4,
            'map_note' => 'Past the scaler hut',
        ])
        ->assertOk();

    $bay->refresh();
    expect($bay->destination_depot_id)->toBe($this->adelaide->getKey())
        ->and($bay->map_row)->toBe(3)
        ->and($bay->map_col)->toBe(4)
        ->and($bay->map_note)->toBe('Past the scaler hut');
});

it('refuses to send one destination to two bays', function () {
    yardBay('B1', $this->sydney);
    $second = yardBay('B2');

    $this->actingAs(User::factory()->scaler()->create())
        ->patchJson(route('admin.yard-map.update', $second), ['destination_depot_id' => $this->sydney->getKey()])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'destination_already_has_a_bay');

    expect($second->refresh()->destination_depot_id)->toBeNull();
});

it('refuses two areas in the same map cell and a half-set position', function () {
    yardBay('B1', null, ['map_row' => 1, 'map_col' => 1]);
    $second = yardBay('B2');
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)
        ->patchJson(route('admin.yard-map.update', $second), ['map_row' => 1, 'map_col' => 1])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'map_cell_taken');

    $this->actingAs($scaler)
        ->patchJson(route('admin.yard-map.update', $second), ['map_row' => 2])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'incomplete_position');
});

it('does not let a non-bay take a destination', function () {
    $lane = Location::factory()->create([
        'depot_id' => $this->home->getKey(),
        'type' => LocationType::HoldingArea,
    ]);

    $this->actingAs(User::factory()->scaler()->create())
        ->patchJson(route('admin.yard-map.update', $lane), ['destination_depot_id' => $this->sydney->getKey()])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'only_bays_take_a_destination');
});

it('lets a scaler add a bay and refuses a duplicate code', function () {
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)
        ->postJson(route('admin.yard-map.store'), ['code' => 'adl01', 'name' => 'Adelaide bay', 'type' => 'bay'])
        ->assertCreated();

    expect(Location::query()->where('code', 'ADL01')->value('type'))->toBe(LocationType::Bay);

    $this->actingAs($scaler)
        ->postJson(route('admin.yard-map.store'), ['code' => 'ADL01', 'name' => 'Again', 'type' => 'bay'])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'code_taken');
});

it('keeps the yard map editor to scalers, supervisors and admins', function () {
    $bay = yardBay('B1');

    $this->actingAs(User::factory()->create())
        ->get(route('admin.yard-map'))
        ->assertForbidden();

    $this->actingAs(User::factory()->create())
        ->patchJson(route('admin.yard-map.update', $bay), ['map_note' => 'x'])
        ->assertForbidden();

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.yard-map'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/yard-map'));
});

it('swaps two areas when one is moved onto the other', function () {
    $mover = yardBay('B1', attributes: ['map_row' => 1, 'map_col' => 1]);
    $other = yardBay('B2', attributes: ['map_row' => 2, 'map_col' => 3]);

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('admin.yard-map.move', $mover), ['row' => 2, 'col' => 3])
        ->assertOk();

    expect([$mover->refresh()->map_row, $mover->map_col])->toBe([2, 3])
        ->and([$other->refresh()->map_row, $other->map_col])->toBe([1, 1]);
});

it('takes an area off the map, and refuses half a position or a loader', function () {
    $bay = yardBay('B1', attributes: ['map_row' => 1, 'map_col' => 1]);

    $this->actingAs(User::factory()->create())
        ->postJson(route('admin.yard-map.move', $bay), ['row' => null, 'col' => null])
        ->assertForbidden();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('admin.yard-map.move', $bay), ['row' => 2, 'col' => null])
        ->assertUnprocessable();

    $this->postJson(route('admin.yard-map.move', $bay), ['row' => null, 'col' => null])->assertOk();

    expect($bay->refresh()->map_row)->toBeNull();
});
