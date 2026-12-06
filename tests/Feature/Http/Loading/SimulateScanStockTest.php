<?php

use App\Models\Depot;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function simulateManifest(): Manifest
{
    $destination = Depot::factory()->create(['code' => 'CBR']);
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $manifest->destinations()->attach($destination, ['is_primary' => true]);

    return $manifest;
}

it('makes more test freight on the spot on a demo site that has run out', function () {
    config(['freight.demo_data' => true]);
    $manifest = simulateManifest();

    $this->actingAs(User::factory()->create())
        ->getJson(route('loading.simulate-scan', $manifest))
        ->assertOk()
        ->assertJsonStructure(['data' => ['barcode', 'connote_number', 'piece_number', 'destination_depot_id']]);
});

it('says plainly that the test freight is used up when it is not a demo site', function () {
    config(['freight.demo_data' => false]);
    $manifest = simulateManifest();

    $this->actingAs(User::factory()->create())
        ->getJson(route('loading.simulate-scan', $manifest))
        ->assertNotFound()
        ->assertJsonPath('error.message', 'No test freight is left for this trailer. More is added every hour.');
});
