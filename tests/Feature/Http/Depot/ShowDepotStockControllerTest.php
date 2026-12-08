<?php

use App\Models\Consignment;
use App\Models\CustomerFlag;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\MustTravel;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('requires a signed-in user', function () {
    $this->getJson(route('loading.in-depot'))->assertUnauthorized();
});

it('groups what is in the home depot by sender, with what needs planning first', function () {
    config(['freight.home_depot_code' => 'MEL']);
    $home = Depot::factory()->create(['code' => 'MEL']);
    $sydney = Depot::factory()->create(['code' => 'SYD']);
    $bay = Location::factory()->create(['depot_id' => $home->getKey(), 'code' => 'SYD02']);
    $elsewhere = Location::factory()->create(['depot_id' => $sydney->getKey()]);

    $consignment = fn (string $sender, string $connote): Consignment => Consignment::factory()->create([
        'destination_depot_id' => $sydney->getKey(),
        'sender_name' => $sender,
        'connote_number' => $connote,
    ]);
    $pieces = fn (Consignment $of, int $count, array $attributes = []) => HandlingUnit::factory()
        ->count($count)
        ->for($of)
        ->sequence(fn ($sequence) => ['piece_number' => $sequence->index + 1])
        ->create($attributes + ['current_location_id' => $bay->getKey(), 'weight_kg' => 100]);

    $pieces($consignment('Many Pallets Co', 'MANY1'), 3);
    $pieces($consignment('Long Tops Co', 'LONG1'), 2, ['length_cm' => 360, 'width_cm' => 90]);
    $pieces($consignment('Chased Co', 'CHASED1'), 1);
    MustTravel::query()->create(['connote_number' => 'CHASED1', 'added_by' => User::factory()->create()->getKey()]);
    CustomerFlag::query()->forceCreate(['sender_name' => 'Chased Co', 'level' => 'priority']);

    // Not counted: already on a trailer, at another depot, or not arrived.
    $gone = $consignment('Gone Co', 'GONE1');
    ManifestItem::factory()->create([
        'manifest_id' => Manifest::factory()->create()->getKey(),
        'handling_unit_id' => $pieces($gone, 1)->first()->getKey(),
    ]);
    $pieces($consignment('Away Co', 'AWAY1'), 1, ['current_location_id' => $elsewhere->getKey()]);
    $pieces($consignment('Coming Co', 'COMING1'), 1, ['current_location_id' => null]);

    $this->actingAs(User::factory()->create())
        ->get(route('loading.in-depot'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('loading/depot-stock')
            ->where('stock.totals.pallets', 6)
            ->where('stock.totals.must_travel', 1)
            ->where('stock.totals.oversize', 2)
            ->where('stock.groups.0.sender_name', 'Chased Co')
            ->where('stock.groups.0.priority', true)
            ->where('stock.groups.1.sender_name', 'Long Tops Co')
            ->where('stock.groups.1.longest_cm', 360)
            ->where('stock.groups.2.sender_name', 'Many Pallets Co')
            ->where('stock.groups.2.pallets', 3)
            ->where('stock.groups.2.weight_kg', 300)
            ->where('stock.groups.2.destination_code', 'SYD')
            ->where('stock.groups.2.locations', [['code' => 'SYD02', 'pallets' => 3]])
            ->has('stock.groups', 3));
});
