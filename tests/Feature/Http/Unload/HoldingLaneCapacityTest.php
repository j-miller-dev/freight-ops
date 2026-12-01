<?php

use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\HoldingRule;
use App\Models\Location;
use App\Models\User;
use App\Notifications\HoldingLanesFull;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** @return array{destination: Depot, bay: Location, lanes: array<int, Location>} */
function capacityYard(): array
{
    config(['freight.home_depot_code' => 'MEL', 'freight.holding_lane_capacity' => 2]);
    $home = Depot::factory()->create(['code' => 'MEL']);
    $destination = Depot::factory()->create(['code' => 'SYD']);
    HoldingRule::factory()->create(['sender_name' => 'Bulk Co', 'base_lane' => 3]);
    $lanes = [];

    foreach ([2, 3, 4] as $number) {
        $lanes[$number] = Location::factory()->create([
            'depot_id' => $home->getKey(),
            'code' => "HOLD{$number}",
            'type' => LocationType::HoldingArea,
            'lane' => $number,
        ]);
    }

    return [
        'destination' => $destination,
        'bay' => Location::factory()->create([
            'depot_id' => $home->getKey(),
            'code' => 'SYD02',
            'type' => LocationType::Bay,
            'destination_depot_id' => $destination->getKey(),
        ]),
        'lanes' => $lanes,
    ];
}

function bulkPallet(Depot $destination, ?Location $at = null): HandlingUnit
{
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'sender_name' => 'Bulk Co',
        'service_code' => 'STANDARD',
    ]);

    return HandlingUnit::factory()->for($consignment)->create($at === null ? [] : [
        'current_location_id' => $at->getKey(),
        'current_status' => HandlingUnitStatus::Held,
    ]);
}

/** @return array<string, mixed> */
function directionFor(HandlingUnit $pallet): array
{
    return test()->actingAs(User::factory()->create())
        ->postJson(route('unload.direction'), ['barcode' => $pallet->barcode])
        ->assertOk()
        ->json('data');
}

it('skips a full lane and does not offer it', function () {
    $yard = capacityYard();
    bulkPallet($yard['destination'], $yard['lanes'][3]);
    bulkPallet($yard['destination'], $yard['lanes'][3]);

    $direction = directionFor(bulkPallet($yard['destination']));

    expect($direction['bay']['code'])->toBe('HOLD2')
        ->and(collect($direction['alternatives'])->pluck('code')->all())->not->toContain('HOLD3');
});

it('does not count the pallet in hand against its own lane', function () {
    $yard = capacityYard();
    bulkPallet($yard['destination'], $yard['lanes'][3]);
    $second = bulkPallet($yard['destination'], $yard['lanes'][3]);

    expect(directionFor($second)['bay']['code'])->toBe('HOLD3');
});

it('prefers the equally close lane already holding that destination', function () {
    $yard = capacityYard();
    $other = Depot::factory()->create(['code' => 'BNE']);
    // Target lane 3 is full, so lanes 2 and 4 are equally close.
    bulkPallet($other, $yard['lanes'][3]);
    bulkPallet($other, $yard['lanes'][3]);
    bulkPallet($yard['destination'], $yard['lanes'][4]);

    expect(directionFor(bulkPallet($yard['destination']))['bay']['code'])->toBe('HOLD4');
});

it('sends freight to its bay when every lane is full, and tells the scalers once', function () {
    Notification::fake();
    $yard = capacityYard();
    $scaler = User::factory()->scaler()->create();

    foreach ($yard['lanes'] as $lane) {
        bulkPallet($yard['destination'], $lane);
        bulkPallet($yard['destination'], $lane);
    }

    $pallet = bulkPallet($yard['destination']);
    $direction = directionFor($pallet);

    expect($direction['bay']['code'])->toBe('SYD02')
        ->and($direction['reason'])->toContain('Holding lanes are full');

    Notification::assertNothingSent(); // Looking it up is not dropping it.

    $this->actingAs(User::factory()->create())
        ->postJson(route('unload.confirm'), [
            'barcode' => $pallet->barcode,
            'location_id' => $direction['bay']['location_id'],
            'client_event_id' => (string) Str::uuid(),
            'occurred_at' => now()->toIso8601String(),
        ])
        ->assertOk();

    Notification::assertSentToTimes($scaler, HoldingLanesFull::class, 1);
});
