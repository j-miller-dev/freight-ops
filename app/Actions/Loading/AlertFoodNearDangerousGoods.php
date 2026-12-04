<?php

namespace App\Actions\Loading;

use App\Enums\UserRole;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\FoodNearDangerousGoods;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Notification;

/**
 * Tells scalers, supervisors and admins once a manifest carries both food
 * and a DG class that must travel apart from it (toxic substances,
 * corrosives). Previously this clash only ever reached the loader scanning
 * at that moment, as a warning they had to acknowledge to keep scanning.
 */
class AlertFoodNearDangerousGoods
{
    /** DG classes the seeded segregation rules keep apart from food. */
    public const CLASHING_DG_CLASSES = ['6.1', '6.2', '8'];

    /**
     * @param  User  $actingLoader  excluded from the recipients: they already saw this at the scan
     */
    public function handle(Manifest $manifest, User $actingLoader): void
    {
        $present = HandlingUnit::query()
            ->whereHas('manifestItem', fn (Builder $item) => $item->where('manifest_id', $manifest->getKey()))
            ->get(['dg_class', 'is_food']);

        $hasFood = $present->contains('is_food', true);

        /** @var list<string> $dgClasses */
        $dgClasses = [];

        foreach ($present->pluck('dg_class') as $class) {
            if (in_array($class, self::CLASHING_DG_CLASSES, true) && ! in_array($class, $dgClasses, true)) {
                $dgClasses[] = $class;
            }
        }

        if (! $hasFood || $dgClasses === []) {
            return;
        }

        $alreadyAlerted = DatabaseNotification::query()
            ->where('type', FoodNearDangerousGoods::class)
            ->where('created_at', '>=', now()->subDays(7))
            ->get()
            ->contains(fn (DatabaseNotification $notification): bool => ($notification->data['manifest_id'] ?? null) === $manifest->getKey());

        if ($alreadyAlerted) {
            return;
        }

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->whereKeyNot($actingLoader->getKey())
            ->get();

        if ($recipients->isEmpty()) {
            return;
        }

        Notification::send($recipients, new FoodNearDangerousGoods(
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            dgClasses: $dgClasses,
        ));
    }
}
