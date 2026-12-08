<?php

namespace App\Support\Loading;

use App\Models\LoadRule;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\ManifestPresence;
use App\Models\ManifestUnitLabel;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * What someone joining a trailer needs to hear once: the freight on it that
 * could seriously clash, such as bulk class 8 or food, wherever it is and
 * whether or not anyone has placed it on the map yet.
 */
class TrailerHeadsUp
{
    /**
     * Null unless this is the person's first visit to an open trailer that
     * someone else has been loading.
     *
     * @return list<array{key: string, label: string, units: list<string>, ibcs: int, avoid: list<string>}>|null
     */
    public function for(Manifest $manifest, User $user): ?array
    {
        $visited = ManifestPresence::query()
            ->where('manifest_id', $manifest->getKey())
            ->where('user_id', $user->getKey())
            ->exists();

        if ($visited || $manifest->status !== 'open') {
            return null;
        }

        $someoneElse = ManifestItem::query()
            ->where('manifest_id', $manifest->getKey())
            ->where('loaded_by', '!=', $user->getKey())
            ->exists();

        return $someoneElse ? $this->onBoard($manifest) : null;
    }

    /**
     * Only categories some segregation rule keeps apart from something else.
     *
     * @return list<array{key: string, label: string, units: list<string>, ibcs: int, avoid: list<string>}>
     */
    private function onBoard(Manifest $manifest): array
    {
        $avoid = [];

        foreach (LoadRule::query()->where('is_active', true)->get() as $rule) {
            $avoid[$rule->category_a][] = LoadCategories::label($rule->category_b);
            $avoid[$rule->category_b][] = LoadCategories::label($rule->category_a);
        }

        /** @var array<string, array{units: array<int, true>, ibcs: int}> $found */
        $found = [];

        $note = function (string $category, ?int $unit, bool $ibc) use (&$found, $avoid): void {
            if (! isset($avoid[$category])) {
                return;
            }

            $found[$category] ??= ['units' => [], 'ibcs' => 0];
            $found[$category]['ibcs'] += $ibc ? 1 : 0;

            if ($unit !== null) {
                $found[$category]['units'][$unit] = true;
            }
        };

        $pallets = DB::table('manifest_items')
            ->join('handling_units', 'handling_units.id', '=', 'manifest_items.handling_unit_id')
            ->where('manifest_items.manifest_id', $manifest->getKey())
            ->get(['handling_units.dg_class', 'handling_units.is_food', 'handling_units.ibc_flagged_at', 'manifest_items.trailer_unit']);

        foreach ($pallets as $pallet) {
            foreach (LoadCategories::forPallet($pallet->dg_class, (bool) $pallet->is_food) as $category) {
                $note($category, $pallet->trailer_unit === null ? null : (int) $pallet->trailer_unit, $pallet->ibc_flagged_at !== null);
            }
        }

        foreach (ManifestUnitLabel::query()->where('manifest_id', $manifest->getKey())->get(['unit', 'category']) as $label) {
            $note($label->category, $label->unit, false);
        }

        $rows = [];

        foreach ($found as $category => $facts) {
            // PHP turns a numeric key like "8" into an int, so cast it back.
            $key = (string) $category;
            $units = array_keys($facts['units']);
            sort($units);

            $rows[] = [
                'key' => $key,
                'label' => LoadCategories::label($key),
                'units' => array_map(ManifestSegregation::unitName(...), $units),
                'ibcs' => $facts['ibcs'],
                'avoid' => array_values(array_unique($avoid[$key])),
            ];
        }

        // IBCs first: bulk liquid is the most serious thing to clash with.
        usort($rows, fn (array $a, array $b): int => [$b['ibcs'], $a['label']] <=> [$a['ibcs'], $b['label']]);

        return $rows;
    }
}
