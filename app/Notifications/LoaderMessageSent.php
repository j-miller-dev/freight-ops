<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** A one-press message from a loader about the trailer they are on. */
class LoaderMessageSent extends Notification
{
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly ?string $trailerName,
        private readonly string $message,
        private readonly string $sentBy,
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
            'trailer_name' => $this->trailerName,
            'message' => $this->message,
            'sent_by' => $this->sentBy,
        ];
    }
}
