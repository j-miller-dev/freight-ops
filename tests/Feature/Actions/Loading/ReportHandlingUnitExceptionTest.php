<?php

use App\Actions\Loading\ReportHandlingUnitException;
use App\Enums\DamageReason;
use App\Enums\EventType;
use App\Enums\ExceptionCategory;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Exceptions\Loading\NoExceptionAreaConfigured;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function exceptionAreaDepot(): Depot
{
    $depot = Depot::factory()->create(['code' => 'MEL']);
    config(['freight.home_depot_code' => 'MEL']);

    return $depot;
}

it('moves a damaged pallet behind the hut and records who, when and why', function () {
    $depot = exceptionAreaDepot();
    $area = Location::factory()->create([
        'depot_id' => $depot->getKey(),
        'code' => 'EXC1',
        'type' => LocationType::ExceptionArea,
    ]);
    $pallet = HandlingUnit::factory()->create(['current_status' => HandlingUnitStatus::Staged]);
    $loader = User::factory()->create();
    $now = now();

    $reported = app(ReportHandlingUnitException::class)->handle(
        handlingUnit: $pallet,
        reporter: $loader,
        category: ExceptionCategory::Damage,
        reason: DamageReason::FoundInBay,
        note: 'Corner crushed',
        occurredAt: $now,
    );

    expect($reported->current_status)->toBe(HandlingUnitStatus::Exception)
        ->and($reported->current_location_id)->toBe($area->getKey());

    $event = OperationalEvent::query()->where('event_type', EventType::ExceptionReported)->sole();
    expect($event->handling_unit_id)->toBe($pallet->getKey())
        ->and($event->actor_id)->toBe($loader->getKey())
        ->and($event->metadata)->toEqual([
            'category' => 'damage',
            'reason' => 'found_in_bay',
            'note' => 'Corner crushed',
            'location_code' => 'EXC1',
        ]);
});

it('reports an unreadable label with no damage reason', function () {
    $depot = exceptionAreaDepot();
    Location::factory()->create(['depot_id' => $depot->getKey(), 'code' => 'EXC1', 'type' => LocationType::ExceptionArea]);
    $pallet = HandlingUnit::factory()->create();

    app(ReportHandlingUnitException::class)->handle(
        handlingUnit: $pallet,
        reporter: User::factory()->create(),
        category: ExceptionCategory::UnreadableLabel,
        reason: null,
        note: null,
        occurredAt: now(),
    );

    $event = OperationalEvent::query()->where('event_type', EventType::ExceptionReported)->sole();
    expect($event->metadata['category'])->toBe('unreadable_label')
        ->and($event->metadata['reason'])->toBeNull();
});

it('refuses when the depot has no exception area configured', function () {
    exceptionAreaDepot();
    $pallet = HandlingUnit::factory()->create();

    expect(fn () => app(ReportHandlingUnitException::class)->handle(
        handlingUnit: $pallet,
        reporter: User::factory()->create(),
        category: ExceptionCategory::Damage,
        reason: DamageReason::Unknown,
        note: null,
        occurredAt: now(),
    ))->toThrow(NoExceptionAreaConfigured::class);

    expect($pallet->refresh()->current_status)->not->toBe(HandlingUnitStatus::Exception);
});
