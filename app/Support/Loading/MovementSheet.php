<?php

namespace App\Support\Loading;

use App\Enums\TrailerEquipment;
use App\Enums\TrailerOwner;
use App\Models\Manifest;
use App\Models\ManifestMovementSheet;
use Carbon\CarbonInterface;

/**
 * The paper "Linehaul Movement Summary" (TGE0153). Everything the app already
 * knows is filled in fresh each time; what a person types or changes is kept
 * apart, so the app's own figures keep flowing through until someone overrides
 * one. A key with no saved value shows the app's value.
 */
class MovementSheet
{
    /** Pallet counts are kept per pallet owner. */
    public const PALLET_COLUMNS = ['chep', 'loscam'];

    public const INBOUND_COLUMNS = ['chep', 'loscam', 'chep_var', 'losc_var'];

    /** Part C rows: key, wording. */
    public const COMPLIANCE = [
        ['c_safe_to_travel', 'Linehaul Equipment Safe to Travel Checklist'],
        ['c_axle_weights', 'Vehicle Combination and axle weights compliant'],
        ['c_dg_checklist', 'Dangerous Goods Loading and Compliance Checklist'],
        ['c_dg_envelope', 'Dangerous Goods transit envelope & load diagram'],
    ];

    /** Part D rows: key, wording. */
    public const DOCUMENTS = [
        ['d_safe_to_travel', 'Linehaul Equipment Safe to Travel Checklist'],
        ['d_direct_drop', 'Linehaul Direct Drop Pallet Record'],
        ['d_safe_driving', 'Safe Driving Plan'],
        ['d_dg_checklist', 'Dangerous Goods Loading and Compliance Checklist'],
        ['d_dg_envelope', 'Dangerous Goods transit envelope with load diagram'],
        ['d_weighbridge', 'Weighbridge Docket to travel with load'],
    ];

    public function __construct(
        private readonly ManifestEquipmentCounts $equipment,
        private readonly SealBatches $seals,
    ) {}

    /**
     * Every key a person may save, so nothing else can be stored.
     *
     * @return list<string>
     */
    public static function keys(): array
    {
        $keys = [
            'origin', 'destination', 'carrier', 'driver', 'prime_mover', 'weighbridge', 'depart_date', 'etd',
            'lsd_cost', 'rego_a', 'rego_b', 'config', 'manifest_no', 'seal_numbers', 'phone', 'direct_drop',
            'night_load_completion', 'night_manifest_ready', 'night_paperwork_collected', 'night_depart_time',
            'parts_bc_by', 'part_d_by',
        ];

        foreach ([1, 2, 3] as $load) {
            array_push($keys, "load{$load}_origin", "load{$load}_destination", "load{$load}_eta");
        }

        foreach (['total', 'dunnage'] as $row) {
            foreach (self::PALLET_COLUMNS as $column) {
                $keys[] = "pal_out_{$row}_{$column}";
            }

            foreach (self::INBOUND_COLUMNS as $column) {
                $keys[] = "pal_in_{$row}_{$column}";
            }
        }

        foreach (TrailerEquipment::sheetOrder() as $item) {
            $keys[] = "eq_out_{$item->value}";
            $keys[] = "eq_in_{$item->value}";
        }

        foreach ([...self::COMPLIANCE, ...self::DOCUMENTS] as [$key]) {
            $keys[] = $key;
            $keys[] = "{$key}_comment";
        }

        return $keys;
    }

    /**
     * @return array<string, mixed>
     */
    public function for(Manifest $manifest): array
    {
        $manifest->loadMissing('depot', 'trailer');
        $manifest->load('seals');

        $destinations = $manifest->destinations()
            ->orderByDesc('manifest_destinations.is_primary')
            ->pluck('depots.code')
            ->values();
        $counts = $this->equipment->for($manifest);
        $hasDg = $manifest->manifestItems()
            ->whereHas('handlingUnit', fn ($query) => $query->whereNotNull('dg_class'))
            ->exists();
        $dgAnswer = $hasDg ? 'Y' : 'NA';
        $trailer = $manifest->trailer;
        $carrier = $trailer !== null && $trailer->owner === TrailerOwner::Contractor ? (string) $trailer->operator_name : '';

        $auto = [
            'origin' => (string) $manifest->depot?->code,
            'destination' => (string) ($destinations[0] ?? ''),
            'carrier' => $carrier,
            'driver' => (string) $manifest->driver_name,
            'phone' => (string) $manifest->driver_phone,
            'depart_date' => $manifest->service_date->format('j/n/y'),
            'etd' => $this->clock($manifest->departs_at),
            'rego_a' => (string) ($manifest->trailer_registration ?? $manifest->trailer?->registration),
            'rego_b' => (string) $manifest->trailer_registration_b,
            'config' => $manifest->trailer_type->label(),
            'manifest_no' => $manifest->manifest_number,
            'seal_numbers' => $this->seals->rangeLabel($manifest->seals),
            'night_load_completion' => $this->stamp($manifest->loading_finished_at),
            'night_paperwork_collected' => $this->stamp($manifest->paperwork_sent_at),
            'night_depart_time' => $this->stamp($manifest->closed_at),
            'c_dg_checklist' => $dgAnswer,
            'c_dg_envelope' => $dgAnswer,
            'd_dg_checklist' => $dgAnswer,
            'd_dg_envelope' => $dgAnswer,
        ];

        foreach ([1, 2, 3] as $load) {
            if (isset($destinations[$load - 1])) {
                $auto["load{$load}_origin"] = (string) $manifest->depot?->code;
                $auto["load{$load}_destination"] = (string) $destinations[$load - 1];
            }
        }

        // The loader counts red and blue pallets used as dunnage. CHEP pallets are blue and Loscam red.
        $auto['pal_out_dunnage_chep'] = (string) ($counts[TrailerEquipment::BluePallets->value] ?? 0);
        $auto['pal_out_dunnage_loscam'] = (string) ($counts[TrailerEquipment::RedPallets->value] ?? 0);

        foreach (TrailerEquipment::sheetOrder() as $item) {
            $auto["eq_out_{$item->value}"] = (string) ($counts[$item->value] ?? 0);
        }

        $saved = ManifestMovementSheet::query()->where('manifest_id', $manifest->getKey())->first()->data ?? [];

        return [
            'manifest_id' => $manifest->getKey(),
            'status' => $manifest->status,
            'auto' => array_filter($auto, fn (string $value): bool => $value !== ''),
            'saved' => (object) $saved,
            'pallets_loaded' => $manifest->manifestItems()->count(),
            'equipment' => array_map(function (TrailerEquipment $item): array {
                [$code, $label] = $item->sheetLine() ?? ['', $item->label()];

                return ['key' => $item->value, 'code' => $code, 'label' => $label];
            }, TrailerEquipment::sheetOrder()),
            'compliance' => array_map(fn (array $row): array => ['key' => $row[0], 'label' => $row[1]], self::COMPLIANCE),
            'documents' => array_map(fn (array $row): array => ['key' => $row[0], 'label' => $row[1]], self::DOCUMENTS),
            'seals' => $manifest->seals
                ->sortBy(fn ($seal): string => sprintf('%02d-%d-%02d', $seal->unit, (int) array_search($seal->side, SealBatches::SIDES, true), $seal->position))
                ->map(fn ($seal): array => [
                    'unit' => SealBatches::unitLetter($seal->unit),
                    'side' => $seal->side,
                    'number' => $seal->number,
                ])
                ->values()
                ->all(),
        ];
    }

    private function clock(?CarbonInterface $time): string
    {
        return $time?->copy()->timezone((string) config('freight.timezone'))->format('H:i') ?? '';
    }

    private function stamp(?CarbonInterface $time): string
    {
        return $time?->copy()->timezone((string) config('freight.timezone'))->format('j/n H:i') ?? '';
    }
}
