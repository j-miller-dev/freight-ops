<?php

use App\Enums\EventType;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\OperationalEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $pallet = HandlingUnit::factory()->create();

    test()->postJson(route('loading.pallets.label', $pallet))->assertUnauthorized();
});

it('returns zpl containing the barcode and connote number', function () {
    $consignment = Consignment::factory()->create(['connote_number' => 'CN-999', 'item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['barcode' => 'PALLET-ABC123', 'piece_number' => 1]);

    $zpl = test()->actingAs(User::factory()->create())
        ->postJson(route('loading.pallets.label', $pallet))
        ->assertOk()
        ->json('data.zpl');

    expect($zpl)->toContain('^XA')
        ->toContain('^XZ')
        ->toContain('PALLET-ABC123')
        ->toContain('CN-999')
        ->toContain('Piece 1 of 1');
});

it('includes a dangerous goods block only when the pallet is dg', function () {
    $dgPallet = HandlingUnit::factory()->create(['dg_class' => '3', 'un_number' => '1203']);
    $plainPallet = HandlingUnit::factory()->create(['dg_class' => null]);
    $user = User::factory()->create();

    $dgZpl = test()->actingAs($user)->postJson(route('loading.pallets.label', $dgPallet))->json('data.zpl');
    $plainZpl = test()->actingAs($user)->postJson(route('loading.pallets.label', $plainPallet))->json('data.zpl');

    expect($dgZpl)->toContain('DANGEROUS GOODS - CLASS 3')->toContain('UN1203')
        ->and($plainZpl)->not->toContain('DANGEROUS GOODS');
});

it('records who reprinted the label and when', function () {
    $pallet = HandlingUnit::factory()->create();
    $user = User::factory()->create();

    test()->actingAs($user)->postJson(route('loading.pallets.label', $pallet))->assertOk();

    $event = OperationalEvent::query()->where('event_type', EventType::LabelReprinted)->sole();

    expect($event->handling_unit_id)->toBe($pallet->getKey())
        ->and($event->actor_id)->toBe($user->getKey())
        ->and($event->metadata)->toEqual(['barcode' => $pallet->barcode]);
});
