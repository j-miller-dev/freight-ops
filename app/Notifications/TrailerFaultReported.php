<?php

namespace App\Notifications;

use App\Enums\TrailerFaultCategory;
use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a loader has flagged a trailer as damaged or unsafe. */
class TrailerFaultReported extends Notification
{
    public function __construct(
        private readonly string $faultId,
        private readonly string $trailerLabel,
        private readonly string $manifestNumber,
        private readonly TrailerFaultCategory $category,
        private readonly ?string $note,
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
            'fault_id' => $this->faultId,
            'trailer_label' => $this->trailerLabel,
            'manifest_number' => $this->manifestNumber,
            'category' => $this->category->value,
            'category_label' => $this->category->label(),
            'note' => $this->note,
            'reported_by' => $this->reportedBy,
        ];
    }
}
