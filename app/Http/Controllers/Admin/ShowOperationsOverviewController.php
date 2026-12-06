<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Support\Admin\OperationsFilters;
use App\Support\Admin\OperationsOverview;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowOperationsOverviewController extends Controller
{
    public function __invoke(Request $request, OperationsOverview $overview): Response
    {
        Gate::authorize('viewOperationsBoard');

        $filters = OperationsFilters::fromRequest($request);

        return Inertia::render('admin/operations', [
            'summary' => $overview->summary($filters),
            'filters' => $filters->toArray(),
            'depots' => Depot::query()->where('is_active', true)->orderBy('code')->get(['code', 'name'])
                ->map(fn (Depot $depot): array => ['code' => $depot->code, 'name' => $depot->name])
                ->all(),
        ]);
    }
}
