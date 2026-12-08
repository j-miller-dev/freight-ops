<?php

use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\HandlingUnitPhoto;
use App\Models\Manifest;
use App\Models\PhotoRequest;
use App\Models\TrailerFault;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** Makes a photo link as the given user and returns [token, PhotoRequest]. */
function makePhotoLink(User $by, array $body): array
{
    $response = test()->actingAs($by)->postJson(route('photo-requests.store'), $body)->assertCreated();
    $token = basename(parse_url($response->json('data.url'), PHP_URL_PATH));

    return [$token, PhotoRequest::findOrFail($response->json('data.id'))];
}

function uploadViaLink(string $token, User $as, ?string $section = null)
{
    return test()->actingAs($as)->postJson(route('photo-link.upload', $token), array_filter([
        'photo' => UploadedFile::fake()->image('p.jpg'),
        'section' => $section,
    ]));
}

it('makes a trailer link and stores only the hash of its token', function () {
    $manifest = Manifest::factory()->create();
    [$token, $request] = makePhotoLink(User::factory()->create(), ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);

    expect(strlen($token))->toBe(40)
        ->and($request->token_hash)->toBe(hash('sha256', $token))
        ->and($request->token_hash)->not->toContain($token)
        ->and($request->max_photos)->toBe(20)
        ->and($request->expires_at->isFuture())->toBeTrue();
});

it('takes a photo from a signed-in phone and files it on that trailer as a phone photo', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();
    $loader = User::factory()->create();
    [$token] = makePhotoLink($loader, ['kind' => 'trailer', 'manifest_id' => $manifest->getKey(), 'section' => 'driver_side']);
    $phone = User::factory()->create();

    uploadViaLink($token, $phone, 'rego')
        ->assertCreated()
        ->assertJsonPath('data.photos_taken', 1)
        ->assertJsonPath('data.max_photos', 20);

    $photo = TrailerPhoto::query()->where('manifest_id', $manifest->getKey())->firstOrFail();

    // The link fixes the section: a phone cannot choose a different one.
    expect($photo->source)->toBe('qr')
        ->and($photo->section?->value)->toBe('driver_side')
        ->and($photo->uploaded_by)->toBe($phone->getKey());
});

it('lets the phone pick the section when the link was made for any section', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();
    [$token] = makePhotoLink(User::factory()->create(), ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);

    uploadViaLink($token, User::factory()->create(), 'rear_doors')->assertCreated();

    expect(TrailerPhoto::query()->firstOrFail()->section?->value)->toBe('rear_doors');
});

it('refuses an upload from someone who is not signed in', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();
    [$token] = makePhotoLink(User::factory()->create(), ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);

    app('auth')->forgetGuards();

    $this->postJson(route('photo-link.upload', $token), ['photo' => UploadedFile::fake()->image('p.jpg')])
        ->assertUnauthorized();

    expect(TrailerPhoto::query()->count())->toBe(0);
});

it('refuses unknown, expired and used-up links with a plain reason', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();
    $phone = User::factory()->create();

    uploadViaLink('not-a-real-token', $phone)->assertNotFound()->assertJsonPath('error.code', 'photo_link_invalid');

    [$expired, $expiredRequest] = makePhotoLink($phone, ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);
    $expiredRequest->forceFill(['expires_at' => now()->subMinute()])->save();
    uploadViaLink($expired, $phone)->assertStatus(410)->assertJsonPath('error.code', 'photo_link_expired');

    [$full, $fullRequest] = makePhotoLink($phone, ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);
    $fullRequest->forceFill(['max_photos' => 1])->save();
    uploadViaLink($full, $phone)->assertCreated();
    uploadViaLink($full, $phone)->assertStatus(409)->assertJsonPath('error.code', 'photo_link_full');

    expect(TrailerPhoto::query()->count())->toBe(1);
});

it('files a damage photo against the pallet', function () {
    Storage::fake('local');
    $pallet = HandlingUnit::factory()->for(Consignment::factory()->create(['item_count' => 1]))->create(['barcode' => 'PAL-9']);
    [$token, $request] = makePhotoLink(User::factory()->create(), ['kind' => 'handling_unit', 'barcode' => 'PAL-9']);

    uploadViaLink($token, User::factory()->create())->assertCreated()->assertJsonPath('data.max_photos', 6);

    $photo = HandlingUnitPhoto::query()->where('handling_unit_id', $pallet->getKey())->firstOrFail();

    expect($photo->source)->toBe('qr')
        ->and($request->refresh()->photos_taken)->toBe(1);
    Storage::disk('local')->assertExists($photo->disk_path);
});

it('says so when the pallet barcode is unknown', function () {
    $this->actingAs(User::factory()->create())
        ->postJson(route('photo-requests.store'), ['kind' => 'handling_unit', 'barcode' => 'NOPE'])
        ->assertNotFound()
        ->assertJsonPath('error.code', 'handling_unit_not_found');
});

it('tells a phone whether a link is good, and names the target only once signed in', function () {
    $manifest = Manifest::factory()->create();
    [$token] = makePhotoLink(User::factory()->create(), ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);

    app('auth')->forgetGuards();

    $this->get(route('photo-link.show', $token))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('photo-link')
            ->where('state', 'ok')
            ->where('signed_in', false)
            ->where('label', null));

    $this->get(route('photo-link.show', 'nonsense'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('state', 'invalid'));

    $this->actingAs(User::factory()->create())
        ->get(route('photo-link.show', $token))
        ->assertInertia(fn ($page) => $page
            ->where('signed_in', true)
            ->where('remaining', 20)
            ->has('sections', 7));
});

it('lets only the person who made a code, or the operations team, watch its progress', function () {
    $manifest = Manifest::factory()->create();
    $maker = User::factory()->create();
    [, $request] = makePhotoLink($maker, ['kind' => 'trailer', 'manifest_id' => $manifest->getKey()]);

    $this->actingAs($maker)->getJson(route('photo-requests.show', $request))
        ->assertOk()->assertJsonPath('data.photos_taken', 0)->assertJsonPath('data.state', 'ok');

    $this->actingAs(User::factory()->scaler()->create())->getJson(route('photo-requests.show', $request))->assertOk();

    $this->actingAs(User::factory()->create())->getJson(route('photo-requests.show', $request))->assertForbidden();
});

it('takes one phone photo for a trailer fault, from a code made by whoever reported it', function () {
    Storage::fake('local');
    config(['freight.photo_disk' => 'local']);
    $reporter = User::factory()->create();
    $fault = TrailerFault::factory()->create(['reported_by' => $reporter->getKey(), 'photo_path' => null]);

    $this->actingAs(User::factory()->create())
        ->postJson(route('photo-requests.store'), ['kind' => 'trailer_fault', 'fault_id' => $fault->getKey()])
        ->assertForbidden();

    [$token] = makePhotoLink($reporter, ['kind' => 'trailer_fault', 'fault_id' => $fault->getKey()]);

    uploadViaLink($token, $reporter)->assertCreated()->assertJsonPath('data.max_photos', 1);

    Storage::disk('local')->assertExists($fault->refresh()->photo_path);
    uploadViaLink($token, $reporter)->assertStatus(409);
});
