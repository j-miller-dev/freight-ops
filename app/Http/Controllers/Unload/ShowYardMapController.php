<?php

namespace App\Http\Controllers\Unload;

use App\Http\Controllers\Controller;
use App\Support\Unload\YardMap;
use Inertia\Inertia;
use Inertia\Response;

/** The runner map: pick where freight is going, see exactly where it is dropped. */
class ShowYardMapController extends Controller
{
    public function __invoke(YardMap $map): Response
    {
        return Inertia::render('unload/map', [
            'areas' => $map->areas(),
            'destinations' => $map->destinations(),
            'grid' => ['rows' => YardMap::MAX_ROWS, 'cols' => YardMap::MAX_COLS],
        ]);
    }
}
