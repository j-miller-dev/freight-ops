<?php

namespace App\Actions\Unload;

use App\Enums\HandlingUnitStatus;
use App\Enums\ReleaseRunStatus;
use App\Exceptions\Unload\ReleaseRunClosed;
use App\Models\HandlingUnit;
use App\Models\ReleaseRun;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Take a run off the list. Pallets not yet moved go back on hold, so their next
 * scan no longer sends them to the bay.
 */
class CancelReleaseRun
{
    public function handle(ReleaseRun $run, User $cancelledBy): void
    {
        // A drop being scanned at the same moment locks in the other order, so
        // let the database retry if the two collide.
        DB::transaction(function () use ($run, $cancelledBy): void {
            $locked = ReleaseRun::query()->whereKey($run->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->status !== ReleaseRunStatus::Open) {
                throw new ReleaseRunClosed;
            }

            HandlingUnit::query()
                ->whereIn('id', $locked->items()->whereNull('moved_at')->pluck('handling_unit_id'))
                ->where('current_status', HandlingUnitStatus::Held)
                ->update(['released_from_hold_at' => null, 'released_from_hold_by' => null]);

            $locked->status = ReleaseRunStatus::Cancelled;
            $locked->cancelled_by = $cancelledBy->getKey();
            $locked->cancelled_at = now()->toImmutable();
            $locked->save();

            $locked->runners()->whereNull('left_at')->update(['left_at' => now()]);
        }, attempts: 3);
    }
}
