<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** A loader has freight whose label cannot be scanned: a scaler, supervisor or admin should go and see it. */
class UnscannableFreightReported extends Notification
{
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly string $reason,
        private readonly ?string $description,
        private readonly string $reportedBy,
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
            'reason' => $this->reason,
            'description' => $this->description,
            'reported_by' => $this->reportedBy,
        ];
    }
}
