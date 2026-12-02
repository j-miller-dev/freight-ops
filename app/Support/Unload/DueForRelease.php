<?php

namespace App\Support\Unload;

use App\Enums\HandlingUnitStatus;
use App\Enums\ReleaseRunStatus;
use App\Models\HandlingUnit;
use App\Models\HoldingRule;
use App\Models\ReleaseRunItem;
use Carbon\CarbonImmutable;

/**
 * Held pallets that should be on a run list by now: their due day has started,
 * or a trailer to their destination is about to leave. Pallets already
 * released, or on a run, are left out, and so are ones a scaler cancelled a
 * run for since they were put down.
 */
class DueForRelease
{
    /** A trailer leaving within this many minutes is worth catching. */
    private const TRAILER_WINDOW_MINUTES = 60;

    public function __construct(
        private readonly BayDirector $director,
        private readonly HeldSince $heldSince,
        private readonly HoldingDeadline $deadline,
        private readonly NearestDepartures $departures,
    ) {}

    /**
     * @return array{due: list<string>, trailer: list<string>} pallet ids
     */
    public function find(CarbonImmutable $now): array
    {
        $found = ['due' => [], 'trailer' => []];
        $lanes = $this->director->holdingLanes();

        if ($lanes->isEmpty()) {
            return $found;
        }

        $pallets = HandlingUnit::query()
            ->whereIn('current_location_id', $lanes->pluck('id'))
            ->where('current_status', HandlingUnitStatus::Held)
            ->whereNull('released_from_hold_at')
            ->whereDoesntHave('releaseRunItems', fn ($items) => $items
                ->whereNull('moved_at')
                ->whereRelation('releaseRun', 'status', ReleaseRunStatus::Open))
            ->with('consignment:id,sender_name,destination_depot_id')
            ->get(['id', 'current_location_id', 'consignment_id']);

        if ($pallets->isEmpty()) {
            return $found;
        }

        $since = $this->heldSince->for($pallets->modelKeys());
        $rules = HoldingRule::query()->where('is_active', true)->get()->keyBy('sender_name');
        $departures = $this->departures->for($pallets->pluck('consignment.destination_depot_id')->filter()->unique()->values()->all());
        $cancelled = ReleaseRunItem::query()
            ->join('release_runs', 'release_runs.id', '=', 'release_run_items.release_run_id')
            ->where('release_runs.status', ReleaseRunStatus::Cancelled)
            ->whereIn('release_run_items.handling_unit_id', $pallets->modelKeys())
            ->toBase()
            ->get(['release_run_items.handling_unit_id as id', 'release_runs.cancelled_at'])
            ->groupBy('id')
            ->map(fn ($rows) => CarbonImmutable::parse($rows->max('cancelled_at'), 'UTC'));

        foreach ($pallets as $pallet) {
            $heldSince = $since[$pallet->id] ?? null;

            if ($heldSince === null) {
                continue;
            }

            // Someone chose to take this off the list after it was put down.
            $cancelledAt = $cancelled->get($pallet->id);

            if ($cancelledAt !== null && $cancelledAt->gt($heldSince)) {
                continue;
            }

            $rule = $pallet->consignment->sender_name === null ? null : $rules->get($pallet->consignment->sender_name);

            if ($this->deadline->releaseFrom($heldSince, $rule)->lte($now)) {
                $found['due'][] = (string) $pallet->id;

                continue;
            }

            $next = $departures[$pallet->consignment->destination_depot_id] ?? null;
            $minutes = $next === null ? null : (int) round($now->diffInSeconds(CarbonImmutable::parse($next['departs_at'], 'UTC'), false) / 60);

            if ($minutes !== null && $minutes >= 0 && $minutes <= self::TRAILER_WINDOW_MINUTES) {
                $found['trailer'][] = (string) $pallet->id;
            }
        }

        return $found;
    }
}
