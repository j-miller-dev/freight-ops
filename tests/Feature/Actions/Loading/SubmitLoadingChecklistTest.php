<?php

use App\Actions\Loading\SubmitLoadingChecklist;
use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('records a clean checklist', function () {
    $manifest = Manifest::factory()->create();
    $loader = User::factory()->create(['name' => 'Jordan Loader']);

    $checklist = app(SubmitLoadingChecklist::class)->handle(
        manifest: $manifest,
        submittedBy: $loader,
        exceptions: [],
        driverPresent: true,
        strapperName: 'Pat Strapper',
        loaderSignature: 'data:image/png;base64,AAAA',
    );

    expect($checklist->manifest_id)->toBe($manifest->getKey())
        ->and($checklist->exceptions)->toBe([])
        ->and($checklist->driver_present)->toBeTrue()
        ->and($checklist->strapper_name)->toBe('Pat Strapper')
        ->and($checklist->loader_name)->toBe('Jordan Loader')
        ->and($checklist->submitted_by)->toBe($loader->getKey());
});

it('records flagged items with notes', function () {
    $manifest = Manifest::factory()->create();

    $checklist = app(SubmitLoadingChecklist::class)->handle(
        manifest: $manifest,
        submittedBy: User::factory()->create(),
        exceptions: [['key' => 'straps_used', 'note' => 'Only one strap available']],
        driverPresent: false,
        strapperName: null,
        loaderSignature: 'data:image/png;base64,AAAA',
    );

    expect($checklist->exceptions)->toBe([
        ['key' => 'straps_used', 'note' => 'Only one strap available'],
    ]);
});

it('replaces an earlier submission for the same manifest', function () {
    $manifest = Manifest::factory()->create();
    LoadingChecklist::factory()->for($manifest)->create(['exceptions' => [['key' => 'old', 'note' => null]]]);

    app(SubmitLoadingChecklist::class)->handle(
        manifest: $manifest,
        submittedBy: User::factory()->create(),
        exceptions: [],
        driverPresent: true,
        strapperName: null,
        loaderSignature: 'data:image/png;base64,AAAA',
    );

    expect(LoadingChecklist::query()->where('manifest_id', $manifest->getKey())->count())->toBe(1)
        ->and(LoadingChecklist::query()->sole()->exceptions)->toBe([]);
});
