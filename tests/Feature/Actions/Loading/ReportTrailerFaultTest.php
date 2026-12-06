<?php

use App\Actions\Admin\ResolveTrailerFault;
use App\Actions\Loading\ReportTrailerFault;
use App\Enums\TrailerFaultCategory;
use App\Models\Manifest;
use App\Models\Trailer;
use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('records a fault against the manifest with a snapshot of the trailer label', function () {
    $trailer = Trailer::factory()->create(['name' => 'F-Ops 7', 'registration' => 'XYZ987']);
    $manifest = Manifest::factory()->create(['trailer_id' => $trailer->getKey()]);
    $loader = User::factory()->create();

    $fault = app(ReportTrailerFault::class)->handle(
        manifest: $manifest,
        reportedBy: $loader,
        category: TrailerFaultCategory::Gate,
        note: 'Rear gate will not latch',
        photo: null,
    );

    expect($fault->manifest_id)->toBe($manifest->getKey())
        ->and($fault->trailer_label)->toBe('F-Ops 7-XYZ987')
        ->and($fault->category)->toBe(TrailerFaultCategory::Gate)
        ->and($fault->note)->toBe('Rear gate will not latch')
        ->and($fault->reported_by)->toBe($loader->getKey())
        ->and($fault->photo_path)->toBeNull()
        ->and($fault->resolved_at)->toBeNull();
});

it('stores an optional photo to disk', function () {
    Storage::fake('local');
    $manifest = Manifest::factory()->create();

    $fault = app(ReportTrailerFault::class)->handle(
        manifest: $manifest,
        reportedBy: User::factory()->create(),
        category: TrailerFaultCategory::Tyres,
        note: null,
        photo: UploadedFile::fake()->image('tyre.jpg'),
    );

    expect($fault->photo_path)->not->toBeNull();
    Storage::disk('local')->assertExists($fault->photo_path);
});

it('resolves a fault and records who and when', function () {
    $fault = TrailerFault::factory()->create();
    $scaler = User::factory()->scaler()->create();

    $resolved = app(ResolveTrailerFault::class)->handle($fault, $scaler);

    expect($resolved->resolved_at)->not->toBeNull()
        ->and($resolved->resolved_by)->toBe($scaler->getKey());
});
