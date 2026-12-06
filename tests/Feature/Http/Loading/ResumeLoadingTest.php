<?php

use App\Models\Depot;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function resumeFor(string $to): string
{
    return test()->actingAs(User::factory()->create())
        ->getJson(route('loading.resume', ['to' => $to]))
        ->assertOk()
        ->json('data.url');
}

it('takes a loader back to the open trailer they were on', function () {
    $manifest = Manifest::factory()->create(['status' => 'open']);

    expect(resumeFor("/loading/manifests/{$manifest->getKey()}"))->toBe("/loading/manifests/{$manifest->getKey()}");
});

it('takes them to the list for that place when the trailer has closed', function () {
    $sydney = Depot::factory()->create(['code' => 'SYD']);
    $manifest = Manifest::factory()->create(['status' => 'closed']);
    $manifest->destinations()->attach($sydney, ['is_primary' => true]);

    expect(resumeFor("/loading/manifests/{$manifest->getKey()}"))->toBe("/loading/depots/{$sydney->getKey()}");
});

it('keeps a loader on their place list, and falls back to the picker for anything else', function () {
    $sydney = Depot::factory()->create(['code' => 'SYD']);

    expect(resumeFor("/loading/depots/{$sydney->getKey()}"))->toBe("/loading/depots/{$sydney->getKey()}")
        ->and(resumeFor('/loading/manifests/'.fake()->uuid()))->toBe('/loading')
        ->and(resumeFor('/admin/operations'))->toBe('/loading')
        ->and(resumeFor('https://example.com/loading/depots/'.$sydney->getKey()))->toBe('/loading');
});

it('needs a signed-in user', function () {
    $this->getJson(route('loading.resume', ['to' => '/loading']))->assertUnauthorized();
});

it('lists only places with an open trailer today, with how many and the next departure', function () {
    config(['freight.home_depot_code' => 'MEL']);
    $sydney = Depot::factory()->create(['code' => 'SYD']);
    $perth = Depot::factory()->create(['code' => 'PER']);
    Depot::factory()->create(['code' => 'ADL']);
    $soon = Manifest::factory()->create(['status' => 'open', 'departs_at' => now()->addHour()]);
    $later = Manifest::factory()->create(['status' => 'open', 'departs_at' => now()->addHours(3)]);
    $closed = Manifest::factory()->create(['status' => 'closed']);
    $soon->destinations()->attach($sydney, ['is_primary' => true]);
    $later->destinations()->attach($sydney, ['is_primary' => true]);
    $closed->destinations()->attach($perth, ['is_primary' => true]);

    $this->actingAs(User::factory()->create())->get(route('loading.index'))
        ->assertInertia(fn ($page) => $page
            ->has('destinations', 1)
            ->where('destinations.0.code', 'SYD')
            ->where('destinations.0.open_count', 2)
            ->has('destinations.0.next_departs_at'));
});
