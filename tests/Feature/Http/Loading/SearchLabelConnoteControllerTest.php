<?php

use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    test()->postJson(route('loading.labels.search'), ['connote' => 'CN-001'])->assertUnauthorized();
});

it('returns null when the connote is not found', function () {
    $response = test()->actingAs(User::factory()->create())
        ->postJson(route('loading.labels.search'), ['connote' => 'NOT-A-CONNOTE'])
        ->assertOk();

    expect($response->json('data'))->toBeNull();
});

it('returns the consignment and its pieces, ordered by piece number', function () {
    $depot = Depot::factory()->create(['code' => 'SYD']);
    $consignment = Consignment::factory()->create([
        'connote_number' => 'CN-123',
        'sender_name' => 'Acme',
        'receiver_name' => 'Bob',
        'destination_depot_id' => $depot->getKey(),
        'item_count' => 2,
    ]);
    HandlingUnit::factory()->for($consignment)->create(['piece_number' => 2, 'barcode' => 'P-002']);
    HandlingUnit::factory()->for($consignment)->create(['piece_number' => 1, 'barcode' => 'P-001', 'dg_class' => '8', 'un_number' => '1760']);

    $data = test()->actingAs(User::factory()->create())
        ->postJson(route('loading.labels.search'), ['connote' => 'CN-123'])
        ->assertOk()
        ->json('data');

    expect($data['connote_number'])->toBe('CN-123')
        ->and($data['sender_name'])->toBe('Acme')
        ->and($data['destination_code'])->toBe('SYD')
        ->and($data['pieces'])->toHaveCount(2)
        ->and($data['pieces'][0]['piece_number'])->toBe(1)
        ->and($data['pieces'][0]['barcode'])->toBe('P-001')
        ->and($data['pieces'][0]['dg_class'])->toBe('8')
        ->and($data['pieces'][1]['piece_number'])->toBe(2)
        ->and($data['pieces'][1]['dg_class'])->toBeNull();
});
