<?php

use App\Actions\Loading\AlertFoodNearDangerousGoods;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use App\Notifications\FoodNearDangerousGoods;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function putOnManifest(Manifest $manifest, array $unitAttributes): HandlingUnit
{
    $unit = HandlingUnit::factory()->create($unitAttributes);
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $unit->getKey(),
    ]);

    return $unit;
}

it('alerts scalers, supervisors and admins once food and a clashing dg class share a manifest', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    putOnManifest($manifest, ['is_food' => true]);
    putOnManifest($manifest, ['dg_class' => '8']);
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $operator = User::factory()->create();
    $loader = User::factory()->create();

    app(AlertFoodNearDangerousGoods::class)->handle($manifest, $loader);

    Notification::assertSentTo([$scaler, $supervisor, $admin], FoodNearDangerousGoods::class);
    Notification::assertNotSentTo([$operator], FoodNearDangerousGoods::class);
});

it('excludes the acting loader from the alert', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    putOnManifest($manifest, ['is_food' => true]);
    putOnManifest($manifest, ['dg_class' => '6.1']);
    $loader = User::factory()->scaler()->create();

    app(AlertFoodNearDangerousGoods::class)->handle($manifest, $loader);

    Notification::assertNotSentTo([$loader], FoodNearDangerousGoods::class);
});

it('does not alert when only food is on the manifest', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    putOnManifest($manifest, ['is_food' => true]);
    $scaler = User::factory()->scaler()->create();

    app(AlertFoodNearDangerousGoods::class)->handle($manifest, User::factory()->create());

    Notification::assertNotSentTo([$scaler], FoodNearDangerousGoods::class);
});

it('does not alert when the dg class on the manifest does not clash with food', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    putOnManifest($manifest, ['is_food' => true]);
    putOnManifest($manifest, ['dg_class' => '3']);
    $scaler = User::factory()->scaler()->create();

    app(AlertFoodNearDangerousGoods::class)->handle($manifest, User::factory()->create());

    Notification::assertNotSentTo([$scaler], FoodNearDangerousGoods::class);
});

it('only alerts once for the same manifest', function () {
    $scaler = User::factory()->scaler()->create();
    $manifest = Manifest::factory()->create();
    putOnManifest($manifest, ['is_food' => true]);
    putOnManifest($manifest, ['dg_class' => '8']);
    $loader = User::factory()->create();

    app(AlertFoodNearDangerousGoods::class)->handle($manifest, $loader);
    app(AlertFoodNearDangerousGoods::class)->handle($manifest, $loader);

    expect($scaler->notifications()->where('type', FoodNearDangerousGoods::class)->count())->toBe(1);
});
