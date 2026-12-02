<?php

namespace App\Actions\Unload;

use App\Enums\ReleaseRunReason;
use App\Support\Unload\DueForRelease;
use Carbon\CarbonImmutable;

/**
 * Puts freight on a run list when it is due, so nobody has to remember to.
 */
class AutoReleaseDueFreight
{
    public function __construct(
        private readonly DueForRelease $due,
        private readonly CreateReleaseRuns $runs,
    ) {}

    /**
     * @return int how many pallets were put on a run
     */
    public function handle(CarbonImmutable $now): int
    {
        $found = $this->due->find($now);

        // Due freight first, so a run takes its more urgent reason.
        return $this->runs->handle($found['due'], null, $now, ReleaseRunReason::Due)
            + $this->runs->handle($found['trailer'], null, $now, ReleaseRunReason::Trailer);
    }
}
