<?php

use App\Enums\HandlingUnitStatus;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** A consignment with one handling unit per given status, in order. */
function reconciliationConsignment(string $connote, array $statuses): Consignment
{
    $consignment = Consignment::factory()->create([
        'connote_number' => $connote,
        'item_count' => count($statuses),
    ]);

    foreach ($statuses as $index => $status) {
        HandlingUnit::factory()->for($consignment)->create([
            'piece_number' => $index + 1,
            'current_status' => $status,
        ]);
    }

    return $consignment;
}

function search(array $connoteNumbers): array
{
    return test()->actingAs(User::factory()->scaler()->create())
        ->postJson(route('admin.connotes.search'), ['connotes' => implode("\n", $connoteNumbers)])
        ->assertOk()
        ->json('data');
}

it('rejects a guest', function () {
    test()->postJson(route('admin.connotes.search'), ['connotes' => 'CN-001'])->assertUnauthorized();
});

it('rejects an operator, but allows a scaler, supervisor and admin', function () {
    test()->actingAs(User::factory()->create())
        ->postJson(route('admin.connotes.search'), ['connotes' => 'CN-001'])
        ->assertForbidden();

    foreach (['scaler', 'supervisor', 'admin'] as $role) {
        test()->actingAs(User::factory()->create(['role' => $role]))
            ->postJson(route('admin.connotes.search'), ['connotes' => 'CN-001'])
            ->assertOk();
    }
});

it('reports a connote that does not exist', function () {
    $rows = search(['NOT-A-REAL-CONNOTE']);

    expect($rows)->toHaveCount(1)
        ->and($rows[0]['connote_number'])->toBe('NOT-A-REAL-CONNOTE')
        ->and($rows[0]['found'])->toBeFalse();
});

it('parses connotes split across lines and commas, in order, deduplicated', function () {
    reconciliationConsignment('CN-A', [HandlingUnitStatus::Pending]);
    reconciliationConsignment('CN-B', [HandlingUnitStatus::Pending]);

    $rows = search(["CN-B, CN-A,CN-B\nCN-A"]);

    expect(array_column($rows, 'connote_number'))->toBe(['CN-B', 'CN-A']);
});

it('is not_arrived when every piece is still pending', function () {
    reconciliationConsignment('CN-PENDING', [HandlingUnitStatus::Pending, HandlingUnitStatus::Pending]);

    expect(search(['CN-PENDING'])[0]['overall_status'])->toBe('not_arrived');
});

it('is in_progress once some pieces have arrived but not all are loaded', function () {
    reconciliationConsignment('CN-PARTIAL', [HandlingUnitStatus::Received, HandlingUnitStatus::Pending]);

    expect(search(['CN-PARTIAL'])[0]['overall_status'])->toBe('in_progress');
});

it('is loaded once every piece is loaded', function () {
    reconciliationConsignment('CN-LOADED', [HandlingUnitStatus::Loaded, HandlingUnitStatus::Loaded]);

    expect(search(['CN-LOADED'])[0]['overall_status'])->toBe('loaded');
});

it('is held if any piece is held, even with the rest loaded', function () {
    reconciliationConsignment('CN-HELD', [HandlingUnitStatus::Loaded, HandlingUnitStatus::Held]);

    expect(search(['CN-HELD'])[0]['overall_status'])->toBe('held');
});

it('is exception if any piece is in exception, overriding held and loaded', function () {
    reconciliationConsignment('CN-EXCEPTION', [HandlingUnitStatus::Loaded, HandlingUnitStatus::Held, HandlingUnitStatus::Exception]);

    expect(search(['CN-EXCEPTION'])[0]['overall_status'])->toBe('exception');
});

it('is dispatched once every piece is dispatched', function () {
    reconciliationConsignment('CN-DISPATCHED', [HandlingUnitStatus::Dispatched]);

    expect(search(['CN-DISPATCHED'])[0]['overall_status'])->toBe('dispatched');
});

it('reports each piece\'s barcode, status, location and manifest', function () {
    $lane = Location::factory()->create(['code' => 'HOLD1']);
    $manifest = Manifest::factory()->create(['manifest_number' => 'MAN-001']);
    $consignment = Consignment::factory()->create(['item_count' => 1, 'sender_name' => 'Acme', 'receiver_name' => 'Bob']);
    $pallet = HandlingUnit::factory()->for($consignment)->create([
        'piece_number' => 1,
        'current_status' => HandlingUnitStatus::Loaded,
        'current_location_id' => $lane->getKey(),
    ]);
    ManifestItem::factory()->create(['handling_unit_id' => $pallet->getKey(), 'manifest_id' => $manifest->getKey()]);

    $row = search([$consignment->connote_number])[0];

    expect($row['sender_name'])->toBe('Acme')
        ->and($row['receiver_name'])->toBe('Bob')
        ->and($row['pieces'])->toHaveCount(1)
        ->and($row['pieces'][0]['barcode'])->toBe($pallet->barcode)
        ->and($row['pieces'][0]['status'])->toBe('loaded')
        ->and($row['pieces'][0]['location_code'])->toBe('HOLD1')
        ->and($row['pieces'][0]['manifest_number'])->toBe('MAN-001');
});
