<?php

use App\Actions\Unload\MoveHandlingUnit;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Enums\ReleaseRunReason;
use App\Enums\ReleaseRunStatus;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\HoldingRule;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ReleaseRun;
use App\Models\User;
use App\Notifications\ReleaseRunLate;
use App\Support\Unload\BayDirection;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** @return array{destination: Depot, lane: Location} */
function autoYard(): array
{
    config(['freight.home_depot_code' => 'MEL']);
    $home = Depot::factory()->create(['code' => 'MEL']);
    $destination = Depot::factory()->create(['code' => 'SYD']);

    return [
        'destination' => $destination,
        'lane' => Location::factory()->create([
            'depot_id' => $home->getKey(),
            'code' => 'HOLD1',
            'type' => LocationType::HoldingArea,
            'lane' => 1,
        ]),
    ];
}

/** Put a pallet in holding at a Melbourne local time. */
function heldAt(string $local, array $yard, ?string $sender = null): HandlingUnit
{
    test()->travelTo(CarbonImmutable::parse($local, 'Australia/Melbourne')->utc());
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $yard['destination']->getKey(),
        'sender_name' => $sender,
    ]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();

    app(MoveHandlingUnit::class)->handle(
        handlingUnit: $pallet,
        direction: new BayDirection($yard['lane'], 'Held', isHolding: true),
        runner: User::factory()->create(),
        clientEventId: (string) Str::uuid(),
        occurredAt: now(),
    );

    return $pallet->refresh();
}

function runDueCheckAt(string $local): void
{
    test()->travelTo(CarbonImmutable::parse($local, 'Australia/Melbourne')->utc());
    test()->artisan('holding-lanes:release-due')->assertSuccessful();
}

it('puts freight on the list when its due day starts, not before', function () {
    $yard = autoYard();
    $pallet = heldAt('2026-11-30 10:00', $yard); // Monday: due Wednesday, listed from 4am Wednesday

    runDueCheckAt('2026-12-02 03:00');
    expect(ReleaseRun::query()->count())->toBe(0);

    runDueCheckAt('2026-12-02 04:30');
    $run = ReleaseRun::query()->firstOrFail();

    expect($run->reason)->toBe(ReleaseRunReason::Due)
        ->and($run->created_by)->toBeNull()
        ->and($run->items()->count())->toBe(1)
        ->and($pallet->refresh()->released_from_hold_at)->not->toBeNull()
        ->and($pallet->released_from_hold_by)->toBeNull();

    runDueCheckAt('2026-12-02 04:35'); // a second check adds nothing
    expect(ReleaseRun::query()->count())->toBe(1);
});

it('treats freight held in the small hours of Friday as Thursday night', function () {
    $yard = autoYard();
    heldAt('2026-12-04 01:00', $yard); // Thursday night: due Friday, listed from 4am Friday

    runDueCheckAt('2026-12-04 03:59');
    expect(ReleaseRun::query()->count())->toBe(0);

    runDueCheckAt('2026-12-04 04:01');
    expect(ReleaseRun::query()->count())->toBe(1);
});

it('keeps weekend freight until Monday', function () {
    $yard = autoYard();
    heldAt('2026-12-04 15:00', $yard); // Friday afternoon

    runDueCheckAt('2026-12-06 12:00');
    expect(ReleaseRun::query()->count())->toBe(0);

    runDueCheckAt('2026-12-07 04:05');
    expect(ReleaseRun::query()->count())->toBe(1);
});

it('lists freight sooner when its sender allows less time', function () {
    $yard = autoYard();
    HoldingRule::factory()->create(['sender_name' => 'Quick Co', 'max_hold_days' => 1]);
    heldAt('2026-11-30 10:00', $yard, 'Quick Co');

    runDueCheckAt('2026-12-01 10:05');

    expect(ReleaseRun::query()->count())->toBe(1);
});

it('lists freight when a trailer to its destination is about to leave', function () {
    $yard = autoYard();
    heldAt('2026-11-30 10:00', $yard);
    $manifest = Manifest::factory()->create(['status' => 'open', 'departs_at' => CarbonImmutable::parse('2026-11-30 11:00', 'Australia/Melbourne')->utc()]);
    DB::table('manifest_destinations')->insert(['manifest_id' => $manifest->getKey(), 'destination_depot_id' => $yard['destination']->getKey()]);

    runDueCheckAt('2026-11-30 09:00');
    expect(ReleaseRun::query()->count())->toBe(0); // two hours away

    runDueCheckAt('2026-11-30 10:30');

    expect(ReleaseRun::query()->firstOrFail()->reason)->toBe(ReleaseRunReason::Trailer);
});

it('does not bring a cancelled run back', function () {
    $yard = autoYard();
    $pallet = heldAt('2026-11-30 10:00', $yard);
    runDueCheckAt('2026-12-02 04:30');
    $run = ReleaseRun::query()->firstOrFail();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('unload.release-runs.cancel', $run))->assertOk();
    runDueCheckAt('2026-12-02 05:00');

    expect(ReleaseRun::query()->where('status', ReleaseRunStatus::Open)->count())->toBe(0)
        ->and($pallet->refresh()->released_from_hold_at)->toBeNull();
});

it('tells the supervisors once when a run misses its deadline', function () {
    $yard = autoYard();
    $scaler = User::factory()->scaler()->create();
    heldAt('2026-11-30 10:00', $yard); // due by 4am Thursday
    runDueCheckAt('2026-12-02 04:30');

    $late = fn (): int => $scaler->notifications()->where('type', ReleaseRunLate::class)->count();

    runDueCheckAt('2026-12-03 03:00');
    expect($late())->toBe(0);

    runDueCheckAt('2026-12-03 04:30');
    runDueCheckAt('2026-12-03 04:35');

    expect($late())->toBe(1);
});

it('lists due freight before a trailer run, and shows why', function () {
    $yard = autoYard();
    $other = Depot::factory()->create(['code' => 'BNE']);
    $pallet = heldAt('2026-11-30 10:00', $yard);
    $bne = heldAt('2026-11-30 10:00', ['destination' => $other] + $yard);
    DB::table('handling_units')->where('id', $bne->getKey())->update(['current_status' => HandlingUnitStatus::Held]);
    $manifest = Manifest::factory()->create(['status' => 'open', 'departs_at' => CarbonImmutable::parse('2026-11-30 10:40', 'Australia/Melbourne')->utc()]);
    DB::table('manifest_destinations')->insert(['manifest_id' => $manifest->getKey(), 'destination_depot_id' => $other->getKey()]);

    runDueCheckAt('2026-11-30 10:15');
    expect(ReleaseRun::query()->count())->toBe(1);

    runDueCheckAt('2026-12-02 04:30');

    $this->actingAs(User::factory()->create())
        ->getJson(route('unload.release-runs'))
        ->assertOk()
        ->assertJsonPath('data.runs.0.destination_code', 'SYD')
        ->assertJsonPath('data.runs.0.due.label', 'Due today');
    expect($pallet->refresh()->released_from_hold_at)->not->toBeNull();
});
