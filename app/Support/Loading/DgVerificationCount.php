<?php

namespace App\Support\Loading;

use App\Enums\EventType;
use App\Models\Manifest;
use App\Models\OperationalEvent;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * How many DG pallets are on a manifest, and how many are currently
 * verified: the latest DgVerified event for a pallet counts only if it
 * happened at or after this stint on this manifest (its current
 * manifest_items.loaded_at), so a stale verification from an earlier
 * trailer never counts.
 */
class DgVerificationCount
{
    /**
     * @return array{total: int, verified: int}
     */
    public function for(Manifest $manifest): array
    {
        $dgUnits = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->whereNotNull('handling_units.dg_class')
            ->get(['handling_units.id', 'manifest_items.loaded_at']);

        if ($dgUnits->isEmpty()) {
            return ['total' => 0, 'verified' => 0];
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

        return ['total' => $dgUnits->count(), 'verified' => $verified];
    }

    /**
     * The same count as {@see self::for()}, for every manifest in the given
     * list at once - two queries total instead of two per manifest, for a
     * caller (the Operations overview) that needs this for a whole board of
     * open manifests on every poll rather than one manifest at a time.
     *
     * @param  Collection<int, Manifest>  $manifests
     * @return array<string, array{total: int, verified: int}>
     */
    public function forMany(Collection $manifests): array
    {
        $manifestIds = $manifests->map(fn (Manifest $manifest): string => (string) $manifest->getKey())->all();

        /** @var array<string, int> $totals */
        $totals = array_fill_keys($manifestIds, 0);
        /** @var array<string, int> $verified */
        $verified = array_fill_keys($manifestIds, 0);

        if ($manifestIds !== []) {
            $dgUnits = DB::table('manifest_items')
                ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
                ->whereIn('manifest_items.manifest_id', $manifestIds)
                ->whereNotNull('handling_units.dg_class')
                ->get(['manifest_items.manifest_id', 'handling_units.id', 'manifest_items.loaded_at']);

            if ($dgUnits->isNotEmpty()) {
                $latestVerifiedAt = [];

                foreach (OperationalEvent::query()
                    ->whereIn('handling_unit_id', $dgUnits->pluck('id'))
                    ->where('event_type', EventType::DgVerified)
                    ->orderBy('occurred_at')
                    ->get(['handling_unit_id', 'occurred_at']) as $event) {
                    $latestVerifiedAt[$event->handling_unit_id] = $event->occurred_at;
                }

                foreach ($dgUnits as $unit) {
                    $manifestId = (string) $unit->manifest_id;
                    $totals[$manifestId]++;

                    $verifiedAt = $latestVerifiedAt[$unit->id] ?? null;

                    if ($verifiedAt !== null && Carbon::parse($verifiedAt)->gte(Carbon::parse($unit->loaded_at))) {
                        $verified[$manifestId]++;
                    }
                }
            }
        }

        $results = [];

        foreach ($manifestIds as $manifestId) {
            $results[$manifestId] = ['total' => $totals[$manifestId], 'verified' => $verified[$manifestId]];
        }

        return $results;
    }
}
