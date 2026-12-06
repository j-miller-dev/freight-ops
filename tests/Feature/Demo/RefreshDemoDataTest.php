<?php

use App\Actions\Demo\MoveDemoFreight;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\MustTravel;
use App\Models\User;
use App\Support\Demo\DemoNetwork;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function demoAt(string $local): void
{
    test()->travelTo(CarbonImmutable::parse($local, 'Australia/Melbourne')->utc());
    test()->artisan('demo:refresh')->assertSuccessful();
}

/** @return array<string, int> manifests today, by primary destination */
function demoCounts(): array
{
    return Manifest::query()
        ->where('source', 'demo')
        ->with('destinations')
        ->get()
        ->groupBy(fn (Manifest $manifest) => $manifest->destinations->firstWhere('pivot.is_primary', true)->code)
        ->map->count()
        ->all();
}

beforeEach(function () {
    config(['freight.home_depot_code' => 'MEL']);
    User::factory()->create();
});

it('plans the same trailers for the same day, within the ranges asked for', function () {
    $monday = CarbonImmutable::parse('2026-12-07');
    $counts = array_count_values(array_column(DemoNetwork::plan($monday), 'primary'));

    expect(DemoNetwork::plan($monday))->toBe(DemoNetwork::plan($monday))
        ->and($counts['SYD'])->toBeBetween(6, 10)
        ->and($counts['ADL'])->toBeBetween(5, 7)
        ->and($counts['BNE'])->toBeBetween(4, 6)
        ->and($counts['PER'])->toBe(2)
        ->and($counts['DWN'])->toBe(1);
});

it('keeps regional places to about one trailer on any weekday', function () {
    foreach (range(1, 14) as $day) {
        $counts = array_count_values(array_column(DemoNetwork::plan(CarbonImmutable::parse('2026-12-01')->addDays($day)), 'primary'));

        if (CarbonImmutable::parse('2026-12-01')->addDays($day)->isWeekend()) {
            continue;
        }

        foreach (['TSV', 'DWN', 'WBL', 'SHP', 'TRG', 'MIL', 'LST'] as $place) {
            expect($counts[$place])->toBe(1);
        }

        foreach (['BEN', 'BAL', 'GEE', 'NCL', 'GLD', 'HBA'] as $place) {
            expect($counts[$place])->toBeBetween(1, 2);
        }
    }
});

it('runs only a few trailers from a couple of cities at the weekend', function () {
    $counts = array_count_values(array_column(DemoNetwork::plan(CarbonImmutable::parse('2026-12-06')), 'primary')); // Sunday

    expect($counts)->toEqualCanonicalizing(['SYD' => 2, 'BNE' => 2]);
});

it('creates the day, with a bay for every place and split trailers for shared towns', function () {
    demoAt('2026-12-07 10:00'); // Monday

    $manifests = Manifest::query()->where('source', 'demo')->with('destinations')->get();
    $split = $manifests->first(fn (Manifest $manifest) => $manifest->destinations->pluck('code')->sort()->values()->all() === ['CBR', 'WGA']);

    expect(demoCounts()['SYD'])->toBeBetween(6, 10)
        ->and($manifests->every(fn (Manifest $manifest) => $manifest->status === 'open'))->toBeTrue()
        ->and($manifests->pluck('manifest_number')->first())->toStartWith('MEL-')
        ->and($split)->not->toBeNull()
        ->and($split->destinations->firstWhere('pivot.is_primary', true)->code)->toBe('CBR');

    foreach (array_keys(DemoNetwork::DEPOTS) as $code) {
        $depot = Depot::query()->where('code', $code)->firstOrFail();

        expect(Location::query()->where('type', LocationType::Bay)->where('destination_depot_id', $depot->getKey())->count())->toBe(1);
    }

    expect(Location::query()->where('code', 'BAL17')->exists())->toBeTrue()
        ->and(Location::query()->where('type', LocationType::HoldingArea)->count())->toBe(0);
});

it('leaves a trailer alone once it exists, and adds nothing a second time', function () {
    demoAt('2026-12-07 12:00'); // an hour apart, same day for the app (UTC)
    $before = Manifest::query()->where('source', 'demo')->count();
    $manifest = Manifest::query()->where('source', 'demo')->firstOrFail();
    $manifest->forceFill(['status' => 'closed'])->save();

    demoAt('2026-12-07 13:00');

    expect(Manifest::query()->where('source', 'demo')->count())->toBe($before)
        ->and($manifest->refresh()->status)->toBe('closed');
});

it('always leaves freight to load, and stocks it back up once used', function () {
    demoAt('2026-12-07 10:00');
    $pending = fn (): int => HandlingUnit::query()->where('current_status', HandlingUnitStatus::Pending)->count();

    expect($pending())->toBeGreaterThanOrEqual(DemoNetwork::freightTarget('SYD') + 3 * 5);

    HandlingUnit::query()->update(['current_status' => HandlingUnitStatus::Loaded]);
    demoAt('2026-12-07 11:00');

    expect($pending())->toBeGreaterThan(40);
});

it('has weekend trailers for someone testing on a Saturday', function () {
    demoAt('2026-12-05 10:00'); // Saturday

    expect(demoCounts())->toEqualCanonicalizing(['SYD' => 2, 'BNE' => 2]);
});

it('does not let freight or trailers pile up over a week', function () {
    foreach (range(7, 14) as $day) {
        demoAt(sprintf('2026-12-%02d 10:00', $day));
    }

    $oldest = DB::table('handling_units')
        ->join('operational_events', 'operational_events.handling_unit_id', '=', 'handling_units.id')
        ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('manifest_items')->whereColumn('manifest_items.handling_unit_id', 'handling_units.id'))
        ->min('operational_events.occurred_at');

    expect(CarbonImmutable::parse($oldest)->diffInHours(now()))->toBeLessThanOrEqual(MoveDemoFreight::MAX_HOURS)
        ->and(Manifest::query()->where('status', 'open')->whereDate('service_date', '<', '2026-12-13')->count())->toBe(0)
        ->and(MustTravel::query()->count())->toBeGreaterThanOrEqual(5);
});

it('tops the day back up when testers have closed every trailer, weekends too', function () {
    demoAt('2026-12-12 10:00'); // Saturday
    Manifest::query()->update(['status' => 'closed']);

    demoAt('2026-12-12 11:00');

    expect(Manifest::query()->where('status', 'open')->count())->toBe(4);
});

it('runs pallets left in a retired holding lane to their bay', function () {
    demoAt('2026-12-07 10:00');
    $pallet = HandlingUnit::query()->whereNotNull('current_location_id')->doesntHave('manifestItem')->firstOrFail();
    $bay = $pallet->current_location_id;
    $lane = Location::factory()->create(['depot_id' => Depot::query()->where('code', 'MEL')->value('id'), 'type' => LocationType::HoldingArea, 'is_active' => false]);
    $pallet->forceFill(['current_location_id' => $lane->getKey()])->save();

    demoAt('2026-12-07 11:00');

    expect($pallet->refresh()->current_location_id)->toBe($bay);
});

it('refuses to run on a live site unless told to', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['freight.demo_data' => false]);

    $this->artisan('demo:refresh')->assertFailed();
    expect(Manifest::query()->count())->toBe(0);

    $this->artisan('demo:refresh', ['--force' => true])->assertSuccessful();
});

it('starts a fresh set when the date rolls over', function () {
    demoAt('2026-12-07 12:00');
    $first = Manifest::query()->where('source', 'demo')->count();

    demoAt('2026-12-08 12:00');

    expect(Manifest::query()->where('source', 'demo')->whereDate('service_date', '2026-12-08')->count())->toBeGreaterThan(0)
        ->and(Manifest::query()->where('source', 'demo')->count())->toBeGreaterThan($first);
});

it('gives testers an operator and a scaler login, shown on the login page only on a demo deployment', function () {
    config(['freight.demo_data' => false]);
    $this->get('/login')->assertInertia(fn ($page) => $page->where('demoLogins', null));

    config(['freight.demo_data' => true]);
    $this->get('/login')->assertInertia(fn ($page) => $page
        ->has('demoLogins', 2)
        ->where('demoLogins.0.username', 'demo-operator')
        ->where('demoLogins.1.username', 'demo')
        ->where('demoLogins.1.pin', '1234'));

    demoAt('2026-12-07 12:00');

    expect(User::query()->where('username', 'demo-operator')->firstOrFail()->role->value)->toBe('operator')
        ->and(User::query()->where('username', 'demo')->firstOrFail()->role->value)->toBe('scaler');

    $this->postJson('/login/pin', ['username' => 'demo-operator', 'pin' => '1234'])->assertOk();
    $this->assertAuthenticated();
});

it('puts the demo pins back each refresh, so the hint stays true', function () {
    demoAt('2026-12-07 12:00');
    User::query()->whereIn('username', ['demo', 'demo-operator'])->update(['pin' => bcrypt('9999')]);

    demoAt('2026-12-07 13:00');

    $this->postJson('/login/pin', ['username' => 'demo', 'pin' => '1234'])->assertOk();
    $this->postJson('/logout')->assertSuccessful();
    $this->postJson('/login/pin', ['username' => 'demo-operator', 'pin' => '1234'])->assertOk();
});

it('shows the early shift the depot\'s own manifests, not yesterday\'s', function () {
    // 8am Wednesday in Melbourne is still Tuesday evening in UTC.
    $this->travelTo(CarbonImmutable::parse('2026-12-09 08:00', 'Australia/Melbourne')->utc());
    $destination = Depot::factory()->create();
    $wednesday = Manifest::factory()->create(['service_date' => '2026-12-09', 'status' => 'open']);
    $tuesday = Manifest::factory()->create(['service_date' => '2026-12-08', 'status' => 'open']);
    $wednesday->destinations()->attach($destination, ['is_primary' => true]);
    $tuesday->destinations()->attach($destination, ['is_primary' => true]);

    $numbers = collect($this->actingAs(User::factory()->create())
        ->getJson(route('loading.manifests', ['destination_id' => $destination->getKey()]))
        ->assertOk()->json('data'))->pluck('manifest_number');

    expect($numbers->all())->toBe([$wednesday->manifest_number]);
});

it('keeps freight waiting for every open trailer, not just every place', function () {
    demoAt('2026-12-07 10:00'); // Monday, several Sydney trailers
    $sydneyTrailers = Manifest::query()->where('source', 'demo')->where('status', 'open')
        ->whereHas('destinations', fn ($query) => $query->where('code', 'SYD'))->count();

    HandlingUnit::query()->whereHas('consignment', fn ($query) => $query->whereHas('destinationDepot', fn ($depot) => $depot->where('code', 'SYD')))
        ->doesntHave('manifestItem')->where('current_status', HandlingUnitStatus::Pending)->update(['current_status' => HandlingUnitStatus::Loaded]);
    demoAt('2026-12-07 11:00');

    $waiting = HandlingUnit::query()->whereHas('consignment', fn ($query) => $query->whereHas('destinationDepot', fn ($depot) => $depot->where('code', 'SYD')))
        ->doesntHave('manifestItem')->where('current_status', HandlingUnitStatus::Pending)->count();

    expect($waiting)->toBeGreaterThanOrEqual(15 * $sydneyTrailers);
});
