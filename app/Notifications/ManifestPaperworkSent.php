<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells the office (supervisors and admins) a scaler has sent a trailer's paperwork through for filing. */
class ManifestPaperworkSent extends Notification
{
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly ?string $trailerName,
        private readonly string $sentBy,
        private readonly bool $complete,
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
            'sent_by' => $this->sentBy,
            'complete' => $this->complete,
        ];
    }
}
