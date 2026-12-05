<?php

namespace App\Actions\Loading;

use App\Enums\UserRole;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\ManifestOverDgThreshold;
use App\Support\Loading\DgWeight;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Notification;

/**
 * Tells scalers, supervisors and admins the moment a trailer's declared
 * dangerous goods go over the placard threshold, so the signs get added or
 * flipped before it leaves rather than after someone happens to open the page.
 * Called wherever the total can change; it re-checks the current total and
 * dedupes, so calling it more often than needed is harmless.
 */
class AlertManifestOverDgThreshold
{
    public function __construct(private readonly DgWeight $dgWeight) {}

    /**
     * @param  User|null  $actor  excluded from the recipients: they were just shown the new total
     */
    public function handle(Manifest $manifest, ?User $actor = null): bool
    {
        $weight = $this->dgWeight->for($manifest);

        if (! $weight['over']) {
            return false;
        }

        $alreadyAlerted = DatabaseNotification::query()
            ->where('type', ManifestOverDgThreshold::class)
            ->where('created_at', '>=', now()->subDays(7))
            ->get()
            ->contains(fn (DatabaseNotification $notification): bool => ($notification->data['manifest_id'] ?? null) === $manifest->getKey());

        if ($alreadyAlerted) {
            return false;
        }

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->when($actor !== null, fn ($query) => $query->whereKeyNot($actor?->getKey()))
            ->get();

        if ($recipients->isEmpty()) {
            return false;
        }

        $manifest->loadMissing('trailer');

        Notification::send($recipients, new ManifestOverDgThreshold(
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            trailerName: $manifest->trailer?->name,
            dgKg: $weight['kg'],
            thresholdKg: $weight['threshold_kg'],
        ));

        return true;
    }
}
