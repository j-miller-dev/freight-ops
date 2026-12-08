<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** New must travels in a scaler's area that still need someone to act. */
class MustTravelsRaised extends Notification
{
    /**
     * @param  list<string>  $connotes
     * @param  list<string>  $destinationCodes
     */
    public function __construct(
        private readonly array $connotes,
        private readonly array $destinationCodes,
        private readonly int $missing,
        private readonly string $addedBy,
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
            'connotes' => $this->connotes,
            'destination_codes' => $this->destinationCodes,
            'missing' => $this->missing,
            'added_by' => $this->addedBy,
        ];
    }
}
