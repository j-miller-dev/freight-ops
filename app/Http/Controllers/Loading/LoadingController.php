<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use Illuminate\Http\Request;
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
                ->orderBy('code')
                ->get(['id', 'code', 'name']),
        ]);
    }
}
