<?php

use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $fault = TrailerFault::factory()->create();

    test()->postJson(route('admin.trailer-faults.resolve', $fault))->assertUnauthorized();
});

it('rejects an operator', function () {
    $fault = TrailerFault::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('admin.trailer-faults.resolve', $fault))
        ->assertForbidden();
});

it('lets a scaler resolve a fault', function () {
    $fault = TrailerFault::factory()->create();
    $scaler = User::factory()->scaler()->create(['name' => 'Priya Scaler']);

    $response = test()->actingAs($scaler)
        ->postJson(route('admin.trailer-faults.resolve', $fault))
        ->assertOk();

    expect($response->json('data.resolved_by'))->toBe('Priya Scaler');

    $fault->refresh();
    expect($fault->resolved_at)->not->toBeNull()
        ->and($fault->resolved_by)->toBe($scaler->getKey());
});
