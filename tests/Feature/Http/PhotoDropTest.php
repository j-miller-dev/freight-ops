<?php

use App\Models\PhotoDropKey;
use App\Models\PhotoInboxItem;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function dropPhoto(string $name = 'DSCN0001.JPG', int $width = 20): UploadedFile
{
    return UploadedFile::fake()->image($name, $width, 10);
}

it('takes a photo from a depot helper with a valid key and puts it in the inbox', function () {
    Storage::fake('local');
    [, $token] = PhotoDropKey::issue('Melbourne dock office');

    $this->withToken($token)
        ->postJson('/api/photo-drop', ['photo' => dropPhoto(), 'taken_at' => '2026-12-07T06:30:00+11:00'])
        ->assertCreated()
        ->assertJsonPath('data.duplicate', false);

    $item = PhotoInboxItem::query()->firstOrFail();

    expect($item->original_filename)->toBe('DSCN0001.JPG')
        ->and($item->taken_at)->not->toBeNull();
    Storage::disk('local')->assertExists($item->disk_path);
});

it('turns away a missing, wrong or revoked key', function () {
    Storage::fake('local');
    [$key, $token] = PhotoDropKey::issue('Old PC');

    $this->postJson('/api/photo-drop', ['photo' => dropPhoto()])->assertUnauthorized();
    $this->withToken('fdp_wrong')->postJson('/api/photo-drop', ['photo' => dropPhoto()])->assertUnauthorized();

    $key->forceFill(['revoked_at' => now()])->save();
    $this->withToken($token)->postJson('/api/photo-drop', ['photo' => dropPhoto()])->assertUnauthorized();

    expect(PhotoInboxItem::query()->count())->toBe(0);
});

it('does not store the same photo twice, whether waiting in the inbox or already on a trailer', function () {
    Storage::fake('local');
    [, $token] = PhotoDropKey::issue('PC');
    $file = dropPhoto('a.jpg');

    $this->withToken($token)->postJson('/api/photo-drop', ['photo' => $file])->assertCreated();

    $again = new UploadedFile($file->getRealPath(), 'a-copy.jpg', 'image/jpeg', null, true);
    $this->withToken($token)->postJson('/api/photo-drop', ['photo' => $again])
        ->assertOk()
        ->assertJsonPath('data.duplicate', true);

    $filed = dropPhoto('b.jpg', 30);
    TrailerPhoto::factory()->create(['sha256' => hash_file('sha256', $filed->getRealPath())]);
    $this->withToken($token)->postJson('/api/photo-drop', ['photo' => $filed])->assertOk()->assertJsonPath('data.duplicate', true);

    expect(PhotoInboxItem::query()->count())->toBe(1);
});

it('lets a scaler list, view and clear the inbox, and nobody else', function () {
    Storage::fake('local');
    [, $token] = PhotoDropKey::issue('PC');
    $this->withToken($token)->postJson('/api/photo-drop', ['photo' => dropPhoto()])->assertCreated();
    $item = PhotoInboxItem::query()->firstOrFail();

    $this->get(route('admin.photos.inbox'))->assertRedirect();

    $this->actingAs(User::factory()->create())->getJson(route('admin.photos.inbox'))->assertForbidden();

    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->getJson(route('admin.photos.inbox'))
        ->assertOk()
        ->assertJsonPath('data.0.id', $item->getKey())
        ->assertJsonPath('data.0.name', 'DSCN0001.JPG');
    $this->actingAs($scaler)->get(route('admin.photos.inbox.file', $item))->assertOk();
    $this->actingAs($scaler)->get(route('admin.photos', ['date' => '2026-12-07']))
        ->assertInertia(fn ($page) => $page->where('inboxCount', 1));

    $this->actingAs($scaler)->deleteJson(route('admin.photos.inbox.destroy', $item))->assertOk();

    expect(PhotoInboxItem::query()->count())->toBe(0);
    Storage::disk('local')->assertMissing($item->disk_path);
});

it('makes and revokes a key from the command line, showing the key only once', function () {
    $this->artisan('photo-drop:key', ['name' => 'Dock PC'])->assertSuccessful();

    expect(PhotoDropKey::query()->where('name', 'Dock PC')->count())->toBe(1);

    $this->artisan('photo-drop:key', ['name' => 'Dock PC'])->assertFailed();
    $this->artisan('photo-drop:key', ['name' => 'Dock PC', '--revoke' => true])->assertSuccessful();

    expect(PhotoDropKey::query()->where('name', 'Dock PC')->firstOrFail()->revoked_at)->not->toBeNull();
});
