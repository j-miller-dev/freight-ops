<?php

use App\Console\Commands\AlertManifestsAtRiskCommand;
use App\Console\Commands\AlertOverdueHoldingLanesCommand;
use App\Console\Commands\RefreshDemoDataCommand;
use App\Console\Commands\ReleaseDueHoldingFreightCommand;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command(AlertOverdueHoldingLanesCommand::class)->everyFifteenMinutes();
Schedule::command(ReleaseDueHoldingFreightCommand::class)->everyFiveMinutes()->withoutOverlapping();
Schedule::command(AlertManifestsAtRiskCommand::class)->everyFiveMinutes()->withoutOverlapping();

// A demo deployment keeps itself stocked with trailers and freight, hourly so
// freight a tester has used up comes back.
Schedule::command(RefreshDemoDataCommand::class)->hourly()->withoutOverlapping()->when(fn (): bool => (bool) config('freight.demo_data'));
