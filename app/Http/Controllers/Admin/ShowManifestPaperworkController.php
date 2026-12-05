<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Loading\DgWeight;
use App\Support\Loading\ManifestPaperwork;
use App\Support\Loading\MovementSummary;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** The printable packet the office files: movement summary, DG schedule with quantities, and what was checked. */
class ShowManifestPaperworkController extends Controller
{
    public function __invoke(Manifest $manifest, MovementSummary $summary, ManifestPaperwork $paperwork, DgWeight $dgWeight): Response
    {
        Gate::authorize('viewOperationsBoard');

        $manifest->loadMissing('trailer');

        return Inertia::render('admin/paperwork', [
            'summary' => $summary->for($manifest),
            'paperwork' => $paperwork->for($manifest),
            'dg_weight' => $dgWeight->for($manifest),
            'driver' => [
                'name' => $manifest->driver_name,
                'phone' => $manifest->driver_phone,
                'dg_licence' => $manifest->driver_dg_licence,
            ],
        ]);
    }
}
