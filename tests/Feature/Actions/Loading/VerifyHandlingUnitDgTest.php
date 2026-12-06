<?php

use App\Actions\Loading\VerifyHandlingUnitDg;
use App\Enums\EventType;
use App\Exceptions\Loading\HandlingUnitNotDg;
use App\Models\HandlingUnit;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('records who verified a DG pallet, and when', function () {
    $pallet = HandlingUnit::factory()->create(['dg_class' => '8', 'un_number' => 'UN1830']);
    $scaler = User::factory()->scaler()->create();
    $now = now();

    app(VerifyHandlingUnitDg::class)->handle($pallet, $scaler, $now);

    $event = OperationalEvent::query()->where('event_type', EventType::DgVerified)->sole();
    expect($event->handling_unit_id)->toBe($pallet->getKey())
        ->and($event->actor_id)->toBe($scaler->getKey())
        ->and($event->occurred_at->diffInSeconds($now, true))->toBeLessThan(2)
        ->and($event->metadata)->toEqual(['dg_class' => '8', 'un_number' => 'UN1830']);
});

it('refuses to verify a pallet that is not dangerous goods', function () {
    $pallet = HandlingUnit::factory()->create(['dg_class' => null]);

    expect(fn () => app(VerifyHandlingUnitDg::class)->handle($pallet, User::factory()->create(), now()))
        ->toThrow(HandlingUnitNotDg::class);

    expect(OperationalEvent::query()->where('event_type', EventType::DgVerified)->count())->toBe(0);
});

it('allows re-verifying, recording a second event', function () {
    $pallet = HandlingUnit::factory()->create(['dg_class' => '3']);
    $scaler = User::factory()->scaler()->create();

    app(VerifyHandlingUnitDg::class)->handle($pallet, $scaler, now());
    app(VerifyHandlingUnitDg::class)->handle($pallet, $scaler, now()->addMinute());

    expect(OperationalEvent::query()->where('event_type', EventType::DgVerified)->count())->toBe(2);
});
