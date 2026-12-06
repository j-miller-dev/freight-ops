<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Loading\SealBatches;
use App\Support\Loading\TrailerPhotoPath;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** The day's seal runs: type the first number and every trailer gets its batch. */
class ShowSealsController extends Controller
{
    public function __invoke(Request $request, SealBatches $batches, TrailerPhotoPath $paths): Response
    {
        Gate::authorize('viewOperationsBoard');

        $requested = $request->query('date');
        $date = is_string($requested) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $requested) === 1
            ? $requested
            : CarbonImmutable::now((string) config('freight.timezone'))->toDateString();

        $manifests = Manifest::query()
            ->whereDate('service_date', $date)
            ->with(['trailer', 'seals'])
            ->orderBy('departs_at')
            ->orderBy('manifest_number')
            ->get();

        $rows = $manifests->map(function (Manifest $manifest) use ($batches, $paths): array {
            $destination = $manifest->destinations()
                ->orderByDesc('manifest_destinations.is_primary')
                ->first(['depots.code']);

            return [
                'id' => $manifest->getKey(),
                'manifest_number' => $manifest->manifest_number,
                'label' => $paths->labelFor($manifest),
                'destination' => $destination?->code,
                'trailer_type' => $manifest->trailer_type->label(),
                'units' => $batches->units($manifest),
                'status' => $manifest->status,
                'seals' => $manifest->seals
                    ->sortBy(fn ($seal): string => sprintf('%02d-%d-%02d', $seal->unit, (int) array_search($seal->side, SealBatches::SIDES, true), $seal->position))
                    ->map(fn ($seal): array => [
                        'id' => $seal->getKey(),
                        'unit' => SealBatches::unitLetter($seal->unit),
                        'side' => $seal->side,
                        'number' => $seal->number,
                    ])
                    ->values()
                    ->all(),
            ];
        })->values();

        return Inertia::render('admin/seals', [
            'date' => $date,
            'manifests' => $rows,
            'status' => $request->session()->get('status'),
        ]);
    }
}
