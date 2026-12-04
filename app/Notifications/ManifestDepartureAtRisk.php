<?php

namespace App\Notifications;

use Carbon\CarbonInterface;
use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a trailer is close to departure with loading not yet finished. */
class ManifestDepartureAtRisk extends Notification
{
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly ?string $trailerName,
        private readonly ?CarbonInterface $departsAt,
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
            'departs_at' => $this->departsAt?->toISOString(),
        ];
    }
}
