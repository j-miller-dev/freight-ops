<?php

use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\LoadingChecklistFlagged;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function validChecklistPayload(array $overrides = []): array
{
    return array_merge([
        'exceptions' => [],
        'driver_present' => true,
        'strapper_name' => 'Pat Strapper',
        'loader_signature' => 'data:image/png;base64,AAAA',
    ], $overrides);
}

it('rejects a guest', function () {
    $manifest = Manifest::factory()->create();

    test()->postJson(route('loading.manifest.checklist.store', $manifest), validChecklistPayload())
        ->assertUnauthorized();
});

it('submits a clean checklist with no notification', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    $loader = User::factory()->create();

    test()->actingAs($loader)
        ->postJson(route('loading.manifest.checklist.store', $manifest), validChecklistPayload())
        ->assertCreated()
        ->assertJsonPath('data.exceptions_count', 0);

    $checklist = LoadingChecklist::query()->sole();
    expect($checklist->manifest_id)->toBe($manifest->getKey())
        ->and($checklist->exceptions)->toBe([]);

    Notification::assertNothingSent();
});

it('submits a flagged checklist and tells scalers, supervisors and admins but not the reporter', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create(['manifest_number' => 'MEL-SYD-261204-4']);
    $loader = User::factory()->create(['name' => 'Jordan Loader']);
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $operator = User::factory()->create();

    $response = test()->actingAs($loader)
        ->postJson(route('loading.manifest.checklist.store', $manifest), validChecklistPayload([
            'exceptions' => [['key' => 'straps_used', 'note' => 'Short one strap']],
        ]))
        ->assertCreated();

    expect($response->json('data.exceptions_count'))->toBe(1);

    Notification::assertSentTo(
        [$scaler, $supervisor, $admin],
        LoadingChecklistFlagged::class,
        fn (LoadingChecklistFlagged $notification): bool => $notification->toArray($scaler)['manifest_number'] === 'MEL-SYD-261204-4'
            && $notification->toArray($scaler)['exceptions'][0]['label'] === 'Straps used to restrain freight and gates',
    );
    Notification::assertNotSentTo([$loader, $operator], LoadingChecklistFlagged::class);
});

it('rejects an unknown exception key', function () {
    $manifest = Manifest::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.checklist.store', $manifest), validChecklistPayload([
            'exceptions' => [['key' => 'not_a_real_item', 'note' => null]],
        ]))
        ->assertUnprocessable();
});

it('requires driver_present and a signature', function () {
    $manifest = Manifest::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.checklist.store', $manifest), [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['driver_present', 'loader_signature']);
});

it('resubmitting replaces the earlier checklist', function () {
    $manifest = Manifest::factory()->create();
    $loader = User::factory()->create();

    test()->actingAs($loader)
        ->postJson(route('loading.manifest.checklist.store', $manifest), validChecklistPayload([
            'exceptions' => [['key' => 'gates_secured', 'note' => null]],
        ]))
        ->assertCreated();

    test()->actingAs($loader)
        ->postJson(route('loading.manifest.checklist.store', $manifest), validChecklistPayload())
        ->assertCreated()
        ->assertJsonPath('data.exceptions_count', 0);

    expect(LoadingChecklist::query()->where('manifest_id', $manifest->getKey())->count())->toBe(1);
});
