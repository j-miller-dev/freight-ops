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
     * @return list<array{key: string, label: string, items: list<array{key: string, label: string}>}>
     */
    public static function groups(): array
    {
        return [
            [
                'key' => 'general',
                'label' => 'General',
                'items' => [
                    ['key' => 'load_positioned', 'label' => 'Load positioned/distributed appropriately'],
                    ['key' => 'packing_sufficient', 'label' => 'Freight placement and packing sufficient to prevent damage from rubbing other items & restraints'],
                    ['key' => 'equipment_suitable', 'label' => 'Vehicle/equipment suitable for the load type'],
                    ['key' => 'mezzanine_locked', 'label' => 'Mezzanine floor is locked in position'],
                    ['key' => 'uprights_locked', 'label' => 'Uprights & posts correctly positioned and locked'],
                    ['key' => 'heavy_not_over_light', 'label' => 'Heavy freight is not loaded over light freight'],
                    ['key' => 'freight_below_gates', 'label' => 'More than half freight height is below top of gates'],
                    ['key' => 'gates_secured', 'label' => 'Gates/pogo sticks correctly positioned and secured'],
                    ['key' => 'straps_used', 'label' => 'Straps used to restrain freight and gates'],
                    ['key' => 'winches_used', 'label' => 'Drum winches/load binder/hand ratchet straps used to secure freight'],
                    ['key' => 'blocking_used', 'label' => 'Blocking technique used to secure freight, including strapping forward to prevent load shift'],
                    ['key' => 'dunnage_used', 'label' => 'Dunnage (gluts) used to fill voids where required'],
                    ['key' => 'small_freight_restrained', 'label' => 'Small freight is restrained/contained'],
                    ['key' => 'twist_locks_available', 'label' => 'Twist locks/chains available and in good condition'],
                ],
            ],
            [
                'key' => 'heavy_awkward',
                'label' => 'Heavy/awkward freight',
                'items' => [
                    ['key' => 'chains_used', 'label' => 'Chains used for heavy/awkward freight; excess chain restrained'],
                ],
            ],
            [
                'key' => 'freeze_chill',
                'label' => 'Freezer/chiller',
                'items' => [
                    ['key' => 'reefer_fuel', 'label' => 'Refrigeration plant fuel tank refilled'],
                    ['key' => 'temp_control', 'label' => 'Temperature control operating correctly'],
                    ['key' => 'bulkheads_positioned', 'label' => 'Freezer bulkheads correctly positioned'],
                ],
            ],
            [
                'key' => 'container',
                'label' => 'Container',
                'items' => [
                    ['key' => 'container_doors', 'label' => 'Container doors secured'],
                    ['key' => 'container_twist_locks', 'label' => 'Container twist locks secured in place'],
                ],
            ],
            [
                'key' => 'dimensions',
                'label' => 'Dimensions',
                'items' => [
                    ['key' => 'dims_within_limits', 'label' => 'All dimensions checked and within regulated limits'],
                    ['key' => 'no_overhang', 'label' => 'No freight overhanging from the edges of the equipment'],
                    ['key' => 'no_poking', 'label' => 'No freight poking/bulging through the equipment'],
                ],
            ],
        ];
    }

    /**
     * @return list<string>
     */
    public static function validKeys(): array
    {
        return array_values(array_merge(...array_map(
            fn (array $group): array => array_column($group['items'], 'key'),
            self::groups(),
        )));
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
