<?php

namespace App\Actions\Unload;

use App\Enums\HandlingUnitStatus;
use App\Enums\ReleaseRunReason;
use App\Enums\ReleaseRunStatus;
use App\Models\HandlingUnit;
use App\Models\HoldingRule;
use App\Models\ReleaseRun;
use App\Models\ReleaseRunItem;
use App\Models\User;
use App\Support\Unload\HeldSince;
use App\Support\Unload\HoldingDeadline;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Release held pallets and put them on a run: one open run per destination.
 * Pallets that are no longer held, or are already on an open run, are skipped.
 */
class CreateReleaseRuns
{
    public function __construct(
        private readonly ReleaseHandlingUnit $release,
        private readonly HeldSince $heldSince,
        private readonly HoldingDeadline $deadline,
    ) {}

    /**
     * @param  list<string>  $handlingUnitIds
     * @return int how many pallets were added to a run
     */
    public function handle(array $handlingUnitIds, ?User $releasedBy, CarbonImmutable $occurredAt, ReleaseRunReason $reason = ReleaseRunReason::Manual): int
    {
        return DB::transaction(function () use ($handlingUnitIds, $releasedBy, $occurredAt, $reason): int {
            // Locking the pallets first stops two releases adding the same one.
            $pallets = HandlingUnit::query()
                ->whereIn('id', $handlingUnitIds)
                ->where('current_status', HandlingUnitStatus::Held)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $alreadyRunning = ReleaseRunItem::query()
                ->whereIn('handling_unit_id', $pallets->modelKeys())
                ->whereNull('moved_at')
                ->whereRelation('releaseRun', 'status', ReleaseRunStatus::Open)
                ->lockForUpdate()
                ->pluck('handling_unit_id')
                ->all();

            $pallets = $pallets
                ->reject(fn (HandlingUnit $pallet): bool => in_array($pallet->getKey(), $alreadyRunning, true))
                ->load('consignment');

            $due = $this->dueDates($pallets);

            foreach ($pallets->groupBy('consignment.destination_depot_id') as $destinationId => $group) {
                $run = $this->openRun((string) $destinationId, $releasedBy, $reason);

                foreach ($group as $pallet) {
                    $this->release->handle($pallet, $releasedBy, $occurredAt);

                    // A pallet run once before keeps one row per run.
                    $item = $run->items()->where('handling_unit_id', $pallet->getKey())->first() ?? new ReleaseRunItem;
                    $item->release_run_id = (string) $run->getKey();
                    $item->handling_unit_id = (string) $pallet->getKey();
                    $item->moved_at = null;
                    $item->moved_by = null;
                    $item->save();

                    $palletDue = $due[$pallet->getKey()] ?? null;

                    if ($palletDue !== null && ($run->due_at === null || $palletDue->lt($run->due_at))) {
                        $run->due_at = $palletDue;
                    }
                }

                $run->save();
            }

            return $pallets->count();
        });
    }

    private function openRun(string $destinationId, ?User $releasedBy, ReleaseRunReason $reason): ReleaseRun
    {
        $run = ReleaseRun::query()
            ->where('destination_depot_id', $destinationId)
            ->where('status', ReleaseRunStatus::Open)
            ->lockForUpdate()
            ->first();

        if ($run !== null) {
            // A run keeps the most urgent reason that has joined it.
            if ($reason->urgency() < $run->reason->urgency()) {
                $run->reason = $reason;
            }

            return $run;
        }

        $run = new ReleaseRun;
        $run->destination_depot_id = $destinationId;
        $run->status = ReleaseRunStatus::Open;
        $run->reason = $reason;
        $run->created_by = $releasedBy?->getKey();
        $run->save();

        return $run;
    }

    /**
     * Each pallet's deadline in UTC.
     *
     * @param  Collection<int, HandlingUnit>  $pallets
     * @return array<string, CarbonImmutable>
     */
    private function dueDates(Collection $pallets): array
    {
        $heldSince = $this->heldSince->for($pallets->map(fn (HandlingUnit $pallet): string => (string) $pallet->id)->values()->all());
        $rules = HoldingRule::query()->where('is_active', true)->get()->keyBy('sender_name');
        $due = [];

        foreach ($pallets as $pallet) {
            $since = $heldSince[$pallet->id] ?? null;

            if ($since === null) {
                continue;
            }

            $deadline = $this->deadline->dueAt($since, $rules->get((string) $pallet->consignment->sender_name));

            // Eloquent stores the clock face as it is, so convert first.
            $due[(string) $pallet->id] = $deadline->utc();
        }

        return $due;
    }
}
