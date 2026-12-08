<?php

use App\Enums\UserRole;
use App\Models\Depot;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function folderManifest(): Manifest
{
    $manifest = Manifest::factory()->create(['manifest_number' => 'MEL-SYD-1', 'trailer_registration' => null]);
    $manifest->destinations()->attach(Depot::factory()->create(['code' => 'SYD']), ['is_primary' => true]);

    return $manifest;
}

it('lets a scaler record the trailer number the photos will show', function () {
    $manifest = folderManifest();

    $this->actingAs(User::factory()->create(['role' => UserRole::Scaler]))
        ->patchJson(route('admin.manifests.trailer-number', $manifest), ['number' => ' lh43061 '])
        ->assertOk()
        ->assertJsonPath('data.number', 'LH43061');

    expect($manifest->refresh()->trailer_registration)->toBe('LH43061');
});

it('names each folder and photo by trailer, destination, time and order', function () {
    config(['freight.timezone' => 'Australia/Melbourne', 'app.timezone' => 'UTC']);
    $manifest = folderManifest();
    $manifest->forceFill(['trailer_registration' => 'LH43061'])->save();

    foreach (['2026-12-07 10:45:00', '2026-12-07 10:46:00'] as $takenAt) {
        $photo = new TrailerPhoto;
        $photo->forceFill([
            'manifest_id' => $manifest->getKey(),
            'uploaded_by' => User::factory()->create()->getKey(),
            'disk_path' => 'trailer-photos/x/'.fake()->uuid().'.jpg',
            'original_filename' => 'DSC001.jpg',
            'taken_at' => $takenAt,
            'source' => 'bulk',
        ])->save();
    }

    $this->actingAs(User::factory()->create(['role' => UserRole::Scaler]))
        ->postJson(route('admin.photos.folders'), ['manifests' => [$manifest->getKey()]])
        ->assertOk()
        ->assertJsonPath('data.0.folder', 'SYD_LH43061_MEL-SYD-1')
        ->assertJsonPath('data.0.files.0.name', 'LH43061_SYD_2026-12-07_2145_01.jpg')
        ->assertJsonPath('data.0.files.1.name', 'LH43061_SYD_2026-12-07_2146_02.jpg');
});

it('keeps both away from loaders', function () {
    $manifest = folderManifest();
    $loader = User::factory()->create(['role' => UserRole::Operator]);

    $this->actingAs($loader)
        ->patchJson(route('admin.manifests.trailer-number', $manifest), ['number' => 'X1'])
        ->assertForbidden();
    $this->actingAs($loader)
        ->postJson(route('admin.photos.folders'), ['manifests' => [$manifest->getKey()]])
        ->assertForbidden();
});

it('restores a lost file when the same photo is added again', function () {
    Storage::fake((string) config('freight.photo_disk'));
    $disk = Storage::disk((string) config('freight.photo_disk'));
    $manifest = folderManifest();
    $scaler = User::factory()->create(['role' => UserRole::Scaler]);
    $image = UploadedFile::fake()->image('DSC001.jpg');
    $send = fn () => $this->actingAs($scaler)->postJson(route('admin.photos.store'), ['manifest_id' => $manifest->getKey(), 'photo' => $image]);

    $send()->assertCreated();
    $photo = TrailerPhoto::query()->sole();
    $url = route('admin.manifests.photos.show', [$manifest, $photo]);
    $disk->delete($photo->disk_path);
    $this->get($url)->assertNotFound();

    $send()->assertJsonPath('data.duplicate', false);

    expect($disk->exists($photo->disk_path))->toBeTrue()
        ->and(TrailerPhoto::query()->count())->toBe(1);
});
