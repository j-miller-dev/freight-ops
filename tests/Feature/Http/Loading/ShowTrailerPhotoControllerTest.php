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

    test()->get(route('loading.manifest.photos.show', [$manifest, $photo]))->assertUnauthorized();
});

it('streams the stored file', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();
    $path = UploadedFile::fake()->image('photo.jpg')->storeAs('trailer-photos/test', 'photo.jpg', 'local');
    $photo = TrailerPhoto::factory()->for($manifest)->create(['disk_path' => $path]);

    test()->actingAs(User::factory()->create())
        ->get(route('loading.manifest.photos.show', [$manifest, $photo]))
        ->assertOk();
});

it('404s when the photo belongs to a different manifest', function () {
    $manifest = Manifest::factory()->create();
    $otherManifest = Manifest::factory()->create();
    $photo = TrailerPhoto::factory()->for($otherManifest)->create();

    test()->actingAs(User::factory()->create())
        ->get(route('loading.manifest.photos.show', [$manifest, $photo]))
        ->assertNotFound();
});
