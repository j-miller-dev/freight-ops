<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowConnoteReconciliationController extends Controller
{
    public function __invoke(): Response
    {
        Gate::authorize('viewOperationsBoard');

        return Inertia::render('admin/connotes');
    }
}
