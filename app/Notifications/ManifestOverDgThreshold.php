<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a trailer's declared dangerous goods have gone over the placard threshold. */
class ManifestOverDgThreshold extends Notification
{
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly ?string $trailerName,
        private readonly int $dgKg,
        private readonly int $thresholdKg,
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
            'dg_kg' => $this->dgKg,
            'threshold_kg' => $this->thresholdKg,
        ];
    }
}
