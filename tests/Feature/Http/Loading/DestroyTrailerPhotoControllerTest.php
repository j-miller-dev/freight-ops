<?php

use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $manifest = Manifest::factory()->create();
    $photo = TrailerPhoto::factory()->for($manifest)->create();

    test()->delete(route('loading.manifest.photos.destroy', [$manifest, $photo]))->assertUnauthorized();
});

it('deletes the photo record and its file from disk', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();
    $path = UploadedFile::fake()->image('photo.jpg')->storeAs('trailer-photos/test', 'photo.jpg', 'local');
    $photo = TrailerPhoto::factory()->for($manifest)->create(['disk_path' => $path]);

    test()->actingAs(User::factory()->create())
        ->deleteJson(route('loading.manifest.photos.destroy', [$manifest, $photo]))
        ->assertOk();

    expect(TrailerPhoto::query()->find($photo->getKey()))->toBeNull();
    Storage::disk('local')->assertMissing($path);
});

it('404s when the photo belongs to a different manifest', function () {
    $manifest = Manifest::factory()->create();
    $otherManifest = Manifest::factory()->create();
    $photo = TrailerPhoto::factory()->for($otherManifest)->create();

    test()->actingAs(User::factory()->create())
        ->deleteJson(route('loading.manifest.photos.destroy', [$manifest, $photo]))
        ->assertNotFound();

    expect(TrailerPhoto::query()->find($photo->getKey()))->not->toBeNull();
});
