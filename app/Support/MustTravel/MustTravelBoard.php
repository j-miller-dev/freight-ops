<?php

namespace App\Support\MustTravel;

use App\Actions\MustTravel\EscalateMustTravels;
use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Enums\MustTravelReason;
use App\Enums\MustTravelStatus;
use App\Enums\MustTravelUpdateKind;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\MustTravel;
use App\Models\MustTravelUpdate;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/** Every must travel with where its pieces are, grouped by the resolved status. */
class MustTravelBoard
{
    /** A forgotten "I'm looking" stops counting after about a shift. */
    private const LOOKING_HOURS = 12;

    /** How far back a missed trailer is still worth mentioning. */
    private const MISSED_DAYS = 14;

    public function __construct(
        private readonly MustTravelStatusResolver $resolver,
        private readonly LastDepartures $departures,
    ) {}

    /**
     * @param  list<string>|null  $destinationIds  only freight for these places
     * @param  list<string>|null  $connotes  only these numbers
     * @return list<array<string, mixed>>
     */
    public function rows(?array $destinationIds = null, ?array $connotes = null): array
    {
        $departed = $this->departures->between(now()->subDays(self::MISSED_DAYS), now());

        $rows = MustTravel::query()
            ->when($connotes !== null, fn ($query) => $query->whereIn('connote_number', $connotes))
            ->when($destinationIds !== null, fn ($query) => $query->whereHas(
                'consignment',
                fn ($consignment) => $consignment->whereIn('destination_depot_id', $destinationIds),
            ))
            ->with([
                'addedBy:id,name',
                'updates.user:id,name',
                'consignment.handlingUnits.operationalEvents.actor:id,name',
                'consignment.destinationDepot',
                'consignment.handlingUnits.manifestItem',
                'consignment.handlingUnits.currentLocation',
            ])
            ->orderBy('connote_number')
            ->get()
            ->map(fn (MustTravel $mustTravel): array => $this->row($mustTravel, $departed));

        return array_values($rows->all());
    }

    /**
     * @param  list<array{destination_id: string, departs_at: CarbonInterface}>  $departed
     * @return array<string, mixed>
     */
    private function row(MustTravel $mustTravel, array $departed): array
    {
        $consignment = $mustTravel->consignment;
        $counts = ['loaded' => 0, 'inBay' => 0, 'elsewhere' => 0, 'notScanned' => 0];
        $bays = [];
        $locations = [];
        $oldLanes = [];

        foreach ($consignment->handlingUnits ?? [] as $unit) {
            $where = $this->where($unit, (string) $consignment?->destination_depot_id);
            $counts[$where]++;

            $code = $unit->currentLocation?->code;

            if ($code !== null && $where === 'inBay') {
                $bays[$code] = $code;
            } elseif ($code !== null && $where === 'elsewhere' && $unit->currentLocation->type === LocationType::HoldingArea) {
                // Nobody has moved it, so say where it was left and that it needs moving.
                $oldLanes[$code] = ($oldLanes[$code] ?? 0) + 1;
            } elseif ($code !== null && $where === 'elsewhere') {
                $locations[$code] = $code;
            }
        }

        // Pieces the order says exist but we have no pallet record for.
        $itemCount = $consignment->item_count ?? 0;
        $counts['notScanned'] += max($itemCount - array_sum($counts), 0);

        $reason = $this->reason($mustTravel);
        $facts = new MustTravelFacts(
            $consignment !== null,
            $itemCount,
            ...$counts,
            sentWithoutScan: $reason?->reason === MustTravelReason::SentWithoutScan,
        );
        $status = $this->resolver->resolve($facts);
        $finished = $status === MustTravelStatus::Loaded || $status === MustTravelStatus::SentWithoutScan;
        $missed = $finished ? null : $this->missedDeparture($mustTravel, (string) $consignment?->destination_depot_id, $departed);

        return [
            'id' => $mustTravel->getKey(),
            'connote_number' => $mustTravel->connote_number,
            'note' => $mustTravel->note,
            'added_by' => $mustTravel->addedBy?->getAttribute('name'),
            'destination_code' => $consignment?->destinationDepot?->getAttribute('code'),
            'sender_name' => $consignment?->getAttribute('sender_name'),
            'item_count' => $itemCount,
            'loaded' => $counts['loaded'],
            'in_bay' => $counts['inBay'],
            'elsewhere' => $counts['elsewhere'],
            'not_scanned' => $counts['notScanned'],
            'bay_codes' => array_values($bays),
            'other_location_codes' => array_values($locations),
            'old_lanes' => array_map(
                fn (string $code, int $pieces): array => ['code' => $code, 'pieces' => $pieces],
                array_keys($oldLanes),
                array_values($oldLanes),
            ),
            'status' => $status->value,
            'status_label' => $status->label(),
            'looking' => $this->looking($mustTravel),
            'latest_note' => $this->latestNote($mustTravel),
            'last_scan' => $this->lastScan($consignment),
            'reason' => $reason?->reason === null ? null : [
                'value' => $reason->reason->value,
                'label' => $reason->reason->label(),
                'by' => (string) $reason->user->name,
                'at' => (string) $reason->created_at->toISOString(),
            ],
            'missed_departure_at' => $missed?->toISOString(),
            // Missed a trailer and nobody has said why yet.
            'needs_reason' => $missed !== null && ($reason === null || $reason->created_at->lt($missed->copy()->subHours(EscalateMustTravels::HOURS_BEFORE))),
            'escalated_at' => $finished ? null : $mustTravel->escalated_at?->toISOString(),
        ];
    }

    /** The reason that still stands: the latest, unless it was put back on the list since. */
    private function reason(MustTravel $mustTravel): ?MustTravelUpdate
    {
        $latest = $this->newestFirst($mustTravel)->first(fn (MustTravelUpdate $update): bool => in_array(
            $update->kind,
            [MustTravelUpdateKind::Reason, MustTravelUpdateKind::Reopened],
            true,
        ));

        return $latest?->kind === MustTravelUpdateKind::Reason ? $latest : null;
    }

    /**
     * The most recent last trailer to its destination that left while it was on the list.
     *
     * @param  list<array{destination_id: string, departs_at: CarbonInterface}>  $departed
     */
    private function missedDeparture(MustTravel $mustTravel, string $destinationId, array $departed): ?CarbonInterface
    {
        $latest = null;

        foreach ($departed as $departure) {
            $departs = $departure['departs_at'];

            if ($departure['destination_id'] === $destinationId
                && $departs->greaterThan($mustTravel->created_at)
                && ($latest === null || $departs->greaterThan($latest))) {
                $latest = $departs;
            }
        }

        return $latest;
    }

    /**
     * @return array{user_id: int, name: string, since: string}|null
     */
    private function looking(MustTravel $mustTravel): ?array
    {
        $latest = $this->newestFirst($mustTravel)
            ->first(fn (MustTravelUpdate $update): bool => in_array(
                $update->kind,
                [MustTravelUpdateKind::Looking, MustTravelUpdateKind::StoppedLooking],
                true,
            ));

        if ($latest === null
            || $latest->kind !== MustTravelUpdateKind::Looking
            || $latest->created_at->lt(now()->subHours(self::LOOKING_HOURS))) {
            return null;
        }

        return [
            'user_id' => $latest->user_id,
            'name' => (string) $latest->user->name,
            'since' => (string) $latest->created_at->toISOString(),
        ];
    }

    /**
     * @return array{body: string, by: string, at: string}|null
     */
    private function latestNote(MustTravel $mustTravel): ?array
    {
        $note = $this->newestFirst($mustTravel)
            ->first(fn (MustTravelUpdate $update): bool => $update->kind === MustTravelUpdateKind::Note);

        return $note === null ? null : [
            'body' => (string) $note->body,
            'by' => (string) $note->user->name,
            'at' => (string) $note->created_at->toISOString(),
        ];
    }

    /**
     * Ids are time-ordered, which settles two entries made in the same second.
     *
     * @return Collection<int, MustTravelUpdate>
     */
    private function newestFirst(MustTravel $mustTravel): Collection
    {
        return $mustTravel->updates->sortByDesc(fn (MustTravelUpdate $update): string => (string) $update->getKey())->values();
    }

    /**
     * The most recent scan of any piece: the place to start looking.
     *
     * @return array{action: string, where: string|null, by: string, at: string}|null
     */
    private function lastScan(?Consignment $consignment): ?array
    {
        $event = $consignment?->handlingUnits
            ->flatMap(fn (HandlingUnit $unit) => $unit->operationalEvents)
            ->sortByDesc('occurred_at')
            ->first();

        return $event === null ? null : ScanDescription::from($event);
    }

    /**
     * @return array{user_id: int, name: string, since: string}|null
     */
    private function looking(MustTravel $mustTravel): ?array
    {
        $latest = $this->newestFirst($mustTravel)
            ->first(fn (MustTravelUpdate $update): bool => $update->kind !== MustTravelUpdateKind::Note);

        if ($latest === null
            || $latest->kind !== MustTravelUpdateKind::Looking
            || $latest->created_at->lt(now()->subHours(self::LOOKING_HOURS))) {
            return null;
        }

        return [
            'user_id' => $latest->user_id,
            'name' => (string) $latest->user->name,
            'since' => (string) $latest->created_at->toISOString(),
        ];
    }

    /**
     * @return array{body: string, by: string, at: string}|null
     */
    private function latestNote(MustTravel $mustTravel): ?array
    {
        $note = $this->newestFirst($mustTravel)
            ->first(fn (MustTravelUpdate $update): bool => $update->kind === MustTravelUpdateKind::Note);

        return $note === null ? null : [
            'body' => (string) $note->body,
            'by' => (string) $note->user->name,
            'at' => (string) $note->created_at->toISOString(),
        ];
    }

    /**
     * Ids are time-ordered, which settles two entries made in the same second.
     *
     * @return Collection<int, MustTravelUpdate>
     */
    private function newestFirst(MustTravel $mustTravel): Collection
    {
        return $mustTravel->updates->sortByDesc(fn (MustTravelUpdate $update): string => (string) $update->getKey())->values();
    }

    /**
     * The most recent scan of any piece: the place to start looking.
     *
     * @return array{action: string, where: string|null, by: string, at: string}|null
     */
    private function lastScan(?Consignment $consignment): ?array
    {
        $event = $consignment?->handlingUnits
            ->flatMap(fn (HandlingUnit $unit) => $unit->operationalEvents)
            ->sortByDesc('occurred_at')
            ->first();

        return $event === null ? null : ScanDescription::from($event);
    }

    /**
     * @return 'loaded'|'inBay'|'elsewhere'|'notScanned'
     */
    private function where(HandlingUnit $unit, string $destinationId): string
    {
        $location = $unit->currentLocation;

        return match (true) {
            $unit->manifestItem !== null => 'loaded',
            $location?->type === LocationType::Bay && $location->destination_depot_id === $destinationId => 'inBay',
            $location !== null, $unit->current_status === HandlingUnitStatus::Received => 'elsewhere',
            default => 'notScanned',
        };
    }
}
