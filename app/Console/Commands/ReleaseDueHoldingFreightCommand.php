<?php

namespace App\Console\Commands;

use App\Actions\Unload\AlertLateReleaseRuns;
use App\Actions\Unload\AutoReleaseDueFreight;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class ReleaseDueHoldingFreightCommand extends Command
{
    protected $signature = 'holding-lanes:release-due';

    protected $description = 'Put due held freight on the runners\' list, and tell supervisors about runs that missed their deadline';

    public function handle(AutoReleaseDueFreight $release, AlertLateReleaseRuns $alert): int
    {
        $this->info($release->handle(CarbonImmutable::now()).' pallet(s) put on a run.');
        $this->info($alert->handle().' late run(s) alerted.');

        return self::SUCCESS;
    }
}
