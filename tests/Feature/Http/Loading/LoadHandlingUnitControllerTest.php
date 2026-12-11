<?php

use App\Enums\HandlingUnitStatus;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\OperationalEvent;
use App\Models\User;
use App\Notifications\FoodNearDangerousGoods;
use App\Support\FreightDay;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function loadingManifest(Depot $destination, string $status = 'open'): Manifest
{
    $manifest = Manifest::factory()->create(['status' => $status]);
    $manifest->destinations()->attach($destination, ['is_primary' => true]);

    return $manifest;
}

function loadingPallet(Depot $destination): HandlingUnit
{
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 1,
    ]);

    return HandlingUnit::factory()
        ->for($consignment)
        ->create(['current_status' => HandlingUnitStatus::Pending]);
}

function scanPayload(HandlingUnit $pallet, ?string $clientEventId = null): array
{
    return [
        'barcode' => $pallet->barcode,
        'client_event_id' => $clientEventId ?? (string) Str::uuid(),
        'occurred_at' => now()->toISOString(),
    ];
}

it('loads a pallet through the HTTP endpoint', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    );

    $response
        ->assertCreated()
        ->assertJsonPath('data.manifest_id', $manifest->getKey())
        ->assertJsonPath('data.handling_unit_id', $pallet->getKey())
        ->assertJsonPath('data.barcode', $pallet->barcode)
        ->assertJsonPath('data.piece_number', $pallet->piece_number)
        ->assertJsonPath('data.connote_number', $pallet->consignment->connote_number)
        ->assertJsonPath('data.consignment_progress.loaded_count', 1)
        ->assertJsonPath('data.consignment_progress.total_count', $pallet->consignment->item_count);

    expect(ManifestItem::query()->count())->toBe(1)
        ->and(OperationalEvent::query()->count())->toBe(1);
});

it('includes the sender and receiver so a loader can recognise the freight at a glance', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 1,
        'sender_name' => 'Ixom',
        'receiver_name' => 'Acme Hardware - Villawood',
    ]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['current_status' => HandlingUnitStatus::Pending]);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    )->assertCreated()
        ->assertJsonPath('data.sender_name', 'Ixom')
        ->assertJsonPath('data.receiver_name', 'Acme Hardware - Villawood');
});

it('reports sender and receiver as null when the consignment has none on file', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    )->assertCreated()
        ->assertJsonPath('data.sender_name', null)
        ->assertJsonPath('data.receiver_name', null);
});

it('flags a held-back consignment in the scan response without blocking the load', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);
    $pallet->consignment->forceFill([
        'held_back_at' => now(),
        'held_back_by' => $loader->getKey(),
        'held_back_reason' => 'Routine stock replenishment',
    ])->save();

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    );

    $response
        ->assertCreated()
        ->assertJsonPath('data.held_back', true)
        ->assertJsonPath('data.held_back_reason', 'Routine stock replenishment');

    expect(ManifestItem::query()->count())->toBe(1);
});

it('reports held_back as false for ordinary freight', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    );

    $response
        ->assertCreated()
        ->assertJsonPath('data.held_back', false)
        ->assertJsonPath('data.held_back_reason', null);
});

it('alerts scalers when a scanned dg pallet clashes with food already on the manifest', function () {
    Notification::fake();
    $loader = User::factory()->create();
    $scaler = User::factory()->scaler()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);

    $foodPallet = loadingPallet($destination);
    $foodPallet->forceFill(['is_food' => true])->save();
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $foodPallet->getKey(),
    ]);

    $dgConsignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 1,
    ]);
    $dgPallet = HandlingUnit::factory()
        ->for($dgConsignment)
        ->create(['current_status' => HandlingUnitStatus::Pending, 'dg_class' => '8']);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        [...scanPayload($dgPallet), 'acknowledged_warnings' => ['segregation_clash']],
    )->assertCreated();

    Notification::assertSentTo([$scaler], FoodNearDangerousGoods::class);
    Notification::assertNotSentTo([$loader], FoodNearDangerousGoods::class);
});

it('does not alert about an ordinary pallet with no dg or food', function () {
    Notification::fake();
    $loader = User::factory()->create();
    $scaler = User::factory()->scaler()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    )->assertCreated();

    Notification::assertNotSentTo([$scaler], FoodNearDangerousGoods::class);
});

it('returns an unassigned pending pallet for simulated scans', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);

    $this->actingAs($loader)
        ->getJson(route('loading.simulate-scan', $manifest))
        ->assertOk()
        ->assertJsonPath('data.barcode', $pallet->barcode)
        ->assertJsonPath('data.connote_number', $pallet->consignment->connote_number);
});

it('includes closed manifests in the picker with their closed status', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $openManifest = loadingManifest($destination, 'open');
    $closedManifest = loadingManifest($destination, 'closed');

    $response = $this->actingAs($loader)->getJson(route('loading.manifests', [
        'destination_id' => $destination->getKey(),
    ]));

    $response->assertOk()
        ->assertJsonPath('data.0.id', $openManifest->getKey())
        ->assertJsonPath('data.0.status', 'open')
        ->assertJsonPath('data.1.id', $closedManifest->getKey())
        ->assertJsonPath('data.1.status', 'closed');
});

it('rejects an invalid scan payload before reaching the action', function () {
    $loader = User::factory()->create();
    $manifest = loadingManifest(Depot::factory()->create());

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        [],
    );

    $response->assertUnprocessable()
        ->assertJsonValidationErrors([
            'barcode',
            'client_event_id',
            'occurred_at',
        ]);
});

it('translates a closed manifest into a loading conflict response', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination, 'closed');
    $pallet = loadingPallet($destination);

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    );

    $response->assertStatus(409)
        ->assertJsonPath('error.code', 'manifest_not_open');
});

it('returns the original result when an HTTP scan is retried', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);
    $payload = scanPayload($pallet);

    $firstResponse = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        $payload,
    );
    $retryResponse = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        $payload,
    );

    $firstResponse->assertCreated();
    $retryResponse
        ->assertCreated()
        ->assertJsonPath('data.manifest_item_id', $firstResponse->json('data.manifest_item_id'));

    expect(ManifestItem::query()->count())->toBe(1)
        ->and(OperationalEvent::query()->count())->toBe(1);
});

it('rejects reusing a client event for a different HTTP scan', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $firstManifest = loadingManifest($destination);
    $secondManifest = loadingManifest($destination);
    $firstPallet = loadingPallet($destination);
    $secondPallet = loadingPallet($destination);
    $clientEventId = (string) Str::uuid();

    $this->actingAs($loader)->postJson(
        route('loading.scan', $firstManifest),
        scanPayload($firstPallet, $clientEventId),
    )->assertCreated();

    $this->actingAs($loader)->postJson(
        route('loading.scan', $secondManifest),
        scanPayload($secondPallet, $clientEventId),
    )->assertStatus(409)
        ->assertJsonPath('error.code', 'client_event_conflict');

    expect(ManifestItem::query()->count())->toBe(1)
        ->and(OperationalEvent::query()->count())->toBe(1);
});

it('returns previous assignment details before allowing an override', function () {
    $loader = User::factory()->create(['name' => 'Original Loader']);
    $destination = Depot::factory()->create();
    $firstManifest = loadingManifest($destination);
    $secondManifest = loadingManifest($destination);
    $pallet = loadingPallet($destination);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $firstManifest),
        scanPayload($pallet),
    )->assertCreated();

    $response = $this->actingAs(User::factory()->create(['name' => 'Current Loader']))
        ->postJson(
            route('loading.scan', $secondManifest),
            scanPayload($pallet),
        );

    $response->assertStatus(409)
        ->assertJsonPath('error.code', 'handling_unit_already_assigned')
        ->assertJsonPath('error.details.previous_manifest_number', $firstManifest->manifest_number)
        ->assertJsonPath('error.details.previous_loader_name', 'Original Loader')
        ->assertJsonPath('error.details.selected_manifest_number', $secondManifest->manifest_number);
});

it('omits yesterday manifests by default', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $yesterdayManifest = Manifest::factory()->create(['service_date' => FreightDay::today()->subDay(), 'status' => 'open']);
    $yesterdayManifest->destinations()->attach($destination, ['is_primary' => true]);

    $response = $this->actingAs($loader)->getJson(route('loading.manifests', [
        'destination_id' => $destination->getKey(),
    ]));

    $response->assertOk()->assertJsonCount(0, 'data');
});

it('includes yesterday manifests when requested', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $yesterdayManifest = Manifest::factory()->create(['service_date' => FreightDay::today()->subDay(), 'status' => 'open']);
    $yesterdayManifest->destinations()->attach($destination, ['is_primary' => true]);

    $response = $this->actingAs($loader)->getJson(route('loading.manifests', [
        'destination_id' => $destination->getKey(),
        'include_yesterday' => 1,
    ]));

    $response->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $yesterdayManifest->getKey());
});

it('shows consignment split details', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $selectedManifest = loadingManifest($destination);
    $conflictManifest = loadingManifest($destination);

    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 2,
    ]);

    $firstPallet = HandlingUnit::factory()
        ->for($consignment)
        ->create(['current_status' => HandlingUnitStatus::Pending]);
    $secondPallet = HandlingUnit::factory()
        ->for($consignment)
        ->create(['current_status' => HandlingUnitStatus::Pending]);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $conflictManifest),
        scanPayload($firstPallet),
    )->assertCreated();

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $selectedManifest),
        scanPayload($secondPallet),
    );

    $response->assertStatus(409)
        ->assertJsonPath('error.code', 'consignment_split')
        ->assertJsonPath('error.details.total_count', 2)
        ->assertJsonPath('error.details.on_selected_after_scan', 1)
        ->assertJsonPath('error.details.conflicts.0.manifest_number', $conflictManifest->manifest_number)
        ->assertJsonPath('error.details.conflicts.0.pallet_count', 1);
});

it('does not ask again for a further piece of an already-split consignment', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $firstManifest = loadingManifest($destination);
    $secondManifest = loadingManifest($destination);

    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 3,
    ]);
    [$firstPallet, $secondPallet, $thirdPallet] = HandlingUnit::factory()
        ->count(3)
        ->for($consignment)
        ->create(['current_status' => HandlingUnitStatus::Pending]);

    $this->actingAs($loader)->postJson(
        route('loading.scan', $firstManifest),
        scanPayload($firstPallet),
    )->assertCreated();

    $this->actingAs($loader)->postJson(
        route('loading.scan', $secondManifest),
        [...scanPayload($secondPallet), 'acknowledged_warnings' => ['consignment_split']],
    )->assertCreated();

    // A third piece, also for $secondManifest: already an accepted
    // destination for this consignment, so no warning this time.
    $this->actingAs($loader)->postJson(
        route('loading.scan', $secondManifest),
        scanPayload($thirdPallet),
    )->assertCreated();

    expect(ManifestItem::query()->count())->toBe(3);
});

it('shows destination mismatch details', function () {
    $loader = User::factory()->create();
    $manifestDestination = Depot::factory()->create(['code' => 'SYD', 'name' => 'Sydney']);
    $palletDestination = Depot::factory()->create(['code' => 'MEL', 'name' => 'Melbourne']);
    $manifest = loadingManifest($manifestDestination);

    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $palletDestination->getKey(),
        'item_count' => 1,
    ]);
    $pallet = HandlingUnit::factory()
        ->for($consignment)
        ->create(['current_status' => HandlingUnitStatus::Pending]);

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($pallet),
    );

    $response->assertStatus(422)
        ->assertJsonPath('error.code', 'destination_mismatch')
        ->assertJsonPath('error.details.destination_code', 'MEL')
        ->assertJsonPath('error.details.destination_name', 'Melbourne')
        ->assertJsonPath('error.details.manifest_number', $manifest->manifest_number);
});

it('counts only this consignment when reporting pallets on the selected manifest', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $selectedManifest = loadingManifest($destination);
    $conflictManifest = loadingManifest($destination);

    // Unrelated freight already on the selected manifest must not inflate the count.
    foreach (range(1, 3) as $ignored) {
        ManifestItem::factory()->create([
            'manifest_id' => $selectedManifest->getKey(),
            'handling_unit_id' => loadingPallet($destination)->getKey(),
        ]);
    }

    // Nothing of this consignment is on the selected manifest yet, so the
    // warning still fires (a piece already there would make this scan just
    // another piece of an already-accepted split, not a new one).
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 2,
    ]);
    [$onConflict, $toScan] = HandlingUnit::factory()
        ->count(2)
        ->for($consignment)
        ->create(['current_status' => HandlingUnitStatus::Pending]);

    ManifestItem::factory()->create(['manifest_id' => $conflictManifest->getKey(), 'handling_unit_id' => $onConflict->getKey()]);

    $this->actingAs($loader)
        ->postJson(route('loading.scan', $selectedManifest), scanPayload($toScan))
        ->assertStatus(409)
        ->assertJsonPath('error.code', 'consignment_split')
        ->assertJsonPath('error.details.on_selected_after_scan', 1);
});

it('shows segregation clash details', function () {
    $loader = User::factory()->create();
    $destination = Depot::factory()->create();
    $manifest = loadingManifest($destination);

    $foodPallet = loadingPallet($destination);
    $foodPallet->forceFill(['is_food' => true])->save();
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $foodPallet->getKey(),
    ]);

    $dgConsignment = Consignment::factory()->create([
        'destination_depot_id' => $destination->getKey(),
        'item_count' => 1,
    ]);
    $dgPallet = HandlingUnit::factory()
        ->for($dgConsignment)
        ->create(['current_status' => HandlingUnitStatus::Pending, 'dg_class' => '8']);

    $response = $this->actingAs($loader)->postJson(
        route('loading.scan', $manifest),
        scanPayload($dgPallet),
    );

    $response->assertStatus(422)
        ->assertJsonPath('error.code', 'segregation_clash')
        ->assertJsonPath('error.details.issues.0.status', 'undecided')
        ->assertJsonPath('error.details.issues.0.a_label', 'Food')
        ->assertJsonPath('error.details.issues.0.b_label', 'Class 8')
        ->assertJsonPath('error.details.manifest_number', $manifest->manifest_number);
});
