<?php

use App\Console\Commands\AlertManifestsAtRiskCommand;
use App\Console\Commands\EscalateMustTravelsCommand;
use App\Console\Commands\RefreshDemoDataCommand;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command(AlertManifestsAtRiskCommand::class)->everyFiveMinutes()->withoutOverlapping();
Schedule::command(EscalateMustTravelsCommand::class)->everyFiveMinutes()->withoutOverlapping();

// A demo deployment keeps itself stocked with trailers and freight, hourly so
// freight a tester has used up comes back.
Schedule::command(RefreshDemoDataCommand::class)->hourly()->withoutOverlapping()->when(fn (): bool => (bool) config('freight.demo_data'));
