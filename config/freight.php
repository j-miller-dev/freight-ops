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

    // A piece longer or wider than this (cm) is shown as oversize: it needs
    // planning before it goes on a trailer. A working figure, to be confirmed.
    'oversize_cm' => ['length' => 240, 'width' => 150],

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

    /*
    |--------------------------------------------------------------------------
    | Photo storage
    |--------------------------------------------------------------------------
    |
    | The filesystem disk trailer, damage, fault and inbox photos are kept on.
    | The default "local" disk is storage/app/private: on a container host that
    | is erased on every deploy unless a persistent volume is mounted at
    | /app/storage/app (Coolify: Storages, add a volume with that destination).
    |
    */
    'photo_disk' => env('FREIGHT_PHOTO_DISK', 'local'),

    // How long freight may wait in the depot before it shows as overdue, by the
    // customer's flag. An admin can set a different time for one customer.
    'overdue_after_hours' => [
        'priority' => 6,
        'standard' => 24,
        'can_wait' => 48,
    ],

    // The sign-ins shown on the login page of a demo deployment: a loader on a
    // tablet, and a scaler who can try everything else.
    // The scaler login must stay second: demo freight is recorded against it.
    'demo_logins' => [
        ['key' => 'operator', 'label' => 'Operator', 'hint' => 'Loader on a tablet', 'username' => 'demo-operator', 'pin' => '1234', 'role' => 'operator'],
        ['key' => 'scaler', 'label' => 'Admin / scaler', 'hint' => 'Closes trailers, photos, must travel', 'username' => 'demo', 'pin' => '1234', 'role' => 'scaler'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Seeded loader
    |--------------------------------------------------------------------------
    |
    | The username the freight seeder records as loader and finisher.
    |
    */

    'seed_loader_username' => env('SEED_LOADER_USERNAME', 'jason.miller'),

    // The depot's own timezone: "today" and ages are worked out in it.
    'timezone' => env('FREIGHT_TIMEZONE', 'Australia/Melbourne'),

    // Days without a scan before an order is suggested as a must travel.
    'must_travel_express_quiet_days' => 2,
    'must_travel_quiet_days' => 7,

];
