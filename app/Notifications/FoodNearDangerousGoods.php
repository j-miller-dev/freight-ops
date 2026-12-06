<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Tells a scaler, supervisor or admin a manifest now carries food next to a DG class that must travel apart from it. */
class FoodNearDangerousGoods extends Notification
{
    /**
     * @param  list<string>  $dgClasses
     */
    public function __construct(
        private readonly string $manifestId,
        private readonly string $manifestNumber,
        private readonly array $dgClasses,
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
            'dg_classes' => $this->dgClasses,
        ];
    }
}
