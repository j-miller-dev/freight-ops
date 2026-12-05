<?php

use App\Actions\Loading\AlertManifestOverDgThreshold;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use App\Notifications\ManifestOverDgThreshold;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** A DG pallet on $manifest carrying $kg of declared dangerous goods. */
function dgPalletOnManifest(Manifest $manifest, ?int $kg): HandlingUnit
{
    $pallet = HandlingUnit::factory()
        ->for(Consignment::factory()->create(['item_count' => 1]))
        ->create(['dg_class' => '8', 'dg_quantity_kg' => $kg]);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);

    return $pallet;
}

it('tells scalers, supervisors and admins when a trailer goes over the threshold, but not the person who tipped it', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    dgPalletOnManifest($manifest, 600);
    dgPalletOnManifest($manifest, 500);
    $actor = User::factory()->scaler()->create();
    $otherScaler = User::factory()->scaler()->create();
    $admin = User::factory()->create(['role' => 'admin']);
    $loader = User::factory()->create();

    $sent = app(AlertManifestOverDgThreshold::class)->handle($manifest, $actor);

    expect($sent)->toBeTrue();
    Notification::assertSentTo([$otherScaler, $admin], ManifestOverDgThreshold::class);
    Notification::assertNotSentTo([$actor, $loader], ManifestOverDgThreshold::class);
});

it('stays quiet while the trailer is at or under the threshold', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    dgPalletOnManifest($manifest, 1000);
    User::factory()->scaler()->create();

    expect(app(AlertManifestOverDgThreshold::class)->handle($manifest))->toBeFalse();
    Notification::assertNothingSent();
});

it('does not alert twice for the same trailer', function () {
    $manifest = Manifest::factory()->create();
    dgPalletOnManifest($manifest, 1500);
    $scaler = User::factory()->scaler()->create();

    $action = app(AlertManifestOverDgThreshold::class);
    $action->handle($manifest);
    $second = $action->handle($manifest);

    expect($second)->toBeFalse()
        ->and($scaler->notifications()->where('type', ManifestOverDgThreshold::class)->count())->toBe(1);
});

it('alerts when a scaler enters the quantity that tips the trailer over', function () {
    $manifest = Manifest::factory()->create();
    $pallet = dgPalletOnManifest($manifest, null);
    $actor = User::factory()->scaler()->create();
    $other = User::factory()->scaler()->create();

    $this->actingAs($actor)
        ->patchJson(route('admin.manifests.dg-quantity', [$manifest, $pallet]), ['dg_quantity_kg' => 1200])
        ->assertOk();

    expect($other->notifications()->where('type', ManifestOverDgThreshold::class)->count())->toBe(1)
        ->and($actor->notifications()->where('type', ManifestOverDgThreshold::class)->count())->toBe(0);
});
