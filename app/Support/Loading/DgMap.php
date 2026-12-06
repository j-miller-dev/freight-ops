<?php

namespace App\Support\Loading;

use App\Models\Manifest;
use Illuminate\Support\Facades\DB;

/**
 * Where everything sits on the trailer, with the dangerous goods called out:
 * a plan the driver and the receiving depot can read without walking the
 * trailer. Worked out fresh from the loaded pallets' positions each time.
 */
class DgMap
{
    public function __construct(private readonly TrailerPhotoPath $paths) {}

    /**
     * @return array<string, mixed>
     */
    public function for(Manifest $manifest): array
    {
        $manifest->loadMissing('depot');

        $destination = $manifest->destinations()
            ->orderByDesc('manifest_destinations.is_primary')
            ->first(['depots.code', 'depots.name']);

        $rows = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->orderBy('manifest_items.trailer_unit')
            ->orderBy('manifest_items.trailer_row')
            ->get([
                'handling_units.barcode',
                'handling_units.dg_class',
                'handling_units.un_number',
                'handling_units.proper_shipping_name',
                'handling_units.dg_quantity_kg',
                'handling_units.is_food',
                'consignments.connote_number',
                'manifest_items.trailer_unit',
                'manifest_items.trailer_row',
                'manifest_items.trailer_side',
                'manifest_items.trailer_level',
            ]);

        $units = [];

        foreach ($manifest->trailer_type->rows() as $index => $rowCount) {
            $units[$index + 1] = ['unit' => $index + 1, 'rows' => $rowCount, 'cells' => []];
        }

        $unplaced = [];
        $dgTotal = 0;

        foreach ($rows as $row) {
            $isDg = $row->dg_class !== null;
            $dgTotal += $isDg ? 1 : 0;

            $item = [
                'barcode' => $row->barcode,
                'is_dg' => $isDg,
                'dg_class' => $row->dg_class,
                'un_number' => $row->un_number,
                'name' => $row->proper_shipping_name,
                'quantity_kg' => $row->dg_quantity_kg === null ? null : (int) $row->dg_quantity_kg,
                'is_food' => (bool) $row->is_food,
                'connote' => $row->connote_number,
                'level' => (int) ($row->trailer_level ?? 1) === 2 ? 'top' : 'floor',
            ];

            if ($row->trailer_unit === null || ! isset($units[(int) $row->trailer_unit])) {
                if ($isDg) {
                    $unplaced[] = $item;
                }

                continue;
            }

            $side = $row->trailer_side === 'D' ? 'driver' : 'passenger';
            $units[(int) $row->trailer_unit]['cells']["{$row->trailer_row}-{$side}"][] = $item;
        }

        // The classes on board, for the legend and the placards.
        $classes = [];

        foreach ($rows as $row) {
            if ($row->dg_class !== null) {
                $classes[$row->dg_class] = true;
            }
        }

        ksort($classes);

        return [
            'manifest_number' => $manifest->manifest_number,
            'service_date' => $manifest->service_date->toDateString(),
            'origin_code' => $manifest->depot?->code,
            'destination_code' => $destination?->code,
            'trailer_label' => $this->paths->labelFor($manifest),
            'trailer_type' => $manifest->trailer_type->label(),
            'status' => $manifest->status,
            'closed_at' => $manifest->closed_at?->toISOString(),
            'dg_total' => $dgTotal,
            'dg_classes' => array_map('strval', array_keys($classes)),
            'units' => array_values($units),
            'unplaced_dg' => $unplaced,
        ];
    }
}
