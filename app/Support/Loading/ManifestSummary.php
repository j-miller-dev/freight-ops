<?php

namespace App\Support\Loading;

use App\Enums\EventType;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\OperationalEvent;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** What a loader needs to see at a glance about the freight already on a trailer. */
class ManifestSummary
{
    public function __construct(
        private readonly ManifestSegregation $segregation,
        private readonly TrailerPhotoCount $trailerPhotos,
        private readonly LoadingChecklistStatus $checklist,
        private readonly DgWeight $dgWeight,
    ) {}

    /**
     * @return array{
     *     loaded_count: int,
     *     consignments_total: int,
     *     consignments_complete: int,
     *     dg: list<array{class: string, count: int}>,
     *     dg_items: list<array<string, mixed>>,
     *     dg_total: int,
     *     dg_verified_count: int,
     *     dg_weight: array{kg: int, undeclared: int, threshold_kg: int, over: bool},
     *     food_count: int,
     *     photos_count: int,
     *     checklist_submitted: bool,
     *     checklist_exceptions_count: int,
     *     segregation: array{units: list<array<string, mixed>>, issues: list<array<string, mixed>>},
     * }
     */
    public function for(Manifest $manifest): array
    {
        $onTrailer = fn () => HandlingUnit::query()
            ->join('manifest_items', 'manifest_items.handling_unit_id', '=', 'handling_units.id')
            ->where('manifest_items.manifest_id', $manifest->getKey());

        /** @var list<array{class: string, count: int}> $dg */
        $dg = $onTrailer()
            ->whereNotNull('handling_units.dg_class')
            ->selectRaw('handling_units.dg_class as class, count(*) as count')
            ->groupBy('handling_units.dg_class')
            ->orderBy('handling_units.dg_class')
            ->get()
            ->map(fn ($row): array => [
                'class' => (string) $row->getAttribute('class'),
                'count' => (int) $row->getAttribute('count'),
            ])
            ->all();

        $foodCount = $onTrailer()->where('handling_units.is_food', true)->count();

        $consignments = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->groupBy('consignments.id', 'consignments.item_count')
            ->selectRaw('consignments.item_count as item_count, count(*) as on_trailer')
            ->get();

        $dgRows = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->whereNotNull('handling_units.dg_class')
            ->orderBy('handling_units.dg_class')
            ->orderBy('handling_units.barcode')
            ->get([
                'handling_units.id',
                'handling_units.barcode',
                'handling_units.piece_number',
                'handling_units.dg_class',
                'handling_units.un_number',
                'handling_units.proper_shipping_name',
                'handling_units.dg_quantity_kg',
                'consignments.connote_number',
                'manifest_items.trailer_unit',
                'manifest_items.trailer_row',
                'manifest_items.trailer_side',
                'manifest_items.trailer_level',
                'manifest_items.loaded_at',
            ]);

        $latestVerification = [];

        foreach (OperationalEvent::query()
            ->whereIn('handling_unit_id', $dgRows->pluck('id'))
            ->where('event_type', EventType::DgVerified)
            ->with('actor:id,name')
            ->orderBy('occurred_at')
            ->get(['handling_unit_id', 'actor_id', 'occurred_at']) as $event) {
            $latestVerification[$event->handling_unit_id] = [
                'occurred_at' => $event->occurred_at,
                'actor_name' => $event->actor->name,
            ];
        }

        $dgItems = [];
        $dgVerifiedCount = 0;
        $dgQuantityKg = 0;
        $dgUndeclared = 0;

        foreach ($dgRows as $row) {
            $verification = $latestVerification[$row->id] ?? null;
            $verified = $verification !== null
                && Carbon::parse($verification['occurred_at'])->gte(Carbon::parse($row->loaded_at));

            if ($verified) {
                $dgVerifiedCount++;
            }

            if ($row->dg_quantity_kg === null) {
                $dgUndeclared++;
            } else {
                $dgQuantityKg += (int) $row->dg_quantity_kg;
            }

            $dgItems[] = [
                'id' => $row->id,
                'barcode' => $row->barcode,
                'piece_number' => (int) $row->piece_number,
                'dg_class' => $row->dg_class,
                'un_number' => $row->un_number,
                'proper_shipping_name' => $row->proper_shipping_name,
                'connote_number' => $row->connote_number,
                'position' => $row->trailer_unit === null ? null : [
                    'unit' => (int) $row->trailer_unit,
                    'row' => (int) $row->trailer_row,
                    'side' => $row->trailer_side,
                    'level' => (int) ($row->trailer_level ?? 1),
                ],
                'verified' => $verified,
                'verified_by' => $verified ? $verification['actor_name'] : null,
                'verified_at' => $verified ? Carbon::parse($verification['occurred_at'])->toISOString() : null,
            ];
        }

        $checklistStatus = $this->checklist->for($manifest);

        return [
            'loaded_count' => $manifest->manifestItems()->count(),
            'consignments_total' => $consignments->count(),
            'consignments_complete' => $consignments
                ->filter(fn (object $row): bool => (int) $row->on_trailer >= (int) $row->item_count)
                ->count(),
            'dg_items' => $dgItems,
            'dg_total' => count($dgItems),
            'dg_verified_count' => $dgVerifiedCount,
            'dg_weight' => $this->dgWeight->describe($dgQuantityKg, $dgUndeclared),
            'dg' => $dg,
            'food_count' => $foodCount,
            'photos_count' => $this->trailerPhotos->for($manifest),
            'checklist_submitted' => $checklistStatus['submitted'],
            'checklist_exceptions_count' => $checklistStatus['exceptions_count'],
            'segregation' => $this->segregation->for($manifest),
        ];
    }
}
