<?php

namespace App\Support\Admin;

use App\Models\Consignment;

/**
 * A pasted list of connote numbers matched against the whole depot's
 * current state, not scoped to one manifest. Read-only: this is the
 * spreadsheet cross-check a scaler would otherwise do by hand, not a
 * workflow action.
 */
class ConnoteReconciliationBoard
{
    /**
     * @param  list<string>  $connoteNumbers
     * @return list<array<string, mixed>>
     */
    public function forConnotes(array $connoteNumbers): array
    {
        $normalized = array_values(array_unique(array_filter(array_map('trim', $connoteNumbers))));

        if ($normalized === []) {
            return [];
        }

        $consignments = Consignment::query()
            ->whereIn('connote_number', $normalized)
            ->with(['destinationDepot', 'handlingUnits.currentLocation', 'handlingUnits.currentManifest', 'handlingUnits.manifestItem', 'handlingUnits.photos'])
            ->get()
            ->keyBy('connote_number');

        $rows = [];

        foreach ($normalized as $connoteNumber) {
            $rows[] = $this->row($connoteNumber, $consignments->get($connoteNumber));
        }

        return $rows;
    }

    /**
     * @return array<string, mixed>
     */
    private function row(string $connoteNumber, ?Consignment $consignment): array
    {
        if ($consignment === null) {
            return ['connote_number' => $connoteNumber, 'found' => false];
        }

        $pieces = [];
        $counts = [];

        foreach ($consignment->handlingUnits->sortBy('piece_number') as $unit) {
            $status = $unit->current_status->value;
            $loadedAt = $unit->manifestItem?->loaded_at;

            $photoUrls = [];

            foreach ($unit->photos as $photo) {
                $photoUrls[] = route('admin.handling-unit-photos.show', $photo);
            }

            $pieces[] = [
                'id' => $unit->getKey(),
                'photos' => $photoUrls,
                'barcode' => $unit->barcode,
                'piece_number' => $unit->piece_number,
                'status' => $status,
                'location_code' => $unit->currentLocation?->code,
                'manifest_number' => $unit->currentManifest?->manifest_number,
                'loaded_at' => $loadedAt?->toISOString(),
            ];

            $counts[$status] = ($counts[$status] ?? 0) + 1;
        }

        return [
            'connote_number' => $connoteNumber,
            'found' => true,
            'sender_name' => $consignment->getAttribute('sender_name'),
            'receiver_name' => $consignment->getAttribute('receiver_name'),
            'destination_code' => $consignment->destinationDepot?->code,
            'item_count' => $consignment->item_count,
            'overall_status' => $this->overallStatus($counts, $consignment->item_count),
            'pieces' => $pieces,
        ];
    }

    /**
     * @param  array<string, int>  $counts
     */
    private function overallStatus(array $counts, int $itemCount): string
    {
        if (($counts['exception'] ?? 0) > 0) {
            return 'exception';
        }

        if ($itemCount > 0 && ($counts['dispatched'] ?? 0) === $itemCount) {
            return 'dispatched';
        }

        if (($counts['held'] ?? 0) > 0) {
            return 'held';
        }

        if ($itemCount > 0 && (($counts['loaded'] ?? 0) + ($counts['dispatched'] ?? 0)) === $itemCount) {
            return 'loaded';
        }

        if (($counts['pending'] ?? 0) < $itemCount) {
            return 'in_progress';
        }

        return 'not_arrived';
    }
}
