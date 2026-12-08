<?php

use App\Enums\LocationType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\MustTravel;
use App\Models\OperationalEvent;
use App\Models\User;
use App\Notifications\MustTravelsRaised;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('takes a pasted column of connotes and reports the unknown ones', function () {
    Consignment::factory()->create(['connote_number' => '0000000001']);

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => "0000000001\r\n9999999999\n\n0000000001\n"])
        ->assertOk()
        ->assertJsonPath('data.added', 2)
        ->assertJsonPath('data.not_found', ['9999999999']);

    expect(MustTravel::query()->count())->toBe(2);
});

it('does not duplicate a connote pasted again', function () {
    $scaler = User::factory()->scaler()->create();

    foreach (range(1, 2) as $attempt) {
        $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    }

    expect(MustTravel::query()->count())->toBe(1);
});

it('does not let a loader add must travels', function () {
    $this->actingAs(User::factory()->create(['role' => 'operator']))
        ->postJson(route('must-travels.store'), ['connotes' => '0000000001'])
        ->assertForbidden();
});

it('shows a part-loaded consignment as still outstanding', function () {
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001', 'item_count' => 3]);
    $bay = Location::factory()->create([
        'code' => 'SYD02',
        'type' => LocationType::Bay,
        'destination_depot_id' => $consignment->destination_depot_id,
    ]);
    $loaded = HandlingUnit::factory()->for($consignment)->create(['piece_number' => 1]);
    ManifestItem::factory()->create(['handling_unit_id' => $loaded->getKey()]);
    HandlingUnit::factory()->for($consignment)->create(['piece_number' => 2, 'current_location_id' => $bay->getKey()]);

    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();

    $response = $this->actingAs($scaler)->getJson(route('must-travels.index'))
        ->assertOk()
        ->assertJsonPath('data.0.loaded', 1)
        ->assertJsonPath('data.0.in_bay', 1)
        ->assertJsonPath('data.0.not_scanned', 1)
        ->assertJsonPath('data.0.bay_codes', ['SYD02']);

    expect($response->json('data.0.status'))->toBe('missing');
});

it('removes a must travel, and keeps loaders out of the depot list', function () {
    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    $mustTravel = MustTravel::query()->sole();
    $loader = User::factory()->create(['role' => 'operator']);

    $this->actingAs($loader)->getJson(route('must-travels.index'))->assertForbidden();
    $this->actingAs($loader)->deleteJson(route('must-travels.destroy', $mustTravel))->assertForbidden();
    $this->actingAs($scaler)->deleteJson(route('must-travels.destroy', $mustTravel))->assertOk();

    expect(MustTravel::query()->count())->toBe(0);
});

it('shows a loader only the must travels for their trailer, and flags the scans', function () {
    config(['freight.home_depot_code' => 'MEL']);
    $home = Depot::factory()->create(['code' => 'MEL']);
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001', 'item_count' => 1]);
    Consignment::factory()->create(['connote_number' => '0000000002']);
    Location::factory()->create([
        'depot_id' => $home->getKey(),
        'type' => LocationType::Bay,
        'destination_depot_id' => $consignment->destination_depot_id,
    ]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    $manifest = Manifest::factory()->create(['status' => 'open']);
    $manifest->destinations()->attach($consignment->destination_depot_id, ['is_primary' => true]);
    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => "0000000001\n0000000002"])->assertOk();

    $this->actingAs(User::factory()->create(['role' => 'operator']));

    $this->getJson(route('loading.manifest.must-travels', $manifest))
        ->assertOk()
        ->assertJsonPath('data.*.connote_number', ['0000000001']);

    $this->postJson(route('unload.direction'), ['barcode' => $pallet->barcode])
        ->assertOk()
        ->assertJsonPath('data.must_travel', true);

    $this->postJson(route('loading.scan', $manifest), [
        'barcode' => $pallet->barcode,
        'client_event_id' => (string) Str::uuid(),
        'occurred_at' => now()->toISOString(),
    ])->assertCreated()->assertJsonPath('data.must_travel', true);
});

it('suggests express quiet for two days and other freight quiet for a week', function () {
    $quiet = fn (string $connote, string $service, int $days) => HandlingUnit::factory()->for(
        Consignment::factory()->create(['connote_number' => $connote, 'service_code' => $service, 'created_at' => now()->subDays($days)])
    )->create();

    $quiet('EXPRESS-OLD', 'EXPRESS', 3);
    $quiet('EXPRESS-NEW', 'EXPRESS', 1);
    $quiet('NORMAL-OLD', 'STANDARD', 8);
    $quiet('NORMAL-NEW', 'STANDARD', 3);
    $scanned = $quiet('SCANNED-TODAY', 'EXPRESS', 9);
    OperationalEvent::factory()->create(['handling_unit_id' => $scanned->getKey(), 'occurred_at' => now()]);
    ManifestItem::factory()->create(['handling_unit_id' => $quiet('GONE', 'STANDARD', 30)->getKey()]);

    $this->actingAs(User::factory()->scaler()->create())
        ->getJson(route('must-travels.suggestions'))
        ->assertOk()
        ->assertJsonPath('data.*.connote_number', ['NORMAL-OLD', 'EXPRESS-OLD']);
});

it('alerts only the scalers whose area the new freight is going to', function () {
    Notification::fake();
    $depot = Depot::factory()->create(['code' => 'SYD']);
    Consignment::factory()->create(['connote_number' => '0000000001', 'destination_depot_id' => $depot->getKey()]);

    $scaler = fn (?array $area) => User::factory()->scaler()->create(['area_codes' => $area]);
    $mine = $scaler(['SYD', 'CBR']);
    $everywhere = $scaler(null);
    $other = $scaler(['ADL']);
    $adder = $scaler(['SYD']);
    $loader = User::factory()->create(['role' => 'operator']);

    // The unknown number has no destination, so it is not part of any alert.
    $this->actingAs($adder)->postJson(route('must-travels.store'), ['connotes' => "0000000001\n9999999999"])->assertOk();

    Notification::assertSentTo(
        [$mine, $everywhere],
        MustTravelsRaised::class,
        fn (MustTravelsRaised $alert) => $alert->toArray($mine)['connotes'] === ['0000000001'],
    );
    Notification::assertNotSentTo([$other, $adder, $loader], MustTravelsRaised::class);

    // Pasting the same list again is not news.
    $this->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    Notification::assertSentToTimes($mine, MustTravelsRaised::class, 1);
});

it('does not alert anyone about freight that is already loaded', function () {
    Notification::fake();
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001', 'item_count' => 1]);
    ManifestItem::factory()->create(['handling_unit_id' => HandlingUnit::factory()->for($consignment)->create()->getKey()]);
    User::factory()->scaler()->create();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => '0000000001'])
        ->assertOk();

    Notification::assertNothingSent();
});

it('takes a scanned pallet label as its connote', function () {
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001']);
    $pallet = HandlingUnit::factory()->for($consignment)->create();

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => $pallet->barcode])
        ->assertOk()
        ->assertJsonPath('data.not_found', []);

    expect(MustTravel::query()->sole()->connote_number)->toBe('0000000001');
});

it('saves my area and refuses anything that is not a place code', function () {
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)->putJson(route('me.area'), ['codes' => ['SYD', 'CBR']])->assertOk();
    $this->putJson(route('me.area'), ['codes' => ['<b>']])->assertUnprocessable();

    expect($scaler->refresh()->area_codes)->toBe(['SYD', 'CBR']);

    $this->putJson(route('me.area'), ['codes' => []])->assertOk();
    expect($scaler->refresh()->area_codes)->toBe([]);
});

it('shows who is looking until they stop, someone takes over, or a shift passes', function () {
    $this->actingAs($sam = User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    $mustTravel = MustTravel::query()->sole();
    $alex = User::factory()->scaler()->create();
    $say = fn (User $user, string $kind) => $this->actingAs($user)
        ->postJson(route('must-travels.updates.store', $mustTravel), ['kind' => $kind])->assertCreated();
    $looking = fn () => $this->getJson(route('must-travels.index'))->json('data.0.looking.user_id');

    $say($sam, 'looking');
    expect($looking())->toBe($sam->getKey());

    $this->travel(1)->minutes();
    $say($alex, 'looking');
    expect($looking())->toBe($alex->getKey());

    $this->travel(1)->minutes();
    $say($alex, 'stopped_looking');
    expect($looking())->toBeNull();

    $this->travel(1)->minutes();
    $say($sam, 'looking');
    $this->travel(13)->hours();
    expect($looking())->toBeNull();
});

it('keeps notes and scans together in one history', function () {
    $consignment = Consignment::factory()->create(['connote_number' => '0000000001']);
    $pallet = HandlingUnit::factory()->for($consignment)->create(['piece_number' => 1]);
    OperationalEvent::factory()->create([
        'handling_unit_id' => $pallet->getKey(),
        'metadata' => ['to_location_code' => 'SYD02'],
        'occurred_at' => now()->subHour(),
    ]);
    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    $mustTravel = MustTravel::query()->sole();

    $this->postJson(route('must-travels.updates.store', $mustTravel), ['kind' => 'note'])->assertUnprocessable();
    $this->postJson(route('must-travels.updates.store', $mustTravel), ['kind' => 'note', 'body' => 'Not behind door 3'])->assertCreated();

    $this->getJson(route('must-travels.index'))
        ->assertJsonPath('data.0.latest_note.body', 'Not behind door 3')
        ->assertJsonPath('data.0.last_scan.where', 'SYD02');

    $this->getJson(route('must-travels.history', $mustTravel))
        ->assertOk()
        ->assertJsonPath('data.0.body', 'Not behind door 3')
        ->assertJsonPath('data.1.title', 'Piece 1 · Loaded SYD02');
});

it('keeps loaders out of the follow-up', function () {
    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('must-travels.store'), ['connotes' => '0000000001'])->assertOk();
    $mustTravel = MustTravel::query()->sole();

    $this->actingAs(User::factory()->create(['role' => 'operator']));
    $this->getJson(route('must-travels.history', $mustTravel))->assertForbidden();
    $this->postJson(route('must-travels.updates.store', $mustTravel), ['kind' => 'looking'])->assertForbidden();
});
