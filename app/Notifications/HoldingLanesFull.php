<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin that freight meant for holding had nowhere to go. */
class HoldingLanesFull extends Notification
{
    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [];
    }
}
