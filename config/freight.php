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
    | Dangerous goods placard threshold
    |--------------------------------------------------------------------------
    |
    | Above this many kilograms of dangerous goods on one trailer, scalers are
    | prompted to check the placards. Counted from the quantity declared on the
    | DG paperwork, not pallet weight. A single figure for every class: the real
    | rules depend on class and packing, so this is a prompt, not a ruling.
    |
    */

    'dg_placard_threshold_kg' => (int) env('FREIGHT_DG_PLACARD_THRESHOLD_KG', 1000),

    /*
    |--------------------------------------------------------------------------
    | Demo data
    |--------------------------------------------------------------------------
    |
    | Set FREIGHT_DEMO_DATA=true on a demo deployment to have the scheduler
    | create each day's trailers and top up the freight. Never on a live site.
    |
    */

    'demo_data' => (bool) env('FREIGHT_DEMO_DATA', false),

    // The sign-in shown on the login page of a demo deployment. A scaler, so a
    // tester can try everything a runner or a supervisor can.
    'demo_login' => ['username' => 'demo', 'pin' => '1234'],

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
