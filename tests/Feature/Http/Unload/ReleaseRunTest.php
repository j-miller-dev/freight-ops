<?php

use App\Actions\Unload\MoveHandlingUnit;
use App\Enums\LocationType;
use App\Enums\ReleaseRunStatus;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\ReleaseRun;
use App\Models\User;
use App\Support\Unload\BayDirection;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** @return array{home: Depot, lane: Location} */
function releaseYard(): array
{
    config(['freight.home_depot_code' => 'MEL']);
    $home = Depot::factory()->create(['code' => 'MEL']);

    return [
        'home' => $home,
        'lane' => Location::factory()->create([
            'depot_id' => $home->getKey(),
            'code' => 'HOLD1',
            'type' => LocationType::HoldingArea,
            'lane' => 1,
        ]),
    ];
}

/** A destination depot with its bay at the home depot. */
function releaseDestination(Depot $home, string $code): Location
{
    $destination = Depot::factory()->create(['code' => $code]);

    return Location::factory()->create([
        'depot_id' => $home->getKey(),
        'code' => $code.'02',
        'type' => LocationType::Bay,
        'destination_depot_id' => $destination->getKey(),
    ]);
}

function putDown(HandlingUnit $pallet, Location $at, bool $holding): void
{
    app(MoveHandlingUnit::class)->handle(
        handlingUnit: $pallet,
        direction: new BayDirection($at, 'Test move', isHolding: $holding),
        runner: User::factory()->create(),
        clientEventId: (string) Str::uuid(),
        occurredAt: now(),
    );
}

function heldFor(Location $bay, Location $lane): HandlingUnit
{
    $consignment = Consignment::factory()->create(['destination_depot_id' => $bay->destination_depot_id]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    putDown($pallet, $lane, holding: true);

    return $pallet->refresh();
}

function releaseLane(Location $lane): void
{
    test()->actingAs(User::factory()->scaler()->create())
        ->postJson(route('unload.release-runs.store'), ['location_id' => $lane->getKey()])
        ->assertOk();
}

it('releases a lane into one run per destination', function () {
    $yard = releaseYard();
    $sydney = releaseDestination($yard['home'], 'SYD');
    $brisbane = releaseDestination($yard['home'], 'BNE');
    heldFor($sydney, $yard['lane']);
    heldFor($sydney, $yard['lane']);
    $pallet = heldFor($brisbane, $yard['lane']);

    releaseLane($yard['lane']);
    releaseLane($yard['lane']); // a second tap adds nothing

    expect(ReleaseRun::query()->count())->toBe(2)
        ->and(ReleaseRun::query()->withCount('items')->get()->pluck('items_count')->sort()->values()->all())->toBe([1, 2])
        ->and($pallet->refresh()->released_from_hold_at)->not->toBeNull();
});

it('releases one destination only', function () {
    $yard = releaseYard();
    $sydney = releaseDestination($yard['home'], 'SYD');
    heldFor($sydney, $yard['lane']);
    $other = heldFor(releaseDestination($yard['home'], 'BNE'), $yard['lane']);

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('unload.release-runs.store'), ['destination_depot_id' => $sydney->destination_depot_id])
        ->assertOk()
        ->assertJsonPath('data.released', 1);

    expect($other->refresh()->released_from_hold_at)->toBeNull();
});

it('does not let a runner release a lane', function () {
    $yard = releaseYard();

    $this->actingAs(User::factory()->create())
        ->postJson(route('unload.release-runs.store'), ['location_id' => $yard['lane']->getKey()])
        ->assertForbidden();
});

it('dates the run by when the freight was put in holding, and names the working day', function () {
    $yard = releaseYard();
    $sydney = releaseDestination($yard['home'], 'SYD');
    // Friday morning in Melbourne: due Monday, whose day ends 4am Tuesday.
    $this->travelTo(CarbonImmutable::parse('2026-12-04 10:00', 'Australia/Melbourne')->utc());
    heldFor($sydney, $yard['lane']);
    releaseLane($yard['lane']);

    expect(ReleaseRun::query()->firstOrFail()->due_at?->toIso8601String())->toBe('2026-12-07T17:00:00+00:00');

    $this->travelTo(CarbonImmutable::parse('2026-12-07 09:00', 'Australia/Melbourne')->utc());

    $this->actingAs(User::factory()->create())
        ->getJson(route('unload.release-runs'))
        ->assertJsonPath('data.runs.0.due.label', 'Must leave today')
        ->assertJsonPath('data.runs.0.destination_code', 'SYD')
        ->assertJsonPath('data.runs.0.lanes', ['HOLD1']);
});

it('lets only three runners take released freight at once', function () {
    $yard = releaseYard();
    heldFor(releaseDestination($yard['home'], 'SYD'), $yard['lane']);
    releaseLane($yard['lane']);
    $run = ReleaseRun::query()->firstOrFail();
    $runners = User::factory()->count(4)->create();

    foreach ($runners->take(3) as $runner) {
        $this->actingAs($runner)->postJson(route('unload.release-runs.join', $run))->assertOk();
    }

    // Joining again is not a second place.
    $this->actingAs($runners[0])->postJson(route('unload.release-runs.join', $run))
        ->assertOk()
        ->assertJsonPath('data.places.taken', 3);

    $this->actingAs($runners[3])->postJson(route('unload.release-runs.join', $run))
        ->assertStatus(409)
        ->assertJsonPath('error.code', 'release_run_full');

    $this->actingAs($runners[0])->postJson(route('unload.release-runs.leave', $run))->assertOk();
    $this->actingAs($runners[3])->postJson(route('unload.release-runs.join', $run))->assertOk();
});

it('frees the place of a runner who has stopped scanning', function () {
    $yard = releaseYard();
    heldFor(releaseDestination($yard['home'], 'SYD'), $yard['lane']);
    releaseLane($yard['lane']);
    $run = ReleaseRun::query()->firstOrFail();

    foreach (User::factory()->count(3)->create() as $runner) {
        $this->actingAs($runner)->postJson(route('unload.release-runs.join', $run))->assertOk();
    }

    $this->travel(31)->minutes();

    $this->actingAs(User::factory()->create())
        ->postJson(route('unload.release-runs.join', $run))
        ->assertOk()
        ->assertJsonPath('data.places.taken', 1);
});

it('ticks pallets off as they reach the bay and closes the run on the last one', function () {
    $yard = releaseYard();
    $sydney = releaseDestination($yard['home'], 'SYD');
    $first = heldFor($sydney, $yard['lane']);
    $second = heldFor($sydney, $yard['lane']);
    releaseLane($yard['lane']);
    $run = ReleaseRun::query()->firstOrFail();

    putDown($first, $sydney, holding: false);

    expect($run->refresh()->status)->toBe(ReleaseRunStatus::Open)
        ->and($run->items()->whereNull('moved_at')->count())->toBe(1);

    putDown($second, $sydney, holding: false);

    expect($run->refresh()->status)->toBe(ReleaseRunStatus::Done)
        ->and($run->completed_at)->not->toBeNull();

    $this->actingAs(User::factory()->create())
        ->postJson(route('unload.release-runs.join', $run))
        ->assertStatus(409)
        ->assertJsonPath('error.code', 'release_run_closed');
});

it('puts a single released pallet on a run too', function () {
    $yard = releaseYard();
    $pallet = heldFor(releaseDestination($yard['home'], 'SYD'), $yard['lane']);

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('unload.pallets.release', $pallet))
        ->assertOk();

    expect(ReleaseRun::query()->firstOrFail()->items()->count())->toBe(1);
});

it('cancels a run and puts unmoved pallets back on hold', function () {
    $yard = releaseYard();
    $sydney = releaseDestination($yard['home'], 'SYD');
    $moved = heldFor($sydney, $yard['lane']);
    $waiting = heldFor($sydney, $yard['lane']);
    releaseLane($yard['lane']);
    $run = ReleaseRun::query()->firstOrFail();
    putDown($moved, $sydney, holding: false);

    $this->actingAs(User::factory()->create())
        ->postJson(route('unload.release-runs.cancel', $run))
        ->assertForbidden();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('unload.release-runs.cancel', $run))
        ->assertOk()
        ->assertJsonPath('data.runs', []);

    expect($run->refresh()->status)->toBe(ReleaseRunStatus::Cancelled)
        ->and($waiting->refresh()->released_from_hold_at)->toBeNull();

    // The cancelled run does not stop the pallet being released again.
    releaseLane($yard['lane']);
    putDown($waiting, $sydney, holding: false);

    expect($run->refresh()->status)->toBe(ReleaseRunStatus::Cancelled)
        ->and(ReleaseRun::query()->where('status', ReleaseRunStatus::Done)->count())->toBe(1);
});
