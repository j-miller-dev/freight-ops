<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Home depot
    |--------------------------------------------------------------------------
    |
    | Everyone works out of one depot for now, so the bays that runners direct
    | freight to are looked up under this depot code.
    |
    */

    'home_depot_code' => env('FREIGHT_HOME_DEPOT', 'MEL'),

    /*
    |--------------------------------------------------------------------------
    | Simulated scans
    |--------------------------------------------------------------------------
    |
    | The "Simulate seeded scan" buttons pick a random seeded pallet. They are
    | always on in local and testing; set FREIGHT_SIMULATE_SCANS=true to turn
    | them on for a demo deployment. Leave it off on a live site.
    |
    */

    'simulate_scans' => (bool) env('FREIGHT_SIMULATE_SCANS', false),

    /*
    |--------------------------------------------------------------------------
    | Seeded loader
    |--------------------------------------------------------------------------
    |
    | The username the freight seeder records as loader and finisher.
    |
    */

    'seed_loader_username' => env('SEED_LOADER_USERNAME', 'jason.miller'),

    /*
    |--------------------------------------------------------------------------
    | Releasing held freight
    |--------------------------------------------------------------------------
    |
    | A working day runs until the cut-off hour the next morning, in the
    | depot's timezone. List public holidays as 'Y-m-d' strings. Only so many
    | runners come off the floor for released freight at once, and one who has
    | not scanned for a while gives up their place.
    |
    */

    'timezone' => env('FREIGHT_TIMEZONE', 'Australia/Melbourne'),
    'day_ends_at_hour' => 4,
    'public_holidays' => [],
    'max_release_runners' => 3,

    // Pallets that fit in a holding lane, unless the lane sets its own.
    'holding_lane_capacity' => 20,
    'release_runner_idle_minutes' => 30,

];
