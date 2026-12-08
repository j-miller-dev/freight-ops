<?php

namespace App\Http\Controllers\Loading;

use App\Enums\TrailerType;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use App\Support\Loading\LoadCategories;
use App\Support\Loading\ManifestConsignmentBoard;
use App\Support\Loading\ManifestEquipmentCounts;
use App\Support\Loading\ManifestSummary;
use App\Support\Loading\TrailerHeadsUp;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowManifestController extends Controller
{
    public function __invoke(
        Request $request,
        Manifest $manifest,
        ManifestSummary $summary,
        ManifestConsignmentBoard $board,
        ManifestEquipmentCounts $equipment,
        TrailerHeadsUp $headsUp,
    ): Response {
        $manifest->loadCount('manifestItems')->load('trailer', 'finishedBy', 'closedBy');

        $destination = $manifest->destinations()
            ->orderByDesc('manifest_destinations.is_primary')
            ->first(['depots.id', 'depots.code', 'depots.name']);

        return Inertia::render('loading/manifest', [
            'loader' => SignedIn::user($request)->only(['id', 'name']),
            'manifest' => $manifest->only([
                'id',
                'manifest_number',
                'service_date',
                'departs_at',
                'status',
                'manifest_items_count',
            ]) + ['trailer_type' => $manifest->trailer_type->value],
            'trailer' => $manifest->trailer?->only(['id', 'name', 'owner', 'operator_name']),
            // Loaders need to know whether bulk dangerous goods can go on this trailer.
            'driver' => [
                'name' => $manifest->driver_name,
                'dg_licence' => $manifest->driver_dg_licence,
            ],
            'finished' => $manifest->loading_finished_at === null ? null : [
                'at' => $manifest->loading_finished_at->toISOString(),
                'by' => $manifest->finishedBy?->name,
            ],
            'closed' => $manifest->status === 'open' ? null : [
                'at' => $manifest->closed_at?->toISOString(),
                'by' => $manifest->closedBy?->name,
            ],
            'can_close' => Gate::allows('close', $manifest),
            'equipment' => $equipment->for($manifest),
            'equipment_items' => ManifestEquipmentCounts::items(),
            'summary' => $summary->for($manifest),
            // Worked out before this page's first heartbeat records the visit.
            'heads_up' => $headsUp->for($manifest, SignedIn::user($request)),
            'load_categories' => LoadCategories::options(),
            'bay_code' => $board->bayFor($manifest)?->code,
            'trailer_types' => array_map(fn (TrailerType $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
                'rows' => $type->rows(),
                'capacity' => $type->capacity(),
                'confirmed' => $type->isLayoutConfirmed(),
            ], TrailerType::selectable()),
            'destination' => $destination?->only(['id', 'code', 'name']),
        ]);
    }
}
