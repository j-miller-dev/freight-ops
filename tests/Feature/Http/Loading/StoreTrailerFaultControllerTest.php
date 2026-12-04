<?php

use App\Models\Manifest;
use App\Models\Trailer;
use App\Models\TrailerFault;
use App\Models\User;
use App\Notifications\TrailerFaultReported;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $manifest = Manifest::factory()->create();

    test()->postJson(route('loading.manifest.faults.store', $manifest), [
        'category' => 'gate',
    ])->assertUnauthorized();
});

it('reports a fault and tells scalers, supervisors and admins but not the reporter', function () {
    Notification::fake();
    $trailer = Trailer::factory()->create(['name' => 'F-Ops 3']);
    $manifest = Manifest::factory()->create(['trailer_id' => $trailer->getKey(), 'manifest_number' => 'MEL-SYD-261204-2']);
    $loader = User::factory()->create(['name' => 'Jason Miller']);
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $operator = User::factory()->create();

    $response = test()->actingAs($loader)
        ->postJson(route('loading.manifest.faults.store', $manifest), [
            'category' => 'mezzanine_pins',
            'note' => 'Driver-side pin missing',
        ])
        ->assertCreated();

    expect($response->json('data.category'))->toBe('mezzanine_pins')
        ->and($response->json('data.category_label'))->toBe('Mezzanine pins missing or inoperable')
        ->and($response->json('data.note'))->toBe('Driver-side pin missing');

    $fault = TrailerFault::query()->sole();
    expect($fault->manifest_id)->toBe($manifest->getKey())
        ->and($fault->reported_by)->toBe($loader->getKey());

    Notification::assertSentTo([$scaler, $supervisor, $admin], TrailerFaultReported::class);
    Notification::assertNotSentTo([$loader, $operator], TrailerFaultReported::class);
});

it('accepts an optional photo', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.faults.store', $manifest), [
            'category' => 'tyres',
            'photo' => UploadedFile::fake()->image('tyre.jpg'),
        ])
        ->assertCreated();

    $fault = TrailerFault::query()->sole();
    expect($fault->photo_path)->not->toBeNull();
    Storage::disk('local')->assertExists($fault->photo_path);
});

it('rejects an unknown category', function () {
    $manifest = Manifest::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.faults.store', $manifest), [
            'category' => 'not_a_real_category',
        ])
        ->assertUnprocessable();
});

it('rejects a non-image photo', function () {
    $manifest = Manifest::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.faults.store', $manifest), [
            'category' => 'gate',
            'photo' => UploadedFile::fake()->create('document.pdf', 100),
        ])
        ->assertUnprocessable();
});
