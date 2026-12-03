<?php

namespace App\Support\Loading;

use App\Models\Consignment;

/**
 * Looks a consignment up by connote number so a loader can pick which piece
 * needs a replacement label - deliberately separate from
 * ConnoteReconciliationBoard, which returns a different, already-tested
 * shape for the admin reconciliation view.
 */
class LabelSearch
{
    /**
     * @return array<string, mixed>|null
     */
    public function forConnote(string $connoteNumber): ?array
    {
        $consignment = Consignment::query()
            ->where('connote_number', trim($connoteNumber))
            ->with(['destinationDepot:id,code', 'handlingUnits'])
            ->first();

        if ($consignment === null) {
            return null;
        }

        $pieces = [];

        foreach ($consignment->handlingUnits->sortBy('piece_number') as $unit) {
            $pieces[] = [
                'id' => $unit->getKey(),
                'barcode' => $unit->barcode,
                'piece_number' => $unit->piece_number,
                'dg_class' => $unit->dg_class,
                'un_number' => $unit->un_number,
            ];
        }

        return [
            'connote_number' => $consignment->connote_number,
            'sender_name' => $consignment->sender_name,
            'receiver_name' => $consignment->receiver_name,
            'destination_code' => $consignment->destinationDepot?->code,
            'item_count' => $consignment->item_count,
            'pieces' => $pieces,
        ];
    }
}
