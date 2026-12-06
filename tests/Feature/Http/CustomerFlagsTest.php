<?php

use App\Enums\EventType;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\CustomerFlag;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\OperationalEvent;
use App\Models\User;
use App\Support\Priority\PriorityCalculator;
use App\Support\Priority\PriorityFacts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function flagFreight(string $sender, string $connote, int $waitingHours): array
{
    $destination = Depot::factory()->create();
    $manifest = Manifest::factory()->create(['status' => 'open', 'departs_at' => now()->addHours(10)]);
    $manifest->destinations()->attach($destination, ['is_primary' => true]);
    $bay = Location::factory()->create(['type' => LocationType::Bay, 'destination_depot_id' => $destination->getKey()]);
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(), 'item_count' => 1, 'service_code' => 'STANDARD',
        'sender_name' => $sender, 'connote_number' => $connote,
    ]);
    $unit = HandlingUnit::factory()->for($consignment)->create(['current_status' => HandlingUnitStatus::Staged, 'current_location_id' => $bay->getKey()]);
    OperationalEvent::factory()->create([
        'handling_unit_id' => $unit->getKey(),
        'event_type' => EventType::Received,
        'occurred_at' => now()->subHours($waitingHours),
    ]);

    return [$manifest, $consignment];
}

it('adds points for a priority customer and takes some off stock freight', function () {
    $score = fn (?string $level) => (new PriorityCalculator)->score(new PriorityFacts('STANDARD', 600, 4, 0, 0, 0, $level));

    expect($score('priority')->score)->toBe($score(null)->score + 25)
        ->and($score('priority')->reasons)->toContain('Priority customer')
        ->and($score('can_wait')->score)->toBeLessThan($score(null)->score)
        ->and($score('can_wait')->reasons)->toContain('Stock freight: can wait');
});

it('lets a scaler give a customer a priority flag, change it and take it off', function () {
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)->post(route('admin.flags.store'), ['sender_name' => ' Acme Foods ', 'level' => 'priority'])->assertRedirect();
    $flag = CustomerFlag::query()->firstOrFail();
    expect($flag->sender_name)->toBe('Acme Foods')->and($flag->level->value)->toBe('priority');

    $this->actingAs($scaler)->post(route('admin.flags.store'), ['sender_name' => 'ACME FOODS', 'level' => 'can_wait', 'can_wait_days' => 3, 'note' => 'Stock'])->assertRedirect();
    expect(CustomerFlag::query()->count())->toBe(1);
    $flag->refresh();
    expect($flag->level->value)->toBe('can_wait')->and($flag->can_wait_days)->toBe(3);

    $this->actingAs($scaler)->delete(route('admin.flags.destroy', $flag))->assertRedirect();
    expect(CustomerFlag::query()->count())->toBe(0);
});

it('keeps the flags page to scalers, supervisors and admins', function () {
    $this->get(route('admin.flags'))->assertRedirect();
    $this->actingAs(User::factory()->create())->get(route('admin.flags'))->assertForbidden();
    $this->actingAs(User::factory()->create())->post(route('admin.flags.store'), ['sender_name' => 'X', 'level' => 'priority'])->assertForbidden();
    $this->actingAs(User::factory()->scaler()->create())->get(route('admin.flags'))->assertOk();
});

it('shows a flagged customer in next-up with its badge, and overdue once it has waited too long', function () {
    CustomerFlag::query()->forceCreate(['sender_name' => 'Big Customer', 'level' => 'priority']);
    CustomerFlag::query()->forceCreate(['sender_name' => 'Stock Co', 'level' => 'can_wait', 'can_wait_days' => 2]);
    [$manifest] = flagFreight('Big Customer', 'PRIO1', waitingHours: 8);
    $loader = User::factory()->create();

    $row = $this->actingAs($loader)->getJson(route('loading.manifest.next-up', $manifest))->json('data.0');
    expect($row['customer_flag'])->toBe('priority')
        ->and($row['overdue'])->toBeTrue()
        ->and($row['reasons'])->toContain('Priority customer');

    [$stockManifest] = flagFreight('Stock Co', 'STOCK1', waitingHours: 30);
    $stock = $this->actingAs($loader)->getJson(route('loading.manifest.next-up', $stockManifest))->json('data.0');
    expect($stock['customer_flag'])->toBe('can_wait')
        ->and($stock['overdue'])->toBeFalse();
});
