<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** A short message from the scaler or admin to the loaders on one trailer. */
class ManifestBroadcast extends Notification
{
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly string $senderName,
        private readonly string $message,
    ) {}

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
        return [
            'manifest_id' => $this->manifestId,
            'manifest_number' => $this->manifestNumber,
            'sender_name' => $this->senderName,
            'message' => $this->message,
        ];
    }
}
