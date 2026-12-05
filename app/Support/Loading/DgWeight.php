<?php

namespace App\Support\Loading;

use App\Models\Manifest;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * How much dangerous goods is on a trailer, by the quantity declared on
 * the DG paperwork (not the weight of the pallets carrying it), and whether that is over the point where scalers are prompted
 * to check the placards. Computed fresh each time, like every other board.
 */
class DgWeight
{
    /**
     * @return array{kg: int, undeclared: int, threshold_kg: int, over: bool}
     */
    public function describe(int $kg, int $undeclared): array
    {
        $threshold = (int) config('freight.dg_placard_threshold_kg');

        return [
            'kg' => $kg,
            'undeclared' => $undeclared,
            'threshold_kg' => $threshold,
            'over' => $kg > $threshold,
        ];
    }

    /**
     * @return array{kg: int, undeclared: int, threshold_kg: int, over: bool}
     */
    public function for(Manifest $manifest): array
    {
        return $this->forMany(collect([$manifest]))[(string) $manifest->getKey()];
    }

    /**
     * One query for every manifest, so a board of open trailers stays cheap.
     *
     * @param  Collection<int, Manifest>  $manifests
     * @return array<string, array{kg: int, undeclared: int, threshold_kg: int, over: bool}>
     */
    public function forMany(Collection $manifests): array
    {
        $ids = [];

        foreach ($manifests as $manifest) {
            $ids[] = (string) $manifest->getKey();
        }

        if ($ids === []) {
            return [];
        }

        $rows = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->whereIn('manifest_items.manifest_id', $ids)
            ->whereNotNull('handling_units.dg_class')
            ->groupBy('manifest_items.manifest_id')
            ->selectRaw('manifest_items.manifest_id as manifest_id, coalesce(sum(handling_units.dg_quantity_kg), 0) as kg, sum(case when handling_units.dg_quantity_kg is null then 1 else 0 end) as undeclared')
            ->get()
            ->keyBy('manifest_id');

        $results = [];

        foreach ($ids as $id) {
            $row = $rows->get($id);

            $results[$id] = $this->describe((int) ($row->kg ?? 0), (int) ($row->undeclared ?? 0));
        }

        return $results;
    }
}
