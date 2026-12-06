<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Loading\DgMap;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** The dangerous goods map of a trailer, for the manifest pack. */
class ShowDgMapController extends Controller
{
    public function __invoke(Manifest $manifest, DgMap $map): Response
    {
        Gate::authorize('load', $manifest);

        return Inertia::render('loading/dg-map', ['map' => $map->for($manifest)]);
    }
}
