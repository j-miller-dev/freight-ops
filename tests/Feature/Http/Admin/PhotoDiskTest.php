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

/** Photos live on the configured disk, so a persistent volume (or a different disk) can hold them. */
it('keeps photos on the disk set in FREIGHT_PHOTO_DISK, and serves them from there', function () {
    config(['freight.photo_disk' => 'photo-volume']);
    Storage::fake('photo-volume');
    Storage::fake('local');

    $manifest = Manifest::factory()->create(['service_date' => '2026-12-07', 'trailer_id' => Trailer::factory()->create()->getKey()]);
    $manifest->destinations()->attach(Depot::factory()->create(['code' => 'SYD']), ['is_primary' => true]);
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)
        ->postJson(route('admin.photos.store'), [
            'manifest_id' => $manifest->getKey(),
            'photo' => UploadedFile::fake()->image('IMG_0001.jpg'),
        ])
        ->assertCreated();

    $photo = TrailerPhoto::query()->where('manifest_id', $manifest->getKey())->firstOrFail();

    Storage::disk('photo-volume')->assertExists($photo->disk_path);
    expect(Storage::disk('local')->exists($photo->disk_path))->toBeFalse();

    $this->actingAs($scaler)
        ->get(route('admin.manifests.photos.show', [$manifest, $photo]))
        ->assertOk();
});

it('defaults to the local disk', function () {
    expect(config('freight.photo_disk'))->toBe('local');
});
