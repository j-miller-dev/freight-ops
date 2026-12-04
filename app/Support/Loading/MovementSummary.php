<?php

namespace App\Support\Loading;

use App\Enums\TrailerOwner;
use App\Models\Manifest;
use Illuminate\Support\Facades\DB;

/**
 * A digital stand-in for the paper "Linehaul Movement Summary": equipment,
 * rego, dates and pallet count a loader currently copies out by hand, plus
 * the two times that used to only exist on that sheet - loading finished and
 * actually dispatched - read straight back off the manifest they already
 * are.
 */
class MovementSummary
{
    public function __construct(
        private readonly ManifestEquipmentCounts $equipment,
        private readonly TrailerPhotoPath $paths,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function for(Manifest $manifest): array
    {
        $manifest->loadMissing('depot', 'trailer', 'finishedBy', 'closedBy');

        $destination = $manifest->destinations()
            ->orderByDesc('manifest_destinations.is_primary')
            ->first(['depots.code', 'depots.name']);

        $counts = $this->equipment->for($manifest);
        $equipmentItems = array_map(fn (array $item): array => [
            'key' => $item['key'],
            'label' => $item['label'],
            'count' => $counts[$item['key']] ?? 0,
        ], ManifestEquipmentCounts::items());

        return [
            'manifest_number' => $manifest->manifest_number,
            'service_date' => $manifest->service_date->toDateString(),
            'origin_code' => $manifest->depot?->code,
            'origin_name' => $manifest->depot?->name,
            'destination_code' => $destination?->code,
            'destination_name' => $destination?->name,
            'trailer_label' => $this->paths->labelFor($manifest),
            'trailer_type' => $manifest->trailer_type->label(),
            'is_subcontractor' => $manifest->trailer?->owner === TrailerOwner::Contractor,
            'subcontractor_name' => $manifest->trailer?->owner === TrailerOwner::Contractor
                ? $manifest->trailer->operator_name
                : null,
            'equipment' => $equipmentItems,
            'pallet_count' => $manifest->manifestItems()->count(),
            'dg_items' => $this->dgItems($manifest),
            'departs_at' => $manifest->departs_at?->toISOString(),
            'loading_finished_at' => $manifest->loading_finished_at?->toISOString(),
            'finished_by' => $manifest->finishedBy?->name,
            'dispatched_at' => $manifest->closed_at?->toISOString(),
            'dispatched_by' => $manifest->closedBy?->name,
            'status' => $manifest->status,
        ];
    }

    /**
     * The dangerous goods position manifest a driver carries alongside the
     * DG paperwork envelope - exactly where each item sits, not just what's
     * on board, so nobody has to walk the trailer to find out.
     *
     * @return list<array<string, mixed>>
     */
    private function dgItems(Manifest $manifest): array
    {
        $rows = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->whereNotNull('handling_units.dg_class')
            ->orderBy('handling_units.dg_class')
            ->orderBy('handling_units.barcode')
            ->get([
                'handling_units.barcode',
                'handling_units.dg_class',
                'handling_units.un_number',
                'handling_units.proper_shipping_name',
                'consignments.connote_number',
                'manifest_items.trailer_unit',
                'manifest_items.trailer_row',
                'manifest_items.trailer_side',
                'manifest_items.trailer_level',
            ]);

        $items = [];

        foreach ($rows as $row) {
            $items[] = [
                'barcode' => $row->barcode,
                'dg_class' => $row->dg_class,
                'un_number' => $row->un_number,
                'proper_shipping_name' => $row->proper_shipping_name,
                'connote_number' => $row->connote_number,
                'position' => $row->trailer_unit === null ? null : [
                    'unit' => (int) $row->trailer_unit,
                    'row' => (int) $row->trailer_row,
                    'side' => $row->trailer_side === 'D' ? 'Driver side' : 'Passenger side',
                    'level' => (int) ($row->trailer_level ?? 1) === 2 ? 'Top' : 'Floor',
                ],
            ];
        }

        return $items;
    }
}
