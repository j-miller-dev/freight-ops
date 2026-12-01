<?php

namespace App\Actions\Unload;

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\HoldingLanesFull;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Notification;

class AlertHoldingLanesFull
{
    /**
     * At most once an hour: while the lanes stay full, every drop would
     * otherwise send another.
     */
    public function handle(): void
    {
        $recent = DatabaseNotification::query()
            ->where('type', HoldingLanesFull::class)
            ->where('created_at', '>', now()->subHour())
            ->exists();

        if ($recent) {
            return;
        }

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->get();

        Notification::send($recipients, new HoldingLanesFull);
    }
}
