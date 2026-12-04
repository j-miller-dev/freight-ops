<?php

use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\Trailer;
use App\Models\User;
use App\Support\Loading\ManifestEquipmentCounts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('redirects a guest to login', function () {
    $manifest = Manifest::factory()->create();

    test()->get(route('loading.manifest.movement-summary', $manifest))
        ->assertRedirect(route('login'));
});

it('shows origin, destination, trailer, equipment, pallet count and dispatch times', function () {
    $origin = Depot::factory()->create(['code' => 'MEL', 'name' => 'Melbourne']);
    $destination = Depot::factory()->create(['code' => 'SYD', 'name' => 'Sydney']);
    $trailer = Trailer::factory()->create(['name' => 'F-Ops 5', 'registration' => 'ABC123']);
    $manifest = Manifest::factory()->create([
        'manifest_number' => 'MEL-SYD-261204-5',
        'depot_id' => $origin->getKey(),
        'trailer_id' => $trailer->getKey(),
        'loading_finished_at' => now(),
        'status' => 'closed',
        'closed_at' => now(),
    ]);
    $manifest->destinations()->attach($destination, ['is_primary' => true]);
    $manifest->equipment()->create(['item' => ManifestEquipmentCounts::items()[0]['key'], 'quantity' => 4]);

    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);

    test()->actingAs(User::factory()->create())
        ->get(route('loading.manifest.movement-summary', $manifest))
        ->assertInertia(fn (Assert $page) => $page->component('loading/movement-summary')
            ->where('summary.manifest_number', 'MEL-SYD-261204-5')
            ->where('summary.origin_code', 'MEL')
            ->where('summary.destination_code', 'SYD')
            ->where('summary.trailer_label', 'F-Ops 5-ABC123')
            ->where('summary.pallet_count', 1)
            ->where('summary.status', 'closed')
            ->whereNot('summary.loading_finished_at', null)
            ->whereNot('summary.dispatched_at', null));
});

it('lists dangerous goods with their trailer position', function () {
    $manifest = Manifest::factory()->create();
    $consignment = Consignment::factory()->create(['connote_number' => 'CN-DG-1']);
    $pallet = HandlingUnit::factory()->for($consignment)->create([
        'dg_class' => '8',
        'un_number' => 'UN1760',
        'proper_shipping_name' => 'Corrosive liquid, n.o.s.',
    ]);
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
        'trailer_unit' => 1,
        'trailer_row' => 2,
        'trailer_side' => 'D',
        'trailer_level' => 1,
    ]);

    test()->actingAs(User::factory()->create())
        ->get(route('loading.manifest.movement-summary', $manifest))
        ->assertInertia(fn (Assert $page) => $page->component('loading/movement-summary')
            ->where('summary.dg_items.0.connote_number', 'CN-DG-1')
            ->where('summary.dg_items.0.dg_class', '8')
            ->where('summary.dg_items.0.position.unit', 1)
            ->where('summary.dg_items.0.position.side', 'Driver side')
            ->where('summary.dg_items.0.position.level', 'Floor'));
});
