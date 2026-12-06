<?php

namespace App\Support\Loading;

use App\Models\Manifest;
use App\Models\ManifestSeal;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Seals come from one box in number order. A person types the first number and
 * each trailer on the day gets its run: per unit (A, B, and C for a triple),
 * so many on the passenger side, then the same on the driver side.
 */
class SealBatches
{
    public const SIDES = ['passenger', 'driver'];

    /** How many trailers a manifest's configuration pulls (A and B for a B-double). */
    public function units(Manifest $manifest): int
    {
        return max(1, count($manifest->trailer_type->rows()));
    }

    /**
     * Split a typed start number into its letters and digits, so the width and
     * any leading zeros carry on ("079985" runs to "079986").
     *
     * @return array{0: string, 1: int, 2: int} prefix, number, digit width
     */
    public function parse(string $start): array
    {
        if (preg_match('/^(\D*)(\d{1,18})$/', trim($start), $parts) !== 1) {
            throw new InvalidArgumentException('A seal number ends in digits, for example 079985.');
        }

        return [$parts[1], (int) $parts[2], strlen($parts[2])];
    }

    public function format(string $prefix, int $number, int $width): string
    {
        return $prefix.str_pad((string) $number, $width, '0', STR_PAD_LEFT);
    }

    /**
     * Give each manifest without seals its run, in the order given.
     *
     * @param  Collection<int, Manifest>  $manifests
     * @return array{manifests: int, seals: int, next: string}
     */
    public function generate(Collection $manifests, string $start, int $perSide): array
    {
        [$prefix, $number, $width] = $this->parse($start);

        $manifestsDone = 0;
        $sealsMade = 0;

        DB::transaction(function () use ($manifests, $prefix, &$number, $width, $perSide, &$manifestsDone, &$sealsMade): void {
            foreach ($manifests as $manifest) {
                if ($manifest->seals()->exists()) {
                    continue;
                }

                for ($unit = 1; $unit <= $this->units($manifest); $unit++) {
                    foreach (self::SIDES as $side) {
                        for ($position = 1; $position <= $perSide; $position++) {
                            $seal = new ManifestSeal;
                            $seal->manifest_id = $manifest->getKey();
                            $seal->unit = $unit;
                            $seal->side = $side;
                            $seal->position = $position;
                            $seal->number = $this->format($prefix, $number++, $width);
                            $seal->save();
                            $sealsMade++;
                        }
                    }
                }

                $manifestsDone++;
            }
        });

        return ['manifests' => $manifestsDone, 'seals' => $sealsMade, 'next' => $this->format($prefix, $number, $width)];
    }

    /**
     * "079985 - 079996" when the run is unbroken, else every number.
     *
     * @param  Collection<int, ManifestSeal>  $seals
     */
    public function rangeLabel(Collection $seals): string
    {
        $ordered = $seals->sortBy(fn (ManifestSeal $seal): string => sprintf('%02d-%d-%02d', $seal->unit, (int) array_search($seal->side, self::SIDES, true), $seal->position))->values();

        if ($ordered->isEmpty()) {
            return '';
        }

        $numbers = $ordered->pluck('number')->all();
        $tails = array_map(fn (string $number): ?int => preg_match('/^(\D*)(\d+)$/', $number, $m) === 1 ? (int) $m[2] : null, $numbers);

        $consecutive = ! in_array(null, $tails, true);

        for ($i = 1; $consecutive && $i < count($tails); $i++) {
            $consecutive = $tails[$i] === $tails[$i - 1] + 1;
        }

        return $consecutive && count($numbers) > 1
            ? $numbers[0].' - '.end($numbers)
            : implode(', ', $numbers);
    }

    /** The unit's letter on the sheet. */
    public static function unitLetter(int $unit): string
    {
        return chr(64 + max(1, min(26, $unit)));
    }
}
