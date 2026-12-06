<?php

namespace App\Support\Loading;

/**
 * The load restraint/dimension checklist a loader fills in by hand today,
 * cut down to what loading actually changes: freight placement, restraint,
 * and dimensions. Vehicle/trailer equipment condition (tyres, lights,
 * gates, mezzanine pins) is already covered by "Report trailer fault", and
 * fleet/equipment identification is already on the manifest - repeating
 * either here would just be the same fact typed twice.
 *
 * Every item defaults to "ok" - a loader only touches the ones that need a
 * note, instead of ticking two dozen boxes on every single load.
 */
class LoadingChecklistItems
{
    /**
     * An item with `na_by_default` is not applicable on an ordinary trailer (freezer and
     * container items, twist locks and chains, heavy or awkward freight). It starts as N/A
     * and a loader turns it on only on the occasions it applies.
     *
     * @return list<array{key: string, label: string, items: list<array{key: string, label: string, na_by_default: bool}>}>
     */
    public static function groups(): array
    {
        return [
            [
                'key' => 'general',
                'label' => 'General',
                'items' => [
                    ['key' => 'load_positioned', 'label' => 'Load positioned/distributed appropriately', 'na_by_default' => false],
                    ['key' => 'packing_sufficient', 'label' => 'Freight placement and packing sufficient to prevent damage from rubbing other items & restraints', 'na_by_default' => false],
                    ['key' => 'equipment_suitable', 'label' => 'Vehicle/equipment suitable for the load type', 'na_by_default' => false],
                    ['key' => 'mezzanine_locked', 'label' => 'Mezzanine floor is locked in position', 'na_by_default' => false],
                    ['key' => 'uprights_locked', 'label' => 'Uprights & posts correctly positioned and locked', 'na_by_default' => false],
                    ['key' => 'heavy_not_over_light', 'label' => 'Heavy freight is not loaded over light freight', 'na_by_default' => false],
                    ['key' => 'freight_below_gates', 'label' => 'More than half freight height is below top of gates', 'na_by_default' => false],
                    ['key' => 'gates_secured', 'label' => 'Gates/pogo sticks correctly positioned and secured', 'na_by_default' => false],
                    ['key' => 'straps_used', 'label' => 'Straps used to restrain freight and gates', 'na_by_default' => false],
                    ['key' => 'winches_used', 'label' => 'Drum winches/load binder/hand ratchet straps used to secure freight', 'na_by_default' => false],
                    ['key' => 'blocking_used', 'label' => 'Blocking technique used to secure freight, including strapping forward to prevent load shift', 'na_by_default' => false],
                    ['key' => 'dunnage_used', 'label' => 'Dunnage (gluts) used to fill voids where required', 'na_by_default' => false],
                    ['key' => 'small_freight_restrained', 'label' => 'Small freight is restrained/contained', 'na_by_default' => false],
                    ['key' => 'twist_locks_available', 'label' => 'Twist locks/chains available and in good condition', 'na_by_default' => true],
                ],
            ],
            [
                'key' => 'heavy_awkward',
                'label' => 'Heavy/awkward freight',
                'items' => [
                    ['key' => 'chains_used', 'label' => 'Chains used for heavy/awkward freight; excess chain restrained', 'na_by_default' => true],
                ],
            ],
            [
                'key' => 'freeze_chill',
                'label' => 'Freezer/chiller',
                'items' => [
                    ['key' => 'reefer_fuel', 'label' => 'Refrigeration plant fuel tank refilled', 'na_by_default' => true],
                    ['key' => 'temp_control', 'label' => 'Temperature control operating correctly', 'na_by_default' => true],
                    ['key' => 'bulkheads_positioned', 'label' => 'Freezer bulkheads correctly positioned', 'na_by_default' => true],
                ],
            ],
            [
                'key' => 'container',
                'label' => 'Container',
                'items' => [
                    ['key' => 'container_doors', 'label' => 'Container doors secured', 'na_by_default' => true],
                    ['key' => 'container_twist_locks', 'label' => 'Container twist locks secured in place', 'na_by_default' => true],
                ],
            ],
            [
                'key' => 'dimensions',
                'label' => 'Dimensions',
                'items' => [
                    ['key' => 'dims_within_limits', 'label' => 'All dimensions checked and within regulated limits', 'na_by_default' => false],
                    ['key' => 'no_overhang', 'label' => 'No freight overhanging from the edges of the equipment', 'na_by_default' => false],
                    ['key' => 'no_poking', 'label' => 'No freight poking/bulging through the equipment', 'na_by_default' => false],
                ],
            ],
        ];
    }

    /**
     * @return list<string>
     */
    public static function validKeys(): array
    {
        return array_merge(...array_map(
            fn (array $group): array => array_column($group['items'], 'key'),
            self::groups(),
        ));
    }

    public static function labelFor(string $key): ?string
    {
        foreach (self::groups() as $group) {
            foreach ($group['items'] as $item) {
                if ($item['key'] === $key) {
                    return $item['label'];
                }
            }
        }

        return null;
    }
}
