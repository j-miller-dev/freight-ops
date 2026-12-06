<?php

use App\Actions\Loading\ReportHandlingUnitException;
use App\Enums\DamageReason;
use App\Enums\ExceptionCategory;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function overviewData(): array
{
    return test()->actingAs(User::factory()->scaler()->create())
        ->getJson(route('admin.operations.data', ['origin' => '']))
        ->assertOk()
        ->json('data');
}

it('rejects a guest', function () {
    test()->getJson(route('admin.operations.data'))->assertUnauthorized();
});

it('rejects an operator, but allows a scaler, supervisor and admin', function () {
    test()->actingAs(User::factory()->create())
        ->getJson(route('admin.operations.data'))
        ->assertForbidden();

    foreach (['scaler', 'supervisor', 'admin'] as $role) {
        test()->actingAs(User::factory()->create(['role' => $role]))
            ->getJson(route('admin.operations.data'))
            ->assertOk();
    }
});

it('keeps a closed manifest on the list, marked closed and after the open ones', function () {
    Manifest::factory()->create(['status' => 'closed', 'closed_at' => now(), 'manifest_number' => 'A-CLOSED']);
    Manifest::factory()->create(['status' => 'open', 'manifest_number' => 'Z-OPEN']);

    expect(collect(overviewData()['manifests'])->map(fn ($row) => [$row['manifest_number'], $row['status']])->all())
        ->toBe([['Z-OPEN', 'open'], ['A-CLOSED', 'closed']]);
});

it('filters by depot, destination and day, starting at yesterday and today at the home depot', function () {
    config(['freight.home_depot_code' => 'MEL']);
    $mel = Depot::factory()->create(['code' => 'MEL']);
    $syd = Depot::factory()->create(['code' => 'SYD']);
    $adl = Depot::factory()->create(['code' => 'ADL']);
    $make = function (Depot $origin, Depot $destination, string $date, string $number) {
        $manifest = Manifest::factory()->create(['depot_id' => $origin->getKey(), 'service_date' => $date, 'manifest_number' => $number]);
        $manifest->destinations()->attach($destination, ['is_primary' => true]);
    };
    $today = now(config('freight.timezone'))->toDateString();
    $yesterday = now(config('freight.timezone'))->subDay()->toDateString();
    $make($mel, $syd, $today, 'MEL-SYD-NOW');
    $make($mel, $adl, $yesterday, 'MEL-ADL-YEST');
    $make($mel, $syd, now(config('freight.timezone'))->subDays(5)->toDateString(), 'MEL-SYD-OLD');
    $make($adl, $syd, $today, 'ADL-SYD-NOW');
    $scaler = User::factory()->scaler()->create();
    $numbers = fn (array $query) => collect(test()->actingAs($scaler)->getJson(route('admin.operations.data', $query))->json('data.manifests'))->pluck('manifest_number')->sort()->values()->all();

    expect($numbers([]))->toBe(['MEL-ADL-YEST', 'MEL-SYD-NOW'])
        ->and($numbers(['destination' => 'SYD']))->toBe(['MEL-SYD-NOW'])
        ->and($numbers(['origin' => 'ADL']))->toBe(['ADL-SYD-NOW'])
        ->and($numbers(['from' => now(config('freight.timezone'))->subDays(7)->toDateString()]))->toBe(['MEL-ADL-YEST', 'MEL-SYD-NOW', 'MEL-SYD-OLD']);
});

it('lets a scaler close any manifest from the overview and put it back', function () {
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $scaler = User::factory()->scaler()->create();

    test()->actingAs($scaler)->postJson(route('loading.manifest.close', $manifest), ['acknowledged' => true])->assertOk();
    expect($manifest->refresh()->status)->toBe('closed');

    test()->actingAs($scaler)->postJson(route('admin.manifests.reopen', $manifest))->assertOk()->assertJsonPath('data.status', 'open');
    $manifest->refresh();
    expect($manifest->status)->toBe('open')
        ->and($manifest->closed_at)->toBeNull();

    test()->actingAs(User::factory()->create())->postJson(route('admin.manifests.reopen', $manifest))->assertForbidden();
});

it('reports an open manifest\'s reconciliation and dg progress', function () {
    $manifest = Manifest::factory()->create([
        'status' => 'open',
        'manifest_number' => 'MEL-SYD-261019-1',
        'loading_finished_at' => null,
    ]);
    $consignment = Consignment::factory()->create(['item_count' => 2]);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['piece_number' => 1]);
    HandlingUnit::factory()->for($consignment)->create(['piece_number' => 2]);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);

    $row = overviewData()['manifests'][0];

    expect($row['manifest_number'])->toBe('MEL-SYD-261019-1')
        ->and($row['consignments_total'])->toBe(1)
        ->and($row['consignments_complete'])->toBe(0)
        ->and($row['loading_finished'])->toBeFalse()
        ->and($row['dg_total'])->toBe(0)
        ->and($row['ready_to_close'])->toBeFalse();
});

it('marks a manifest ready to close once fully reconciled, finished and dg-verified', function () {
    $manifest = Manifest::factory()->create(['status' => 'open', 'loading_finished_at' => now()]);
    $consignment = Consignment::factory()->create(['item_count' => 1]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);

    expect(overviewData()['manifests'][0]['ready_to_close'])->toBeTrue();
});

it('keeps each open manifest\'s consignment and dg progress separate from the others', function () {
    $manifestA = Manifest::factory()->create([
        'status' => 'open',
        'manifest_number' => 'MEL-SYD-261205-1',
        'departs_at' => now()->addHour(),
    ]);
    $consignmentA = Consignment::factory()->create(['item_count' => 2]);
    $palletA = HandlingUnit::factory()->for($consignmentA)->create(['piece_number' => 1, 'dg_class' => '8']);
    HandlingUnit::factory()->for($consignmentA)->create(['piece_number' => 2]);
    ManifestItem::factory()->create(['manifest_id' => $manifestA->getKey(), 'handling_unit_id' => $palletA->getKey()]);

    $manifestB = Manifest::factory()->create([
        'status' => 'open',
        'manifest_number' => 'MEL-SYD-261205-2',
        'departs_at' => now()->addHours(2),
    ]);
    $consignmentB = Consignment::factory()->create(['item_count' => 1]);
    $palletB = HandlingUnit::factory()->for($consignmentB)->create();
    ManifestItem::factory()->create(['manifest_id' => $manifestB->getKey(), 'handling_unit_id' => $palletB->getKey()]);

    $rows = collect(overviewData()['manifests'])->keyBy('manifest_number');

    expect($rows['MEL-SYD-261205-1']['consignments_total'])->toBe(1)
        ->and($rows['MEL-SYD-261205-1']['consignments_complete'])->toBe(0)
        ->and($rows['MEL-SYD-261205-1']['dg_total'])->toBe(1)
        ->and($rows['MEL-SYD-261205-1']['dg_verified'])->toBe(0)
        ->and($rows['MEL-SYD-261205-2']['consignments_total'])->toBe(1)
        ->and($rows['MEL-SYD-261205-2']['consignments_complete'])->toBe(1)
        ->and($rows['MEL-SYD-261205-2']['dg_total'])->toBe(0);
});

it('lists exceptions with the category, note and reporter from the latest report', function () {
    $depot = Depot::factory()->create(['code' => 'MEL']);
    config(['freight.home_depot_code' => 'MEL']);
    Location::factory()->create(['depot_id' => $depot->getKey(), 'code' => 'EXC1', 'type' => LocationType::ExceptionArea]);
    $consignment = Consignment::factory()->create(['connote_number' => 'CN-DMG']);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['current_status' => HandlingUnitStatus::Staged]);
    $loader = User::factory()->create(['name' => 'Priya Loader']);

    app(ReportHandlingUnitException::class)->handle(
        handlingUnit: $pallet,
        reporter: $loader,
        category: ExceptionCategory::Damage,
        reason: DamageReason::FoundInBay,
        note: 'Corner crushed',
        occurredAt: now(),
    );

    $row = overviewData()['exceptions'][0];

    expect($row['connote_number'])->toBe('CN-DMG')
        ->and($row['category_label'])->toBe('Damage')
        ->and($row['note'])->toBe('Corner crushed')
        ->and($row['reported_by'])->toBe('Priya Loader')
        ->and($row['location_code'])->toBe('EXC1')
        ->and($row['reported_at'])->not->toBeNull();
});

it('omits a pallet that is not currently in exception status', function () {
    HandlingUnit::factory()->create(['current_status' => HandlingUnitStatus::Loaded]);

    expect(overviewData()['exceptions'])->toBeEmpty();
});

it('lists unresolved trailer faults with the manifest, reporter and photo flag', function () {
    $manifest = Manifest::factory()->create(['manifest_number' => 'MEL-SYD-261204-3']);
    $loader = User::factory()->create(['name' => 'Priya Loader']);
    TrailerFault::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'trailer_label' => 'F-Ops 9',
        'category' => 'tyres',
        'note' => 'Bare rear tyre',
        'photo_path' => 'trailer-faults/example.jpg',
        'reported_by' => $loader->getKey(),
    ]);

    $row = overviewData()['trailer_faults'][0];

    expect($row['trailer_label'])->toBe('F-Ops 9')
        ->and($row['manifest_number'])->toBe('MEL-SYD-261204-3')
        ->and($row['category_label'])->toBe('Tyres bare or unsafe')
        ->and($row['note'])->toBe('Bare rear tyre')
        ->and($row['has_photo'])->toBeTrue()
        ->and($row['reported_by'])->toBe('Priya Loader')
        ->and($row['reported_at'])->not->toBeNull();
});

it('omits a resolved trailer fault', function () {
    TrailerFault::factory()->resolved()->create();

    expect(overviewData()['trailer_faults'])->toBeEmpty();
});

it('flags an open manifest carrying more dangerous goods than the placard threshold', function () {
    $heavy = Manifest::factory()->create(['status' => 'open', 'manifest_number' => 'MEL-SYD-261205-7', 'departs_at' => now()->addHour()]);
    $light = Manifest::factory()->create(['status' => 'open', 'manifest_number' => 'MEL-SYD-261205-8', 'departs_at' => now()->addHours(2)]);

    foreach ([[$heavy, 700], [$heavy, 400], [$light, 90]] as [$manifest, $kg]) {
        $pallet = HandlingUnit::factory()->for(Consignment::factory()->create(['item_count' => 1]))->create(['dg_quantity_kg' => $kg, 'weight_kg' => 900, 'dg_class' => '8']);
        ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);
    }

    $rows = collect(overviewData()['manifests'])->keyBy('manifest_number');

    expect($rows['MEL-SYD-261205-7']['dg_declared_kg'])->toBe(1100)
        ->and($rows['MEL-SYD-261205-7']['dg_over_threshold'])->toBeTrue()
        ->and($rows['MEL-SYD-261205-8']['dg_declared_kg'])->toBe(90)
        ->and($rows['MEL-SYD-261205-8']['dg_over_threshold'])->toBeFalse();
});
