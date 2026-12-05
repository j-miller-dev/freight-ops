<?php

use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use App\Notifications\ManifestOverDgThreshold;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** A DG pallet on $manifest, on its own consignment unless one is given. */
function importDgPallet(Manifest $manifest, string $barcode, ?Consignment $consignment = null, ?int $kg = null): HandlingUnit
{
    $consignment ??= Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['barcode' => $barcode, 'dg_class' => '8', 'dg_quantity_kg' => $kg]);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);

    return $pallet;
}

function importDg(Manifest $manifest, string $rows, ?User $as = null)
{
    return test()->actingAs($as ?? User::factory()->scaler()->create())
        ->postJson(route('admin.manifests.dg-import', $manifest), ['rows' => $rows]);
}

it('sets quantities by barcode and by a connote that has one DG pallet', function () {
    $manifest = Manifest::factory()->create();
    $a = importDgPallet($manifest, 'PAL-A');
    $consignment = Consignment::factory()->create(['item_count' => 1, 'connote_number' => 'CN100']);
    $b = importDgPallet($manifest, 'PAL-B', $consignment);

    importDg($manifest, "barcode,kg\nPAL-A, 250\nCN100, 40 kg")
        ->assertOk()
        ->assertJsonPath('data.updated', 2)
        ->assertJsonPath('data.dg_weight.kg', 290)
        ->assertJsonPath('data.unmatched', [])
        ->assertJsonPath('data.invalid', []);

    expect($a->refresh()->dg_quantity_kg)->toBe(250)
        ->and($b->refresh()->dg_quantity_kg)->toBe(40);
});

it('rounds a fractional quantity up and accepts tabs and semicolons', function () {
    $manifest = Manifest::factory()->create();
    $a = importDgPallet($manifest, 'PAL-A');
    $b = importDgPallet($manifest, 'PAL-B');

    importDg($manifest, "PAL-A\t12.2\nPAL-B;7")->assertOk()->assertJsonPath('data.updated', 2);

    expect($a->refresh()->dg_quantity_kg)->toBe(13)
        ->and($b->refresh()->dg_quantity_kg)->toBe(7);
});

it('reports ambiguous, unmatched and unreadable lines instead of guessing', function () {
    $manifest = Manifest::factory()->create();
    $consignment = Consignment::factory()->create(['item_count' => 2, 'connote_number' => 'CN200']);
    $first = importDgPallet($manifest, 'PAL-1', $consignment);
    $second = importDgPallet($manifest, 'PAL-2', $consignment);

    importDg($manifest, "CN200, 100\nNOPE, 5\nPAL-1, lots")
        ->assertOk()
        ->assertJsonPath('data.updated', 0)
        ->assertJsonPath('data.ambiguous', ['CN200'])
        ->assertJsonPath('data.unmatched', ['NOPE'])
        ->assertJsonPath('data.invalid', ['PAL-1, lots']);

    expect($first->refresh()->dg_quantity_kg)->toBeNull()
        ->and($second->refresh()->dg_quantity_kg)->toBeNull();
});

it('only touches DG pallets on this manifest', function () {
    $manifest = Manifest::factory()->create();
    $other = Manifest::factory()->create();
    $elsewhere = importDgPallet($other, 'PAL-X');

    importDg($manifest, 'PAL-X, 500')
        ->assertOk()
        ->assertJsonPath('data.updated', 0)
        ->assertJsonPath('data.unmatched', ['PAL-X']);

    expect($elsewhere->refresh()->dg_quantity_kg)->toBeNull();
});

it('alerts scalers when the import takes the trailer over the threshold', function () {
    $manifest = Manifest::factory()->create();
    importDgPallet($manifest, 'PAL-A');
    $importer = User::factory()->scaler()->create();
    $other = User::factory()->scaler()->create();

    importDg($manifest, 'PAL-A, 1500', $importer)->assertOk()->assertJsonPath('data.dg_weight.over', true);

    expect($other->notifications()->where('type', ManifestOverDgThreshold::class)->count())->toBe(1);
});

it('needs some lines and keeps loaders out', function () {
    $manifest = Manifest::factory()->create();

    importDg($manifest, '')->assertUnprocessable();

    importDg($manifest, 'PAL-A, 5', User::factory()->create())->assertForbidden();
});
