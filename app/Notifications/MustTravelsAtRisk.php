<?php

namespace App\Notifications;

use Carbon\CarbonInterface;
use Illuminate\Notifications\Notification;

/** Freight still not loaded with the last trailer to its destination about to leave. */
class MustTravelsAtRisk extends Notification
{
    /**
     * @param  list<string>  $connotes
     */
    public function __construct(
        private readonly array $connotes,
        private readonly string $destinationCode,
        private readonly CarbonInterface $departsAt,
        private readonly int $missing,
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
            'destination_code' => $this->destinationCode,
            'departs_at' => $this->departsAt->toISOString(),
            'missing' => $this->missing,
        ];
    }
}
