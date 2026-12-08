<?php

use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** @param array<string, mixed> $pallet */
function loadedBy(Manifest $manifest, User $loader, array $pallet): void
{
    $unit = HandlingUnit::factory()->create();
    $unit->forceFill($pallet)->save();

    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $unit->getKey(),
        'loaded_by' => $loader->getKey(),
    ]);
}

function headsUp(User $user, Manifest $manifest): mixed
{
    $found = null;

    test()->actingAs($user)
        ->get(route('loading.manifest', $manifest))
        ->assertOk()
        ->assertInertia(function (AssertableInertia $page) use (&$found): void {
            $found = $page->toArray()['props']['heads_up'];
        });

    return $found;
}

it('tells someone joining about bulk class 8 and food that nobody has placed yet', function () {
    $manifest = Manifest::factory()->create();
    $first = User::factory()->create();
    loadedBy($manifest, $first, ['dg_class' => '8', 'ibc_flagged_at' => now()]);
    loadedBy($manifest, $first, ['is_food' => true]);
    // No rule cares about class 9, so it is not worth interrupting anyone for.
    loadedBy($manifest, $first, ['dg_class' => '9']);

    $items = headsUp(User::factory()->create(), $manifest);

    expect(array_column($items, 'key'))->toBe(['8', 'food'])
        ->and($items[0]['ibcs'])->toBe(1)
        ->and($items[0]['units'])->toBe([])
        ->and($items[0]['avoid'])->toBe(['Food']);
});

it('says nothing once the person has been on the trailer', function () {
    $manifest = Manifest::factory()->create();
    loadedBy($manifest, User::factory()->create(), ['dg_class' => '8']);
    $me = User::factory()->create();

    $this->actingAs($me)->postJson(route('loading.manifest.presence', $manifest))->assertOk();

    expect(headsUp($me, $manifest))->toBeNull();
});

it('says nothing about freight the person loaded themselves', function () {
    $manifest = Manifest::factory()->create();
    $me = User::factory()->create();
    loadedBy($manifest, $me, ['dg_class' => '8']);

    expect(headsUp($me, $manifest))->toBeNull();
});
