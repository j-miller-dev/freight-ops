<?php

use App\Models\Manifest;
use App\Models\Trailer;
use App\Models\User;
use App\Notifications\ManifestDepartureAtRisk;
use Carbon\CarbonInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function atRiskManifest(?CarbonInterface $departsAt = null): Manifest
{
    $trailer = Trailer::factory()->create(['name' => 'F-Ops 9']);

    return Manifest::factory()->create([
        'status' => 'open',
        'loading_finished_at' => null,
        'trailer_id' => $trailer->getKey(),
        'departs_at' => $departsAt ?? now()->addMinutes(10),
    ]);
}

it('alerts scalers, supervisors and admins about a trailer close to departure', function () {
    Notification::fake();
    atRiskManifest();
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $operator = User::factory()->create();

    $this->artisan('manifests:alert-at-risk')->assertSuccessful();

    Notification::assertSentTo([$scaler, $supervisor, $admin], ManifestDepartureAtRisk::class);
    Notification::assertNotSentTo([$operator], ManifestDepartureAtRisk::class);
});

it('does not alert about a manifest that is not yet close to departure', function () {
    Notification::fake();
    atRiskManifest(now()->addHours(2));
    User::factory()->scaler()->create();

    $this->artisan('manifests:alert-at-risk')->assertSuccessful();

    Notification::assertNothingSent();
});

it('does not alert about a manifest that has already finished loading', function () {
    Notification::fake();
    $manifest = atRiskManifest();
    $manifest->loading_finished_at = now();
    $manifest->save();
    User::factory()->scaler()->create();

    $this->artisan('manifests:alert-at-risk')->assertSuccessful();

    Notification::assertNothingSent();
});

it('only alerts once for the same departure time', function () {
    $scaler = User::factory()->scaler()->create();
    atRiskManifest();

    $this->artisan('manifests:alert-at-risk')->assertSuccessful();
    $this->artisan('manifests:alert-at-risk')->assertSuccessful();

    expect($scaler->notifications()->where('type', ManifestDepartureAtRisk::class)->count())->toBe(1);
});

it('alerts again when the departure time is pushed back', function () {
    $scaler = User::factory()->scaler()->create();
    $manifest = atRiskManifest();

    $this->artisan('manifests:alert-at-risk')->assertSuccessful();

    $manifest->departs_at = now()->addMinutes(20);
    $manifest->save();

    $this->artisan('manifests:alert-at-risk')->assertSuccessful();

    expect($scaler->notifications()->where('type', ManifestDepartureAtRisk::class)->count())->toBe(2);
});
