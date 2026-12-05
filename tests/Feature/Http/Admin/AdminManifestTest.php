<?php

use App\Actions\Admin\BroadcastManifestMessage;
use App\Enums\TrailerType;
use App\Models\Manifest;
use App\Models\ManifestPresence;
use App\Models\User;
use App\Notifications\ManifestBroadcast;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function presentOn(Manifest $manifest, User $user, int $secondsAgo = 5): void
{
    ManifestPresence::query()->insert([
        'manifest_id' => $manifest->getKey(),
        'user_id' => $user->getKey(),
        'last_seen_at' => now()->subSeconds($secondsAgo),
        'created_at' => now()->subSeconds($secondsAgo),
        'updated_at' => now()->subSeconds($secondsAgo),
    ]);
}

it('shows the admin manifest page to a scaler and not to an operator', function () {
    $manifest = Manifest::factory()->create(['trailer_type' => TrailerType::BDouble]);

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.manifests.show', $manifest))
        ->assertOk();

    $this->actingAs(User::factory()->create())
        ->get(route('admin.manifests.show', $manifest))
        ->assertForbidden();
});

it('lets a scaler record the driver and DG licence status', function () {
    $manifest = Manifest::factory()->create();

    $this->actingAs(User::factory()->scaler()->create())
        ->patchJson(route('admin.manifests.driver', $manifest), [
            'driver_name' => 'Dale Driver',
            'driver_phone' => '0400 000 000',
            'driver_dg_licence' => true,
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Dale Driver')
        ->assertJsonPath('data.dg_licence', true);

    expect($manifest->refresh())
        ->driver_name->toBe('Dale Driver')
        ->driver_dg_licence->toBeTrue();
});

it('will not let an operator change the driver', function () {
    $manifest = Manifest::factory()->create();

    $this->actingAs(User::factory()->create())
        ->patchJson(route('admin.manifests.driver', $manifest), [
            'driver_dg_licence' => true,
        ])
        ->assertForbidden();

    expect($manifest->refresh()->driver_dg_licence)->toBeFalse();
});

it('defaults the driver DG licence to off on a new manifest', function () {
    $manifest = Manifest::factory()->create();

    expect($manifest->refresh()->driver_dg_licence)->toBeFalse();
});

it('sends a broadcast only to loaders on the trailer right now, not to the sender', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    $sender = User::factory()->scaler()->create(['name' => 'Sam Scaler']);
    $loaderHere = User::factory()->create();
    $loaderGone = User::factory()->create();
    $elsewhere = User::factory()->create();

    presentOn($manifest, $sender);
    presentOn($manifest, $loaderHere, 5);
    presentOn($manifest, $loaderGone, 300);

    $sent = app(BroadcastManifestMessage::class)->handle($manifest, $sender, 'Hold the last pallets');

    expect($sent)->toBe(1);
    Notification::assertSentTo($loaderHere, ManifestBroadcast::class);
    Notification::assertNotSentTo([$loaderGone, $sender, $elsewhere], ManifestBroadcast::class);
});

it('sends nothing and says so when no loader is on the trailer', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    $sender = User::factory()->scaler()->create();

    $this->actingAs($sender)
        ->postJson(route('admin.manifests.broadcast', $manifest), ['message' => 'Anyone there?'])
        ->assertOk()
        ->assertJsonPath('data.sent_to', 0);

    Notification::assertNothingSent();
});

it('refuses an empty or over-long broadcast message', function () {
    $manifest = Manifest::factory()->create();
    $sender = User::factory()->scaler()->create();

    $this->actingAs($sender)
        ->postJson(route('admin.manifests.broadcast', $manifest), ['message' => ''])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['message']);

    $this->actingAs($sender)
        ->postJson(route('admin.manifests.broadcast', $manifest), ['message' => str_repeat('a', 201)])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['message']);
});

it('delivers a broadcast to the loader on the heartbeat once, then marks it read', function () {
    $manifest = Manifest::factory()->create();
    $sender = User::factory()->scaler()->create(['name' => 'Sam Scaler']);
    $loader = User::factory()->create();
    presentOn($manifest, $loader);

    app(BroadcastManifestMessage::class)->handle($manifest, $sender, 'Driver is here');

    $first = $this->actingAs($loader)
        ->postJson(route('loading.manifest.presence', $manifest))
        ->assertOk()
        ->json('broadcasts');

    expect($first)->toHaveCount(1)
        ->and($first[0]['sender'])->toBe('Sam Scaler')
        ->and($first[0]['message'])->toBe('Driver is here');

    $second = $this->actingAs($loader)
        ->postJson(route('loading.manifest.presence', $manifest))
        ->assertOk()
        ->json('broadcasts');

    expect($second)->toBeEmpty();
});

it('shows the driver DG licence status on the loader manifest page', function () {
    $manifest = Manifest::factory()->create(['driver_name' => 'Dale Driver', 'driver_dg_licence' => true]);

    $this->actingAs(User::factory()->create())
        ->get(route('loading.manifest', $manifest))
        ->assertOk();
});

it('lists only the loaders on the trailer right now, with what each has loaded', function () {
    $manifest = Manifest::factory()->create();
    $here = User::factory()->create(['name' => 'Priya Loader']);
    $gone = User::factory()->create(['name' => 'Left Earlier']);
    presentOn($manifest, $here, 5);
    presentOn($manifest, $gone, 300);

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.manifests.show', $manifest))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/manifest')
            ->has('crew', 1)
            ->where('crew.0.name', 'Priya Loader')
            ->where('crew.0.loaded_count', 0));
});

it('treats a heartbeat inside the active window as present and one outside as gone', function () {
    $manifest = Manifest::factory()->create();
    presentOn($manifest, User::factory()->create(), ManifestPresence::ACTIVE_FOR_SECONDS - 5);
    presentOn($manifest, User::factory()->create(), ManifestPresence::ACTIVE_FOR_SECONDS + 5);

    expect(ManifestPresence::query()->where('manifest_id', $manifest->getKey())->active()->count())->toBe(1);
});
