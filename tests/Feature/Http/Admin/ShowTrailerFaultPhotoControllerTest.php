<?php

use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('redirects a guest to login', function () {
    $fault = TrailerFault::factory()->create(['photo_path' => 'trailer-faults/example.jpg']);

    test()->get(route('admin.trailer-faults.photo', $fault))->assertRedirect(route('login'));
});

it('rejects an operator', function () {
    $fault = TrailerFault::factory()->create(['photo_path' => 'trailer-faults/example.jpg']);

    test()->actingAs(User::factory()->create())
        ->get(route('admin.trailer-faults.photo', $fault))
        ->assertForbidden();
});

it('streams the stored photo to a scaler', function () {
    Storage::fake('local');
    $path = UploadedFile::fake()->image('fault.jpg')->storeAs('trailer-faults', 'fault.jpg', 'local');
    $fault = TrailerFault::factory()->create(['photo_path' => $path]);

    test()->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.trailer-faults.photo', $fault))
        ->assertOk();
});

it('404s when there is no photo', function () {
    $fault = TrailerFault::factory()->create(['photo_path' => null]);

    test()->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.trailer-faults.photo', $fault))
        ->assertNotFound();
});
