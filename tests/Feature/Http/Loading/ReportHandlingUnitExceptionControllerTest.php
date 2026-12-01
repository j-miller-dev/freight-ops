<?php

use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\HandlingUnitExceptionReported;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function exceptionAreaYard(): Location
{
    $depot = Depot::factory()->create(['code' => 'MEL']);
    config(['freight.home_depot_code' => 'MEL']);

    return Location::factory()->create([
        'depot_id' => $depot->getKey(),
        'code' => 'EXC1',
        'type' => LocationType::ExceptionArea,
    ]);
}

it('reports a damaged pallet and tells scalers, supervisors and admins', function () {
    Notification::fake();
    exceptionAreaYard();
    $manifest = Manifest::factory()->create();
    $pallet = HandlingUnit::factory()->create(['current_status' => HandlingUnitStatus::Staged]);
    $loader = User::factory()->create(['name' => 'Jason Miller']);
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $operator = User::factory()->create();

    $this->actingAs($loader)
        ->postJson(route('loading.manifest.exceptions', $manifest), [
            'barcode' => $pallet->barcode,
            'category' => 'damage',
            'reason' => 'caused_by_loader',
            'note' => 'Dropped from the forks',
        ])
        ->assertCreated()
        ->assertJsonPath('data.handling_unit_id', $pallet->getKey())
        ->assertJsonPath('data.status', 'exception')
        ->assertJsonPath('data.location_code', 'EXC1');

    expect($pallet->refresh()->current_status)->toBe(HandlingUnitStatus::Exception);

    Notification::assertSentTo([$scaler, $supervisor, $admin], HandlingUnitExceptionReported::class);
    Notification::assertNotSentTo([$loader, $operator], HandlingUnitExceptionReported::class);
});

it('reports an unreadable label without a damage reason', function () {
    exceptionAreaYard();
    $manifest = Manifest::factory()->create();
    $pallet = HandlingUnit::factory()->create();

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.exceptions', $manifest), [
            'barcode' => $pallet->barcode,
            'category' => 'unreadable_label',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'exception');
});

it('rejects an unknown barcode', function () {
    exceptionAreaYard();
    $manifest = Manifest::factory()->create();

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.exceptions', $manifest), [
            'barcode' => 'NOT-A-REAL-PALLET',
            'category' => 'damage',
        ])
        ->assertNotFound();
});

it('rejects an unknown category', function () {
    exceptionAreaYard();
    $manifest = Manifest::factory()->create();
    $pallet = HandlingUnit::factory()->create();

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.exceptions', $manifest), [
            'barcode' => $pallet->barcode,
            'category' => 'not_a_real_category',
        ])
        ->assertUnprocessable();
});

it('fails clearly when no exception area is configured', function () {
    Depot::factory()->create(['code' => 'MEL']);
    config(['freight.home_depot_code' => 'MEL']);
    $manifest = Manifest::factory()->create();
    $pallet = HandlingUnit::factory()->create();

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.exceptions', $manifest), [
            'barcode' => $pallet->barcode,
            'category' => 'damage',
        ])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'no_exception_area_configured');
});

it('rejects a guest', function () {
    exceptionAreaYard();
    $manifest = Manifest::factory()->create();
    $pallet = HandlingUnit::factory()->create();

    $this->postJson(route('loading.manifest.exceptions', $manifest), [
        'barcode' => $pallet->barcode,
        'category' => 'damage',
    ])->assertUnauthorized();
});
