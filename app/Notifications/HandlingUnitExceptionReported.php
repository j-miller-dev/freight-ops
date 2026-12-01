<?php

namespace App\Notifications;

use App\Enums\DamageReason;
use App\Enums\ExceptionCategory;
use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a loader has pulled a pallet out behind the hut. */
class HandlingUnitExceptionReported extends Notification
{
    public function __construct(
        private readonly string $handlingUnitId,
        private readonly string $barcode,
        private readonly ?string $connoteNumber,
        private readonly ExceptionCategory $category,
        private readonly ?DamageReason $reason,
        private readonly ?string $note,
        private readonly ?string $locationCode,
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
            'handling_unit_id' => $this->handlingUnitId,
            'barcode' => $this->barcode,
            'connote_number' => $this->connoteNumber,
            'category' => $this->category->value,
            'category_label' => $this->category->label(),
            'reason' => $this->reason?->value,
            'reason_label' => $this->reason?->label(),
            'note' => $this->note,
            'location_code' => $this->locationCode,
            'reported_by' => $this->reportedBy,
        ];
    }
}
