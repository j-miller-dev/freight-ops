<?php

namespace App\Console\Commands;

use App\Actions\Demo\RefreshDemoData;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class RefreshDemoDataCommand extends Command
{
    protected $signature = 'demo:refresh {--force : Run even when this is not a demo deployment}';

    protected $description = 'Create today\'s demo manifests and top up the freight to load, unload and run';

    public function handle(RefreshDemoData $refresh): int
    {
        if (! $this->option('force') && ! app()->environment(['local', 'testing']) && ! config('freight.demo_data')) {
            $this->error('This is not a demo deployment. Set FREIGHT_DEMO_DATA=true, or pass --force.');

            return self::FAILURE;
        }

        $result = $refresh->handle(CarbonImmutable::now());

        $this->info("{$result['manifests']} manifest(s) created.");
        $this->info("{$result['pending']} pallet(s) added to load, {$result['arrived']} arrived in the bays.");
        $this->info("{$result['closed']} old trailer(s) closed, {$result['shipped']} old pallet(s) sent on their way.");

        return self::SUCCESS;
    }
}
