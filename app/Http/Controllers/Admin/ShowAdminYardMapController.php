<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Support\Unload\YardMap;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** Where an admin or scaler moves a bay, re-points it at another destination, or adds one. */
class ShowAdminYardMapController extends Controller
{
    public function __invoke(YardMap $map): Response
    {
        Gate::authorize('viewOperationsBoard');

        return Inertia::render('admin/yard-map', [
            'areas' => $map->areas(includeInactive: true),
            'depots' => Depot::query()
                ->where('code', '!=', config('freight.home_depot_code'))
                ->orderBy('code')
                ->get(['id', 'code', 'name']),
            'grid' => ['rows' => YardMap::MAX_ROWS, 'cols' => YardMap::MAX_COLS],
        ]);
    }
}
