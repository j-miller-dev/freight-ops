<?php

namespace App\Console\Commands;

use App\Actions\Loading\AlertManifestsAtRisk;
use Illuminate\Console\Command;

class AlertManifestsAtRiskCommand extends Command
{
    protected $signature = 'manifests:alert-at-risk';

    protected $description = 'Notify scalers, supervisors and admins about trailers close to departure with loading not finished';

    public function handle(AlertManifestsAtRisk $alert): int
    {
        $this->info($alert->handle().' at-risk manifest(s) alerted.');

        return self::SUCCESS;
    }
}
