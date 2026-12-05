<?php

use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Enums\ReleaseRunStatus;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Location;
use App\Models\Manifest;
use App\Models\ReleaseRun;
use App\Models\User;
use App\Support\Demo\DemoNetwork;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
        ->and(Location::query()->where('type', LocationType::HoldingArea)->count())->toBe(5);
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

it('always leaves freight to load, freight in holding and freight to run', function () {
    demoAt('2026-12-07 10:00');

    $pending = HandlingUnit::query()->where('current_status', HandlingUnitStatus::Pending)->count();
    $held = HandlingUnit::query()->where('current_status', HandlingUnitStatus::Held)->count();

    expect($pending)->toBeGreaterThanOrEqual(DemoNetwork::freightTarget('SYD') + 3 * 5)
        ->and($held)->toBeGreaterThanOrEqual(14)
        ->and(ReleaseRun::query()->where('status', ReleaseRunStatus::Open)->count())->toBeGreaterThan(0);
});

it('stocks the shelves back up once a tester has used the freight', function () {
    demoAt('2026-12-07 10:00');
    HandlingUnit::query()->where('current_status', HandlingUnitStatus::Pending)->update(['current_status' => HandlingUnitStatus::Loaded]);
    ReleaseRun::query()->update(['status' => ReleaseRunStatus::Done]);

    demoAt('2026-12-07 11:00');

    expect(HandlingUnit::query()->where('current_status', HandlingUnitStatus::Pending)->count())->toBeGreaterThan(40)
        ->and(ReleaseRun::query()->where('status', ReleaseRunStatus::Open)->count())->toBeGreaterThan(0);
});

it('has weekend trailers for someone testing on a Saturday', function () {
    demoAt('2026-12-05 10:00'); // Saturday

    expect(demoCounts())->toEqualCanonicalizing(['SYD' => 2, 'BNE' => 2]);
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

it('gives testers a demo login, shown on the login page only on a demo deployment', function () {
    config(['freight.demo_data' => false]);
    $this->get('/login')->assertInertia(fn ($page) => $page->where('demoLogin', null));

    config(['freight.demo_data' => true]);
    $this->get('/login')->assertInertia(fn ($page) => $page->where('demoLogin.username', 'demo')->where('demoLogin.pin', '1234'));

    demoAt('2026-12-07 12:00');

    $this->postJson('/login/pin', ['username' => 'demo', 'pin' => '1234'])->assertOk();
    $this->assertAuthenticated();
    expect(User::query()->where('username', 'demo')->firstOrFail()->role->value)->toBe('scaler');
});

it('puts the demo pin back each refresh, so the hint stays true', function () {
    demoAt('2026-12-07 12:00');
    User::query()->where('username', 'demo')->update(['pin' => bcrypt('9999')]);

    demoAt('2026-12-07 13:00');

    $this->postJson('/login/pin', ['username' => 'demo', 'pin' => '1234'])->assertOk();
});

it('lists demo freight as due today, not days late', function () {
    foreach (['2026-12-07 10:00', '2026-12-10 10:00', '2026-12-11 10:00', '2026-12-12 10:00'] as $local) { // Monday, Thursday, Friday, Saturday
        ReleaseRun::query()->delete();
        HandlingUnit::query()->delete(); // freight from the last pass would now be genuinely late
        demoAt($local);

        $board = $this->actingAs(User::query()->where('username', 'demo')->firstOrFail())
            ->getJson(route('unload.release-runs'))->assertOk()->json('data.runs');

        expect($board)->not->toBeEmpty()
            // No freight is due on a weekend, so what is listed then is honestly late.
            // On a working day freight is due today, or sits at a depot whose trailer is
            // leaving soon (a legitimate, non-late reason that the random demo plan
            // produces some days and not others). Never "Overdue", never "Due <later day>".
            ->and(collect($board)->pluck('due.label')->unique()->all())->each->toBeIn(
                CarbonImmutable::parse($local)->isWeekend() ? ['Overdue'] : ['Due today', 'Must leave today', 'Trailer leaving soon'],
            );
    }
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
