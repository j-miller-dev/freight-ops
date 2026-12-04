<?php

use App\Actions\Loading\CloseManifest;
use App\Actions\Loading\VerifyHandlingUnitDg;
use App\Enums\EventType;
use App\Exceptions\Loading\ManifestNotOpen;
use App\Exceptions\Loading\ManifestNotReadyToClose;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\OperationalEvent;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function loadOnePalletConsignment(Manifest $manifest): Consignment
{
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
    ]);

    return $consignment;
}

/** A two-pallet consignment with only the first piece loaded on this manifest. */
function loadPartialConsignment(Manifest $manifest): Consignment
{
    $consignment = Consignment::factory()->create(['item_count' => 2]);
    $loaded = HandlingUnit::factory()->for($consignment)->create(['piece_number' => 1]);
    HandlingUnit::factory()->for($consignment)->create(['piece_number' => 2]);
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $loaded->getKey(),
    ]);

    return $consignment;
}

/** A single DG pallet, loaded onto the manifest just now. */
function loadDgPalletConsignment(Manifest $manifest): HandlingUnit
{
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['dg_class' => '8']);
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
        'loaded_at' => now(),
    ]);

    return $pallet;
}

it('closes a fully reconciled, finished manifest without needing acknowledgement', function () {
    $manifest = Manifest::factory()->create([
        'status' => 'open',
        'loading_finished_at' => now(),
    ]);
    loadOnePalletConsignment($manifest);
    TrailerPhoto::factory()->for($manifest)->create();
    LoadingChecklist::factory()->for($manifest)->create();
    $scaler = User::factory()->scaler()->create();

    $closed = app(CloseManifest::class)->handle($manifest, $scaler);

    expect($closed->status)->toBe('closed')
        ->and($closed->closed_at)->not->toBeNull()
        ->and($closed->closed_by)->toBe($scaler->getKey())
        ->and($closed->close_summary)->toMatchArray([
            'consignments_total' => 1,
            'consignments_complete' => 1,
            'loading_finished' => true,
            'photos_taken' => 1,
            'checklist_submitted' => true,
            'closed_with_warnings' => false,
        ]);
});

it('refuses to close with outstanding consignments unless acknowledged', function () {
    $manifest = Manifest::factory()->create([
        'status' => 'open',
        'loading_finished_at' => now(),
    ]);
    // Only 1 of 2 pallets for this consignment are on the trailer.
    loadPartialConsignment($manifest);

    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class);

    $manifest->refresh();
    expect($manifest->status)->toBe('open');
});

it('refuses to close when loading was never marked finished', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => null]);
    loadOnePalletConsignment($manifest);
    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class);
});

it('closes anyway when the warning is acknowledged, recording the override', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => null]);
    $scaler = User::factory()->scaler()->create();

    $closed = app(CloseManifest::class)->handle($manifest, $scaler, acknowledged: true);

    expect($closed->status)->toBe('closed')
        ->and($closed->close_summary)->toMatchArray([
            'consignments_total' => 0,
            'consignments_complete' => 0,
            'loading_finished' => false,
            'closed_with_warnings' => true,
        ]);
});

it('refuses to close with unverified DG unless acknowledged', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    loadDgPalletConsignment($manifest);
    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class, '1 of 1 dangerous goods pallets not yet verified');

    expect($manifest->refresh()->status)->toBe('open');
});

it('closes without acknowledgement once every DG pallet is verified', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    $pallet = loadDgPalletConsignment($manifest);
    TrailerPhoto::factory()->for($manifest)->create();
    LoadingChecklist::factory()->for($manifest)->create();
    $scaler = User::factory()->scaler()->create();
    app(VerifyHandlingUnitDg::class)->handle($pallet, $scaler, now());

    $closed = app(CloseManifest::class)->handle($manifest, $scaler);

    expect($closed->status)->toBe('closed')
        ->and($closed->close_summary)->toMatchArray([
            'dg_total' => 1,
            'dg_verified' => 1,
            'closed_with_warnings' => false,
        ]);
});

it('does not count a verification from before this stint on the manifest', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['dg_class' => '8']);
    $scaler = User::factory()->scaler()->create();

    // Verified a day before it was placed on this trailer: stale.
    app(VerifyHandlingUnitDg::class)->handle($pallet, $scaler, now()->subDay());
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
        'loaded_at' => now(),
    ]);

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class);
});

it('refuses to close without any trailer photos unless acknowledged', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    loadOnePalletConsignment($manifest);
    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class, 'no trailer photos taken yet');

    expect($manifest->refresh()->status)->toBe('open');
});

it('closes without acknowledgement once a trailer photo exists', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    loadOnePalletConsignment($manifest);
    TrailerPhoto::factory()->for($manifest)->create();
    LoadingChecklist::factory()->for($manifest)->create();
    $scaler = User::factory()->scaler()->create();

    $closed = app(CloseManifest::class)->handle($manifest, $scaler);

    expect($closed->close_summary)->toMatchArray([
        'photos_taken' => 1,
        'closed_with_warnings' => false,
    ]);
});

it('refuses to close without a loading checklist unless acknowledged', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    loadOnePalletConsignment($manifest);
    TrailerPhoto::factory()->for($manifest)->create();
    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class, 'no load restraint checklist submitted yet');

    expect($manifest->refresh()->status)->toBe('open');
});

it('refuses to close a manifest that is already closed', function () {
    $manifest = Manifest::factory()->create(['status' => 'closed', 'closed_at' => now()]);
    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler, acknowledged: true))
        ->toThrow(ManifestNotOpen::class);
});

it('records one manifest_closed event for each pallet on the manifest', function () {
    $manifest = Manifest::factory()->create([
        'status' => 'open',
        'manifest_number' => 'MEL-SYD-261019-1',
        'loading_finished_at' => now(),
    ]);
    $consignment = loadOnePalletConsignment($manifest);
    $second = loadOnePalletConsignment($manifest);
    TrailerPhoto::factory()->for($manifest)->create();
    LoadingChecklist::factory()->for($manifest)->create();
    $scaler = User::factory()->scaler()->create();

    app(CloseManifest::class)->handle($manifest, $scaler);

    $events = OperationalEvent::query()->where('event_type', EventType::ManifestClosed)->get();

    expect($events)->toHaveCount(2)
        ->and($events->pluck('handling_unit_id')->all())->toEqualCanonicalizing(
            $consignment->handlingUnits()->pluck('id')
                ->merge($second->handlingUnits()->pluck('id'))->all(),
        )
        ->and($events->first()->actor_id)->toBe($scaler->getKey())
        ->and($events->first()->metadata)->toMatchArray([
            'manifest_id' => $manifest->getKey(),
            'manifest_number' => 'MEL-SYD-261019-1',
            'closed_with_warnings' => false,
        ]);
});

it('flags the closing events when the manifest was closed with warnings', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => null]);
    loadOnePalletConsignment($manifest);
    $scaler = User::factory()->scaler()->create();

    app(CloseManifest::class)->handle($manifest, $scaler, acknowledged: true);

    expect(OperationalEvent::query()->where('event_type', EventType::ManifestClosed)->first()->metadata)
        ->toMatchArray(['closed_with_warnings' => true]);
});

it('writes no closing events when the close is refused', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => null]);
    loadOnePalletConsignment($manifest);
    $scaler = User::factory()->scaler()->create();

    expect(fn () => app(CloseManifest::class)->handle($manifest, $scaler))
        ->toThrow(ManifestNotReadyToClose::class);

    expect(OperationalEvent::query()->where('event_type', EventType::ManifestClosed)->count())->toBe(0);
});
