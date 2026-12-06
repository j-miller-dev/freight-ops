<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ShowMustTravelPageController extends Controller
{
    public function __invoke(Request $request): Response
    {
        Gate::authorize('viewOperationsBoard');

        return Inertia::render('must-travel/index');
    }
}
