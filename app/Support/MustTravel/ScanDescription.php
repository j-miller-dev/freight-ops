<?php

namespace App\Support\MustTravel;

use App\Models\OperationalEvent;

/** A recorded scan in the words a scaler needs: what happened, where, who and when. */
final class ScanDescription
{
    /**
     * @return array{action: string, where: string|null, by: string, at: string}
     */
    public static function from(OperationalEvent $event): array
    {
        $metadata = $event->metadata ?? [];
        $where = $metadata['to_location_code'] ?? $metadata['location_code'] ?? $metadata['manifest_number'] ?? null;

        return [
            'action' => $event->event_type->label(),
            'where' => is_string($where) ? $where : null,
            'by' => (string) $event->actor->name,
            'at' => (string) $event->occurred_at->toISOString(),
        ];
    }
}
