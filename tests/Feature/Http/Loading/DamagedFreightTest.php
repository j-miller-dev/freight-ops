<?php

use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\User;
use App\Models\WarningAcknowledgement;
use App\Support\Loading\ManifestConsignmentBoard;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/**
 * A pallet for an open trailer that a loader has just reported damaged.
 *
 * @return array{manifest: Manifest, pallet: HandlingUnit}
 */
function reportedDamage(): array
{
    config(['freight.home_depot_code' => 'MEL']);
    Location::factory()->create([
        'depot_id' => Depot::factory()->create(['code' => 'MEL'])->getKey(),
        'type' => LocationType::ExceptionArea,
    ]);
    $destination = Depot::factory()->create();
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $manifest->destinations()->attach($destination, ['is_primary' => true]);
    $pallet = HandlingUnit::factory()
        ->for(Consignment::factory()->create(['destination_depot_id' => $destination->getKey(), 'item_count' => 1]))
        ->create();

    test()->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.exceptions', $manifest), ['barcode' => $pallet->barcode, 'category' => 'damage'])
        ->assertCreated();

    return ['manifest' => $manifest, 'pallet' => $pallet->refresh()];
}

/** @param  list<string>  $acknowledged */
function loadDamaged(Manifest $manifest, HandlingUnit $pallet, array $acknowledged = []): TestResponse
{
    return test()->actingAs(User::factory()->create())->postJson(route('loading.scan', $manifest), [
        'barcode' => $pallet->barcode,
        'client_event_id' => (string) Str::uuid(),
        'occurred_at' => now()->toISOString(),
        'acknowledged_warnings' => $acknowledged,
    ]);
}

function pieceWhere(Manifest $manifest, HandlingUnit $pallet): string
{
    return app(ManifestConsignmentBoard::class)->detail($manifest, $pallet->consignment)['pieces'][0]['where']['label'];
}

it('flags the pallet and says who has it once a scaler takes it', function () {
    ['manifest' => $manifest, 'pallet' => $pallet] = reportedDamage();

    expect($pallet->damage_reported_at)->not->toBeNull()
        ->and(pieceWhere($manifest, $pallet))->toBe('Damaged, awaiting scaler');

    $this->actingAs(User::factory()->scaler()->create(['name' => 'Sam Scaler']))
        ->postJson(route('admin.damaged-freight.attend', $pallet))
        ->assertOk();

    expect(pieceWhere($manifest, $pallet->refresh()))->toBe('Damaged, with Sam Scaler');
});

it('warns before a damaged pallet is loaded, records a confirm, and keeps the flag', function () {
    ['manifest' => $manifest, 'pallet' => $pallet] = reportedDamage();

    loadDamaged($manifest, $pallet)->assertStatus(409)->assertJsonPath('error.code', 'damaged_freight');
    expect($pallet->manifestItem()->exists())->toBeFalse();

    loadDamaged($manifest, $pallet, ['damaged_freight'])->assertCreated();

    expect($pallet->refresh()->damage_reported_at)->not->toBeNull()
        ->and(WarningAcknowledgement::query()->where('warning_type', 'damaged_freight')->count())->toBe(1);

    // Loading changed its status, but it is still on the scalers' list.
    $this->actingAs(User::factory()->scaler()->create())
        ->getJson(route('admin.operations.data'))
        ->assertJsonPath('data.exceptions.0.barcode', $pallet->barcode)
        ->assertJsonPath('data.exceptions.0.damaged', true);
});

it('comes off the list only when a scaler says it is OK to send', function () {
    ['manifest' => $manifest, 'pallet' => $pallet] = reportedDamage();

    $this->actingAs(User::factory()->create())
        ->postJson(route('admin.damaged-freight.clear', $pallet))
        ->assertForbidden();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('admin.damaged-freight.clear', $pallet))
        ->assertOk();

    expect($pallet->refresh()->damage_reported_at)->toBeNull()
        ->and($pallet->current_status)->toBe(HandlingUnitStatus::Staged);

    loadDamaged($manifest, $pallet)->assertCreated();
});
