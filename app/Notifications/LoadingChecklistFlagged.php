<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a loader's restraint checklist came back with something flagged. */
class LoadingChecklistFlagged extends Notification
{
    /**
     * @param  list<array{key: string, label: string, note: string|null}>  $exceptions
     */
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly array $exceptions,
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
            'exceptions' => $this->exceptions,
            'reported_by' => $this->reportedBy,
        ];
    }
}
