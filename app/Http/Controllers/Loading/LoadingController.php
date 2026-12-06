<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Support\FreightDay;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class LoadingController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('loading/index', [
            'loader' => $request->user()->only(['id', 'name']),
            'destinations' => Depot::query()
                ->where('is_active', true)
                // Freight is loaded for other depots, not the one it leaves from.
                ->where('code', '!=', config('freight.home_depot_code'))
                // Only places with a trailer to load today.
                ->whereIn('id', DB::table('manifest_destinations')
                    ->join('manifests', 'manifests.id', '=', 'manifest_destinations.manifest_id')
                    ->where('manifests.status', 'open')
                    ->whereDate('manifests.service_date', FreightDay::today())
                    ->select('manifest_destinations.destination_depot_id'))
                ->orderBy('code')
                ->get(['id', 'code', 'name']),
        ]);
    }
}
