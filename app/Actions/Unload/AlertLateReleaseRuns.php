<?php

namespace App\Actions\Unload;

use App\Enums\ReleaseRunStatus;
use App\Enums\UserRole;
use App\Models\ReleaseRun;
use App\Models\User;
use App\Notifications\ReleaseRunLate;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Notification;

class AlertLateReleaseRuns
{
    /**
     * Tell the supervisors about each run that has missed its deadline, once.
     *
     * @return int how many runs were alerted
     */
    public function handle(): int
    {
        $already = DatabaseNotification::query()
            ->where('type', ReleaseRunLate::class)
            ->where('created_at', '>=', now()->subDays(30))
            ->get()
            ->map(fn (DatabaseNotification $notification) => $notification->data['release_run_id'] ?? null)
            ->all();

        $late = ReleaseRun::query()
            ->where('status', ReleaseRunStatus::Open)
            ->where('due_at', '<', now())
            ->whereNotIn('id', $already)
            ->with('destinationDepot')
            ->withCount(['items as remaining' => fn ($items) => $items->whereNull('moved_at')])
            ->get();

        if ($late->isEmpty()) {
            return 0;
        }

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->get();

        foreach ($late as $run) {
            Notification::send($recipients, new ReleaseRunLate(
                releaseRunId: (string) $run->getKey(),
                destinationCode: $run->destinationDepot->code,
                remaining: (int) $run->getAttribute('remaining'),
            ));
        }

        return $late->count();
    }
}
