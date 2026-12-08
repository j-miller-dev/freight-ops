<?php

namespace App\Console\Commands;

use App\Actions\MustTravel\EscalateMustTravels;
use Illuminate\Console\Command;

class EscalateMustTravelsCommand extends Command
{
    protected $signature = 'must-travels:escalate';

    protected $description = 'Tell the supervisor about must travels not loaded close to the last trailer';

    public function handle(EscalateMustTravels $escalate): int
    {
        $this->info($escalate->handle().' must travel(s) reported.');

        return self::SUCCESS;
    }
}
