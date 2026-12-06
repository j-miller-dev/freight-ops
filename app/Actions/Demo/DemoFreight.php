<?php

namespace App\Actions\Demo;

use App\Enums\HandlingUnitStatus;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Support\Demo\DemoNetwork;
use Random\Randomizer;

/**
 * Freight to play with: pallets waiting to be loaded for every place. Tops up
 * only what has been used, so a tester never meets an empty yard.
 */
class DemoFreight
{
    /** @var list<string> */
    public const SENDERS = [
        'Harbourline Hardware', 'Parkside Building Supplies', 'Northgate Office Products',
        'Evergreen Produce Co', 'Coastal Packaging', 'Ironbark Timber', 'Bluegum Beverages',
        'Apex Auto Parts', 'Summit Pool & Garden',
    ];

    public static function connote(string $code, Randomizer $random): string
    {
        do {
            $connote = sprintf('%s%06d', strtoupper(substr($code, 0, 2)), $random->getInt(100000, 999999));
        } while (Consignment::query()->where('connote_number', $connote)->exists());

        return $connote;
    }

    /**
     * @param  array{depots: array<string, Depot>}  $yard
     * @return array{pending: int}
     */
    public function handle(array $yard): array
    {
        return ['pending' => $this->topUpPending($yard, new Randomizer)];
    }

    /**
     * @param  array{depots: array<string, Depot>}  $yard
     */
    private function topUpPending(array $yard, Randomizer $random): int
    {
        $have = HandlingUnit::query()
            ->join('consignments', 'consignments.id', '=', 'handling_units.consignment_id')
            ->where('handling_units.current_status', HandlingUnitStatus::Pending)
            ->whereNull('handling_units.current_location_id')
            ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('manifest_items')->whereColumn('manifest_items.handling_unit_id', 'handling_units.id'))
            ->groupBy('consignments.destination_depot_id')
            ->toBase()
            ->selectRaw('consignments.destination_depot_id as depot_id, count(*) as total')
            ->pluck('total', 'depot_id');
        $added = 0;

        foreach ($yard['depots'] as $code => $depot) {
            $missing = DemoNetwork::freightTarget($code) - (int) ($have[$depot->getKey()] ?? 0);

            while ($missing > 0) {
                $pieces = min($missing, $random->getInt(1, 5));
                $this->consignment($depot, $pieces, self::SENDERS[$random->getInt(0, count(self::SENDERS) - 1)], $random);
                $missing -= $pieces;
                $added += $pieces;
            }
        }

        return $added;
    }

    private function consignment(Depot $destination, int $pieces, string $sender, Randomizer $random): void
    {
        $connote = self::connote($destination->code, $random);
        $consignment = Consignment::query()->create([
            'connote_number' => $connote,
            'destination_depot_id' => $destination->getKey(),
            'item_count' => $pieces,
            'sender_name' => $sender,
            'receiver_name' => "{$destination->name} customer",
            'service_code' => ['STANDARD', 'STANDARD', 'ECONOMY', 'EXPRESS'][$random->getInt(0, 3)],
        ]);

        foreach (range(1, $pieces) as $piece) {
            $pallet = new HandlingUnit;
            $pallet->forceFill([
                'consignment_id' => $consignment->getKey(),
                'barcode' => sprintf('%s-%02d', $connote, $piece),
                'piece_number' => $piece,
                'weight_kg' => $random->getInt(40, 900),
                'is_food' => in_array($sender, ['Evergreen Produce Co', 'Bluegum Beverages'], true),
                'current_status' => HandlingUnitStatus::Pending,
            ])->save();
        }
    }
}
