<?php

use App\Actions\Loading\RelocateMismatchedHandlingUnit;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('does nothing when the pallet is already at the chosen destination', function () {
    $bay = Location::factory()->create(['type' => LocationType::Bay]);
    $pallet = HandlingUnit::factory()->for(Consignment::factory())->create([
        'current_status' => HandlingUnitStatus::Staged,
        'current_location_id' => $bay->getKey(),
    ]);

    app(RelocateMismatchedHandlingUnit::class)->handle(
        handlingUnit: $pallet,
        destination: $bay,
        actor: User::factory()->create(),
        reason: 'test',
        clientEventId: (string) Str::uuid(),
        occurredAt: now(),
    );

    expect(OperationalEvent::query()->count())->toBe(0)
        ->and($pallet->refresh()->current_location_id)->toBe($bay->getKey());
});

it('records who moved the pallet and why', function () {
    $from = Location::factory()->create(['type' => LocationType::Bay]);
    $to = Location::factory()->create(['type' => LocationType::Dock]);
    $pallet = HandlingUnit::factory()->for(Consignment::factory())->create([
        'current_status' => HandlingUnitStatus::Staged,
        'current_location_id' => $from->getKey(),
    ]);
    $actor = User::factory()->create();

    app(RelocateMismatchedHandlingUnit::class)->handle(
        handlingUnit: $pallet,
        destination: $to,
        actor: $actor,
        reason: 'Declined for MEL-SYD-261204-1: destination mismatch',
        clientEventId: (string) Str::uuid(),
        occurredAt: now(),
    );

    $event = OperationalEvent::query()->sole();

    expect($event->actor_id)->toBe($actor->getKey())
        ->and($event->metadata['reason'])->toBe('Declined for MEL-SYD-261204-1: destination mismatch')
        ->and($event->metadata['from_location_code'])->toBe($from->code)
        ->and($event->metadata['to_location_code'])->toBe($to->code);
});

it('does not record a move twice for a retried client event', function () {
    $bay = Location::factory()->create(['type' => LocationType::Bay]);
    $pallet = HandlingUnit::factory()->for(Consignment::factory())->create([
        'current_status' => HandlingUnitStatus::Staged,
    ]);
    $clientEventId = (string) Str::uuid();

    $action = app(RelocateMismatchedHandlingUnit::class);
    $action->handle($pallet, $bay, User::factory()->create(), 'test', $clientEventId, now());
    $action->handle($pallet, $bay, User::factory()->create(), 'test', $clientEventId, now());

    expect(OperationalEvent::query()->count())->toBe(1);
});
