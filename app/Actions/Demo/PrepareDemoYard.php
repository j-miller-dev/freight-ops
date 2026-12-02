<?php

namespace App\Actions\Demo;

use App\Enums\LocationType;
use App\Enums\TrailerOwner;
use App\Enums\TrailerType;
use App\Enums\UserRole;
use App\Models\Depot;
use App\Models\HoldingRule;
use App\Models\Location;
use App\Models\Trailer;
use App\Models\User;
use App\Support\Demo\DemoNetwork;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Everything the demo freight stands on: depots, a bay for each place, the
 * holding lanes and rules, and a few trailers. Safe to run any number of times.
 */
class PrepareDemoYard
{
    public const HOLDING_SENDERS = [
        'Summit Pool & Garden' => 2,
        'Parkside Building Supplies' => 3,
        'Harbourline Hardware' => 4,
        'Ironbark Timber' => 5,
    ];

    /**
     * @return array{home: Depot, depots: array<string, Depot>, lanes: array<int, Location>, trailers: list<Trailer>, loader: User}
     */
    public function handle(): array
    {
        $home = Depot::query()->updateOrCreate(
            ['code' => (string) config('freight.home_depot_code')],
            ['name' => 'Melbourne Cross-Dock', 'timezone' => 'Australia/Melbourne', 'is_active' => true],
        );

        $depots = [];

        foreach (DemoNetwork::DEPOTS as $code => [$name, $timezone, $bay]) {
            $depot = Depot::query()->firstOrCreate(
                ['code' => $code],
                ['name' => "{$name} Depot", 'timezone' => $timezone, 'is_active' => true],
            );
            $depots[$code] = $depot;

            // A place that already has a bay keeps it.
            $hasBay = Location::query()
                ->where('depot_id', $home->getKey())
                ->where('type', LocationType::Bay)
                ->where('destination_depot_id', $depot->getKey())
                ->exists();

            if (! $hasBay) {
                Location::query()->updateOrCreate(
                    ['depot_id' => $home->getKey(), 'code' => $code.$bay],
                    ['name' => "{$name} bay", 'type' => LocationType::Bay, 'destination_depot_id' => $depot->getKey(), 'is_active' => true],
                );
            }
        }

        $lanes = [];

        foreach (range(1, 5) as $lane) {
            $lanes[$lane] = Location::query()->updateOrCreate(
                ['depot_id' => $home->getKey(), 'code' => "HOLD{$lane}"],
                ['name' => "Holding lane {$lane}", 'type' => LocationType::HoldingArea, 'lane' => $lane, 'is_active' => true],
            );
        }

        foreach (self::HOLDING_SENDERS as $sender => $baseLane) {
            HoldingRule::query()->firstOrCreate(
                ['sender_name' => $sender],
                ['max_hold_days' => $baseLane >= 4 ? 3 : 2, 'base_lane' => $baseLane, 'reason' => 'Store replenishment, not urgent', 'is_active' => true],
            );
        }

        $trailers = [];

        foreach (['F-Ops 1', 'F-Ops 2', 'F-Ops 3'] as $name) {
            $trailers[] = Trailer::query()->firstOrCreate(
                ['name' => $name],
                ['owner' => TrailerOwner::Own, 'operator_name' => null, 'default_type' => TrailerType::BDouble, 'is_active' => true],
            );
        }

        foreach (['Russell Coight Transport', 'Dingo Creek Haulage'] as $company) {
            $trailers[] = Trailer::query()->firstOrCreate(
                ['name' => $company],
                ['owner' => TrailerOwner::Contractor, 'operator_name' => $company, 'default_type' => TrailerType::BDouble, 'is_active' => true],
            );
        }

        $loader = User::query()->where('username', config('freight.seed_loader_username'))->first()
            ?? User::query()->orderBy('id')->first()
            ?? throw new RuntimeException('There are no users to record the demo freight against. Seed the dev users first.');

        $demo = (array) config('freight.demo_login');
        User::query()->updateOrCreate(
            ['username' => $demo['username']],
            [
                'name' => 'Demo Tester',
                'email' => 'demo@example.com',
                'password' => Str::random(40),
                'pin' => $demo['pin'],
                'role' => UserRole::Scaler,
                'email_verified_at' => now(),
            ],
        );

        return ['home' => $home, 'depots' => $depots, 'lanes' => $lanes, 'trailers' => $trailers, 'loader' => $loader];
    }
}
