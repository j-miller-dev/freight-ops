<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Admin\OperationsOverview;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowOperationsOverviewController extends Controller
{
    public function __invoke(OperationsOverview $overview): Response
    {
        Gate::authorize('viewOperationsBoard');

        return Inertia::render('admin/operations', [
            'summary' => $overview->summary(),
        ]);
    }
}
