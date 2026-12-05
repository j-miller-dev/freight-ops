<?php

namespace App\Actions\Admin;

use App\Models\HandlingUnit;
use App\Models\Manifest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Reads declared dangerous goods quantities off pasted or uploaded paperwork
 * lines ("barcode or connote, kg") and writes them onto the matching DG
 * pallets on one manifest, so a scaler is not typing them in one by one.
 *
 * Nothing is guessed. A connote with more than one DG pallet on the trailer
 * is reported as ambiguous (the paperwork would have to name the barcode),
 * and lines that match nothing or have no readable quantity are reported
 * back rather than skipped silently.
 */
class ImportDgQuantities
{
    /** Same ceiling the single-pallet entry allows. */
    private const MAX_KG = 100000;

    /**
     * @return array{updated: int, quantities: array<string, int>, unmatched: list<string>, ambiguous: list<string>, invalid: list<string>}
     */
    public function handle(Manifest $manifest, string $text): array
    {
        $pallets = HandlingUnit::query()
            ->whereHas('manifestItem', fn (Builder $item) => $item->where('manifest_id', $manifest->getKey()))
            ->whereNotNull('dg_class')
            ->with('consignment:id,connote_number')
            ->get();

        /** @var array<string, HandlingUnit> $byBarcode */
        $byBarcode = [];
        /** @var array<string, list<HandlingUnit>> $byConnote */
        $byConnote = [];

        foreach ($pallets as $pallet) {
            $byBarcode[strtolower($pallet->barcode)] = $pallet;
            $byConnote[strtolower((string) $pallet->consignment->connote_number)][] = $pallet;
        }

        /** @var array<string, int> $quantities pallet id => kg, last line wins */
        $quantities = [];
        $unmatched = [];
        $ambiguous = [];
        $invalid = [];
        $seenFirstLine = false;

        foreach (preg_split('/\R/', $text) ?: [] as $line) {
            $line = trim($line);

            if ($line === '') {
                continue;
            }

            $isFirstLine = ! $seenFirstLine;
            $seenFirstLine = true;

            $columns = array_map(fn (string $column): string => trim($column, " \t\"'"), preg_split('/[,\t;]+/', $line) ?: []);
            $key = $columns[0] ?? '';
            $quantity = count($columns) >= 2 ? $this->kilograms($columns[count($columns) - 1]) : null;

            if ($quantity === null) {
                // A header row ("barcode,kg") is expected, not an error.
                if (! $isFirstLine) {
                    $invalid[] = $line;
                }

                continue;
            }

            $lookup = strtolower($key);

            if (isset($byBarcode[$lookup])) {
                $quantities[(string) $byBarcode[$lookup]->getKey()] = $quantity;
            } elseif (isset($byConnote[$lookup]) && count($byConnote[$lookup]) === 1) {
                $quantities[(string) $byConnote[$lookup][0]->getKey()] = $quantity;
            } elseif (isset($byConnote[$lookup])) {
                $ambiguous[] = $key;
            } else {
                $unmatched[] = $key;
            }
        }

        DB::transaction(function () use ($quantities): void {
            foreach ($quantities as $id => $kg) {
                HandlingUnit::query()->whereKey((string) $id)->update(['dg_quantity_kg' => $kg]);
            }
        });

        return [
            'updated' => count($quantities),
            'quantities' => $quantities,
            'unmatched' => array_values(array_unique($unmatched)),
            'ambiguous' => array_values(array_unique($ambiguous)),
            'invalid' => $invalid,
        ];
    }

    /** "250", "12.5" or "250 kg" as whole kilograms, rounded up (the safe way for a compliance total); null if unreadable. */
    private function kilograms(string $value): ?int
    {
        if (preg_match('/^([0-9]+(?:\.[0-9]+)?)\s*(?:kg)?$/i', trim($value), $match) !== 1) {
            return null;
        }

        $kg = (int) ceil((float) $match[1]);

        return $kg > self::MAX_KG ? null : $kg;
    }
}
