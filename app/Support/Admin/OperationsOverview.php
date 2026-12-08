<?php

namespace App\Support\Admin;

use App\Enums\EventType;
use App\Enums\ExceptionCategory;
use App\Enums\HandlingUnitStatus;
use App\Models\HandlingUnit;
use App\Models\HandlingUnitPhoto;
use App\Models\Manifest;
use App\Models\OperationalEvent;
use App\Models\TrailerFault;
use App\Support\Loading\DgVerificationCount;
use App\Support\Loading\DgWeight;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * One glance for a scaler: every open manifest and how close it is to
 * closing, and every pallet a
 * loader has pulled out as an exception. Everything is recomputed from
 * current state on every call - nothing here is stored.
 */
class OperationsOverview
{
    public function __construct(
        private readonly DgVerificationCount $dgVerification,
        private readonly DgWeight $dgWeight,
    ) {}

    /**
     * @return array{
     *     manifests: list<array<string, mixed>>,
     *     exceptions: list<array<string, mixed>>,
     *     trailer_faults: list<array<string, mixed>>,
     * }
     */
    public function summary(?OperationsFilters $filters = null): array
    {
        return [
            'manifests' => $this->manifests($filters ?? OperationsFilters::defaults()),
            'exceptions' => $this->exceptions(),
            'trailer_faults' => $this->trailerFaults(),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function manifests(OperationsFilters $filters): array
    {
        // Open and closed alike, for the days and places asked for: a closed trailer stays visible, marked.
        $manifests = Manifest::query()
            ->whereDate('service_date', '>=', $filters->from)
            ->whereDate('service_date', '<=', $filters->to)
            ->when($filters->origin !== '', fn ($query) => $query->whereHas('depot', fn ($depot) => $depot->where('code', $filters->origin)))
            ->when($filters->destination !== '', fn ($query) => $query->whereHas('destinations', fn ($depot) => $depot->whereIn('depots.code', $filters->destinationCodes())))
            ->with(['trailer:id,name', 'destinations:id,code'])
            ->orderByRaw("status = 'closed'")
            ->orderBy('departs_at')
            ->orderBy('manifest_number')
            ->get();

        if ($manifests->isEmpty()) {
            return [];
        }

        $manifestIds = $manifests->map(fn (Manifest $manifest): string => (string) $manifest->getKey())->all();

        // One query for every open manifest's consignment progress, rather
        // than one query per manifest - this runs on every dashboard poll.
        $consignmentsByManifest = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->whereIn('manifest_items.manifest_id', $manifestIds)
            ->groupBy('manifest_items.manifest_id', 'consignments.id', 'consignments.item_count')
            ->selectRaw('manifest_items.manifest_id as manifest_id, consignments.item_count as item_count, count(*) as on_trailer')
            ->get()
            ->groupBy('manifest_id');

        $dgByManifest = $this->dgVerification->forMany($manifests);
        $weightByManifest = $this->dgWeight->forMany($manifests);

        $rows = [];

        foreach ($manifests as $manifest) {
            $consignments = $consignmentsByManifest->get((string) $manifest->getKey(), collect());
            $consignmentsTotal = $consignments->count();
            $consignmentsComplete = $consignments
                ->filter(function (object $row): bool {
                    /** @var object{on_trailer: int|string, item_count: int|string} $row */
                    return (int) $row->on_trailer >= (int) $row->item_count;
                })
                ->count();
            $loadingFinished = $manifest->loading_finished_at !== null;
            $dg = $dgByManifest[(string) $manifest->getKey()];

            $rows[] = [
                'id' => $manifest->getKey(),
                'manifest_number' => $manifest->manifest_number,
                'status' => $manifest->status,
                'service_date' => $manifest->service_date->toDateString(),
                'trailer_name' => $manifest->trailer?->name,
                'destination_codes' => $manifest->destinations->pluck('code')->all(),
                'departs_at' => $manifest->departs_at?->toISOString(),
                'consignments_total' => $consignmentsTotal,
                'consignments_complete' => $consignmentsComplete,
                'loading_finished' => $loadingFinished,
                'dg_total' => $dg['total'],
                'dg_verified' => $dg['verified'],
                'dg_declared_kg' => $weightByManifest[(string) $manifest->getKey()]['kg'],
                'dg_over_threshold' => $weightByManifest[(string) $manifest->getKey()]['over'],
                'ready_to_close' => $consignmentsComplete === $consignmentsTotal
                    && $loadingFinished
                    && $dg['verified'] === $dg['total'],
            ];
        }

        return $rows;
    }

    /**
     * Any pallet in Exception status, plus any still flagged damaged: a move
     * or a load changes the status but not the flag.
     *
     * @return list<array<string, mixed>>
     */
    private function exceptions(): array
    {
        $units = HandlingUnit::query()
            ->where(fn ($where) => $where
                ->where('current_status', HandlingUnitStatus::Exception)
                ->orWhereNotNull('damage_reported_at'))
            ->with(['consignment:id,connote_number', 'currentLocation:id,code', 'damageAttendedBy:id,name'])
            ->get(['id', 'barcode', 'consignment_id', 'current_location_id', 'damage_reported_at', 'damage_attended_by']);

        if ($units->isEmpty()) {
            return [];
        }

        $latestEvent = [];

        foreach (OperationalEvent::query()
            ->whereIn('handling_unit_id', $units->pluck('id'))
            ->where('event_type', EventType::ExceptionReported)
            ->with('actor:id,name')
            ->orderBy('occurred_at')
            ->get(['handling_unit_id', 'actor_id', 'occurred_at', 'metadata']) as $event) {
            $latestEvent[$event->handling_unit_id] = $event;
        }

        // Photos taken of each pallet, so the scaler sees the damage without opening anything.
        $photoUrls = [];

        foreach (HandlingUnitPhoto::query()->whereIn('handling_unit_id', $units->pluck('id'))->orderBy('created_at')->get() as $photo) {
            $photoUrls[$photo->handling_unit_id][] = route('admin.handling-unit-photos.show', $photo, false);
        }

        $rows = [];

        foreach ($units as $unit) {
            $event = $latestEvent[$unit->getKey()] ?? null;
            $metadata = $event === null ? [] : ($event->metadata ?? []);
            $category = isset($metadata['category']) ? ExceptionCategory::tryFrom((string) $metadata['category']) : null;

            $rows[] = [
                'id' => $unit->getKey(),
                'barcode' => $unit->barcode,
                'connote_number' => $unit->consignment->connote_number,
                'location_code' => $unit->currentLocation?->code,
                'category_label' => $category?->label(),
                'note' => $metadata['note'] ?? null,
                'reported_by' => $event?->actor?->name,
                'reported_at' => $event !== null ? Carbon::parse($event->occurred_at)->toISOString() : null,
                'photo_urls' => $photoUrls[$unit->getKey()] ?? [],
                'damaged' => $unit->damage_reported_at !== null,
                'attended_by' => $unit->damageAttendedBy?->name,
            ];
        }

        return $rows;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function trailerFaults(): array
    {
        $faults = TrailerFault::query()
            ->whereNull('resolved_at')
            ->with(['manifest:id,manifest_number', 'reportedBy:id,name'])
            ->orderBy('created_at')
            ->get();

        $rows = [];

        foreach ($faults as $fault) {
            $rows[] = [
                'id' => $fault->getKey(),
                'trailer_label' => $fault->trailer_label,
                'manifest_number' => $fault->manifest?->manifest_number,
                'category_label' => $fault->category->label(),
                'note' => $fault->note,
                'has_photo' => $fault->photo_path !== null,
                'photo_url' => $fault->photo_path !== null ? route('admin.trailer-faults.photo', $fault, false) : null,
                'reported_by' => $fault->reportedBy?->name,
                'reported_at' => $fault->created_at?->toISOString(),
            ];
        }

        return $rows;
    }
}
