<?php

use App\Models\Depot;
use App\Models\Manifest;
use App\Models\Trailer;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $manifest = Manifest::factory()->create();

    test()->post(route('loading.manifest.photos.store', $manifest), [
        'photo' => UploadedFile::fake()->image('photo.jpg'),
    ])->assertUnauthorized();
});

it('rejects a non-image file', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.photos.store', $manifest), [
            'photo' => UploadedFile::fake()->create('document.pdf', 100),
        ])
        ->assertStatus(422);
});

it('stores the photo under year/month/day/destination/trailer and records who uploaded it', function () {
    Storage::fake('local');

    $depot = Depot::factory()->create(['code' => 'SYD']);
    $trailer = Trailer::factory()->create(['name' => 'F-Ops 2', 'registration' => 'ABC123']);
    $manifest = Manifest::factory()->create([
        'service_date' => '2026-12-04',
        'trailer_id' => $trailer->getKey(),
        'manifest_number' => 'MEL-SYD-261204-1',
    ]);
    $manifest->destinations()->attach($depot, ['is_primary' => true]);
    $user = User::factory()->create();

    $response = test()->actingAs($user)
        ->postJson(route('loading.manifest.photos.store', $manifest), [
            'photo' => UploadedFile::fake()->image('photo.jpg'),
            'section' => 'rego',
        ])
        ->assertCreated();

    expect($response->json('data.section'))->toBe('rego')
        ->and($response->json('data.section_label'))->toBe('Rego plate')
        ->and($response->json('data.uploaded_by'))->toBe($user->name);

    $photo = TrailerPhoto::query()->sole();

    expect($photo->manifest_id)->toBe($manifest->getKey())
        ->and($photo->uploaded_by)->toBe($user->getKey())
        ->and($photo->disk_path)->toStartWith('trailer-photos/2026/December/4/SYD/F-Ops-2-ABC123/');

    Storage::disk('local')->assertExists($photo->disk_path);
});

it('falls back to the manifest number when there is no destination or trailer', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create([
        'service_date' => '2026-01-05',
        'manifest_number' => 'MEL-XXX-260105-9',
    ]);

    $response = test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.photos.store', $manifest), [
            'photo' => UploadedFile::fake()->image('photo.jpg'),
        ])
        ->assertCreated();

    expect($response->json('data.section'))->toBeNull();

    $photo = TrailerPhoto::query()->sole();
    expect($photo->disk_path)->toStartWith('trailer-photos/2026/January/5/unknown-destination/MEL-XXX-260105-9/');
});
