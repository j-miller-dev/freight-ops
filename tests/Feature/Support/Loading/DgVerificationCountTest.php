<?php

use App\Actions\Loading\VerifyHandlingUnitDg;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use App\Support\Loading\DgVerificationCount;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function dgPalletOn(Manifest $manifest): HandlingUnit
{
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['dg_class' => '8']);
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
        'loaded_at' => now(),
    ]);

    return $pallet;
}

it('returns zero totals for a manifest with no empty list', function () {
    expect(app(DgVerificationCount::class)->forMany(collect()))->toBe([]);
});

it('returns zero totals for manifests with no dg freight', function () {
    $manifest = Manifest::factory()->create();

    expect(app(DgVerificationCount::class)->forMany(collect([$manifest])))
        ->toBe([$manifest->getKey() => ['total' => 0, 'verified' => 0]]);
});

it('counts dg pallets and verifications separately per manifest, matching the single-manifest count', function () {
    $scaler = User::factory()->scaler()->create();

    $manifestA = Manifest::factory()->create();
    $palletA1 = dgPalletOn($manifestA);
    dgPalletOn($manifestA);
    app(VerifyHandlingUnitDg::class)->handle($palletA1, $scaler, now());

    $manifestB = Manifest::factory()->create();
    dgPalletOn($manifestB);

    $results = app(DgVerificationCount::class)->forMany(collect([$manifestA, $manifestB]));

    expect($results[$manifestA->getKey()])->toBe(['total' => 2, 'verified' => 1])
        ->and($results[$manifestB->getKey()])->toBe(['total' => 1, 'verified' => 0])
        ->and($results[$manifestA->getKey()])->toBe(app(DgVerificationCount::class)->for($manifestA))
        ->and($results[$manifestB->getKey()])->toBe(app(DgVerificationCount::class)->for($manifestB));
});

it('does not count a verification from before this stint on the manifest', function () {
    $scaler = User::factory()->scaler()->create();
    $manifest = Manifest::factory()->create();
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['dg_class' => '8']);

    app(VerifyHandlingUnitDg::class)->handle($pallet, $scaler, now()->subDay());
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
        'loaded_at' => now(),
    ]);

    $results = app(DgVerificationCount::class)->forMany(collect([$manifest]));

    expect($results[$manifest->getKey()])->toBe(['total' => 1, 'verified' => 0]);
});
