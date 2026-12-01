<?php

namespace App\Actions\Unload;

use App\Enums\ReleaseRunStatus;
use App\Exceptions\Unload\ReleaseRunClosed;
use App\Exceptions\Unload\ReleaseRunFull;
use App\Models\ReleaseRun;
use App\Models\ReleaseRunRunner;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Take one of the floor's places on released freight. A runner holds one place
 * at a time, so joining another run moves them across.
 */
class JoinReleaseRun
{
    public function handle(ReleaseRun $run, User $runner): void
    {
        DB::transaction(function () use ($run, $runner): void {
            // Locking every open run makes joins queue behind each other, so
            // two tablets cannot both take the last place. Keep this first:
            // a plain read before it would see an out-of-date count.
            $openRuns = ReleaseRun::query()
                ->where('status', ReleaseRunStatus::Open)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if (! $openRuns->contains($run->getKey())) {
                throw new ReleaseRunClosed;
            }

            $holders = ReleaseRunRunner::query()
                ->holdingAPlace()
                ->whereIn('release_run_id', $openRuns->modelKeys())
                ->with('user')
                ->get();

            $others = $holders->where('user_id', '!=', $runner->getKey());

            if ($others->unique('user_id')->count() >= (int) config('freight.max_release_runners')) {
                throw new ReleaseRunFull(array_values(
                    $others->unique('user_id')->map(fn (ReleaseRunRunner $row): string => $row->user->name)->all()
                ));
            }

            $current = $holders->where('user_id', $runner->getKey())
                ->firstWhere('release_run_id', $run->getKey());

            if ($current !== null) {
                $current->last_active_at = now()->toImmutable();
                $current->save();

                return;
            }

            ReleaseRunRunner::query()
                ->where('user_id', $runner->getKey())
                ->whereNull('left_at')
                ->update(['left_at' => now()]);

            $row = new ReleaseRunRunner;
            $row->release_run_id = (string) $run->getKey();
            $row->user_id = $runner->getKey();
            $row->joined_at = now()->toImmutable();
            $row->last_active_at = now()->toImmutable();
            $row->save();
        });
    }
}
