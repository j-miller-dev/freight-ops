<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a loader has loaded a bulk IBC that needs a large EIP sticker written up. */
class IbcNeedsEipSticker extends Notification
{
    public function __construct(
        private readonly string $handlingUnitId,
        private readonly string $barcode,
        private readonly ?string $connoteNumber,
        private readonly ?string $senderName,
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly string $flaggedBy,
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
            'sender_name' => $this->senderName,
            'manifest_id' => $this->manifestId,
            'manifest_number' => $this->manifestNumber,
            'flagged_by' => $this->flaggedBy,
        ];
    }
}
