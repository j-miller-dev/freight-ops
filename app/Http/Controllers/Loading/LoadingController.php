<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Support\Auth\SignedIn;
use App\Support\FreightDay;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class LoadingController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('loading/index', [
            'loader' => SignedIn::user($request)->only(['id', 'name']),
            // Only places with an open trailer from today or yesterday (one still being loaded overnight), with how many and when the next one leaves.
            'destinations' => Depot::query()
                ->where('is_active', true)
                // Freight is loaded for other depots, not the one it leaves from.
                ->where('code', '!=', config('freight.home_depot_code'))
                ->joinSub(
                    DB::table('manifest_destinations')
                        ->join('manifests', 'manifests.id', '=', 'manifest_destinations.manifest_id')
                        ->where('manifests.status', 'open')
                        ->whereDate('manifests.service_date', '>=', FreightDay::today()->subDay())
                        ->whereDate('manifests.service_date', '<=', FreightDay::today())
                        ->groupBy('manifest_destinations.destination_depot_id')
                        ->selectRaw('manifest_destinations.destination_depot_id as depot_id, count(*) as open_count, min(manifests.departs_at) as next_departs_at'),
                    'open_manifests',
                    'open_manifests.depot_id',
                    '=',
                    'depots.id',
                )
                ->orderBy('code')
                ->get(['depots.id', 'depots.code', 'depots.name', 'open_manifests.open_count', 'open_manifests.next_departs_at'])
                ->map(fn (Depot $depot): array => [
                    'id' => $depot->getKey(),
                    'code' => $depot->code,
                    'name' => $depot->name,
                    'open_count' => (int) $depot->getAttribute('open_count'),
                    'next_departs_at' => $depot->getAttribute('next_departs_at') === null
                        ? null
                        : CarbonImmutable::parse($depot->getAttribute('next_departs_at'), 'UTC')->toISOString(),
                ])
                ->values()
                ->all(),
        ]);
    }
}
