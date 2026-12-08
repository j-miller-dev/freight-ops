<?php

namespace App\Http\Controllers\Depot;

use App\Http\Controllers\Controller;
use App\Support\Depot\DepotStock;
use Inertia\Inertia;
use Inertia\Response;

class ShowDepotStockController extends Controller
{
    public function __invoke(DepotStock $stock): Response
    {
        return Inertia::render('loading/depot-stock', [
            // A closure, so the page can poll for just this.
            'stock' => fn (): array => $stock->summary(),
        ]);
    }
}
