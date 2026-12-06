<?php

namespace App\Support\Unload;

use App\Models\HandlingUnit;
use App\Models\MustTravel;

class DirectionPayload
{
    /**
     * @return array<string, mixed>
     */
    public static function for(HandlingUnit $handlingUnit, BayDirection $direction): array
    {
        $consignment = $handlingUnit->consignment;

        return [
            'handling_unit_id' => $handlingUnit->getKey(),
            'consignment_id' => $consignment->getKey(),
            'barcode' => $handlingUnit->barcode,
            'piece_number' => $handlingUnit->piece_number,
            'connote_number' => $consignment->connote_number,
            'item_count' => $consignment->item_count,
            'sender_name' => $consignment->sender_name,
            'dg_class' => $handlingUnit->dg_class,
            'un_number' => $handlingUnit->un_number,
            'is_food' => $handlingUnit->is_food,
            'must_travel' => MustTravel::query()->where('connote_number', $consignment->connote_number)->exists(),
            'current_location_code' => $handlingUnit->currentLocation?->code,
            'bay' => [
                'location_id' => $direction->location->getKey(),
                'code' => $direction->location->code,
                'name' => $direction->location->name,
            ],
            'reason' => $direction->reason,
            'progress' => app(ConsignmentBayProgress::class)->for($consignment),
        ];
    }
}
