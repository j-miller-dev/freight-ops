<?php

use App\Console\Commands\AlertOverdueHoldingLanesCommand;
use App\Console\Commands\ReleaseDueHoldingFreightCommand;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command(AlertOverdueHoldingLanesCommand::class)->everyFifteenMinutes();
Schedule::command(ReleaseDueHoldingFreightCommand::class)->everyFiveMinutes()->withoutOverlapping();
