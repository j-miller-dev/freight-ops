<?php

namespace App\Actions\Loading;

use App\Enums\UserRole;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\ManifestDepartureAtRisk;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Notification;

class AlertManifestsAtRisk
{
    /** How close to departure, with loading not finished, counts as at risk. */
    public const AT_RISK_MINUTES = 30;

    /**
     * Tell scalers, supervisors and admins about each open manifest close to
     * its departure time that has not finished loading. Alerted once per
     * departure time: if the trailer's departure gets pushed back, that is
     * a fresh deadline and alerts again; otherwise re-running this on a
     * schedule does not spam the same at-risk trailer every few minutes.
     *
     * @return int how many manifests were alerted
     */
    public function handle(): int
    {
        $manifests = Manifest::query()
            ->where('status', 'open')
            ->whereNull('loading_finished_at')
            ->whereNotNull('departs_at')
            ->where('departs_at', '<=', now()->addMinutes(self::AT_RISK_MINUTES))
            ->with('trailer:id,name')
            ->get();

        if ($manifests->isEmpty()) {
            return 0;
        }

        $lastAlertedDepartsAt = DatabaseNotification::query()
            ->where('type', ManifestDepartureAtRisk::class)
            ->where('created_at', '>=', now()->subDay())
            ->latest('created_at')
            ->get()
            ->groupBy(fn (DatabaseNotification $notification): string => $notification->data['manifest_id'] ?? '')
            ->map(fn ($group) => $group->first()->data['departs_at'] ?? null);

        $toAlert = $manifests->filter(
            fn (Manifest $manifest): bool => $lastAlertedDepartsAt->get((string) $manifest->getKey())
                !== $manifest->departs_at?->toISOString(),
        );

        if ($toAlert->isEmpty()) {
            return 0;
        }

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->get();

        foreach ($toAlert as $manifest) {
            Notification::send($recipients, new ManifestDepartureAtRisk(
                manifestId: $manifest->getKey(),
                manifestNumber: $manifest->manifest_number,
                trailerName: $manifest->trailer?->name,
                departsAt: $manifest->departs_at,
            ));
        }

        return $toAlert->count();
    }
}
