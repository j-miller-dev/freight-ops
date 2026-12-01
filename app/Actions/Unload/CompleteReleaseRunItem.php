<?php

namespace App\Actions\Unload;

use App\Enums\ReleaseRunStatus;
use App\Models\HandlingUnit;
use App\Models\ReleaseRun;
use App\Models\ReleaseRunItem;
use App\Models\ReleaseRunRunner;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * A pallet has left holding, to its bay or straight onto a trailer: tick it off
 * its run, and close the run when nothing is left.
 */
class CompleteReleaseRunItem
{
    public function handle(HandlingUnit $handlingUnit, User $runner, CarbonInterface $occurredAt): void
    {
        DB::transaction(function () use ($handlingUnit, $runner, $occurredAt): void {
            $item = ReleaseRunItem::query()
                ->where('handling_unit_id', $handlingUnit->getKey())
                ->whereNull('moved_at')
                ->whereRelation('releaseRun', 'status', ReleaseRunStatus::Open)
                ->first();

            if ($item === null) {
                return;
            }

            // Lock the run so two last pallets scanned together still close it.
            $run = ReleaseRun::query()->whereKey($item->release_run_id)->lockForUpdate()->firstOrFail();

            // Cancelled while this scan was waiting for the lock.
            if ($run->status !== ReleaseRunStatus::Open) {
                return;
            }

            $item->moved_at = $occurredAt->toImmutable()->utc();
            $item->moved_by = $runner->getKey();
            $item->save();

            ReleaseRunRunner::query()
                ->where('release_run_id', $run->getKey())
                ->where('user_id', $runner->getKey())
                ->whereNull('left_at')
                ->update(['last_active_at' => now()]);

            // A locking read, so it sees what other scans have just committed.
            $remaining = $run->items()->whereNull('moved_at')->lockForUpdate()->get();

            if ($remaining->isNotEmpty()) {
                return;
            }

            $run->status = ReleaseRunStatus::Done;
            $run->completed_at = now()->toImmutable();
            $run->save();

            $run->runners()->whereNull('left_at')->update(['left_at' => now()]);
        });
    }
}
