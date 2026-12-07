<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Models\Manifest;
use App\Models\PhotoInboxItem;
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
            // Primary first: it names the trailer; all of them decide which hut it belongs to.
            $destinations = $manifest->destinations()
                ->orderByDesc('manifest_destinations.is_primary')
                ->get(['depots.code'])
                ->map(fn (Depot $depot): string => $depot->code)
                ->all();

            $identifiers = [];

            foreach ([$manifest->trailer_registration, $manifest->trailer_registration_b, $manifest->trailer?->registration, $manifest->trailer?->name] as $identifier) {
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
                'number' => $manifest->trailer_registration,
                'destination' => $destinations[0] ?? null,
                'destinations' => array_values($destinations),
                'trailer_type' => $manifest->trailer_type->label(),
                'photo_count' => (int) ($counts[$manifest->getKey()] ?? 0),
            ];
        }

        return Inertia::render('admin/photo-import', [
            'date' => $date,
            'manifests' => $rows,
            'depots' => Depot::query()->where('is_active', true)->orderBy('code')->get(['code', 'name'])
                ->map(fn (Depot $depot): array => ['code' => $depot->code, 'name' => $depot->name])
                ->all(),
            'inboxCount' => PhotoInboxItem::query()->count(),
        ]);
    }
}
