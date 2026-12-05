<?php

namespace App\Http\Controllers\Admin;

use App\Enums\TrailerPhotoSection;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Support\Loading\TrailerPhotoPath;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** Where a scaler drops a whole camera card of photos and they find their trailers. */
class ShowPhotoImportController extends Controller
{
    public function __invoke(Request $request, TrailerPhotoPath $paths): Response
    {
        Gate::authorize('viewOperationsBoard');

        $requested = $request->query('date');
        $date = is_string($requested) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $requested) === 1
            ? $requested
            : CarbonImmutable::now((string) config('freight.timezone'))->toDateString();

        $manifests = Manifest::query()
            ->whereDate('service_date', $date)
            ->with('trailer')
            ->orderBy('departs_at')
            ->orderBy('manifest_number')
            ->get();

        $counts = TrailerPhoto::query()
            ->whereIn('manifest_id', $manifests->pluck('id'))
            ->selectRaw('manifest_id, count(*) as photos')
            ->groupBy('manifest_id')
            ->pluck('photos', 'manifest_id');

        $rows = [];

        foreach ($manifests as $manifest) {
            $destination = $manifest->destinations()
                ->orderByDesc('manifest_destinations.is_primary')
                ->first(['depots.code']);

            $identifiers = [];

            foreach ([$manifest->trailer_registration, $manifest->trailer?->registration, $manifest->trailer?->name] as $identifier) {
                if (is_string($identifier) && trim($identifier) !== '' && ! in_array($identifier, $identifiers, true)) {
                    $identifiers[] = $identifier;
                }
            }

            $rows[] = [
                'id' => $manifest->getKey(),
                'identifiers' => $identifiers,
                'manifest_number' => $manifest->manifest_number,
                'label' => $paths->labelFor($manifest),
                'registration' => $manifest->trailer_registration ?? $manifest->trailer?->registration,
                'destination' => $destination?->code,
                'trailer_type' => $manifest->trailer_type->label(),
                'photo_count' => (int) ($counts[$manifest->getKey()] ?? 0),
            ];
        }

        $sections = [];

        foreach (TrailerPhotoSection::cases() as $section) {
            $sections[] = ['value' => $section->value, 'label' => $section->label()];
        }

        return Inertia::render('admin/photo-import', [
            'date' => $date,
            'manifests' => $rows,
            'sections' => $sections,
        ]);
    }
}
