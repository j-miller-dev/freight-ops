<?php

use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('rejects a guest', function () {
    $manifest = Manifest::factory()->create();

    test()->getJson(route('loading.manifest.photos.index', $manifest))->assertUnauthorized();
});

it('lists only the photos for this manifest, oldest first', function () {
    $manifest = Manifest::factory()->create();
    $other = Manifest::factory()->create();
    $uploader = User::factory()->create(['name' => 'Priya']);

    $first = TrailerPhoto::factory()->for($manifest)->for($uploader, 'uploadedBy')->create(['created_at' => now()->subMinute()]);
    $second = TrailerPhoto::factory()->for($manifest)->for($uploader, 'uploadedBy')->create(['created_at' => now()]);
    TrailerPhoto::factory()->for($other)->create();

    $data = test()->actingAs(User::factory()->create())
        ->getJson(route('loading.manifest.photos.index', $manifest))
        ->assertOk()
        ->json('data');

    expect($data)->toHaveCount(2)
        ->and($data[0]['id'])->toBe($first->getKey())
        ->and($data[1]['id'])->toBe($second->getKey())
        ->and($data[0]['uploaded_by'])->toBe('Priya');
});
