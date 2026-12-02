<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin that released freight was not run by its deadline. */
class ReleaseRunLate extends Notification
{
    public function __construct(
        private readonly string $releaseRunId,
        private readonly string $destinationCode,
        private readonly int $remaining,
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
            'release_run_id' => $this->releaseRunId,
            'destination_code' => $this->destinationCode,
            'remaining' => $this->remaining,
        ];
    }
}
