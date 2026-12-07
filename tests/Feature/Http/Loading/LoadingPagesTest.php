<?php

use App\Models\Depot;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('redirects guests away from the loading pages', function () {
    $depot = Depot::factory()->create();
    $manifest = Manifest::factory()->create();

    $this->get(route('loading.depot', $depot))->assertRedirect(route('login'));
    $this->get(route('loading.manifest', $manifest))->assertRedirect(route('login'));
});

it('renders the manifest picker for an active depot', function () {
    $depot = Depot::factory()->create(['is_active' => true]);

    $this->actingAs(User::factory()->create())
        ->get(route('loading.depot', $depot))
        ->assertInertia(fn (Assert $page) => $page
            ->component('loading/depot')
            ->where('destination.id', $depot->getKey())
            ->where('destination.code', $depot->code));
});

it('returns 404 for an inactive depot', function () {
    $depot = Depot::factory()->create(['is_active' => false]);

    $this->actingAs(User::factory()->create())
        ->get(route('loading.depot', $depot))
        ->assertNotFound();
});

it('renders the scan page with the manifest and its primary destination', function () {
    $user = User::factory()->create();
    $primary = Depot::factory()->create();
    $secondary = Depot::factory()->create();
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $manifest->destinations()->attach($secondary, ['is_primary' => false]);
    $manifest->destinations()->attach($primary, ['is_primary' => true]);

    $this->actingAs($user)
        ->get(route('loading.manifest', $manifest))
        ->assertInertia(fn (Assert $page) => $page
            ->component('loading/manifest')
            ->where('manifest.id', $manifest->getKey())
            ->where('manifest.status', 'open')
            ->where('manifest.manifest_items_count', 0)
            ->where('destination.id', $primary->getKey())
            ->where('loader.id', $user->getKey()));
});

it('offers places that have an open trailer from today or yesterday, not older', function () {
    $this->travelTo('2026-12-07 01:00:00'); // midday Monday at the depot
    $today = Depot::factory()->create();
    $closed = Depot::factory()->create();
    $yesterday = Depot::factory()->create();
    $stale = Depot::factory()->create();
    Depot::factory()->create();

    foreach ([[$today, 'open', '2026-12-07'], [$closed, 'closed', '2026-12-07'], [$yesterday, 'open', '2026-12-06'], [$stale, 'open', '2026-12-05']] as [$depot, $status, $date]) {
        Manifest::factory()->create(['status' => $status, 'service_date' => $date])
            ->destinations()->attach($depot, ['is_primary' => true]);
    }

    $this->actingAs(User::factory()->create())
        ->get(route('loading.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('destinations', 2)
            ->where('destinations', fn ($destinations) => collect($destinations)->pluck('id')->sort()->values()->all()
                === collect([$today->getKey(), $yesterday->getKey()])->sort()->values()->all()));
});
