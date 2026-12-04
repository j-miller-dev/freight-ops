<?php

use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $manifest = Manifest::factory()->create();

    test()->getJson(route('loading.manifest.checklist.show', $manifest))->assertUnauthorized();
});

it('returns the item groups with no checklist yet', function () {
    $manifest = Manifest::factory()->create();

    $response = test()->actingAs(User::factory()->create())
        ->getJson(route('loading.manifest.checklist.show', $manifest))
        ->assertOk();

    expect($response->json('data.checklist'))->toBeNull()
        ->and($response->json('data.groups'))->not->toBeEmpty();
});

it('returns the submitted checklist with labelled exceptions', function () {
    $manifest = Manifest::factory()->create();
    LoadingChecklist::factory()->for($manifest)->create([
        'exceptions' => [['key' => 'gates_secured', 'note' => null]],
        'loader_name' => 'Jordan Loader',
        'strapper_name' => 'Pat Strapper',
        'driver_present' => false,
    ]);

    $response = test()->actingAs(User::factory()->create())
        ->getJson(route('loading.manifest.checklist.show', $manifest))
        ->assertOk();

    expect($response->json('data.checklist.loader_name'))->toBe('Jordan Loader')
        ->and($response->json('data.checklist.strapper_name'))->toBe('Pat Strapper')
        ->and($response->json('data.checklist.driver_present'))->toBeFalse()
        ->and($response->json('data.checklist.exceptions.0.key'))->toBe('gates_secured')
        ->and($response->json('data.checklist.exceptions.0.label'))->toBe('Gates/pogo sticks correctly positioned and secured');
});
