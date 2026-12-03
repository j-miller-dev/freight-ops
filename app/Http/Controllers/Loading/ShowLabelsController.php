<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class ShowLabelsController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('loading/print-label');
    }
}
