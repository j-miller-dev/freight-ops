<?php

use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Support\Loading\DgWeight;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function declaredPalletOn(Manifest $manifest, ?int $kg, ?string $dgClass, ?int $grossKg = 500): HandlingUnit
{
    $pallet = HandlingUnit::factory()
        ->for(Consignment::factory()->create(['item_count' => 1]))
        ->create(['dg_quantity_kg' => $kg, 'weight_kg' => $grossKg, 'dg_class' => $dgClass]);
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
    ]);

    return $pallet;
}

it('adds up only the dangerous goods pallets on the trailer', function () {
    $manifest = Manifest::factory()->create();
    declaredPalletOn($manifest, 400, '8');
    declaredPalletOn($manifest, 300, '3');
    declaredPalletOn($manifest, 900, null);

    expect(app(DgWeight::class)->for($manifest))
        ->toMatchArray(['kg' => 700, 'undeclared' => 0, 'over' => false]);
});

it('is over only when the total is above the threshold, not at it', function () {
    config(['freight.dg_placard_threshold_kg' => 1000]);
    $atThreshold = Manifest::factory()->create();
    declaredPalletOn($atThreshold, 600, '8');
    declaredPalletOn($atThreshold, 400, '3');
    $above = Manifest::factory()->create();
    declaredPalletOn($above, 600, '8');
    declaredPalletOn($above, 401, '3');

    $weights = app(DgWeight::class);

    expect($weights->for($atThreshold)['over'])->toBeFalse()
        ->and($weights->for($above)['over'])->toBeTrue()
        ->and($weights->for($above)['kg'])->toBe(1001);
});

it('counts dangerous goods pallets with no declared quantity so a low total is not trusted blindly', function () {
    $manifest = Manifest::factory()->create();
    declaredPalletOn($manifest, 500, '8');
    declaredPalletOn($manifest, null, '6.1');
    declaredPalletOn($manifest, null, '3');

    expect(app(DgWeight::class)->for($manifest))
        ->toMatchArray(['kg' => 500, 'undeclared' => 2, 'over' => false]);
});

it('keeps each trailer separate when asked for several at once', function () {
    $heavy = Manifest::factory()->create();
    $light = Manifest::factory()->create();
    $empty = Manifest::factory()->create();
    declaredPalletOn($heavy, 1200, '8');
    declaredPalletOn($light, 80, '8');

    $weights = app(DgWeight::class)->forMany(collect([$heavy, $light, $empty]));

    expect($weights[$heavy->getKey()]['over'])->toBeTrue()
        ->and($weights[$light->getKey()]['kg'])->toBe(80)
        ->and($weights[$light->getKey()]['over'])->toBeFalse()
        ->and($weights[$empty->getKey()])->toMatchArray(['kg' => 0, 'undeclared' => 0, 'over' => false]);
});

it('reads the threshold from config', function () {
    config(['freight.dg_placard_threshold_kg' => 250]);
    $manifest = Manifest::factory()->create();
    declaredPalletOn($manifest, 300, '8');

    expect(app(DgWeight::class)->for($manifest))
        ->toMatchArray(['threshold_kg' => 250, 'over' => true]);
});

it('returns nothing for an empty list of trailers', function () {
    expect(app(DgWeight::class)->forMany(collect()))->toBe([]);
});

it('counts the declared dangerous goods quantity, not the weight of the pallet carrying it', function () {
    $manifest = Manifest::factory()->create();
    // Three heavy pallets, but only 60 kg of dangerous goods between them.
    declaredPalletOn($manifest, 20, '8', grossKg: 900);
    declaredPalletOn($manifest, 20, '3', grossKg: 850);
    declaredPalletOn($manifest, 20, '6.1', grossKg: 880);

    expect(app(DgWeight::class)->for($manifest))
        ->toMatchArray(['kg' => 60, 'over' => false]);
});
