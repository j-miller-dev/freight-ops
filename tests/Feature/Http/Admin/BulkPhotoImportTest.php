<?php

use App\Models\Depot;
use App\Models\Manifest;
use App\Models\Trailer;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** A manifest on 7 Dec with a trailer and a primary destination. */
function bulkManifest(string $code = 'SYD', string $rego = 'ABC123'): Manifest
{
    $trailer = Trailer::factory()->create(['name' => 'F-Ops 2', 'registration' => $rego]);
    $manifest = Manifest::factory()->create(['service_date' => '2026-12-07', 'trailer_id' => $trailer->getKey()]);
    $manifest->destinations()->attach(Depot::factory()->create(['code' => $code]), ['is_primary' => true]);

    return $manifest;
}

it('lists the day\'s trailers with their rego and photo count for the import page', function () {
    $manifest = bulkManifest();
    TrailerPhoto::factory()->for($manifest)->create();
    Manifest::factory()->create(['service_date' => '2026-12-08']);

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.photos', ['date' => '2026-12-07']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/photo-import')
            ->where('date', '2026-12-07')
            ->has('manifests', 1)
            ->where('manifests.0.registration', 'ABC123')
            ->where('manifests.0.identifiers', ['ABC123', 'F-Ops 2'])
            ->where('manifests.0.destination', 'SYD')
            ->where('manifests.0.photo_count', 1)
            ->has('sections', 7));
});

it('stores a bulk photo against the chosen trailer with when it was taken and where it came from', function () {
    Storage::fake('local');
    $manifest = bulkManifest();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)
        ->postJson(route('admin.photos.store'), [
            'manifest_id' => $manifest->getKey(),
            'photo' => UploadedFile::fake()->image('IMG_0001.jpg'),
            'section' => 'rego',
            'taken_at' => '2026-12-07T06:41:00+11:00',
        ])
        ->assertCreated()
        ->assertJsonPath('data.duplicate', false)
        ->assertJsonPath('data.photo_count', 1);

    $photo = TrailerPhoto::query()->where('manifest_id', $manifest->getKey())->firstOrFail();

    expect($photo->source)->toBe('bulk')
        ->and($photo->section?->value)->toBe('rego')
        ->and($photo->taken_at?->toIso8601String())->toBe('2026-12-06T19:41:00+00:00')
        ->and($photo->sha256)->toHaveLength(64)
        ->and($photo->uploaded_by)->toBe($scaler->getKey());

    Storage::disk('local')->assertExists($photo->disk_path);
});

it('does not store the same photo twice on one trailer', function () {
    Storage::fake('local');
    $manifest = bulkManifest();
    $scaler = User::factory()->scaler()->create();
    $file = UploadedFile::fake()->image('IMG_0001.jpg');

    $send = fn () => $this->actingAs($scaler)->postJson(route('admin.photos.store'), [
        'manifest_id' => $manifest->getKey(),
        'photo' => new UploadedFile($file->getRealPath(), 'IMG_0001.jpg', 'image/jpeg', null, true),
    ]);

    $send()->assertCreated();
    $send()->assertOk()->assertJsonPath('data.duplicate', true)->assertJsonPath('data.photo_count', 1);

    expect(TrailerPhoto::query()->count())->toBe(1);
});

it('keeps the bulk import to scalers, supervisors and admins and checks the trailer exists', function () {
    Storage::fake('local');
    $manifest = bulkManifest();

    $this->actingAs(User::factory()->create())
        ->postJson(route('admin.photos.store'), [
            'manifest_id' => $manifest->getKey(),
            'photo' => UploadedFile::fake()->image('a.jpg'),
        ])
        ->assertForbidden();

    $this->actingAs(User::factory()->create())->get(route('admin.photos'))->assertForbidden();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('admin.photos.store'), [
            'manifest_id' => (string) Str::uuid(),
            'photo' => UploadedFile::fake()->image('a.jpg'),
        ])
        ->assertUnprocessable();
});

it('shows the trailer photos in the paperwork pack and ticks them green without requiring them', function () {
    $manifest = bulkManifest();
    $manifest->forceFill(['status' => 'closed'])->save();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)
        ->get(route('admin.manifests.show', $manifest))
        ->assertInertia(fn ($page) => $page
            ->where('paperwork.documents.2.key', 'trailer_photos')
            ->where('paperwork.documents.2.ready', false)
            ->where('paperwork.documents.2.optional', true)
            ->where('paperwork.documents.2.detail', 'None added yet'));

    TrailerPhoto::factory()->for($manifest)->count(2)->create();

    $this->actingAs($scaler)
        ->get(route('admin.manifests.show', $manifest))
        ->assertInertia(fn ($page) => $page
            ->where('paperwork.documents.2.ready', true)
            ->where('paperwork.documents.2.detail', '2 photos added to the pack'));

    $this->actingAs($scaler)
        ->get(route('admin.manifests.paperwork', $manifest))
        ->assertInertia(fn ($page) => $page->has('photos', 2));
});
