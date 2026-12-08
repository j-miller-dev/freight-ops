<?php

namespace App\Support\MustTravel;

use App\Enums\HandlingUnitStatus;
use App\Enums\LocationType;
use App\Models\HandlingUnit;
use App\Models\MustTravel;

/** Every must travel with where its pieces are, grouped by the resolved status. */
class MustTravelBoard
{
    public function __construct(private readonly MustTravelStatusResolver $resolver) {}

    /**
     * @param  list<string>|null  $destinationIds  only freight for these places
     * @param  list<string>|null  $connotes  only these numbers
     * @return list<array<string, mixed>>
     */
    public function rows(?array $destinationIds = null, ?array $connotes = null): array
    {
        $rows = MustTravel::query()
            ->when($connotes !== null, fn ($query) => $query->whereIn('connote_number', $connotes))
            ->when($destinationIds !== null, fn ($query) => $query->whereHas(
                'consignment',
                fn ($consignment) => $consignment->whereIn('destination_depot_id', $destinationIds),
            ))
            ->with([
                'addedBy:id,name',
                'consignment.destinationDepot',
                'consignment.handlingUnits.manifestItem',
                'consignment.handlingUnits.currentLocation',
            ])
            ->orderBy('connote_number')
            ->get()
            ->map(fn (MustTravel $mustTravel): array => $this->row($mustTravel));

        return array_values($rows->all());
    }

    /**
     * @return array<string, mixed>
     */
    private function row(MustTravel $mustTravel): array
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

        $facts = new MustTravelFacts($consignment !== null, $itemCount, ...$counts);
        $status = $this->resolver->resolve($facts);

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
        ];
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
