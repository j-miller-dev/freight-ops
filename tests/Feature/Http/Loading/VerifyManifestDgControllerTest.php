<?php

use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** @return array{0: Manifest, 1: HandlingUnit} */
function verifyDgFixture(?string $dgClass = '8'): array
{
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['dg_class' => $dgClass]);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);

    return [$manifest, $pallet];
}

it('verifies a DG pallet for a scaler, supervisor and admin, but not an operator', function () {
    [$manifest, $pallet] = verifyDgFixture();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.verify-dg', [$manifest, $pallet]))
        ->assertForbidden();

    foreach (['scaler', 'supervisor', 'admin'] as $role) {
        [$manifest, $pallet] = verifyDgFixture();

        test()->actingAs(User::factory()->create(['role' => $role]))
            ->postJson(route('loading.manifest.verify-dg', [$manifest, $pallet]))
            ->assertOk()
            ->assertJsonPath('data.verified', true);
    }
});

it('rejects a pallet that is not on this manifest', function () {
    [$manifest] = verifyDgFixture();
    $elsewhere = HandlingUnit::factory()->create(['dg_class' => '8']);

    test()->actingAs(User::factory()->scaler()->create())
        ->postJson(route('loading.manifest.verify-dg', [$manifest, $elsewhere]))
        ->assertNotFound();
});

it('rejects a pallet that is not dangerous goods', function () {
    [$manifest, $pallet] = verifyDgFixture(dgClass: null);

    test()->actingAs(User::factory()->scaler()->create())
        ->postJson(route('loading.manifest.verify-dg', [$manifest, $pallet]))
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'handling_unit_not_dg');
});

it('rejects a guest', function () {
    [$manifest, $pallet] = verifyDgFixture();

    test()->postJson(route('loading.manifest.verify-dg', [$manifest, $pallet]))
        ->assertUnauthorized();
});

it('shows up as verified in the manifest summary afterward', function () {
    [$manifest, $pallet] = verifyDgFixture();
    $scaler = User::factory()->scaler()->create();

    test()->actingAs($scaler)
        ->postJson(route('loading.manifest.verify-dg', [$manifest, $pallet]))
        ->assertOk();

    $summary = test()->actingAs($scaler)
        ->getJson(route('loading.manifest.summary', $manifest))
        ->assertOk()
        ->json('data');

    expect($summary['dg_total'])->toBe(1)
        ->and($summary['dg_verified_count'])->toBe(1)
        ->and(collect($summary['dg_items'])->firstWhere('id', $pallet->getKey()))
        ->toMatchArray(['verified' => true, 'verified_by' => $scaler->name]);
});
