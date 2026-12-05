<?php

namespace App\Http\Controllers\Admin;

use App\Enums\TrailerOwner;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Support\Loading\DgWeight;
use App\Support\Loading\ManifestConsignmentBoard;
use App\Support\Loading\ManifestEquipmentCounts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowAdminManifestController extends Controller
{
    public function __invoke(
        Manifest $manifest,
        ManifestConsignmentBoard $board,
        ManifestEquipmentCounts $equipment,
        DgWeight $dgWeight,
    ): Response {
        Gate::authorize('viewOperationsBoard');

        $manifest->loadMissing('trailer', 'finishedBy', 'closedBy', 'depot');
        $manifest->loadCount('manifestItems');

        $destination = $manifest->destinations()
            ->orderByDesc('manifest_destinations.is_primary')
            ->first(['depots.code', 'depots.name']);

        $counts = $equipment->for($manifest);

        // The dangerous goods on board, with the quantity read off the paperwork.
        $dgItems = [];

        foreach (HandlingUnit::query()
            ->whereHas('manifestItem', fn (Builder $item) => $item->where('manifest_id', $manifest->getKey()))
            ->whereNotNull('dg_class')
            ->with('consignment:id,connote_number')
            ->orderBy('dg_class')
            ->orderBy('barcode')
            ->get() as $pallet) {
            $dgItems[] = [
                'id' => $pallet->getKey(),
                'barcode' => $pallet->barcode,
                'connote_number' => $pallet->consignment->connote_number,
                'dg_class' => (string) $pallet->dg_class,
                'un_number' => $pallet->un_number,
                'proper_shipping_name' => $pallet->proper_shipping_name,
                'dg_quantity_kg' => $pallet->dg_quantity_kg,
            ];
        }

        return Inertia::render('admin/manifest', [
            'manifest' => [
                'id' => $manifest->getKey(),
                'manifest_number' => $manifest->manifest_number,
                'service_date' => $manifest->service_date->toDateString(),
                'status' => $manifest->status,
                'departs_at' => $manifest->departs_at?->toISOString(),
                'origin' => $manifest->depot?->code,
                'destination' => $destination?->code,
                'destination_name' => $destination?->name,
                'trailer_type' => $manifest->trailer_type->label(),
                'pallet_count' => $manifest->manifest_items_count,
                'loading_finished' => $manifest->loading_finished_at === null ? null : [
                    'at' => $manifest->loading_finished_at->toISOString(),
                    'by' => $manifest->finishedBy?->name,
                ],
                'closed' => $manifest->closed_at === null ? null : [
                    'at' => $manifest->closed_at->toISOString(),
                    'by' => $manifest->closedBy?->name,
                ],
            ],
            'dg_weight' => $dgWeight->for($manifest),
            'dg_items' => $dgItems,
            'trailer' => [
                'name' => $manifest->trailer?->name,
                'registration' => $manifest->trailer_registration ?? $manifest->trailer?->registration,
                'is_contractor' => $manifest->trailer?->owner === TrailerOwner::Contractor,
                'operator' => $manifest->trailer?->operator_name,
            ],
            'driver' => [
                'name' => $manifest->driver_name,
                'phone' => $manifest->driver_phone,
                'dg_licence' => $manifest->driver_dg_licence,
            ],
            'equipment' => array_map(fn (array $item): array => [
                'key' => $item['key'],
                'label' => $item['label'],
                'count' => $counts[$item['key']] ?? 0,
            ], ManifestEquipmentCounts::items()),
            'consignments' => $board->paginate($manifest, 'all', 500)['data'],
        ]);
    }
}
