<?php

namespace App\Actions\Loading;

use App\Enums\EventType;
use App\Exceptions\Loading\ManifestNotOpen;
use App\Exceptions\Loading\ManifestNotReadyToClose;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\OperationalEvent;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Ramsey\Uuid\Uuid;

/**
 * The scaler's close/dispatch decision, made locally in Freight Ops rather
 * than only mirrored from an upstream sync (see docs/domain-decisions.md).
 * Outstanding pallets or an unfinished loader sign-off warn but do not block
 * closing; an override is recorded in close_summary for audit.
 */
class CloseManifest
{
    public function handle(Manifest $manifest, User $closedBy, bool $acknowledged = false): Manifest
    {
        return DB::transaction(function () use ($manifest, $closedBy, $acknowledged): Manifest {
            $locked = Manifest::query()->whereKey($manifest->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'open') {
                throw new ManifestNotOpen($locked);
            }

            $consignments = DB::table('manifest_items')
                ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
                ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
                ->where('manifest_items.manifest_id', $locked->getKey())
                ->groupBy('consignments.id', 'consignments.item_count')
                ->selectRaw('consignments.item_count as item_count, count(*) as on_trailer')
                ->get();

            $consignmentsTotal = $consignments->count();
            $consignmentsComplete = $consignments
                ->filter(fn (object $row): bool => (int) $row->on_trailer >= (int) $row->item_count)
                ->count();
            $loadingFinished = $locked->loading_finished_at !== null;
            [$dgTotal, $dgVerified] = $this->dgVerification($locked);
            $ready = $consignmentsComplete === $consignmentsTotal && $loadingFinished && $dgVerified === $dgTotal;

            if (! $ready && ! $acknowledged) {
                throw new ManifestNotReadyToClose(
                    manifest: $locked,
                    consignmentsTotal: $consignmentsTotal,
                    consignmentsComplete: $consignmentsComplete,
                    loadingFinished: $loadingFinished,
                    dgTotal: $dgTotal,
                    dgVerified: $dgVerified,
                );
            }

            $closedAt = now();

            $locked->forceFill([
                'status' => 'closed',
                'closed_at' => $closedAt,
                'closed_by' => $closedBy->getKey(),
                'close_summary' => [
                    'consignments_total' => $consignmentsTotal,
                    'consignments_complete' => $consignmentsComplete,
                    'loading_finished' => $loadingFinished,
                    'dg_total' => $dgTotal,
                    'dg_verified' => $dgVerified,
                    'closed_with_warnings' => ! $ready,
                ],
            ])->save();

            $this->recordClosedEvents($locked, $closedBy, $closedAt, closedWithWarnings: ! $ready);

            return $locked;
        });
    }

    /**
     * How many DG pallets on this manifest, and how many are currently
     * verified: the latest DgVerified event for a pallet counts only if it
     * happened at or after this stint on this manifest (its current
     * manifest_items.loaded_at), so a stale verification from an earlier
     * trailer never counts.
     *
     * @return array{0: int, 1: int}
     */
    private function dgVerification(Manifest $manifest): array
    {
        $dgUnits = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->whereNotNull('handling_units.dg_class')
            ->get(['handling_units.id', 'manifest_items.loaded_at']);

        if ($dgUnits->isEmpty()) {
            return [0, 0];
        }

        $latestVerifiedAt = [];

        foreach (OperationalEvent::query()
            ->whereIn('handling_unit_id', $dgUnits->pluck('id'))
            ->where('event_type', EventType::DgVerified)
            ->orderBy('occurred_at')
            ->get(['handling_unit_id', 'occurred_at']) as $event) {
            $latestVerifiedAt[$event->handling_unit_id] = $event->occurred_at;
        }

        $verified = 0;

        foreach ($dgUnits as $unit) {
            $verifiedAt = $latestVerifiedAt[$unit->id] ?? null;

            if ($verifiedAt !== null && Carbon::parse($verifiedAt)->gte(Carbon::parse($unit->loaded_at))) {
                $verified++;
            }
        }

        return [$dgUnits->count(), $verified];
    }

    /**
     * One immutable event per pallet on the manifest, so closing shows in each
     * pallet's trace. The event id is derived from the manifest and pallet, so a
     * retried close can never write a second row.
     */
    private function recordClosedEvents(Manifest $manifest, User $closedBy, CarbonInterface $closedAt, bool $closedWithWarnings): void
    {
        ManifestItem::query()
            ->where('manifest_id', $manifest->getKey())
            ->pluck('handling_unit_id')
            ->each(function (string $handlingUnitId) use ($manifest, $closedBy, $closedAt, $closedWithWarnings): void {
                $event = new OperationalEvent;
                $event->client_event_id = Uuid::uuid5(
                    Uuid::NAMESPACE_URL,
                    "manifest-close:{$manifest->getKey()}:{$handlingUnitId}",
                )->toString();
                $event->handling_unit_id = $handlingUnitId;
                $event->actor_id = $closedBy->getKey();
                $event->event_type = EventType::ManifestClosed;
                $event->occurred_at = $closedAt;
                $event->received_at = $closedAt;
                $event->metadata = [
                    'manifest_id' => $manifest->getKey(),
                    'manifest_number' => $manifest->manifest_number,
                    'closed_with_warnings' => $closedWithWarnings,
                ];
                $event->save();
            });
    }
}
