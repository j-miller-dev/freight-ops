<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Loading\MovementSheet;
use App\Support\Loading\MovementSummary;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowMovementSummaryController extends Controller
{
    public function __invoke(Manifest $manifest, MovementSummary $summary, MovementSheet $sheet): Response
    {
        Gate::authorize('load', $manifest);

        return Inertia::render('loading/movement-summary', [
            'summary' => $summary->for($manifest),
            'sheet' => $sheet->for($manifest),
            'canEdit' => Gate::allows('viewOperationsBoard'),
        ]);
    }
}
