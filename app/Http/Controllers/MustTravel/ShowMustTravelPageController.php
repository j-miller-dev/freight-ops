<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShowMustTravelPageController extends Controller
{
    public function __invoke(Request $request): Response
    {
        abort_unless($request->user()->receivesTrailerAlerts(), 403);

        return Inertia::render('must-travel/index');
    }
}
